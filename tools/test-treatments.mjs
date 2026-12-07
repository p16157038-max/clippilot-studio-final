import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
await fs.mkdir('.qa',{recursive:true});
for(const name of ['treatments','video','storage','engine'])await build({entryPoints:[`src/lib/${name}.ts`],outfile:`.qa/treatment-${name}.mjs`,bundle:true,platform:'node',format:'esm'});
const module = name=>import(pathToFileURL(path.resolve(`.qa/treatment-${name}.mjs`)));
const { treatmentPlan,drawTreatment,VIDEO_TREATMENTS }=await module('treatments');
const {drawFrame,validateProject,buildSrt}=await module('video');
const {parseProject}=await module('storage');
const {starterProject}=await module('engine');
const sample=starterProject(), cases=[];
function check(name,fn){fn();cases.push({name,passed:true});}
function context(){const calls=[];return {calls,fillStyle:'',font:'',measureText:text=>({width:Array.from(text).length*13}),createLinearGradient:()=>({addColorStop(){}}),fillRect(...a){calls.push(['fillRect',this.fillStyle,...a]);},drawImage(...a){calls.push(['image',...a]);},fillText(...a){calls.push(['text',this.fillStyle,...a]);},strokeRect(...a){calls.push(['strokeRect',...a]);},save(){},restore(){},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},stroke(){}};}
const image={naturalWidth:1600,naturalHeight:900};
for(const treatment of VIDEO_TREATMENTS)check(`${treatment} survives import and leaves all authored inputs unchanged`,()=>{
 const p=structuredClone(sample);p.style.treatment=treatment;const result=parseProject(p);assert.equal(result.style.treatment,treatment);assert.deepEqual(result.scenes,p.scenes);assert.deepEqual(result.assets,p.assets);assert.deepEqual(result.facts,p.facts);assert.deepEqual(result.wiki,p.wiki);assert.equal(validateProject(result).errors.length,0);
});
check('unknown and malformed present treatments are blocked on import and export',()=>{
 for(const value of [null,'','random',1,true,[],{}]){const p=structuredClone(sample);p.style.treatment=value;assert.throws(()=>parseProject(p));assert.ok(validateProject(p).errors.length);}
 const p=structuredClone(sample);p.style.treatment=undefined;assert.throws(()=>parseProject(p));assert.ok(validateProject(p).errors.length);
});
check('legacy projects retain an absent treatment and original full-frame geometry',()=>{
 const p=structuredClone(sample);delete p.style.treatment;assert.ok(!('treatment'in parseProject(p).style));const c=context();drawFrame(c,p,p.scenes[0],image,720,1280,.5);const draw=c.calls.find(row=>row[0]==='image');assert.equal(draw.length,6);assert.ok(draw[4]>=720&&draw[5]>=1280);
});
const fixtures=[];
check('every aspect has bounded, readable photo and caption regions after entry',()=>{
 for(const treatment of VIDEO_TREATMENTS)for(const [w,h]of[[720,1280],[720,720],[1280,720]])for(const scene of sample.scenes.slice(0,2))for(const progress of[0,.3,.9]){
 const p=structuredClone(sample);p.style.treatment=treatment;const plan=treatmentPlan(p,scene,w,h,progress);fixtures.push({project:p,scene,width:w,height:h,progress,plan});
 for(const key of ['image','caption','secondary','brand','character']){const r=plan[key];assert.ok(Object.values(r).every(Number.isFinite));assert.ok(r.width>0&&r.height>0);if(progress>=.3){assert.ok(r.x>=-1e-7&&r.y>=-1e-7);assert.ok(r.x+r.width<=w+1e-7&&r.y+r.height<=h+1e-7,`${treatment} ${key}`);}}
 if(treatment!=='cinematic'){const a=plan.image,b=plan.caption;assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);}
 }
});
check('same image and copy produce three materially different image rectangles',()=>{
 for(const [w,h]of[[720,1280],[720,720],[1280,720]]){const signatures=VIDEO_TREATMENTS.map(t=>{const p=structuredClone(sample);p.style.treatment=t;const c=context();drawTreatment(c,p,p.scenes[0],image,w,h,.45);return JSON.stringify(c.calls.find(row=>row[0]==='image'));});assert.equal(new Set(signatures).size,3);}
});
check('new visual treatments preserve exact authored captions and SRT timing',()=>{
 const baseline=buildSrt(sample);for(const treatment of VIDEO_TREATMENTS){const p=structuredClone(sample);p.style.treatment=treatment;assert.equal(buildSrt(p),baseline);const c=context();drawFrame(c,p,p.scenes[0],image,720,1280,.4);assert.ok(c.calls.some(row=>row[0]==='text'&&row[2]===p.scenes[0].lineZh));}
});
check('kinetic and editorial animate the photo entrance even with a still camera',()=>{
 for(const treatment of['editorial','kinetic']){const p=structuredClone(sample);p.style.treatment=treatment;const scene={...p.scenes[0],motion:{preset:'still',intensity:0,fade:false}};const a=treatmentPlan(p,scene,720,1280,0),b=treatmentPlan(p,scene,720,1280,.3);assert.notDeepEqual(a.image,b.image);assert.equal(b.reveal,1);}
});
check('landscape editorial alternates image and text without modifying scene order',()=>{
 const p=structuredClone(sample);p.style.treatment='editorial';const a=treatmentPlan(p,p.scenes[0],1280,720,.5),b=treatmentPlan(p,p.scenes[1],1280,720,.5);assert.ok(a.image.x>a.caption.x);assert.ok(b.image.x<b.caption.x);
});
check('complete-shot fades cover new text, image and PIP in every treatment',()=>{
 for(const treatment of VIDEO_TREATMENTS){const p=structuredClone(sample);p.style.treatment=treatment;const scene={...p.scenes[0],motion:{preset:'pan-left',intensity:.7,fade:true}};const c=context();drawFrame(c,p,scene,image,720,1280,.06);assert.deepEqual(c.calls.at(-1),['fillRect','rgba(0,0,0,0.5)',0,0,720,1280]);}
});
check('new PIP placement is contained and does not obscure the caption box',()=>{
 const pip={naturalWidth:1536,naturalHeight:1536,src:'/assets/character/xiaoying-motion-atlas.png'};
 for(const treatment of VIDEO_TREATMENTS)for(const[w,h]of[[720,1280],[720,720],[1280,720]]){const p=structuredClone(sample);p.style={...p.style,treatment,characterInVideo:true};const c=context();drawFrame(c,p,p.scenes[0],image,w,h,.3,pip);const draws=c.calls.filter(row=>row[0]==='image');assert.equal(draws.length,2);const d=draws[1],box=treatmentPlan(p,p.scenes[0],w,h,.3).caption;const[x,y,cw,ch]=d.slice(-4);assert.ok(x>=0&&y>=0&&x+cw<=w&&y+ch<=h);assert.ok(x+cw<=box.x||box.x+box.width<=x||y+ch<=box.y||box.y+box.height<=y);}
});
check('rendering never mutates source project, scene or image',()=>{
 const p=structuredClone(sample),before=structuredClone(p);for(const treatment of VIDEO_TREATMENTS){const q={...p,style:{...p.style,treatment}};drawFrame(context(),q,q.scenes[0],image,720,1280,.2);}assert.deepEqual(p,before);assert.deepEqual(image,{naturalWidth:1600,naturalHeight:900});
});
await fs.mkdir('docs/evidence',{recursive:true});
await fs.writeFile('docs/evidence/treatment-geometry-fixtures.json',JSON.stringify(fixtures,null,2));
await fs.writeFile('docs/evidence/treatment-tests.json',JSON.stringify({suite:'Real film treatment geometry, contracts and composition',passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} treatment checks passed`);
