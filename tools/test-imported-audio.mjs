import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/importedAudio.ts'],outfile:'.qa/imported-audio.mjs',bundle:true,platform:'node',format:'esm'});
const {isImportedAudio,audioTrackBytes,importedAudioDuration,shapeImportedAudio,importedAudioSamples,MAX_IMPORTED_AUDIO_BYTES}=await import(pathToFileURL(path.resolve('.qa/imported-audio.mjs')));
const checks=[];const check=async(name,fn)=>{await fn();checks.push({name,passed:true});};
function wav(rate=16000,seconds=1){
 const length=Math.round(rate*seconds),bytes=Buffer.alloc(44+length*4);bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*4,28);bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(length*4,40);
 for(let i=0;i<length;i++){bytes.writeInt16LE(Math.round(Math.sin(i/rate*Math.PI*2*330)*12000),44+i*4);bytes.writeInt16LE(Math.round(Math.sin(i/rate*Math.PI*2*550)*8000),46+i*4);}return bytes;
}
const bytes=wav(),track=(edit={})=>({name:'My actual song.wav',src:'data:audio/wav;base64,'+bytes.toString('base64'),volume:.7,offset:.1,loop:true,...edit});
const film=audioTrack=>({scenes:[{duration:1},{duration:1}],audioTrack});
const rms=values=>Math.sqrt(values.reduce((sum,n)=>sum+n*n,0)/values.length);

await check('strict data-only contract rejects URLs, extra fields, malformed padding and unsafe metadata',()=>{
 assert.ok(isImportedAudio(track()));assert.deepEqual(Buffer.from(audioTrackBytes(track())),bytes);
 for(const value of [null,[],{...track(),extra:true},track({src:'https://example.com/song.mp3'}),track({src:'file:///C:/private.wav'}),track({src:'data:audio/flac;base64,AA=='}),track({src:'data:audio/wav;base64,AB=='}),track({src:'data:audio/wav;base64,AA='}),track({src:'data:audio/wav;base64,AA==\n'}),track({volume:NaN}),track({volume:1.01}),track({offset:121}),track({offset:-1}),track({loop:1}),track({name:''}),track({name:'a'.repeat(181)}),track({name:'🎵'.repeat(91)})]){assert.equal(isImportedAudio(value),false);assert.throws(()=>audioTrackBytes(value));}
 for(const mime of ['mpeg','wav','ogg','mp4'])assert.ok(isImportedAudio(track({src:`data:audio/${mime};base64,AA==`})));
});
await check('encoded payload is bounded before binary decoding',()=>{
 const exact=Buffer.alloc(MAX_IMPORTED_AUDIO_BYTES).toString('base64'),tooBig=Buffer.alloc(MAX_IMPORTED_AUDIO_BYTES+1).toString('base64');
 assert.ok(isImportedAudio(track({src:'data:audio/wav;base64,'+exact})));
 const oversized=track({src:'data:audio/wav;base64,'+tooBig});assert.equal(isImportedAudio(oversized),false);assert.throws(()=>audioTrackBytes(oversized));
});
await check('real stereo samples are downmixed, resampled, volume-scaled and faded',()=>{
 const left=new Float32Array(16000).fill(.6),right=new Float32Array(16000).fill(-.2),data=shapeImportedAudio([left,right],16000,1,track({volume:.5,offset:0,loop:false}),48000);
 assert.equal(data.length,48000);assert.equal(data[0],0);assert.equal(data.at(-1),0);assert.ok(Math.abs(data[16000]-.1)<1e-6);assert.ok(Math.abs(data[1920]-.05)<1e-6);
});
await check('offset applies to the repeated segment, not only the first loop',()=>{
 const input=new Float32Array(8000);input.fill(.2,0,4000);input.fill(.8,4000);
 const data=shapeImportedAudio([input],8000,2,track({offset:.5,volume:1,loop:true}),8000);
 assert.equal(data.length,16000);assert.ok(Math.abs(data[9600]-.8)<1e-6);assert.ok(Math.abs(data[12000]-.8)<1e-6);
});
await check('nonlooping audio fades at its natural end and pads the exact film duration with silence',()=>{
 const data=shapeImportedAudio([new Float32Array(8000).fill(.8)],8000,2,track({offset:.5,volume:1,loop:false}),8000);
 assert.equal(data.length,16000);assert.equal(data[3999],0);assert.ok(data.slice(4000).every(n=>n===0));
 assert.ok(shapeImportedAudio([new Float32Array(8000).fill(.8)],8000,2,track({offset:0,volume:0}),8000).every(n=>n===0));
});
await check('bad channels, invalid rates, nonfinite samples and out-of-range offsets fail explicitly',()=>{
 for(const channels of [[],[new Float32Array()],[new Float32Array(4),new Float32Array(3)],[Float32Array.of(NaN,0)]])assert.throws(()=>shapeImportedAudio(channels,8000,1,track({offset:0}),8000));
 for(const rate of [7999,96001,NaN,44100.5])assert.throws(()=>shapeImportedAudio([new Float32Array(8000)],8000,1,track({offset:0}),rate));
 assert.throws(()=>shapeImportedAudio([new Float32Array(8000)],8000,1,track({offset:1}),8000),/offset/);
 assert.throws(()=>shapeImportedAudio([new Float32Array(8000)],8000,121,track({offset:0}),8000));
});
await check('audio duration follows frozen 24fps scene quantization',()=>{
 assert.equal(importedAudioDuration({scenes:[{duration:2.51},{duration:2.86}]}),129/24);
 for(const scenes of [[],[{duration:0}],[{duration:NaN}],[{duration:121}]])assert.throws(()=>importedAudioDuration({scenes}));
});
// This boundary harness consumes a real WAV payload; it does not claim that a
// headless Node test exercised a browser's media decoder implementation.
let decodeCalls=0;
class TestOfflineAudioContext{
 constructor(channels,length,rate){assert.equal(channels,1);assert.ok(length>0);assert.equal(rate,48000);}
 async decodeAudioData(buffer){
  decodeCalls++;const raw=Buffer.from(buffer);assert.deepEqual(raw,bytes);const rate=raw.readUInt32LE(24),length=(raw.length-44)/4;
  const channels=[new Float32Array(length),new Float32Array(length)];for(let i=0;i<length;i++){channels[0][i]=raw.readInt16LE(44+i*4)/32768;channels[1][i]=raw.readInt16LE(46+i*4)/32768;}
  return {numberOfChannels:2,length,sampleRate:rate,getChannelData:index=>channels[index]};
 }
}
await check('decoder boundary receives actual original WAV bytes and shapes its decoded samples',async()=>{
 const before=globalThis.OfflineAudioContext;globalThis.OfflineAudioContext=TestOfflineAudioContext;
 try{const data=await importedAudioSamples(film(track()));assert.equal(data.length,96000);assert.ok(rms(data)>.05);assert.equal(decodeCalls,1);}finally{if(before===undefined)delete globalThis.OfflineAudioContext;else globalThis.OfflineAudioContext=before;}
});
await check('missing decoder, rejected audio and zero-channel data produce actionable errors',async()=>{
 const before=globalThis.OfflineAudioContext;delete globalThis.OfflineAudioContext;
 try{
  await assert.rejects(()=>importedAudioSamples(film(track())),/browser cannot decode/);
  globalThis.OfflineAudioContext=class{async decodeAudioData(){throw new Error('decoder error');}};await assert.rejects(()=>importedAudioSamples(film(track())),/could not be decoded/);
  globalThis.OfflineAudioContext=class{async decodeAudioData(){return {numberOfChannels:0,length:0};}};await assert.rejects(()=>importedAudioSamples(film(track())),/no usable audio channel/);
  await assert.rejects(()=>importedAudioSamples(film(undefined)),/No imported audio/);
 }finally{if(before===undefined)delete globalThis.OfflineAudioContext;else globalThis.OfflineAudioContext=before;}
});
await fs.writeFile('.qa/imported-audio-tests.json',JSON.stringify({checks:checks.length,passed:checks.length,decoderBoundary:'Real WAV bytes with a deterministic Node boundary harness; native real-media decoding is tested in Python.',cases:checks},null,2));
console.log(`Imported audio: ${checks.length} checks passed.`);
