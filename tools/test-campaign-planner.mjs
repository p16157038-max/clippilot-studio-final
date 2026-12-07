import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/campaignPlanner.ts'],outfile:'.qa/campaign-planner.mjs',bundle:true,platform:'node',format:'esm'});
const {buildCampaignDirections}=await import(pathToFileURL(path.resolve('.qa/campaign-planner.mjs')));
const pair=(zh,vi)=>`zh: ${zh}\nvi: ${vi}`;
const project=(category='food')=>({
 schemaVersion:2,id:`planner-${category}`,title:'Authored campaign',brand:'Reference collection',product:'Provided product',price:0,
 brief:{audience:'Busy people who want to reconnect',goal:'Send a real invitation',tone:'Warm and specific',language:'vi',duration:20,aspect:'9:16'},
 marketing:{category,idea:category==='food'?'Một lời hẹn, cho mùa Giáng sinh.':'Một góc nhỏ, mang nét riêng của bạn.',message:'Dành điều bạn thích cho người bạn nghĩ đến.',audienceTension:'Bận cả ngày. Vẫn muốn một khoảnh khắc cho nhau.',action:'Gửi lời hẹn cho người bạn muốn gặp.'},
 facts:[0,1,2,3].map(i=>({id:`F${i}`,label:'Approved visual feature',value:pair(`第${i+1}張照片的已確認細節`,['Tầng bánh trong khung hình đỏ.','Dây đèn trên nền xanh.','Biểu tượng kẹo ngọt.','Các chi tiết trang trí khác nhau.'][i]),source:`Photo record: asset:A${i}`,approved:true})),wiki:[],
 assets:[0,1,2,3].map(i=>({id:`A${i}`,name:`Original ${i}`,src:`data:image/png;base64,original-${i}`,origin:`Original ${i}`,role:['context','hero','alternative','detail'][i]})),
 scenes:[],activeStrategyId:'authored',style:{theme:'noir',characterInVideo:false,soundtrack:'none'},
});
const checks=[];
const check=(name,fn)=>{fn();checks.push({name,passed:true});};
const grammar=direction=>direction.project.scenes.map(scene=>`${scene.design.role}:${scene.design.layout}:${scene.design.animation}:${scene.design.transition}`).join('|');

check('three directions genuinely differ in structure, look, pacing, soundtrack and purpose',()=>{
 for(const category of ['food','botanical','general']){
  const directions=buildCampaignDirections(project(category));
  assert.equal(directions.length,3);assert.equal(new Set(directions.map(grammar)).size,3);
  assert.equal(new Set(directions.map(row=>row.project.style.campaignLook)).size,3);
  assert.equal(new Set(directions.map(row=>row.project.style.soundtrack)).size,3);
  assert.equal(new Set(directions.map(row=>row.project.scenes.map(scene=>scene.duration).join(','))).size,3);
  assert.ok(directions.every(row=>row.ready));
 }
});
check('brief drives every campaign without forcing the same opening or copying every field into every cut',()=>{
 const p=project();
 const directions=buildCampaignDirections(p);
 const corpus=directions.flatMap(d=>d.project.scenes.map(s=>s.lineVi)).join('\n');
 for(const field of ['idea','message','audienceTension','action'])assert.ok(corpus.includes(p.marketing[field]));
 assert.equal(new Set(directions.map(d=>d.project.scenes[0].lineVi)).size,3);
 for(const direction of buildCampaignDirections(p)){
  const text=direction.project.scenes.map(scene=>scene.lineVi).join('\n');
  for(const field of ['idea','message','action'])assert.ok(text.includes(p.marketing[field]),`${direction.id}: ${field}`);
  assert.equal(direction.score.briefSpecificity,4);assert.equal(direction.engine,'local-campaign-planner');
 }
});
check('changed authored insight and action change content without pretending to understand photos',()=>{
 const a=project(),b=project();b.marketing.audienceTension='Bạn muốn một lời hẹn cụ thể, không phải hẹn để đó.';b.marketing.action='Chọn một ngày, gửi một lời mời.';
 const first=buildCampaignDirections(a),next=buildCampaignDirections(b);
 for(let i=0;i<3;i++){assert.notDeepEqual(first[i].project.scenes,next[i].project.scenes);assert.match(next[i].methodEn,/No photo understanding/);}
});
check('every cut visibly retains all four originals and no built-in photo sneaks in',()=>{
 const p=project();p.assets.push({id:'DEMO',name:'Built in',src:'/assets/demo/lime.jpg',origin:'bundled'});
 for(const direction of buildCampaignDirections(p)){
  const visible=new Set(direction.project.scenes.flatMap(scene=>[scene.assetId,...(scene.design.secondaryAssetId?[scene.design.secondaryAssetId]:[])]));
  assert.ok(['A0','A1','A2','A3'].every(id=>visible.has(id)));assert.ok(!visible.has('DEMO'));
  assert.ok(direction.project.scenes.every(scene=>scene.design.photoFit==='contain'));
 }
});
check('multiple source details rotate and remain linked to their actual original',()=>{
 const p=project(),directions=buildCampaignDirections(p),detailText=new Set();
 for(const direction of directions){
  const used=direction.sourceCards.filter(row=>row.usedAsEvidence);
  assert.ok(used.length>=1);
  for(const card of used){detailText.add(card.id);const matching=direction.project.scenes.filter(scene=>scene.sourceIds.length===1&&scene.sourceIds[0]===card.id&&['proof','choice'].includes(scene.design.role));assert.ok(matching.length>0);for(const scene of matching)assert.equal(scene.assetId,`A${card.id.slice(1)}`);}
 }
 assert.ok(detailText.size>=3);
});
check('source counts describe actual citation coverage rather than invented quality scores',()=>{
 const p=project();
 for(const direction of buildCampaignDirections(p)){
  assert.equal(direction.score.sourceCoverage,new Set(direction.project.scenes.flatMap(scene=>scene.sourceIds)).size);
  assert.equal(direction.score.approvedSourceCount,4);assert.equal(direction.score.distinctBeatGrammar,true);
 }
});
check('missing approval, source, authored brief or caption-language evidence blocks readiness',()=>{
 for(const edit of [p=>p.facts.forEach(row=>row.approved=false),p=>p.facts.forEach(row=>row.source=''),p=>delete p.marketing,p=>p.marketing.action='',p=>p.facts.forEach(row=>row.value='只有中文的核准內容')]){
  const p=project();edit(p);assert.ok(buildCampaignDirections(p).every(row=>!row.ready&&row.missing.length));
 }
});
check('Chinese facts are not disguised as Vietnamese translation or pasted as a raw source prefix',()=>{
 const p=project();p.facts.forEach(row=>row.value='只有中文的核准內容');
 for(const direction of buildCampaignDirections(p)){const text=direction.project.scenes.map(scene=>scene.lineVi).join(' ');assert.doesNotMatch(text,/Dữ kiện gốc|只有中文/);assert.ok(direction.missing.some(row=>row.code==='caption-evidence'));}
});
check('a zero placeholder or unapproved price never becomes a selling price',()=>{
 const p=project();
 for(const direction of buildCampaignDirections(p))assert.ok(direction.project.scenes.every(scene=>!scene.lineVi.includes('NT$')));
 p.price=499;p.facts.push({id:'PRICE',label:'Price',value:'NT$499',source:'Unconfirmed seller message',approved:false});
 assert.ok(buildCampaignDirections(p).every(row=>row.project.scenes.every(scene=>!scene.lineVi.includes('NT$'))));
 p.facts.at(-1).approved=true;
 const selection=buildCampaignDirections(p)[2];assert.ok(selection.project.scenes.some(scene=>scene.lineVi.includes('NT$499')&&scene.sourceIds.includes('PRICE')));
});
check('unsupported offers, measurements and health claims in the creative brief stay blocked',()=>{
 for(const claim of ['Miễn phí giao hàng','Giảm giá 50%','Chậu cao 30 cm','NT$200','Sản phẩm hữu cơ','Chữa bệnh']){
  const p=project();p.marketing.message=claim;
  assert.ok(buildCampaignDirections(p).every(row=>!row.ready&&row.missing.some(item=>item.code==='claim-message')),claim);
 }
 const p=project();p.marketing.message='NT$200';p.price=200;p.facts.push({id:'PRICE',label:'Price',value:'NT$200',source:'Approved price sheet',approved:true});
 for(const direction of buildCampaignDirections(p))assert.ok(direction.project.scenes.find(scene=>scene.lineVi==='NT$200').sourceIds.includes('PRICE'));
});
check('all supported durations produce exact integer-frame timelines within the scene cap',()=>{
 for(const seconds of [5,5.37,8,15,20,60,120]){
  const p=project();p.brief.duration=seconds;
  for(const direction of buildCampaignDirections(p)){
   const scenes=direction.project.scenes;
   assert.equal(scenes.reduce((sum,row)=>sum+Math.round(row.duration*24),0),Math.round(seconds*24));
   assert.ok(scenes.every(row=>row.duration>=1&&row.duration<=20));assert.ok(scenes.length<=12);
   assert.equal(new Set(scenes.map(row=>row.id)).size,scenes.length);
  }
 }
});
check('bilingual readiness requires authored translation pairs, rather than pretending local rules translated them',()=>{
 const p=project();p.brief.language='both';assert.ok(buildCampaignDirections(p).every(row=>!row.ready&&row.missing.some(item=>item.code==='bilingual-brief')));
 for(const field of ['idea','message','audienceTension','action'])p.marketing[field]=pair(`已提供的${field}文案`,p.marketing[field]);
 assert.ok(buildCampaignDirections(p).every(row=>row.ready));
});
check('each proposal is independently editable and generation neither changes nor shares mutable input',()=>{
 const p=project(),before=structuredClone(p),directions=buildCampaignDirections(p),again=buildCampaignDirections(p);
 assert.deepEqual(p,before);assert.deepEqual(directions,again);
 directions[0].project.facts[0].value='Changed only in draft';directions[0].project.assets[0].name='Edited';directions[0].project.scenes[0].sourceIds.push('EXTRA');directions[0].missing.push({code:'DRAFT',messageZh:'',messageEn:''});
 assert.deepEqual(p,before);assert.deepEqual(directions[1],again[1]);
});
check('invalid categories, invalid durations and paragraph-length hooks are not silently accepted',()=>{
 for(const duration of [4,121,NaN]){const p=project();p.brief.duration=duration;assert.throws(()=>buildCampaignDirections(p));}
 const unknown=project();unknown.marketing.category='guessed-from-photo';assert.throws(()=>buildCampaignDirections(unknown));
 const long=project();long.marketing.idea='Một ý tưởng rất dài '.repeat(30);assert.ok(buildCampaignDirections(long).every(row=>!row.ready&&row.missing.some(item=>item.code==='long-idea')));
});

await fs.writeFile('.qa/campaign-planner-tests.json',JSON.stringify({checks:checks.length,passed:checks.length,cases:checks},null,2));
console.log(`Campaign planner: ${checks.length} meaningful checks passed.`);
