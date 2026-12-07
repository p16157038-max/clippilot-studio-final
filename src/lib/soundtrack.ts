import type {Project} from '../types';
export const AUDIO_RATE=48000;
export interface ScoreNote {start:number;duration:number;frequency:number;gain:number;kind:'tone'|'kick'|'tick'}
export function scoreNotes(project:Project):ScoreNote[]{
 const mode=project.style.soundtrack;if(!mode||mode==='none')return [];
 const duration=project.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24)/24,0),bpm=mode==='pulse'?108:76,beat=60/bpm,notes:ScoreNote[]=[];
 const roots=[130.8128,110,146.8324,97.9989];
 for(let step=0;step*beat<duration;step++){
  const time=step*beat,root=roots[Math.floor(step/8)%roots.length];
  if(step%4===0)for(const ratio of[1,1.259921,1.498307])notes.push({start:time,duration:Math.min(beat*3.8,duration-time),frequency:root*ratio,gain:mode==='pulse'?.045:.065,kind:'tone'});
  if(mode==='pulse'){
   if(step%2===0)notes.push({start:time,duration:.20,frequency:58,gain:.22,kind:'kick'});
   notes.push({start:time+beat*.5,duration:.045,frequency:5200,gain:.025,kind:'tick'});
  }
  if(step%2===0)notes.push({start:time,duration:Math.min(beat*1.5,duration-time),frequency:root*[4,5.039684,5.993228,5.039684][Math.floor(step/2)%4],gain:.048,kind:'tone'});
 }
 let cursor=0;
 for(const scene of project.scenes){notes.push({start:cursor,duration:.24,frequency:mode==='pulse'?740:523.25,gain:.055,kind:'tone'});cursor+=Math.round(scene.duration*24)/24;}
 return notes.filter(n=>n.start<duration&&n.duration>0);
}
/** Original deterministic instrumental score. No external samples or model calls. */
export function synthesizeSoundtrack(project:Project,rate=AUDIO_RATE):Float32Array{
 if(!Number.isInteger(rate)||rate<8000||rate>96000)throw new RangeError('Invalid audio rate');
 const duration=project.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24)/24,0);
 if(!Number.isFinite(duration)||duration<=0||duration>120)throw new RangeError('Invalid audio duration');
 const output=new Float32Array(Math.round(duration*rate));
 for(const note of scoreNotes(project)){
  const start=Math.round(note.start*rate),length=Math.min(output.length-start,Math.round(note.duration*rate));
  for(let i=0;i<length;i++){
   const t=i/rate,p=i/Math.max(1,length-1),envelope=Math.min(1,t/.015)*Math.pow(1-p,note.kind==='tone'?1.7:3);
   const wave=note.kind==='kick'?Math.sin(2*Math.PI*(note.frequency*t+2.4*(1-Math.exp(-t*26)))):note.kind==='tick'?Math.sin(2*Math.PI*note.frequency*t)*Math.sin(2*Math.PI*1777*t):Math.sin(2*Math.PI*note.frequency*t)+.18*Math.sin(2*Math.PI*note.frequency*2*t);
   output[start+i]+=wave*envelope*note.gain;
  }
 }
 for(let i=0;i<output.length;i++){const fade=Math.min(1,i/(rate*.08),(output.length-1-i)/(rate*.3));output[i]=Math.tanh(output[i]*1.4)*Math.max(0,fade)*.72;}
 return output;
}
export function soundtrackWav(project:Project):Blob{
 const samples=synthesizeSoundtrack(project),buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer);
 const word=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));};
 word(0,'RIFF');view.setUint32(4,36+samples.length*2,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,AUDIO_RATE,true);view.setUint32(28,AUDIO_RATE*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,samples.length*2,true);
 samples.forEach((sample,i)=>view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true));return new Blob([buffer],{type:'audio/wav'});
}
