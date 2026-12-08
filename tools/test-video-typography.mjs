import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/videoTypography.ts'],outfile:'.qa/video-typography.mjs',bundle:true,platform:'node',format:'esm'});
const {VIDEO_TYPOGRAPHY,typographyStyle,unsupportedVideoGlyphs,prepareVideoFonts,trackedTextWidth}=await import(pathToFileURL(path.resolve('.qa/video-typography.mjs')));
const project={style:{theme:'atelier',characterInVideo:false},brand:'Studio',brief:{language:'en'},scenes:[{lineZh:'讓靈感成為故事。',lineVi:'Một câu chuyện đáng nhớ.',captions:{en:'A story worth remembering.'}}]};
const checks=[],fixtures=[];const check=(name,fn)=>{fn();checks.push({name,passed:true});};
check('five profiles use genuinely different type hierarchy with full Chinese, English and Vietnamese glyphs',()=>{
 assert.equal(VIDEO_TYPOGRAPHY.length,5);
 for(const profile of VIDEO_TYPOGRAPHY)for(const [language,text]of[['en','A story worth remembering.'],['vi','Một dấu ấn riêng. Hẹn một bữa, giữ một mùa.'],['zh','讓每一個字，成為品牌的一部分。']]){
  const p={...project,style:{...project.style,typography:profile.id},brief:{language},scenes:[{lineZh:text,lineVi:text,captions:{en:text}}]};
  assert.deepEqual(unsupportedVideoGlyphs(p),[]);
  for(const role of ['headline','support','brand'])fixtures.push({profile:profile.id,content:text,role,result:typographyStyle(p,text,role)});
 }
 const signatures=VIDEO_TYPOGRAPHY.map(profile=>JSON.stringify(typographyStyle({...project,style:{...project.style,typography:profile.id}},'A brand film.')));
 assert.equal(new Set(signatures).size,5);
});
check('old projects retain the previous type treatment and authored case stays untouched',()=>{
 assert.equal(typographyStyle(project,'Text'),undefined);assert.deepEqual(unsupportedVideoGlyphs(project),[]);
 for(const row of fixtures)assert.equal(row.result.uppercase,false);
 assert.equal(trackedTextWidth('AV',text=>text==='AV'?18:10,1),19);
});
check('missing character coverage is disclosed rather than silently exporting tofu',()=>{
 const p=structuredClone(project);p.style.typography='brand-serif';p.scenes[0].captions.en='An unsupported character 🦄';assert.deepEqual(unsupportedVideoGlyphs(p),['🦄']);
});
const previous=globalThis.document;
try{
 const loads=[];globalThis.document={fonts:{load:async(font,sample)=>{loads.push({font,sample});return [{}]},check:()=>true}};
 const p=structuredClone(project);p.style.typography='brand-serif';await prepareVideoFonts(p);
 assert.ok(loads.length>0&&loads.every(row=>!row.sample.includes('靈感')));assert.ok(loads.some(row=>row.font.includes('Clip Cormorant')));checks.push({name:'only selected-language font faces are loaded and measured before browser output',passed:true});
 globalThis.document={fonts:{load:async()=>[],check:()=>false}};const q=structuredClone(p);q.scenes[0].captions.en='A unique font-load failure fixture';await assert.rejects(()=>prepareVideoFonts(q),/could not be loaded/);checks.push({name:'font loading failure blocks output instead of falling back silently',passed:true});
}finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
await fs.writeFile('.qa/typography-style-fixtures.json',JSON.stringify({fixtures},null,2));
await fs.writeFile('.qa/video-typography-tests.json',JSON.stringify({passed:checks.length,total:checks.length,cases:checks,scope:'Style contract, actual font character maps and controlled font-loader boundary; native real-font pixels are tested separately.'},null,2));
console.log(`${checks.length}/${checks.length} video typography checks passed`);
