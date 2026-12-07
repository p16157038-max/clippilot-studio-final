import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import CampaignWorkshop from './src/components/CampaignWorkshop';
import {I18nProvider} from './src/lib/i18n';
export {parseProject} from './src/lib/storage';export {validateProject} from './src/lib/video';
export {starterProject} from './src/lib/engine';
export function render(project,locale){globalThis.window={localStorage:{getItem:()=>locale}};const fn=()=>{};return renderToStaticMarkup(<I18nProvider><CampaignWorkshop project={project} onApply={fn} onSetAssetRole={fn} onUpload={fn} onOpenKnowledge={fn} onOpenEditor={fn}/></I18nProvider>);}
`},outfile:'.qa/campaign-workshop.mjs',bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty'}});
const {render,parseProject,validateProject,starterProject}=await import(pathToFileURL(path.resolve('.qa/campaign-workshop.mjs')));
const checks=[];function check(name,fn){fn();checks.push({name,passed:true});}
const source=starterProject();source.marketing={category:'food',idea:'Một cuộc hẹn cho mùa lễ.',message:'Một bữa có nhau.',audienceTension:'Đã bao lâu mình chỉ hẹn để hôm khác?',action:'Gửi lời hẹn cho người muốn gặp.'};source.brief.language='vi';source.brief.duration=24;
source.facts.push({id:'visual-test',label:'Approved visual feature',value:'vi: Màu xanh và ánh sáng trong hình.\nzh: 照片中的綠色與光線。',source:'Bundled image reference; test fixture',approved:true});
check('both interface languages expose campaign purpose, own music and all distinct music options',()=>{
 for(const [lang,labels]of[['en',['Campaign workshop','Product category','Audience feeling','One campaign idea','Music &amp; rhythm','Use your own music','Start with an idea.']],['zh-TW',['商品領域','觀眾現在','一個貫穿','配樂與節奏','加入自己的音樂','先有一個想法']]]){
  const screen=render(source,lang);for(const label of labels)assert.ok(screen.toLowerCase().includes(label.toLowerCase()),label);
  for(const mode of ['holiday-bells','cinematic-rise','botanical-lofi','playful-plucks','bold-beat'])assert.ok(screen.includes(`value="${mode}"`));
  assert.ok(screen.includes('type="file"'));assert.ok(screen.includes('24s'));
 }
});
check('interface locale never modifies authored project captions or creative brief',()=>{
 const original=structuredClone(source);render(source,'zh-TW');render(source,'en');assert.deepEqual(source,original);
});
check('import preserves brief, visual direction and uploaded music data without changing source records',()=>{
 const p=structuredClone(source);p.style.campaignLook='festive-pop';p.style.soundtrack='holiday-bells';
 p.audioTrack={name:'fixture.wav',src:'data:audio/wav;base64,UklGRg==',volume:.7,offset:.5,loop:true};
 const parsed=parseProject(p);assert.deepEqual(parsed,p);assert.deepEqual(parseProject(parsed),p);assert.deepEqual(validateProject(parsed).errors,[]);
});
check('unknown look, malformed briefs, invalid audio settings and remote audio URLs block import and export',()=>{
 for(const change of [p=>p.style.campaignLook='imagined',p=>p.marketing.category='auto-guessed',p=>p.marketing.idea=null,p=>p.audioTrack={name:'remote',src:'https://example.com/track.mp3',volume:1,offset:0,loop:true},p=>p.audioTrack={name:'bad.wav',src:'data:audio/wav;base64,UklGRg==',volume:2,offset:0,loop:true}]){
  const p=structuredClone(source);change(p);assert.throws(()=>parseProject(p));assert.ok(validateProject(p).errors.length);
 }
});
check('empty brief presents missing-information guidance and disables applying an unready film',()=>{
 const p=structuredClone(source);delete p.marketing;const screen=render(p,'en');assert.ok(screen.includes('Complete the brief and evidence'));assert.match(screen,/disabled=""[^>]*>[^<]*<[^>]*[^]*?Apply &amp; refine/);
});
await fs.writeFile('.qa/campaign-workshop-tests.json',JSON.stringify({scope:'React server-render + actual import/export validation. No live browser interaction or audio playback is claimed.',passed:checks.length,total:checks.length,cases:checks},null,2));
console.log(`${checks.length}/${checks.length} campaign workshop contract checks passed`);
