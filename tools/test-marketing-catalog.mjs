import {build} from 'esbuild';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/campaignPlanner.ts'],outfile:'.qa/catalog-planner.mjs',bundle:true,platform:'node',format:'esm'});
await build({entryPoints:['src/lib/marketingCatalog.ts'],outfile:'.qa/catalog-data.mjs',bundle:true,platform:'node',format:'esm'});
const {buildCampaignDirections}=await import(pathToFileURL(path.resolve('.qa/catalog-planner.mjs')));
const {MARKETING_CATEGORIES,MARKETING_INTENTS,marketingStarter,isMarketingCategory,isMarketingIntent}=await import(pathToFileURL(path.resolve('.qa/catalog-data.mjs')));
const checks=[];const check=(name,fn)=>{fn();checks.push({name,passed:true});};
const pair=(n)=>`zh: 第${n}項已確認資料\nvi: Chi tiết ${n} đã được xác nhận.\nen: Confirmed detail ${n}.`;
function fixture(){return {schemaVersion:2,id:'catalog-test',title:'Catalog',brand:'Source brand',product:'Source product',price:120,brief:{audience:'People',goal:'Explain',tone:'Clear',language:'en',duration:24,aspect:'9:16'},marketing:{category:'technology',intent:'product-introduction',idea:'A detail that fits your day.',message:'Start with what matters to you.',audienceTension:'Many features. Which ones fit?',action:'See the confirmed details.'},facts:[...['Feature','Material','Inclusions','Use case','Process step','Process step','Comparison','Price','Testimonial','Launch','Event','Sustainability'].map((label,n)=>({id:'F'+n,label,value:label==='Price'?'NT$120':pair(n),source:'Provided source; asset:A'+(n%4),approved:true}))],wiki:[],assets:[0,1,2,3].map(n=>({id:'A'+n,name:'Original '+n,src:'data:image/png;base64,photo-'+n,origin:'Provided',role:['hero','alternative','process','process'][n]})),scenes:[],activeStrategyId:'source',style:{theme:'noir',characterInVideo:false}};}
const grammar=d=>d.project.scenes.map(s=>s.design.role+':'+s.design.layout).join('|');
check('catalog has 24 named industry categories and 25 independently selectable jobs including custom',()=>{
 assert.equal(MARKETING_CATEGORIES.length,24);assert.equal(MARKETING_INTENTS.length,25);assert.equal(new Set(MARKETING_CATEGORIES.map(c=>c.id)).size,24);assert.equal(new Set(MARKETING_INTENTS.map(c=>c.id)).size,25);
 for(const c of [...MARKETING_CATEGORIES,...MARKETING_INTENTS])assert.ok(c.zh&&c.en&&c.descriptionZh&&c.descriptionEn);
 assert.ok(!isMarketingCategory('guessed-from-photo'));assert.ok(!isMarketingIntent('auto-win-sales'));
});
check('all categories and intents produce three finite editable proposals and intent-specific evidence gates',()=>{
 for(const category of MARKETING_CATEGORIES)for(const intent of MARKETING_INTENTS){
  const p=fixture();p.marketing.category=category.id;p.marketing.intent=intent.id;p.marketing.occasion='A spring occasion';p.marketing.customDirection='A clear custom invitation.';
  const before=structuredClone(p);const rows=buildCampaignDirections(p);assert.equal(rows.length,3);assert.deepEqual(p,before);
  for(const r of rows){assert.ok(r.project.scenes.every(s=>s.duration>=1&&s.duration<=20&&s.captions.en));assert.equal(r.project.scenes.reduce((n,s)=>n+Math.round(s.duration*24),0),576);assert.equal(r.project.marketing.intent,intent.id);}
 }
});
check('goals change the actual editorial grammar, not merely a displayed title',()=>{
 const shapes=new Set(),hooks=new Set();
 for(const intent of MARKETING_INTENTS){const p=fixture();p.marketing.intent=intent.id;p.marketing.occasion='Spring';p.marketing.customDirection='Our own point of view.';const rows=buildCampaignDirections(p);shapes.add(grammar(rows[0]));hooks.add(rows[0].project.scenes[0].captions.en);assert.equal(new Set(rows.map(grammar)).size,3);assert.equal(new Set(rows.map(d=>d.project.scenes[0].captions.en)).size,3,intent.id);}
 assert.ok(shapes.size>=12,`Only ${shapes.size} actual grammars`);assert.ok(hooks.size>=12,`Only ${hooks.size} openings`);
});
check('short and long intent films keep exact frames and never erase required process steps',()=>{
 for(const intent of MARKETING_INTENTS)for(const duration of [5,5.37,8,60,120]){
  const p=fixture();p.marketing.intent=intent.id;p.marketing.occasion='Spring';p.marketing.customDirection='Our own point of view.';p.brief.duration=duration;
  for(const r of buildCampaignDirections(p)){assert.equal(r.project.scenes.reduce((n,s)=>n+Math.round(s.duration*24),0),Math.round(duration*24));assert.ok(r.project.scenes.length<=12);if(intent.requiredEvidence.includes('process'))assert.equal(r.project.scenes.filter(s=>s.design.role==='process').length,2);}
 }
});
check('English is authored English and neither Vietnamese nor a raw source prefix',()=>{
 const p=fixture();const rows=buildCampaignDirections(p);assert.ok(rows.every(r=>r.ready));for(const r of rows){const text=r.project.scenes.map(s=>s.captions.en).join(' ');assert.doesNotMatch(text,/Dữ kiện gốc|Một|Để|đã/);assert.ok(text.includes(p.marketing.idea));}
});
check('French and custom tracks stay empty until manually translated rather than relabelling English',()=>{
 for(const lang of ['fr','es','de','pt','id','custom']){const p=fixture();p.brief.language=lang;if(lang==='custom')p.brief.customLanguage='ja';const rows=buildCampaignDirections(p);for(const r of rows){assert.ok(!r.ready&&r.missing.some(m=>m.code==='manual-translation'));assert.ok(r.project.scenes.every(s=>s.captions[lang==='custom'?'ja':lang]===''));assert.ok(r.project.scenes.every(s=>s.captions.en));}}
});
check('process, comparison, offer, review, launch, event and sustainability require their real evidence',()=>{
 for(const [intent,labels]of [['how-to',/process/i],['comparison',/comparison/i],['offer',/price/i],['review',/testimonial/i],['new-arrival',/launch/i],['event',/event/i],['sustainability',/sustainability/i]]){
  const p=fixture();p.marketing.intent=intent;p.facts=p.facts.filter(f=>!labels.test(f.label));assert.ok(buildCampaignDirections(p).every(r=>!r.ready&&r.missing.some(m=>m.code.startsWith('intent-'))),intent);
 }
 const p=fixture();p.marketing.intent='how-to';p.assets.forEach(a=>delete a.role);assert.ok(buildCampaignDirections(p).every(r=>r.missing.some(m=>m.code==='intent-process-photos')));
});
check('process and comparison scenes use the corresponding tagged originals and exact supplied records',()=>{
 const p=fixture();p.marketing.intent='comparison';for(const r of buildCampaignDirections(p))for(const s of r.project.scenes.filter(s=>s.design.layout==='comparison')){assert.equal(s.assetId,'A2');assert.equal(s.design.secondaryAssetId,'A1');assert.ok(s.sourceIds.includes('F6'));}
 p.marketing.intent='how-to';for(const r of buildCampaignDirections(p)){const steps=r.project.scenes.filter(s=>s.design.role==='process');assert.ok(steps.some(s=>s.sourceIds.includes('F4'))&&steps.some(s=>s.sourceIds.includes('F5')));}
});
check('explicit starter creation is source-safe, language-specific and never mutates a project',()=>{
 const p=fixture(),before=structuredClone(p);for(const lang of ['en','zh','vi','both']){const b=marketingStarter(p,'jewelry','gifting',lang);assert.equal(b.category,'jewelry');assert.equal(b.intent,'gifting');assert.ok(b.idea.includes(p.product));assert.doesNotMatch(JSON.stringify(b),/free shipping|免費|giảm giá|NT\$/i);if(lang==='both')assert.match(b.idea,/zh:.*\nvi:/);}
 assert.deepEqual(p,before);
});
await fs.writeFile('.qa/marketing-catalog-tests.json',JSON.stringify({passed:checks.length,total:checks.length,cases:checks},null,2));console.log(`${checks.length}/${checks.length} marketing catalog matrix checks passed`);
