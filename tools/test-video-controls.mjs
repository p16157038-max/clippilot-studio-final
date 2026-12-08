import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

await fs.mkdir('.qa',{recursive:true});
await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import CampaignWorkshop from './src/components/CampaignWorkshop';
import {VideoLanguagePicker,VideoCaptionField,VideoTypographyPicker} from './src/components/VideoTextControls';
import {I18nProvider} from './src/lib/i18n';
export {parseProject} from './src/lib/storage';
export {buildSrt,validateProject} from './src/lib/video';
export {buildCampaignDirections} from './src/lib/campaignPlanner';
export {MARKETING_CATEGORIES,MARKETING_INTENTS,marketingStarter} from './src/lib/marketingCatalog';
export {VIDEO_TYPOGRAPHY} from './src/lib/videoTypography';
export {SUPPORTED_CAPTION_LANGUAGES} from './src/lib/captions';
export function lastPreviewProject(){return globalThis.__clipControlsPreviewProject;}
export function render(project,locale,workshop=false){
 globalThis.window={localStorage:{getItem:()=>locale}};globalThis.__clipControlsPreviewProject=undefined;const fn=()=>{};
 return renderToStaticMarkup(<I18nProvider>{workshop?<CampaignWorkshop project={project} onApply={fn} onSetAssetRole={fn} onUpload={fn} onOpenKnowledge={fn} onOpenEditor={fn}/>:<><VideoLanguagePicker project={project} onChange={fn}/><VideoTypographyPicker project={project} onChange={fn}/>{project.scenes.map(s=><VideoCaptionField key={s.id} project={project} scene={s} onChange={fn}/>)}</>}</I18nProvider>);
}
`},outfile:'.qa/video-controls.mjs',bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty'},plugins:[{name:'observe-workshop-preview-data',setup(build){
 build.onResolve({filter:/^\.\/FilmCanvas$/},args=>args.importer.endsWith('CampaignWorkshop.tsx')?{path:'workshop-canvas-observer',namespace:'observer'}:undefined);
 build.onLoad({filter:/.*/,namespace:'observer'},()=>({loader:'js',resolveDir:process.cwd(),contents:`import React from 'react';import ActualFilmCanvas from './src/components/FilmCanvas';export default function ObservedFilmCanvas(props){globalThis.__clipControlsPreviewProject=props.project;return React.createElement(ActualFilmCanvas,props);}`}));
}}]});
const {render,lastPreviewProject,parseProject,validateProject,buildSrt,buildCampaignDirections,MARKETING_CATEGORIES,MARKETING_INTENTS,marketingStarter,VIDEO_TYPOGRAPHY,SUPPORTED_CAPTION_LANGUAGES}=await import(pathToFileURL(path.resolve('.qa/video-controls.mjs')));
const checks=[];function check(name,fn){fn();checks.push({name,passed:true});}
const source={schemaVersion:2,id:'video-controls-fixture',title:'A detail of your own',brand:'Example',product:'Decorative pot',price:0,brief:{audience:'People choosing a personal gift',goal:'An invitation to explore the design',tone:'Thoughtful',language:'en',duration:18,aspect:'9:16'},facts:[{id:'F1',label:'Approved visual feature',value:'en: A decorative pot in the supplied photo.\nzh: 提供照片中的裝飾盆栽。\nvi: Chậu trang trí trong ảnh được cung cấp.',source:'Authored visual fixture, asset:A1',approved:true}],wiki:[],assets:[{id:'A1',name:'Fixture',src:'/assets/demo/01-product.png',origin:'Bundled test photo'}],scenes:[{id:'S1',assetId:'A1',title:'Authored shot',lineZh:'把喜歡，留在每天。',lineVi:'Giữ điều bạn thích trong mỗi ngày.',captions:{en:'Keep a little of what you love.',fr:'Une petite attention, à votre image.','it-IT':'Un piccolo pensiero, ogni giorno.'},duration:18,sourceIds:['F1']}],activeStrategyId:'test',style:{theme:'sage',characterInVideo:false,typography:'editorial-contrast'}};
source.marketing=marketingStarter(source,'botanical','gifting','en');
const selects=html=>[...html.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/g)].map(m=>m[1]);
const values=html=>[...html.matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(m=>m[1]);
const authoredFields=html=>[...html.matchAll(/<textarea\b[^>]*lang="([^"]*)"[^>]*>([\s\S]*?)<\/textarea>/g)].map(m=>({lang:m[1],copy:m[2]}));
const escaped=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#x27;');

check('both interfaces expose all actual industry, marketing-job, language and typography choices',()=>{
 assert.equal(MARKETING_CATEGORIES.length,24);assert.equal(MARKETING_INTENTS.length,25);assert.equal(VIDEO_TYPOGRAPHY.length,5);
 for(const locale of ['en','zh-TW']){
  const html=render(source,locale,true),groups=selects(html);
  for(const rows of [MARKETING_CATEGORIES,MARKETING_INTENTS,VIDEO_TYPOGRAPHY,SUPPORTED_CAPTION_LANGUAGES]){
   const candidates=groups.filter(group=>rows.every(row=>values(group).includes(row.id)));
   assert.equal(candidates.length,1,'exactly one complete control for this catalogue');
   assert.equal(new Set(values(candidates[0])).size,values(candidates[0]).length,'no duplicate options');
  }
  for(const intent of MARKETING_INTENTS)assert.ok(html.includes(escaped(locale==='en'?intent.en:intent.zh)));
 }
});

check('switching interface language cannot relabel, translate or mutate the active English video track',()=>{
 const p=structuredClone(source),before=structuredClone(p),srt=buildSrt(p);
 for(const locale of ['zh-TW','en']){
  const fields=authoredFields(render(p,locale));assert.deepEqual(fields,[{lang:'en',copy:p.scenes[0].captions.en}]);
  assert.equal(buildSrt(p),srt);assert.deepEqual(p,before);
 }
});

check('saved project roundtrips retain independent authored tracks, marketing fields and actual type profile',()=>{
 const p=structuredClone(source);p.brief.language='custom';p.brief.customLanguage='it-IT';
 p.marketing.intent='custom';p.marketing.occasion='A personal thank-you';p.marketing.customDirection='A quiet detail study, ending with the pot in a real space.';
 const restored=parseProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(restored,p);
 assert.deepEqual(parseProject(restored),p);assert.deepEqual(validateProject(restored).errors,[]);
 assert.equal(buildSrt(restored).includes(p.scenes[0].captions['it-IT']),true);
 const fields=authoredFields(render(restored,'zh-TW'));assert.deepEqual(fields,[{lang:'it-IT',copy:p.scenes[0].captions['it-IT']}]);
 restored.scenes[0].captions.fr='Changed imported working copy';assert.equal(p.scenes[0].captions.fr,'Une petite attention, à votre image.');
});

check('reopening an applied manual-language campaign restores authored copy and unlocks that complete draft',()=>{
 const p=structuredClone(source);p.brief.language='fr';const direction=buildCampaignDirections(p)[0];
 assert.ok(direction.missing.some(m=>m.code==='manual-translation'));
 const imported=structuredClone(direction.project);imported.scenes.forEach((s,i)=>{s.captions={...s.captions,fr:`Un détail à partager. Scène ${i+1}.`};});
 const restored=parseProject(JSON.parse(JSON.stringify(imported)));assert.deepEqual(validateProject(restored).errors,[]);
 for(const locale of ['en','zh-TW']){
  const html=render(restored,locale,true),fields=authoredFields(html);
  assert.equal(fields.length,restored.scenes.length);
  assert.deepEqual(fields.map(f=>f.copy),restored.scenes.map(s=>s.captions.fr));assert.ok(fields.every(f=>f.lang==='fr'));
  const applyLabel=locale==='en'?'Apply &amp; refine':'套用並精修';
  const button=[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(m=>m[2].includes(applyLabel));
  assert.ok(button);assert.ok(!button[1].includes('disabled'),'complete imported manual copy enables apply');
 }
});

check('a missing selected manual track stays empty and blocks export despite complete English, Chinese and Vietnamese copy',()=>{
 const p=structuredClone(source);p.brief.language='fr';delete p.scenes[0].captions.fr;
 for(const locale of ['en','zh-TW'])assert.deepEqual(authoredFields(render(p,locale)),[{lang:'fr',copy:''}]);
 assert.ok(validateProject(p).errors.length);const srt=buildSrt(p);for(const copy of [p.scenes[0].lineZh,p.scenes[0].lineVi,p.scenes[0].captions.en])assert.ok(!srt.includes(copy));
});

check('restored campaign is retimed to the selected exact film length without replacing authored tracks or source links',()=>{
 const p=structuredClone(source);p.brief.language='fr';const imported=structuredClone(buildCampaignDirections(p)[0].project);
 imported.scenes.forEach((s,i)=>{s.captions={...s.captions,fr:`Un détail à partager. Scène ${i+1}.`};});
 assert.equal(imported.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24),0),18*24);
 imported.brief.duration=12;const original=structuredClone(imported);
 for(const locale of ['en','zh-TW']){
  const html=render(imported,locale,true),preview=lastPreviewProject();assert.ok(preview,'observe the actual project passed to FilmCanvas');
  assert.ok(html.includes('12.0s'));assert.equal(preview.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24),0),12*24);
  assert.equal(preview.brief.duration,12);assert.deepEqual(preview.assets,imported.assets);
  assert.deepEqual(preview.scenes.map(({id,assetId,captions,lineZh,lineVi,sourceIds})=>({id,assetId,captions,lineZh,lineVi,sourceIds})),imported.scenes.map(({id,assetId,captions,lineZh,lineVi,sourceIds})=>({id,assetId,captions,lineZh,lineVi,sourceIds})));
  assert.deepEqual(authoredFields(html).map(f=>f.copy),imported.scenes.map(s=>s.captions.fr));assert.deepEqual(imported,original,'staging must not mutate the imported film');
 }
 const incomplete=structuredClone(imported);incomplete.scenes[0].captions.fr='';const html=render(incomplete,'en',true);
 const apply=[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(m=>m[2].includes('Apply &amp; refine'));
 assert.ok(apply?.[1].includes('disabled'),'retiming does not bypass missing selected-language copy');
 assert.equal(lastPreviewProject().scenes[0].captions.fr,'');
});

check('unrecognized industries, intents, font profiles and noncanonical custom language tags cannot enter saved or exported projects',()=>{
 for(const change of [p=>p.marketing.category='auto-detected',p=>p.marketing.intent='invented-job',p=>p.style.typography='unavailable-font',p=>{p.brief.language='custom';p.brief.customLanguage='it_it';}]){
  const p=structuredClone(source);change(p);assert.throws(()=>parseProject(p));assert.ok(validateProject(p).errors.length);
 }
});

await fs.writeFile('.qa/video-controls-tests.json',JSON.stringify({scope:'Real React server rendering, complete controls, saved-project roundtrips, manual campaign reopening, selected-track SRT and actual export validation. No live browser clicks or automatic translation claim.',passed:checks.length,total:checks.length,cases:checks},null,2));
console.log(`${checks.length}/${checks.length} video controls integration checks passed`);
