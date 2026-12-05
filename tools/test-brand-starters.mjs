import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
await fs.mkdir('.qa', { recursive: true });
await build({entryPoints:['src/lib/brandStarters.ts'],outfile:'.qa/brand-starters.mjs',bundle:true,platform:'node',format:'esm'});
const {parseBrandStarters,brandStarterFromProject,brandStarterDraft,upsertBrandStarter}=await import(pathToFileURL(path.resolve('.qa/brand-starters.mjs')));
const cases=[]; const check=(name,fn)=>{fn();cases.push({name,passed:true});};
const starter={id:'one',brand:'Atelier',tone:'Quiet and precise',audience:'Local shoppers',theme:'sage',updatedAt:'2026-12-06'};
check('brand reuse cannot carry product prices photos facts or scene claims into a new draft',()=>{
 const poisoned={...starter,product:'Old drink',price:999,facts:[{value:'sale'}],assets:[{src:'secret'}],scenes:[{lineZh:'50% off'}]};
 const draft=brandStarterDraft(poisoned);
 assert.deepEqual(draft,{brand:'Atelier',product:'',price:0,tone:starter.tone,audience:starter.audience});
 assert.deepEqual(Object.keys(parseBrandStarters([poisoned])[0]).sort(),Object.keys(starter).sort());
});
check('creating a brand starter does not mutate the project or copy its product payload',()=>{
 const project={brand:'Atelier',brief:{tone:'Precise',audience:'Visitors'},style:{theme:'noir'},price:120,assets:[{}],facts:[{}]};
 const before=JSON.stringify(project); const result=brandStarterFromProject(project,'safe','now');
 assert.equal(JSON.stringify(project),before);assert.equal(result.brand,'Atelier');assert.equal(result.price,undefined);
});
check('a later save replaces a same-brand starter without changing unrelated brands',()=>{
 const existing=[starter,{...starter,id:'two',brand:'Other'}];
 const result=upsertBrandStarter(existing,{...starter,id:'new',brand:'atelier',tone:'New tone'});
 assert.equal(result.length,2);assert.equal(result[0].tone,'New tone');assert.equal(result[1].brand,'Other');assert.equal(existing[0].tone,starter.tone);
});
check('saved identity accepts only bounded fields and known visual themes',()=>{
 const result=parseBrandStarters([{...starter,brand:' '+ 'A'.repeat(80)+' ',tone:'x'.repeat(400),theme:'arbitrary'}])[0];
 assert.equal(result.brand.length,50);assert.equal(result.tone.length,200);assert.equal(result.theme,'noir');
});
check('malformed storage and duplicate ids do not break the new-project flow',()=>{
 assert.deepEqual(parseBrandStarters(null),[]);assert.deepEqual(parseBrandStarters({}),[]);
 assert.equal(parseBrandStarters([null,{},starter,{...starter,brand:'Duplicate id'}]).length,1);
});
check('a full shelf keeps the newest eight distinct brand starters',()=>{
 const existing=Array.from({length:8},(_,i)=>({...starter,id:String(i),brand:'Brand '+i}));
 const result=upsertBrandStarter(existing,{...starter,id:'new',brand:'Newest'});
 assert.equal(result.length,8);assert.equal(result[0].brand,'Newest');assert.equal(result.at(-1).brand,'Brand 6');
});
check('empty identity cannot be stored or opened as a reusable brand',()=>{
 assert.throws(()=>upsertBrandStarter([],{...starter,brand:' '}));
 assert.throws(()=>brandStarterDraft({...starter,id:''}));
});
const result={suite:'Reusable brand identity with product isolation',passed:cases.length,total:cases.length,cases,scope:'Pure data and isolation checks; browser storage and setup UI verified separately'};
await fs.mkdir('docs/evidence',{recursive:true});await fs.writeFile('docs/evidence/brand-starters-tests.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
