import type {Project,Scene} from '../types';

export const SUPPORTED_CAPTION_LANGUAGES=[
 {id:'en',code:'en',zh:'英文',en:'English',native:'English',automaticDraft:true},
 {id:'zh',code:'zh-TW',zh:'繁體中文',en:'Traditional Chinese',native:'繁體中文',automaticDraft:true},
 {id:'vi',code:'vi',zh:'越南文',en:'Vietnamese',native:'Tiếng Việt',automaticDraft:true},
 {id:'fr',code:'fr',zh:'法文',en:'French',native:'Français',automaticDraft:false},
 {id:'es',code:'es',zh:'西班牙文',en:'Spanish',native:'Español',automaticDraft:false},
 {id:'de',code:'de',zh:'德文',en:'German',native:'Deutsch',automaticDraft:false},
 {id:'pt',code:'pt',zh:'葡萄牙文',en:'Portuguese',native:'Português',automaticDraft:false},
 {id:'id',code:'id',zh:'印尼文',en:'Indonesian',native:'Bahasa Indonesia',automaticDraft:false},
 {id:'custom',code:'custom',zh:'其他語言（自行編寫）',en:'Other language — authored copy',native:'Other language',automaticDraft:false},
 {id:'both',code:'zh-TW+vi',zh:'繁體中文＋越南文',en:'Traditional Chinese + Vietnamese',native:'繁體中文 + Tiếng Việt',automaticDraft:true},
] as const;

export type CaptionLanguageId=typeof SUPPORTED_CAPTION_LANGUAGES[number]['id'];
export const isCaptionLanguage=(value:unknown):value is CaptionLanguageId=>SUPPORTED_CAPTION_LANGUAGES.some(row=>row.id===value);

/** A conservative canonical BCP-47 syntax, shared with the native renderer. */
export function canonicalLanguageTag(value:string):string|null{
 if(value.length>32||! /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(value))return null;
 const parts=value.split('-');return parts.map((part,index)=>index===0?part.toLowerCase():/^[A-Za-z]{4}$/.test(part)?part[0].toUpperCase()+part.slice(1).toLowerCase():/^[A-Za-z]{2}$/.test(part)?part.toUpperCase():part.toLowerCase()).join('-');
}
export const isCustomLanguage=(value:unknown):value is string=>typeof value==='string'&&canonicalLanguageTag(value)===value;
export function isCaptionMap(value:unknown):value is Record<string,string>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const entries=Object.entries(value);
 return entries.length<=24&&entries.every(([code,text])=>isCustomLanguage(code)&&typeof text==='string'&&Array.from(text).length<=500);
}

export function captionLanguageCode(project:Project):string{
 const brief=project.brief as Project['brief']&{customLanguage?:string};
 return brief.language==='zh'||brief.language==='both'?'zh-TW':brief.language==='custom'?(brief.customLanguage||'custom'):brief.language;
}

/** Return only the selected authored track. A missing translation is never substituted. */
export function sceneCaption(project:Project,scene:Scene):string{
 if(project.brief.language==='zh'||project.brief.language==='both')return scene.lineZh||'';
 if(project.brief.language==='vi')return scene.lineVi||'';
 return (scene as Scene&{captions?:Record<string,string>}).captions?.[captionLanguageCode(project)]||'';
}
export function sceneSubtitleLines(project:Project,scene:Scene):string[]{
 return project.brief.language==='both'?[scene.lineZh||'',scene.lineVi||'']:[sceneCaption(project,scene)];
}
export function captionCharacterLimit(text:string):number{return /[\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff]/u.test(text)?100:180;}
export function captionReadingRate(code:string):number{return /^(zh|ja|ko)(-|$)/i.test(code)?9:24;}

/** Reading guides for only the tracks shown in the current film. */
export function sceneCaptionLoads(project:Project,scene:Scene){
 const languages=project.brief.language==='both'?['zh-TW','vi']:[captionLanguageCode(project)];
 return sceneSubtitleLines(project,scene).map((line,index)=>{
  const language=languages[index];
  const words=/^vi(?:-|$)/i.test(language);
  const count=words?line.trim().split(/\s+/u).filter(Boolean).length:Array.from(line.replace(/\s/gu,'')).length;
  const limit=words?3:/^zh(?:-|$)/i.test(language)?8:captionReadingRate(language);
  return {language,words,count,limit,seconds:count/limit,perSecond:count/scene.duration};
 });
}
