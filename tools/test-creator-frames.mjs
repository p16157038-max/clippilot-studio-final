import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/creatorFrames.ts'],outfile:'.qa/creator-frames.mjs',bundle:true,platform:'node',format:'esm'});
const {creatorFramePlan,drawCreatorFrame,isSceneDesign,CREATOR_LAYOUTS,CREATOR_ANIMATIONS,CREATOR_TRANSITIONS}=await import(pathToFileURL(path.resolve('.qa/creator-frames.mjs')));
const project={schemaVersion:2,id:'creator-frames-fixture',title:'Creator shots',brand:'晴青飲所',product:'青檸氣泡飲',price:60,brief:{audience:'People',goal:'Show a product',tone:'Clear',language:'both',duration:8,aspect:'9:16'},facts:[],wiki:[],assets:[],scenes:[],activeStrategyId:'fixture',style:{theme:'atelier',characterInVideo:true}};
const scene={id:'S01',assetId:'A01',title:'觀察細節',lineZh:'先看細節，再做選擇',lineVi:'Ngắm chi tiết, rồi lựa chọn',duration:2,sourceIds:[],design:{layout:'hero',animation:'rise',transition:'cut',role:'hook'}};
project.scenes=[scene,{...scene,id:'S02',design:{...scene.design,role:'process'}}];
const cases=[];function check(name,fn){fn();cases.push({name,passed:true});}
function context(){return {calls:[],globalAlpha:1,fillStyle:'',font:'',measureText:text=>({width:Array.from(text).length*14}),createLinearGradient:()=>({addColorStop(){}}),fillRect(...a){this.calls.push(['rect',this.fillStyle,...a]);},drawImage(...a){this.calls.push(['image',...a]);},fillText(...a){this.calls.push(['text',this.globalAlpha,...a]);},strokeRect(...a){this.calls.push(['border',...a]);},save(){},restore(){this.globalAlpha=1;},beginPath(){},rect(){},clip(){}};}
const image={naturalWidth:1000,naturalHeight:1500},secondImage={naturalWidth:1500,naturalHeight:1000};
const fixtures=[];
check('strict design contract accepts all supported combinations and rejects unknown fields or enums',()=>{
 for(const layout of CREATOR_LAYOUTS)for(const animation of CREATOR_ANIMATIONS)for(const transition of CREATOR_TRANSITIONS)assert.ok(isSceneDesign({layout,animation,transition,role:'hook'}));
 for(const value of [null,{},[],{...scene.design,layout:'unlisted'},{...scene.design,animation:'spin'},{...scene.design,transition:'dissolve'},{...scene.design,role:'review'},{...scene.design,secondaryAssetId:''},{...scene.design,instructions:'execute'}])assert.ok(!isSceneDesign(value));
});
check('three ratios and four animations keep settled caption, brand and character within safe frame',()=>{
 for(const layout of CREATOR_LAYOUTS)for(const[w,h]of[[720,1280],[720,720],[1280,720]])for(const animation of CREATOR_ANIMATIONS)for(const progress of[0,.05,.5]){
   const row={...scene,design:{...scene.design,layout,animation}},plan=creatorFramePlan(project,row,w,h,progress);
   fixtures.push({scene:row,width:w,height:h,progress,plan});
   for(const key of['caption','secondary','brand','character']){const b=plan[key];assert.ok(Object.values(b).every(Number.isFinite));assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=w+1e-6&&b.y+b.height<=h+1e-6,`${layout}/${animation}/${progress}/${key}`);}
 }
});
check('eight layouts have genuinely different photo geometry rather than palette-only variation',()=>{
 for(const[w,h]of[[720,1280],[720,720],[1280,720]]){const signatures=CREATOR_LAYOUTS.map(layout=>{const plan=creatorFramePlan(project,{...scene,design:{...scene.design,layout}},w,h,.5);return JSON.stringify([plan.photo,plan.second,plan.caption]);});assert.equal(new Set(signatures).size,8);}
});
check('fade, rise, typewriter and pop have distinct sampled behavior on identical copy',()=>{
 const signatures=CREATOR_ANIMATIONS.map(animation=>{const plan=creatorFramePlan(project,{...scene,design:{...scene.design,animation}},720,1280,.08);return JSON.stringify([plan.caption,plan.textOpacity,plan.textFraction]);});assert.equal(new Set(signatures).size,4);
});
check('typewriter displays a prefix before completion while preserving original authored text',()=>{
 const row={...scene,design:{...scene.design,animation:'typewriter'}},c=context(),before=structuredClone(row);drawCreatorFrame(c,project,row,image,720,1280,.1);const captions=c.calls.filter(item=>item[0]==='text').map(item=>item[2]);assert.ok(captions.some(value=>value.length>0&&value.length<scene.lineZh.length&&scene.lineZh.startsWith(value)));assert.ok(!captions.includes(scene.lineZh));assert.deepEqual(row,before);
});
check('second-photo layouts actually render the supplied second source image',()=>{
 for(const layout of['detail','split','comparison']){const c=context();drawCreatorFrame(c,project,{...scene,design:{...scene.design,layout,secondaryAssetId:'A02'}},image,720,1280,.5,secondImage);const photos=c.calls.filter(row=>row[0]==='image');assert.equal(photos.length,2);assert.equal(photos[0][1],image);assert.equal(photos[1][1],secondImage);}
});
check('detail without a second image visibly magnifies the original rather than pretending new footage',()=>{
 const c=context();drawCreatorFrame(c,project,{...scene,design:{...scene.design,layout:'detail'}},image,720,1280,.5);const photos=c.calls.filter(row=>row[0]==='image');assert.equal(photos.length,2);assert.equal(photos[0][1],image);assert.equal(photos[1][1],image);const plan=creatorFramePlan(project,{...scene,design:{...scene.design,layout:'detail'}},720,1280,.5);assert.ok(photos[1][4]>plan.second.width*1.7);
});
check('cut, fade and wipe have different real entry states and terminate at full visibility',()=>{
 const values=CREATOR_TRANSITIONS.map(transition=>{const row={...scene,design:{...scene.design,transition}},a=creatorFramePlan(project,row,720,1280,0),b=creatorFramePlan(project,row,720,1280,.5);assert.equal(b.opacity,1);assert.equal(b.wipe,1);return[a.opacity,a.wipe];});assert.equal(new Set(values.map(JSON.stringify)).size,3);
});
check('scene camera fade remains a full composed-shot opacity result',()=>{
 const row={...scene,motion:{preset:'still',intensity:0,fade:true}};const result=drawCreatorFrame(context(),project,row,image,720,1280,.06);assert.equal(result.opacity,.5);
});
check('PIP character box cannot collide with authored captions or brand in any layout',()=>{
 for(const layout of CREATOR_LAYOUTS)for(const[w,h]of[[720,1280],[720,720],[1280,720]]){const plan=creatorFramePlan(project,{...scene,design:{...scene.design,layout}},w,h,.5);for(const key of['caption','secondary','brand']){const a=plan.character,b=plan[key];assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);}}
});
check('invalid dimensions fail rather than create nonfinite crop or export pixels',()=>{for(const[w,h]of[[0,720],[720,NaN],[Infinity,720]])assert.throws(()=>creatorFramePlan(project,scene,w,h,.2));});
await fs.mkdir('docs/evidence',{recursive:true});
await fs.writeFile('docs/evidence/creator-frame-geometry.json',JSON.stringify({project,fixtures},null,2));
await fs.writeFile('docs/evidence/creator-frame-tests.json',JSON.stringify({suite:'Creator shot grammars and exact animation semantics',passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} creator frame checks passed`);
