import type {Project} from '../types';

export interface ImportedAudioTrack {name:string;src:string;volume:number;offset:number;loop:boolean}
export const MAX_IMPORTED_AUDIO_BYTES=12*1024*1024;
const MIME=/^data:audio\/(mpeg|wav|ogg|mp4);base64,([A-Za-z0-9+/]*={0,2})$/;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodedAudio(value:unknown):{track:ImportedAudioTrack;body:string;bytes:number}|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(Object.keys(row).length!==5||!['name','src','volume','offset','loop'].every(key=>key in row))return null;
 if(typeof row.name!=='string'||!row.name.trim()||row.name.length>180||typeof row.src!=='string')return null;
 if(typeof row.volume!=='number'||!Number.isFinite(row.volume)||row.volume<0||row.volume>1||typeof row.offset!=='number'||!Number.isFinite(row.offset)||row.offset<0||row.offset>120||typeof row.loop!=='boolean')return null;
 if(row.src.length>Math.ceil(MAX_IMPORTED_AUDIO_BYTES/3)*4+32)return null;
 const match=MIME.exec(row.src);if(!match)return null;
 const body=match[2],padding=body.endsWith('==')?2:body.endsWith('=')?1:0;
 if(!body.length||body.length%4!==0)return null;
 const bytes=body.length/4*3-padding;
 if(bytes<=0||bytes>MAX_IMPORTED_AUDIO_BYTES)return null;
 // Reject noncanonical padding as well as characters that atob would forgive.
 if(padding===2&&(alphabet.indexOf(body[body.length-3])&15)!==0)return null;
 if(padding===1&&(alphabet.indexOf(body[body.length-2])&3)!==0)return null;
 return {track:row as unknown as ImportedAudioTrack,body,bytes};
}

export function isImportedAudio(value:unknown):value is ImportedAudioTrack {return encodedAudio(value)!==null;}

/** Decode only an already bounded data payload; remote URLs and filenames are rejected. */
export function audioTrackBytes(value:unknown):Uint8Array {
 const parsed=encodedAudio(value);if(!parsed)throw new TypeError('Invalid imported audio: use a WAV, MP3, OGG or M4A data payload up to 12 MiB.');
 const binary=atob(parsed.body),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 if(bytes.length!==parsed.bytes)throw new TypeError('Invalid imported audio payload.');return bytes;
}

export function importedAudioDuration(project:Pick<Project,'scenes'>):number {
 if(!Array.isArray(project.scenes)||!project.scenes.length)throw new RangeError('Invalid imported-audio film duration.');
 if(project.scenes.some(scene=>typeof scene.duration!=='number'||!Number.isFinite(scene.duration)||scene.duration<=0))throw new RangeError('Invalid imported-audio film duration.');
 const duration=project.scenes.reduce((sum,scene)=>sum+Math.round(scene.duration*24)/24,0);
 if(!Number.isFinite(duration)||duration<=0||duration>120)throw new RangeError('Imported audio requires a film duration up to 120 seconds.');
 return duration;
}

function rateValid(rate:number){if(!Number.isInteger(rate)||rate<8000||rate>96000)throw new RangeError('Imported audio rate must be 8000–96000 Hz.');}

/**
 * Deterministic mono downmix, linear resampling, offset, optional segment loop,
 * volume and fades. The loop repeats offset→end, rather than discarding offset.
 * Decoding is deliberately separate so this numerical contract can be verified.
 */
export function shapeImportedAudio(channels:readonly Float32Array[],sourceRate:number,duration:number,track:ImportedAudioTrack,rate=48000):Float32Array {
 rateValid(rate);
 if(!isImportedAudio(track))throw new TypeError('Invalid imported audio settings.');
 if(!Number.isFinite(duration)||duration<=0||duration>120)throw new RangeError('Invalid imported audio duration.');
 if(!Number.isFinite(sourceRate)||sourceRate<1||sourceRate>384000||!channels.length||channels.length>32||!channels[0]?.length)throw new Error('The file has no usable audio channel.');
 const size=channels[0].length;
 if(channels.some(channel=>channel.length!==size))throw new Error('Decoded audio channels have inconsistent lengths.');
 const first=track.offset*sourceRate,segment=size-first;
 if(!(segment>0))throw new RangeError('The audio start offset is outside the decoded track.');
 const needed=Math.min(size,Math.ceil(first+duration*sourceRate)+1),mono=new Float32Array(needed);
 for(let i=0;i<needed;i++){
  let total=0;for(const channel of channels){const sample=channel[i];if(!Number.isFinite(sample))throw new Error('Decoded audio contains invalid samples.');total+=sample;}
  mono[i]=total/channels.length;
 }
 const output=new Float32Array(Math.round(duration*rate));
 const played=track.loop?output.length:Math.min(output.length,Math.ceil(segment/sourceRate*rate));
 for(let i=0;i<played;i++){
  const relative=i*sourceRate/rate,position=first+(track.loop?relative%segment:relative);
  if(position>=size)break;
  const a=Math.floor(position),fraction=position-a;
  // At a loop seam the neighbour comes from the selected segment's first frame.
  const b=a+1<size?a+1:track.loop?Math.floor(first):a;
  const value=mono[a]+(mono[b]-mono[a])*fraction;
  const fade=Math.max(0,Math.min(1,i/(rate*.08),(played-1-i)/(rate*.3)));
  output[i]=Math.max(-1,Math.min(1,value*track.volume))*fade;
 }
 return output;
}

/** Decode the actual uploaded file using the browser's native audio decoder. */
export async function importedAudioSamples(project:Project,rate=48000):Promise<Float32Array> {
 rateValid(rate);const duration=importedAudioDuration(project);
 if(!project.audioTrack)throw new Error('No imported audio track is selected.');
 const bytes=audioTrackBytes(project.audioTrack);
 if(typeof OfflineAudioContext==='undefined')throw new Error('This browser cannot decode the selected audio file. Use the local renderer or another supported browser.');
 let decoded:AudioBuffer;
 try{
  const context=new OfflineAudioContext(1,Math.max(1,Math.round(duration*rate)),rate);
  decoded=await context.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer);
 }catch{throw new Error('The selected file could not be decoded as audio. Try a valid WAV, MP3, OGG or M4A file.');}
 if(!decoded.numberOfChannels||!decoded.length)throw new Error('The file has no usable audio channel.');
 const channels=Array.from({length:decoded.numberOfChannels},(_,index)=>decoded.getChannelData(index));
 return shapeImportedAudio(channels,decoded.sampleRate,duration,project.audioTrack,rate);
}
