import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/captions.ts'],outfile:'.qa/caption-contract.mjs',bundle:true,platform:'node',format:'esm'});
const captions=await import(pathToFileURL(path.resolve('.qa/caption-contract.mjs')));
await build({entryPoints:['src/lib/video.ts'],outfile:'.qa/caption-video.mjs',bundle:true,platform:'node',format:'esm'});
const {buildSrt,validateProject,drawFrame}=await import(pathToFileURL(path.resolve('.qa/caption-video.mjs')));
await build({entryPoints:['src/lib/storage.ts'],outfile:'.qa/caption-storage.mjs',bundle:true,platform:'node',format:'esm'});
const {parseProject}=await import(pathToFileURL(path.resolve('.qa/caption-storage.mjs')));
await build({entryPoints:['src/lib/campaignTiming.ts'],outfile:'.qa/caption-timing.mjs',bundle:true,platform:'node',format:'esm'});
const {campaignReadingWarnings}=await import(pathToFileURL(path.resolve('.qa/caption-timing.mjs')));
const {SUPPORTED_CAPTION_LANGUAGES,isCaptionLanguage,isCaptionMap,isCustomLanguage,captionLanguageCode,sceneCaption,sceneSubtitleLines}=captions;
const checks=[];function check(name,fn){fn();checks.push({name,passed:true});}
const fixture={schemaVersion:2,id:'language-contract',title:'Authored captions',brand:'Example',product:'Product',price:0,brief:{audience:'People',goal:'A chosen language',tone:'Clear',language:'vi',duration:5,aspect:'9:16'},facts:[{id:'F1',label:'Source',value:'The supplied photo is the source.',source:'Authored test card',approved:true}],wiki:[],assets:[{id:'A1',name:'Fixture',src:'/assets/demo/01-product.png',origin:'Bundled test photo'}],scenes:[{id:'S1',assetId:'A1',title:'Authored shot',lineZh:'把喜歡，留在每天。',lineVi:'Giữ điều bạn thích trong mỗi ngày.',captions:{en:'Keep what you love in every day.',fr:'Gardez ce que vous aimez au quotidien.',es:'Guarda lo que amas en cada día.',de:'Behalte, was du liebst, in deinem Alltag.',pt:'Guarde o que você ama em cada dia.',id:'Simpan hal yang kamu sukai setiap hari.','en-GB':'A little detail, every day.'},duration:5,sourceIds:['F1'],design:{layout:'poster',role:'hook',animation:'rise',transition:'cut',photoFit:'contain'}}],activeStrategyId:'test',style:{theme:'noir',characterInVideo:false,campaignLook:'midnight-cinema'} };
const selected=[];
check('selection and SRT contain only the authored selected track, including manual-language copy',()=>{
 for(const language of ['en','zh','vi','fr','es','de','pt','id','custom','both']){
  const p=structuredClone(fixture);p.brief.language=language;if(language==='custom')p.brief.customLanguage='en-GB';
  const code=captionLanguageCode(p),expected=language==='both'?[p.scenes[0].lineZh,p.scenes[0].lineVi]:language==='zh'?[p.scenes[0].lineZh]:language==='vi'?[p.scenes[0].lineVi]:[p.scenes[0].captions[code]];
  assert.deepEqual(sceneSubtitleLines(p,p.scenes[0]),expected);assert.equal(sceneCaption(p,p.scenes[0]),expected[0]);
  const srt=buildSrt(p);for(const text of expected)assert.ok(srt.includes(text));
  for(const text of [p.scenes[0].lineZh,p.scenes[0].lineVi,...Object.values(p.scenes[0].captions)])if(!expected.includes(text))assert.ok(!srt.includes(text));
  assert.deepEqual(validateProject(p).errors,[]);assert.deepEqual(parseProject(p),p);
  selected.push({project:p,code,caption:expected[0],lines:expected,srt});
 }
});
check('missing English or manual translation never falls back to Chinese or Vietnamese and blocks export',()=>{
 for(const language of ['en','fr','custom']){
  const p=structuredClone(fixture);p.brief.language=language;if(language==='custom')p.brief.customLanguage='en-GB';delete p.scenes[0].captions[captionLanguageCode(p)];
  assert.equal(sceneCaption(p,p.scenes[0]),'');assert.ok(validateProject(p).errors.some(s=>s.includes('caption')));assert.ok(!buildSrt(p).includes(p.scenes[0].lineZh));assert.ok(!buildSrt(p).includes(p.scenes[0].lineVi));
 }
});
check('caption maps and canonical language codes reject malformed keys and values consistently',()=>{
 for(const code of ['en','zh-TW','en-GB','fr-CA','pt-BR','zh-Hant-TW'])assert.ok(isCustomLanguage(code));
 for(const code of ['','en-us','EN','../en','en_US','x','<script>','constructor',null,{}])assert.ok(!isCustomLanguage(code));
 assert.ok(isCaptionMap({en:'',fr:'Une phrase.'}));
 for(const value of [[],null,{EN:'bad'},{en:3},{en:'a'.repeat(501)},{'../x':'bad'}])assert.ok(!isCaptionMap(value));
 assert.ok(!isCaptionLanguage('imagined'));assert.equal(SUPPORTED_CAPTION_LANGUAGES.find(r=>r.id==='fr').automaticDraft,false);
});
check('claims in English and other stored tracks retain the same source requirements',()=>{
 const p=structuredClone(fixture);p.brief.language='en';p.scenes[0].captions.en='Buy 1 get 1';assert.ok(validateProject(p).errors.length);
 p.scenes[0].captions.en='The provided product.';p.scenes[0].captions.fr='NT$500';assert.ok(validateProject(p).errors.length,'hidden stored tracks are not an evidence bypass');
});
check('manual caption length and readability are evaluated in the selected output language',()=>{
 const p=structuredClone(fixture);p.brief.language='en';p.scenes[0].duration=1;p.scenes[0].captions.en='English '.repeat(20);p.scenes.push({...p.scenes[0],id:'S2',duration:4});
 assert.ok(campaignReadingWarnings(p).some(w=>w.language==='en'));
 p.scenes[0].captions.en='a'.repeat(181);assert.ok(validateProject(p).errors.some(e=>e.includes('too long')));
});
check('changing the output-language selection preserves every authored caption and source',()=>{
 const p=structuredClone(fixture),original=structuredClone(p.scenes);for(const language of ['en','zh','vi','fr']){p.brief.language=language;buildSrt(p);validateProject(p);sceneCaption(p,p.scenes[0]);assert.deepEqual(p.scenes,original);}
});
check('selected typefaces reach the actual legacy and three treatment canvas text draws',()=>{
 for(const treatment of [undefined,'cinematic','editorial','kinetic'])for(const[profile,family]of[['brand-serif','Clip Cormorant'],['modern-grotesk','Clip Manrope']]){
  const p=structuredClone(fixture);p.brief.language='en';p.style.typography=profile;delete p.scenes[0].design;if(treatment)p.style.treatment=treatment;
  const c={font:'',globalAlpha:1,calls:[],measureText:t=>({width:Array.from(t).length*10}),createLinearGradient:()=>({addColorStop(){}}),fillText(t){this.calls.push({text:t,font:this.font});},fillRect(){},drawImage(){},save(){},restore(){},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){}};
  drawFrame(c,p,p.scenes[0],{naturalWidth:200,naturalHeight:300},360,640,.5);
  assert.ok(c.calls.some(call=>call.font.includes(family)),`${treatment||'legacy'} / ${profile}`);
 }
});
await fs.mkdir('docs/evidence',{recursive:true});await fs.writeFile('docs/evidence/caption-language-fixtures.json',JSON.stringify({selected},null,2));
await fs.writeFile('.qa/caption-language-tests.json',JSON.stringify({scope:'Actual caption selector, SRT, export validator, import roundtrip and reading-time rules. No browser click or translation-provider call is implied.',passed:checks.length,total:checks.length,cases:checks},null,2));
console.log(`${checks.length}/${checks.length} caption language checks passed`);
