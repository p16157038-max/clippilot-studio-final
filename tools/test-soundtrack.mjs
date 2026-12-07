import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
for(const name of ['soundtrack','storage','video','engine'])await build({entryPoints:[`src/lib/${name}.ts`],outfile:`.qa/sound-${name}.mjs`,bundle:true,format:'esm',platform:'node'});
const load=name=>import(pathToFileURL(path.resolve(`.qa/sound-${name}.mjs`)));
const {synthesizeSoundtrack,soundtrackWav,scoreNotes}=await load('soundtrack');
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
await fs.writeFile('.qa/soundtrack-tests.json',JSON.stringify({passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} soundtrack and creator contract checks passed`);
