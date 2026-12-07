import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/campaignTiming.ts'],outfile:'.qa/campaign-timing.mjs',bundle:true,format:'esm',platform:'node'});
const {alignCampaignToScore,campaignBeatMarkers,campaignTimingPlan,campaignReadingWarnings}=await import(pathToFileURL(path.resolve('.qa/campaign-timing.mjs')));
const cases=[];
function check(name,fn){fn();cases.push({name,passed:true});}
const source='data:image/png;base64,'+'AAAA'.repeat(40000);
function project(durations){return {
 schemaVersion:2,id:'timing-project',title:'A story',brand:'Example',product:'A pot',price:0,
 brief:{audience:'A buyer',goal:'Choose a style',tone:'Gentle',language:'vi',duration:durations.reduce((a,b)=>a+b,0),aspect:'9:16'},
 facts:[{id:'fact',label:'Visible',value:'A decorative pot',source:'Original photo',approved:true}],wiki:[{id:'wiki',title:'Scope',content:'Example only',source:'Author',approved:true}],
 assets:[{id:'photo',name:'Original',src:source,origin:'Original user image',role:'hero'}],
 scenes:durations.map((duration,index)=>({id:`scene-${index}`,assetId:'photo',title:`Scene ${index}`,lineZh:`文字${index}`,lineVi:`Nội dung ${index}`,duration,sourceIds:['fact','wiki'],motion:{preset:'still',intensity:0,fade:false},design:{layout:'poster',animation:'rise',transition:'cut',role:index===0?'hook':'proof',photoFit:'contain'}})),
 activeStrategyId:'manual',style:{theme:'sage',soundtrack:'botanical-lofi',characterInVideo:false,campaignLook:'botanical-editorial'},marketing:{category:'botanical',idea:'Pick a look',message:'Small details',audienceTension:'Which fits?',action:'Ask the size'},creator:{formatId:'detail-study',hookId:'h1',objective:'consideration',platform:'reels'},shoot:{completedSceneIds:['scene-0'],notes:{'scene-0':'Preserve the original'}}
};}
const sumFrames=p=>p.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24),0);
function assertBounds(result,total){assert.equal(sumFrames(result),total);for(const scene of result.scenes){assert.ok(scene.duration>=1&&scene.duration<=20);assert.ok(Math.abs(scene.duration*24-Math.round(scene.duration*24))<1e-9);}}

for(const bpm of[112,132,82])check(`${bpm} BPM snaps every feasible internal boundary to its absolute 24 fps grid`,()=>{
 const p=project([3.13,4.27,3.81,4.79,4]),before=structuredClone(p),result=alignCampaignToScore(p,bpm),plan=campaignTimingPlan(p,bpm);
 assert.equal(plan.mode,'beat-grid');assert.deepEqual(plan.unsnappedBoundaryFrames,[]);assertBounds(result,sumFrames(p));assert.deepEqual(p,before);
 const grid=new Set(campaignBeatMarkers(p,bpm).map(seconds=>Math.round(seconds*24)));
 let cursor=0;for(const scene of result.scenes.slice(0,-1)){cursor+=Math.round(scene.duration*24);assert.ok(grid.has(cursor));}
 assert.deepEqual(alignCampaignToScore(result,bpm),result,'alignment is idempotent');
});
check('timing edit leaves the complete authored content, source links and original image strings unchanged',()=>{
 const p=project([3.13,4.27,3.81,4.79,4]),result=alignCampaignToScore(p,112);
 const restore={...result,scenes:result.scenes.map((scene,i)=>({...scene,duration:p.scenes[i].duration}))};assert.deepEqual(restore,p);
 assert.notEqual(result,p);assert.notEqual(result.scenes,p.scenes);assert.notEqual(result.assets,p.assets);assert.notEqual(result.assets[0],p.assets[0]);assert.strictEqual(result.assets[0].src,p.assets[0].src);
 result.scenes[0].sourceIds.push('local-edit');result.facts[0].value='Edited';result.shoot.notes['scene-0']='Changed';result.assets[0].name='Renamed';assert.deepEqual(p,project([3.13,4.27,3.81,4.79,4]));
});
check('infeasible beat grid falls back within bounds and documents unsnapped cuts',()=>{
 const p=project(Array(12).fill(1)),plan=campaignTimingPlan(p,82),result=alignCampaignToScore(p,82);
 assert.equal(plan.mode,'bounded-fallback');assert.ok(plan.unsnappedBoundaryFrames.length>0);assertBounds(result,288);assert.deepEqual(result,p);
});
check('single-scene projects keep their exact frame total without inventing a cut',()=>{
 const p=project([5.13]),result=alignCampaignToScore(p,132),plan=campaignTimingPlan(p,132);assert.equal(plan.mode,'beat-grid');assert.deepEqual(plan.boundaryFrames,[0,123]);assertBounds(result,123);
});
check('zero BPM returns an independent unchanged silent draft and no beat markers',()=>{
 const p=project([2.13,2.87]),result=alignCampaignToScore(p,0);assert.notEqual(result,p);assert.deepEqual(result,p);assert.deepEqual(campaignBeatMarkers(p,0),[]);assert.equal(campaignTimingPlan(p,0).mode,'silent');
});
check('beat markers do not drift at nonintegral frame periods or fake the last beat',()=>{
 const p=project([20,20,20,20,20,20]);
 for(const bpm of[40,66,76,82,108,112,124,132,240]){const markers=campaignBeatMarkers(p,bpm),total=sumFrames(p);assert.equal(markers[0],0);for(let i=0;i<markers.length;i++)assert.equal(Math.round(markers[i]*24),Math.round(i*24*60/bpm));assert.ok(markers.at(-1)*24<=total);assert.ok(Math.round(markers.length*24*60/bpm)>total);}
 const offEnd=project([5.13]);assert.notEqual(campaignBeatMarkers(offEnd,112).at(-1),sumFrames(offEnd)/24);
});
check('one thousand varied feasible timelines keep bounds and exact totals at all selected tempos',()=>{
 let state=97531;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(let trial=0;trial<1000;trial++){
  const count=2+Math.floor(random()*10),durations=Array.from({length:count},()=>1+Math.round(random()*8*24)/24);if(durations.reduce((a,b)=>a+b,0)<5){durations[0]+=4;}
  const p=project(durations),bpm=[82,112,132][trial%3],plan=campaignTimingPlan(p,bpm),result=alignCampaignToScore(p,bpm);assertBounds(result,sumFrames(p));assert.equal(plan.boundaryFrames.at(-1),sumFrames(p));
  if(plan.mode==='beat-grid')assert.deepEqual(plan.unsnappedBoundaryFrames,[]);
 }
});
check('dynamic programming chooses the closest feasible beat-grid schedule rather than a drifting greedy clock',()=>{
 const p=project([1.4,1.8,1.8]),bpm=112,plan=campaignTimingPlan(p,bpm),grid=plan.beatFrames.filter(x=>x>0&&x<plan.totalFrames),targets=[34,77];
 let best=Infinity;
 for(const a of grid)for(const b of grid)if(a>=24&&a<=480&&b-a>=24&&b-a<=480&&120-b>=24&&120-b<=480)best=Math.min(best,(a-targets[0])**2+(b-targets[1])**2);
 assert.equal(plan.mode,'beat-grid');assert.equal((plan.boundaryFrames[1]-targets[0])**2+(plan.boundaryFrames[2]-targets[1])**2,best);
});
check('caption reading minimums are enforced when the exact total has enough room',()=>{
 const p=project([2,8]);p.scenes[0].lineVi='a'.repeat(100);
 const plan=campaignTimingPlan(p,112),result=alignCampaignToScore(p,112);
 assert.equal(plan.readabilityBudget,'available');assert.equal(plan.minimumSceneFrames[0],Math.ceil((100/24+.2)*24));assert.ok(result.scenes[0].duration>=100/24+.2);assertBounds(result,240);assert.deepEqual(plan.readingWarnings,[]);assert.deepEqual(campaignReadingWarnings(result),[]);
 assert.equal(p.scenes[0].duration,2,'the original remains untouched');
});
check('insufficient reading budget preserves the exact total and reports the affected scene IDs',()=>{
 const p=project([1.5,1.5,2]);p.scenes.forEach(scene=>scene.lineVi='a'.repeat(100));
 const plan=campaignTimingPlan(p,132),result=alignCampaignToScore(p,132);
 assert.equal(plan.readabilityBudget,'insufficient-total');assert.deepEqual(plan.minimumSceneFrames,[24,24,24]);assertBounds(result,120);
 assert.deepEqual(plan.readingWarnings.map(row=>row.sceneId),p.scenes.map(scene=>scene.id));assert.ok(plan.readingWarnings.every(row=>row.language==='vi'&&row.characters===100&&row.actualSeconds<row.minimumSeconds));assert.deepEqual(campaignReadingWarnings(result),plan.readingWarnings);
});
check('Chinese and bilingual reading rules follow the selected subtitle language',()=>{
 const p=project([2,18]);p.scenes[0].lineZh='字'.repeat(90);p.scenes[0].lineVi='Short caption';
 assert.ok(campaignTimingPlan(p,82).minimumSceneFrames[0]<48,'unselected Chinese does not slow a Vietnamese-only cut');
 p.brief.language='zh';let plan=campaignTimingPlan(p,82);assert.ok(plan.minimumSceneFrames[0]>=Math.ceil((90/9+.2)*24));assert.deepEqual(plan.readingWarnings,[]);
 p.brief.language='both';p.scenes[0].lineVi='a'.repeat(180);plan=campaignTimingPlan(p,82);assert.ok(plan.minimumSceneFrames[0]>=Math.ceil((90/9+.2)*24));assert.deepEqual(plan.readingWarnings,[]);
});
check('invalid tempos and impossible short timelines fail clearly before making edits',()=>{
 const p=project([2,3]);for(const bpm of[NaN,Infinity,-1,1,39.99,240.01,'112',null]){assert.throws(()=>alignCampaignToScore(p,bpm),RangeError);assert.throws(()=>campaignBeatMarkers(p,bpm),RangeError);}
 for(const durations of[[],Array(12).fill(5/12),[0,5],[NaN,5],[Infinity,5],[21,1],[2,2],[20,20,20,20,20,20,1]])assert.throws(()=>alignCampaignToScore(project(durations),112),RangeError);
});
await fs.writeFile('.qa/campaign-timing-tests.json',JSON.stringify({scope:'Known-tempo preset music only, not uploaded-audio beat detection. Exact integer-frame alignment with a documented bounded fallback.',passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} campaign score timing checks passed`);
