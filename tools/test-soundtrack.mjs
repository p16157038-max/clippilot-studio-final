import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
await fs.mkdir('.qa',{recursive:true});
for(const name of ['soundtrack','storage','video','engine'])await build({entryPoints:[`src/lib/${name}.ts`],outfile:`.qa/sound-${name}.mjs`,bundle:true,format:'esm',platform:'node'});
const load=name=>import(pathToFileURL(path.resolve(`.qa/sound-${name}.mjs`)));
const {synthesizeSoundtrack,soundtrackWav,scoreNotes,soundtrackProfile,SOUNDTRACK_PROFILES}=await load('soundtrack');
const {starterProject}=await load('engine');
const {parseProject}=await load('storage');
const {validateProject}=await load('video');
const sample=starterProject();const cases=[];
async function check(name,fn){await fn();cases.push({name,passed:true});}
await check('legacy soundtrack selection stays absent and produces silence',()=>{const p=structuredClone(sample);assert.ok(!('soundtrack'in parseProject(p).style));assert.ok(synthesizeSoundtrack(p).every(x=>x===0));});
await check('two original scores are bounded, audible, deterministic and genuinely different',()=>{
 const outputs=[];for(const mode of['ambient','pulse']){const p=structuredClone(sample);p.style.soundtrack=mode;const data=synthesizeSoundtrack(p);assert.equal(data.length,20*48000);assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));const rms=Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);assert.ok(rms>.01&&rms<.4);assert.deepEqual(data,synthesizeSoundtrack(p));assert.equal(data[0],0);assert.equal(data.at(-1),0);outputs.push(data);}assert.notDeepEqual(outputs[0],outputs[1]);
});
await check('score accents follow quantized scene boundaries rather than just fixed template timing',()=>{const p=structuredClone(sample);p.style.soundtrack='ambient';p.scenes[0].duration=3.13;const notes=scoreNotes(p);assert.ok(notes.some(n=>Math.abs(n.start-Math.round(3.13*24)/24)<1e-9&&n.duration===.24));});
await check('standalone WAV contains exactly the project duration and valid PCM header',async()=>{const p=structuredClone(sample);p.style.soundtrack='pulse';const blob=soundtrackWav(p);const data=await blob.arrayBuffer();const v=new DataView(data);assert.equal(v.getUint32(24,true),48000);assert.equal(v.getUint16(22,true),1);assert.equal(v.getUint32(40,true),20*48000*2);assert.equal(data.byteLength,44+20*48000*2);});
await check('creative fields survive portable project import without dropping secondary photos',()=>{const p=structuredClone(sample);p.assets[0].role='hero';p.style.soundtrack='pulse';p.creator={formatId:'question-reveal',hookId:'h1',objective:'awareness',platform:'reels'};p.scenes[0].design={layout:'comparison',animation:'pop',transition:'wipe',role:'proof',secondaryAssetId:p.assets[1].id};assert.deepEqual(parseProject(p),p);assert.equal(validateProject(p).errors.length,0);});
await check('malformed creator fields are rejected instead of disappearing during import',()=>{for(const mutate of[p=>p.style.soundtrack='song',p=>p.assets[0].role='auto-detected',p=>p.creator={formatId:'x',hookId:'x',objective:'viral',platform:'feed'},p=>p.scenes[0].design={layout:'fake',animation:'rise',transition:'cut',role:'proof'},p=>p.scenes[0].design={layout:'split',animation:'rise',transition:'cut',role:'proof',secondaryAssetId:'missing'}]){const p=structuredClone(sample);mutate(p);assert.throws(()=>parseProject(p));assert.ok(validateProject(p).errors.length>0);}});
await check('invalid duration and sample rate cannot allocate unbounded audio',()=>{for(const value of[0,NaN,Infinity,121]){const p=structuredClone(sample);p.scenes=[{...p.scenes[0],duration:value}];assert.throws(()=>synthesizeSoundtrack(p));}for(const rate of[0,1,Infinity,96001])assert.throws(()=>synthesizeSoundtrack(sample,rate));});
const newModes=['holiday-bells','cinematic-rise','botanical-lofi','playful-plucks','bold-beat'];
await check('five arrangements expose different tempos and useful bilingual descriptions',()=>{
 assert.equal(new Set(SOUNDTRACK_PROFILES.map(p=>p.id)).size,8);
 assert.equal(new Set(SOUNDTRACK_PROFILES.filter(p=>p.id!=='none').map(p=>p.bpm)).size,7);
 for(const mode of newModes){const profile=soundtrackProfile(mode);assert.equal(profile.id,mode);assert.ok(profile.labelZh&&profile.labelEn&&profile.descriptionZh&&profile.descriptionEn);}
 assert.throws(()=>soundtrackProfile('renamed-copy'));
});
const profileAudio=new Map(),metrics=[];
const rate=8000;
function measure(data){
 const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length),peak=Math.max(...data.subarray(0,1));
 let maximum=peak,flux=0,previous=0;
 for(let start=0;start<data.length;start+=160){let energy=0;const stop=Math.min(data.length,start+800);for(let i=start;i<stop;i++){maximum=Math.max(maximum,Math.abs(data[i]));energy+=data[i]*data[i];}const level=Math.sqrt(energy/(stop-start));flux+=Math.max(0,level-previous);previous=level;}
 let energySum=0,weighted=0,high=0;
 for(const seconds of[.2,.8,1.4,2.0]){
  const start=Math.round(seconds*rate),n=512;
  for(let bin=1;bin<=n/2;bin++){let real=0,imag=0;for(let i=0;i<n;i++){const value=data[start+i]*(.5-.5*Math.cos(2*Math.PI*i/(n-1))),angle=2*Math.PI*bin*i/n;real+=value*Math.cos(angle);imag-=value*Math.sin(angle);}const energy=real*real+imag*imag,frequency=bin*rate/n;energySum+=energy;weighted+=energy*frequency;if(frequency>1500)high+=energy;}
 }
 return {rms,peak:maximum,spectralCentroidHz:weighted/energySum,highBandFraction:high/energySum,onsetFlux:flux/(data.length/160)/rms};
}
await check('new scores have different audible PCM, instrument families, spectra and transient patterns',()=>{
 const expectedKinds={
  'holiday-bells':['bell','keys','shaker'],
  'cinematic-rise':['pad','swell'],
  'botanical-lofi':['keys','kick','snare'],
  'playful-plucks':['pluck','shaker'],
  'bold-beat':['kick','bass','snare'],
 };
 for(const mode of newModes){
  const p=structuredClone(sample);p.style.soundtrack=mode;p.scenes=p.scenes.slice(0,3).map(s=>({...s,duration:4}));
  const data=synthesizeSoundtrack(p,rate),again=synthesizeSoundtrack(p,rate),notes=scoreNotes(p);
  assert.deepEqual(data,again);assert.equal(data.length,12*rate);assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));assert.equal(data[0],0);assert.equal(data.at(-1),0);
  const feature=measure(data);assert.ok(feature.rms>.008&&feature.rms<.35,`${mode} audible bounded RMS ${feature.rms}`);
  for(const kind of expectedKinds[mode])assert.ok(notes.some(n=>n.kind===kind),`${mode} needs ${kind}`);
  if(mode==='cinematic-rise')assert.ok(!notes.some(n=>['kick','snare','shaker'].includes(n.kind)));
  profileAudio.set(mode,data);metrics.push({mode,bpm:soundtrackProfile(mode).bpm,pcmSha256:createHash('sha256').update(Buffer.from(data.buffer)).digest('hex'),...feature});
 }
 assert.equal(new Set(metrics.map(m=>m.pcmSha256)).size,5);
 const byId=Object.fromEntries(metrics.map(row=>[row.mode,row]));
 assert.ok(byId['holiday-bells'].spectralCentroidHz>byId['cinematic-rise'].spectralCentroidHz*2,'bells have a substantially brighter spectrum than pads');
 assert.ok(byId['bold-beat'].onsetFlux>byId['cinematic-rise'].onsetFlux*2,`drums have stronger transients than the cinematic bed: ${JSON.stringify(metrics)}`);
 for(let a=0;a<newModes.length;a++)for(let b=a+1;b<newModes.length;b++){
  const x=profileAudio.get(newModes[a]),y=profileAudio.get(newModes[b]);let xx=0,yy=0,xy=0;for(let i=0;i<x.length;i++){xx+=x[i]*x[i];yy+=y[i]*y[i];xy+=x[i]*y[i];}
  assert.ok(Math.abs(xy/Math.sqrt(xx*yy))<.65,`${newModes[a]} and ${newModes[b]} must not be gain-adjusted copies`);
 }
});
await check('new music follows musical acts and does not add the same chime on every shot',()=>{
 for(const mode of newModes){
  const p=structuredClone(sample);p.style.soundtrack=mode;
  p.scenes=[{...p.scenes[0],duration:10,design:{layout:'poster',animation:'fade',transition:'cut',role:'proof'}}];
  const one=scoreNotes(p);p.scenes=[...Array(5)].map((_,i)=>({...p.scenes[0],id:`proof-${i}`,duration:2}));assert.deepEqual(scoreNotes(p),one);
  if(mode!=='botanical-lofi'){p.scenes[2].design={...p.scenes[2].design,role:'reveal'};assert.notDeepEqual(scoreNotes(p),one);}
 }
});
await check('every new soundtrack mode survives portable import and validates for export',()=>{
 for(const mode of newModes){const p=structuredClone(sample);p.style.soundtrack=mode;assert.deepEqual(parseProject(p),p);assert.deepEqual(validateProject(p).errors,[]);}
});
// Data-only fixture: no images or private projects; consumed by native parity tests.
const parityProject={style:{soundtrack:'none'},scenes:[{duration:1.125,design:{role:'hook'}},{duration:1.875,design:{role:'reveal'}},{duration:2,design:{role:'cta'}}]};
const parity=[];
for(const mode of SOUNDTRACK_PROFILES.map(p=>p.id)){const p=structuredClone(parityProject);p.style.soundtrack=mode;const data=synthesizeSoundtrack(p,8000);parity.push({mode,bpm:soundtrackProfile(mode).bpm,notes:scoreNotes(p),pcmFloat32Base64:Buffer.from(data.buffer).toString('base64')});}
await fs.writeFile('.qa/soundtrack-profile-contract.json',JSON.stringify({project:parityProject,rate:8000,profiles:parity}));
await fs.writeFile('.qa/soundtrack-tests.json',JSON.stringify({passed:cases.length,total:cases.length,cases,metrics},null,2));
console.log(`${cases.length}/${cases.length} soundtrack and creator contract checks passed`);
