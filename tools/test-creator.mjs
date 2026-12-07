import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

await fs.mkdir('.qa',{recursive:true});
for(const name of ['creator','engine','video'])await build({entryPoints:[`src/lib/${name}.ts`],outfile:`.qa/creator-${name}.mjs`,bundle:true,platform:'node',format:'esm'});
const load=name=>import(pathToFileURL(path.resolve(`.qa/creator-${name}.mjs`)));
const {CREATOR_FORMATS,buildCreatorConcepts,chooseCreatorHook,creatorPublishText}=await load('creator');
const {starterProject}=await load('engine');
const {validateProject}=await load('video');
const project=starterProject();
const options={objective:'awareness',platform:'reels'};
const get=(items,id)=>{const value=items.find(row=>row.id===id);assert.ok(value,id);return value;};
const cases=[];
function check(name,fn){fn();cases.push({name,passed:true});}
const withEvidence=()=>{
 const p=structuredClone(project);
 p.assets=p.assets.map((asset,index)=>({...asset,role:['hero','detail','context','process','before'][index]}));
 p.assets.push({...p.assets[0],id:'AFTER',role:'after',name:'Original after image'},{...p.assets[1],id:'ALT',role:'alternative',name:'Alternative original'},{...p.assets[2],id:'PROCESS2',role:'process',name:'Second process original'});
 p.facts.push({id:'P1',label:'操作步驟 1',value:'把商品放在乾淨桌面。',source:'Approved production instructions',approved:true},{id:'P2',label:'操作步驟 2',value:'依照包裝標示確認商品名稱。',source:'Approved production instructions',approved:true},{id:'C1',label:'前後對照與比較說明',value:'前圖與後圖使用不同的背景布。',source:'The creator documented both original setups',approved:true});
 return p;
};
check('twelve formats contain different shot structures, layouts and opening questions',()=>{
 assert.equal(CREATOR_FORMATS.length,12);assert.equal(new Set(CREATOR_FORMATS.map(row=>row.id)).size,12);
 const concepts=buildCreatorConcepts(withEvidence(),options);
 assert.equal(new Set(concepts.map(row=>row.project.scenes.map(scene=>`${scene.design.role}/${scene.design.layout}/${scene.design.animation}`).join('|'))).size,12);
 assert.equal(new Set(concepts.map(row=>row.hookOptions[0].zh)).size,12);
 assert.ok(concepts.every(row=>row.hookOptions.length===3));
});
check('the three comparison cuts open with different visual grammars and actual image pairing',()=>{
 const concepts=buildCreatorConcepts(project,options),ids=['question-reveal','photo-remix','price-first'];
 const openings=ids.map(id=>get(concepts,id).project.scenes[0]);
 assert.deepEqual(openings.map(scene=>scene.design.layout),['quote','split','poster']);
 assert.equal(new Set(openings.map(scene=>scene.lineZh)).size,3);
 const remix=openings[1],primary=project.assets.find(asset=>asset.id===remix.assetId),secondary=project.assets.find(asset=>asset.id===remix.design.secondaryAssetId);
 assert.ok(primary&&secondary);assert.notEqual(primary.id,secondary.id);assert.notEqual(primary.src,secondary.src);
 const duplicate=structuredClone(project);duplicate.assets=[{...project.assets[0],id:'U1',src:'data:image/png;base64,AA=='},{...project.assets[0],id:'U2',src:'data:image/png;base64,AA=='}];
 const same=get(buildCreatorConcepts(duplicate,options),'photo-remix').project.scenes[0];assert.equal(same.design.secondaryAssetId,undefined,'Duplicate original bytes must not be presented as two different photos');
});
check('generation preserves the complete input project and is deterministic',()=>{
 const before=structuredClone(project);const a=buildCreatorConcepts(project,options),b=buildCreatorConcepts(project,options);assert.deepEqual(project,before);assert.deepEqual(a,b);
 for(const concept of a){assert.equal(concept.project.id,project.id);assert.deepEqual(concept.project.facts,project.facts);assert.deepEqual(concept.project.wiki,project.wiki);assert.deepEqual(concept.project.assets,project.assets);assert.equal(concept.engine,'local-creator-planner');}
});
check('each concept and scene owns independent mutable source references',()=>{
 const concepts=buildCreatorConcepts(project,options),before=structuredClone(concepts[1]);const nextScene=[...concepts[0].project.scenes[1].sourceIds];concepts[0].project.scenes[0].sourceIds.push('TEMPORARY');concepts[0].project.assets[0].name='Changed only in one draft';assert.deepEqual(concepts[1],before);assert.notEqual(project.assets[0].name,concepts[0].project.assets[0].name);assert.deepEqual(concepts[0].project.scenes[1].sourceIds,nextScene);assert.ok(!project.scenes.some(row=>row.sourceIds.includes('TEMPORARY')));
});
check('short, fractional and maximum durations remain exact 24fps timelines',()=>{
 for(const seconds of [5,5.37,10,20,60,120]){const p=withEvidence();p.brief.duration=seconds;for(const concept of buildCreatorConcepts(p,options)){
 const scenes=concept.project.scenes;assert.equal(scenes.reduce((sum,scene)=>sum+Math.round(scene.duration*24),0),Math.round(seconds*24));
 assert.ok(scenes.every(scene=>scene.duration>=1&&scene.duration<=20&&Math.abs(scene.duration*24-Math.round(scene.duration*24))<1e-7));
 assert.equal(new Set(scenes.map(scene=>scene.id)).size,scenes.length);assert.equal(concept.storyboard.length,scenes.length);assert.ok(scenes.length<=12);
 }}
});
check('different formats have different pacing rather than equal-length recolours',()=>{
 const concepts=buildCreatorConcepts(withEvidence(),options);assert.ok(new Set(concepts.map(row=>row.project.scenes.map(scene=>scene.duration).join(','))).size>=10);
 assert.ok(get(concepts,'photo-remix').project.scenes[0].duration<get(concepts,'detail-study').project.scenes[0].duration);
});
check('closing actions match format intent instead of repeating one objective slogan',()=>{
 const concepts=buildCreatorConcepts(withEvidence(),options),closing=id=>get(concepts,id).project.scenes.at(-1).lineZh;
 assert.equal(new Set(concepts.map(row=>row.project.scenes.at(-1).lineZh)).size,12);
 assert.ok(closing('question-reveal').endsWith('？'),'Question/reveal invites an observed-detail response');
 assert.ok(closing('detail-study').includes('收藏'),'Detail study invites saving and inspecting the details');
 assert.ok(closing('price-first').includes('售價'),'Price-first asks the viewer to retain factual price information');
 assert.ok(closing('hands-on-guide').includes('步驟'),'The practical guide retains the steps for later use');
 assert.ok(get(concepts,'hands-on-guide').project.scenes.at(-1).sourceIds.includes('P1'));assert.ok(get(concepts,'hands-on-guide').project.scenes.at(-1).sourceIds.includes('P2'));
 assert.ok(get(concepts,'before-after').project.scenes.at(-1).sourceIds.includes('C1'));
 const action=buildCreatorConcepts(withEvidence(),{objective:'action',platform:'reels'});
 assert.notEqual(get(action,'question-reveal').project.scenes.at(-1).lineZh,closing('question-reveal'));
 assert.ok(get(action,'hands-on-guide').project.scenes.at(-1).lineZh.includes('核對'));
 assert.deepEqual(get(action,'detail-study').project.facts,get(concepts,'detail-study').project.facts);
});
check('standard sample yields ready proposals whose sources pass the export validator',()=>{
 const concepts=buildCreatorConcepts(project,options);const ready=concepts.filter(row=>row.ready);assert.ok(ready.length>=7);
 for(const concept of ready)assert.deepEqual(validateProject(concept.project).errors,[],concept.id);
});
check('sensitive formats stay unready until specific originals and evidence are supplied',()=>{
 const concepts=buildCreatorConcepts(project,options);
 for(const id of['before-after','side-by-side','hands-on-guide']){const concept=get(concepts,id);assert.equal(concept.ready,false);assert.ok(concept.missing.length>=2);assert.throws(()=>creatorPublishText(concept));}
 const p=withEvidence();const complete=buildCreatorConcepts(p,options);for(const id of['before-after','side-by-side','hands-on-guide'])assert.equal(get(complete,id).ready,true,id);
});
check('all fully evidenced concepts remain valid exports without changing their cited originals',()=>{
 const p=withEvidence(),concepts=buildCreatorConcepts(p,options);assert.equal(concepts.filter(row=>row.ready).length,12);for(const concept of concepts)assert.deepEqual(validateProject(concept.project).errors,[],concept.id);
});
check('role tags alone cannot make a before/after or comparison claim ready',()=>{
 const p=withEvidence();p.facts=p.facts.filter(row=>row.id!=='C1');for(const id of['before-after','side-by-side']){const concept=get(buildCreatorConcepts(p,options),id);assert.equal(concept.ready,false);assert.ok(concept.missing.some(row=>row.role==='comparison-fact'));}
});
check('duplicate photo bytes cannot stand in for separate comparison originals or two process shots',()=>{
 const p=withEvidence();p.assets.find(row=>row.role==='after').src=p.assets.find(row=>row.role==='before').src;
 p.assets.find(row=>row.role==='alternative').src=p.assets.find(row=>row.role==='hero').src;
 p.assets.find(row=>row.id==='PROCESS2').src=p.assets.find(row=>row.role==='process').src;
 const concepts=buildCreatorConcepts(p,options);for(const id of['before-after','side-by-side','hands-on-guide'])assert.equal(get(concepts,id).ready,false,id);
});
check('a two-step guide rejects duplicate step text and uses only tagged process photos',()=>{
 const p=withEvidence();p.facts.find(row=>row.id==='P2').value=p.facts.find(row=>row.id==='P1').value;assert.equal(get(buildCreatorConcepts(p,options),'hands-on-guide').ready,false);
 const complete=withEvidence(),concept=get(buildCreatorConcepts(complete,options),'hands-on-guide');const processIds=new Set(complete.assets.filter(asset=>asset.role==='process').map(asset=>asset.id));
 assert.ok(concept.project.scenes.filter(scene=>scene.design.role==='process').every(scene=>processIds.has(scene.assetId)));
});
check('before/after uses two actual tagged originals in its comparison frame',()=>{
 const p=withEvidence(),concept=get(buildCreatorConcepts(p,options),'before-after');const scene=concept.project.scenes.find(row=>row.design.layout==='comparison');
 assert.equal(p.assets.find(asset=>asset.id===scene.assetId).role,'before');assert.equal(p.assets.find(asset=>asset.id===scene.design.secondaryAssetId).role,'after');assert.notEqual(scene.assetId,scene.design.secondaryAssetId);
 assert.ok(scene.sourceIds.includes('C1'));assert.ok(scene.lineZh.includes('不同的背景布'));assert.ok(!scene.lineZh.includes('改善'));
});
check('custom photos replace demo candidates and a one-photo film remains honest',()=>{
 const p=withEvidence();p.assets.push({id:'UPLOAD',name:'Own photograph',src:'data:image/png;base64,AA==',origin:'Test original',role:'hero'});
 const concepts=buildCreatorConcepts(p,options);for(const concept of concepts)assert.ok(concept.project.scenes.every(scene=>scene.assetId==='UPLOAD'));
 const single=get(concepts,'one-photo-story');assert.equal(new Set(single.project.scenes.map(scene=>scene.assetId)).size,1);assert.ok(single.storyboard[0].shootEn.includes('reuses'));
});
check('missing photos produce a shot plan rather than an export-ready fake',()=>{
 const p=structuredClone(project);p.assets=[];p.scenes=[];for(const concept of buildCreatorConcepts(p,options)){assert.equal(concept.ready,false);assert.ok(concept.missing.some(row=>row.role==='photo'));assert.ok(concept.project.scenes.every(scene=>scene.assetId===''));assert.ok(concept.storyboard.every(row=>row.shootZh&&row.shootEn));}
});
check('unapproved or unsourced facts never make price and tutorial concepts ready',()=>{
 const p=withEvidence();p.facts=p.facts.map(row=>({...row,approved:false}));for(const concept of buildCreatorConcepts(p,options)){assert.equal(concept.ready,false);assert.ok(!concept.project.scenes.some(scene=>/NT\$60/.test(scene.lineZh)));assert.ok(concept.project.scenes.every(scene=>!scene.sourceIds.some(id=>p.facts.find(row=>row.id===id)?.approved===false)));}
});
check('a conflicting amount inside a provided feature is flagged before application',()=>{
 const p=structuredClone(project);p.facts.find(row=>row.id==='F04').value='商品資訊卡標示 NT$90';const concept=get(buildCreatorConcepts(p,options),'bold-hook');assert.equal(concept.ready,false);assert.ok(concept.missing.some(row=>row.role==='price-consistency'));assert.throws(()=>creatorPublishText(concept));
});
check('a non-drink product keeps exact supplied facts without inventing translations or lime copy',()=>{
 const p=withEvidence();p.brand='紙上工房';p.product='方格筆記本';p.price=320;p.facts=[{id:'B',label:'品牌名稱',value:p.brand,source:'Creator supplied',approved:true},{id:'N',label:'商品名稱',value:p.product,source:'Creator supplied',approved:true},{id:'P',label:'售價',value:'NT$320',source:'Confirmed product card',approved:true},{id:'F',label:'商品特色',value:'霧面深藍封面，內頁為方格。',source:'Confirmed product card',approved:true}];
 const concepts=buildCreatorConcepts(p,{objective:'consideration',platform:'feed'});
 for(const concept of concepts){const copy=concept.project.scenes.map(row=>row.lineZh+' '+row.lineVi).join(' ');assert.ok(!/青檸|氣泡|chanh|bọt khí/.test(copy));if(concept.ready)assert.deepEqual(validateProject(concept.project).errors,[],concept.id);}
 const featureScene=get(concepts,'bold-hook').project.scenes.find(row=>row.lineZh===p.facts[3].value);assert.ok(featureScene);assert.equal(featureScene.lineVi,`Dữ kiện gốc: ${p.facts[3].value}`);assert.ok(featureScene.sourceIds.includes('F'));
});
check('hook changes preserve all other authored scenes, sources and project data',()=>{
 const base=get(buildCreatorConcepts(project,options),'question-reveal'),before=structuredClone(base);
 const changed=chooseCreatorHook(base,base.hookOptions[2].id);assert.deepEqual(base,before);assert.equal(changed.project.scenes[0].lineZh,base.hookOptions[2].zh);assert.equal(changed.project.scenes[0].lineVi,base.hookOptions[2].vi);
 assert.deepEqual(changed.project.scenes.slice(1),base.project.scenes.slice(1));assert.deepEqual(changed.project.scenes[0].sourceIds,base.project.scenes[0].sourceIds);assert.deepEqual(changed.project.assets,base.project.assets);assert.deepEqual(changed.project.facts,base.project.facts);assert.deepEqual(changed.project.style,base.project.style);assert.equal(changed.project.creator.hookId,base.hookOptions[2].id);assert.throws(()=>chooseCreatorHook(base,'foreign-hook'));
});
check('all price-first hooks keep the approved price and its cited fact',()=>{
 const base=get(buildCreatorConcepts(project,{objective:'action',platform:'shorts'}),'price-first');for(const hook of base.hookOptions){const changed=chooseCreatorHook(base,hook.id);assert.ok(changed.project.scenes[0].lineZh.includes('NT$60'));assert.ok(changed.project.scenes[0].sourceIds.includes('F03'));assert.deepEqual(validateProject(changed.project).errors,[]);}
});
check('platform choice changes the staged aspect but never the input brief',()=>{
 const before=structuredClone(project.brief);for(const platform of['reels','shorts','feed'])for(const concept of buildCreatorConcepts(project,{objective:'action',platform})){assert.equal(concept.project.brief.aspect,platform==='feed'?'1:1':'9:16');assert.equal(concept.project.creator.platform,platform);assert.equal(concept.project.creator.objective,'action');}assert.deepEqual(project.brief,before);
});
check('publish draft includes only authored captions and approved source references',()=>{
 const concept=get(buildCreatorConcepts(project,options),'bold-hook');const text=creatorPublishText(concept);assert.ok(text.includes(concept.project.scenes[0].lineZh));assert.ok(text.includes('[F04]'));assert.ok(!text.includes('五星好評'));assert.ok(!text.includes('爆款'));assert.ok(!text.includes('guaranteed'));assert.ok(text.includes('not published'));
});
check('invalid creator inputs fail without mutating or silently repairing the project',()=>{
 assert.throws(()=>buildCreatorConcepts(project,{objective:'viral',platform:'feed'}));assert.throws(()=>buildCreatorConcepts(project,{objective:'action',platform:'television'}));for(const duration of[0,4.9,121,NaN,Infinity]){const p=structuredClone(project);p.brief.duration=duration;assert.throws(()=>buildCreatorConcepts(p,options));}
});
await fs.writeFile('.qa/creator-tests.json',JSON.stringify({suite:'Creator content structures, evidence gates, photo roles and exact draft timing',passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} creator checks passed`);
