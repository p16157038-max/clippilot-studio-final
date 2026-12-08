import type {Project} from '../types';
import definitions from './video-typography-spec.json';
import coverage from './video-font-coverage.json';
import {sceneSubtitleLines} from './captions';

export type VideoTypographyId=keyof typeof definitions;
export type TypographyRole='headline'|'support'|'brand';
export interface TypographyStyle {fontFamily:string;file:string;weight:number;lineHeight:number;trackingEm:number;sizeScale:number;uppercase:false}
export const VIDEO_TYPOGRAPHY=Object.entries(definitions).map(([id,spec])=>({id:id as VideoTypographyId,labelZh:spec.labelZh,labelEn:spec.labelEn,descriptionZh:spec.descriptionZh,descriptionEn:spec.descriptionEn}));
export const isVideoTypography=(value:unknown):value is VideoTypographyId=>typeof value==='string'&&Object.hasOwn(definitions,value);
const scriptHasCjk=(text:string)=>/[\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff]/u.test(text);

/** Source copy and case are preserved; the selection changes actual faces and type hierarchy. */
export function typographyStyle(project:Project,content:string,role:TypographyRole='headline'):TypographyStyle|undefined{
 const id=(project.style as Project['style']&{typography?:VideoTypographyId}).typography;
 if(id===undefined)return undefined;
 if(!isVideoTypography(id))throw new RangeError('Unknown video typography profile');
 const cjk=scriptHasCjk(content),base=definitions[id][cjk?'cjk':'latin'];
 if(role==='brand')return {fontFamily:cjk?'Clip Noto Sans TC':'Clip Manrope',file:cjk?'NotoSansTC.ttf':'Manrope.ttf',weight:650,lineHeight:1.24,trackingEm:cjk?.045:.055,sizeScale:.92,uppercase:false};
 if(role==='support')return {fontFamily:cjk?'Clip Noto Sans TC':'Clip Be Vietnam Pro',file:cjk?'NotoSansTC.ttf':'BeVietnamPro-Medium.ttf',weight:500,lineHeight:cjk?1.32:1.28,trackingEm:cjk?.018:0,sizeScale:1,uppercase:false};
 return {fontFamily:base.family,file:base.file,weight:base.weight,lineHeight:base.lineHeight,trackingEm:base.trackingEm,sizeScale:base.sizeScale,uppercase:false};
}

export function trackedTextWidth(content:string,measure:(text:string)=>number,tracking:number):number{
 const chars=Array.from(content.normalize('NFC'));
 return measure(chars.join(''))+Math.max(0,chars.length-1)*tracking;
}

const fontLoads=new Map<string,Promise<void>>();
export function unsupportedVideoGlyphs(project:Project):string[]{
 if(!project.style.typography)return [];
 const rows:[string,TypographyRole][]=[[project.brand,'brand'],...project.scenes.flatMap(scene=>sceneSubtitleLines(project,scene).map((text,index)=>[text,index?'support':'headline'] as [string,TypographyRole]))];
 const missing=new Set<string>();
 for(const[text,role]of rows){const face=typographyStyle(project,text,role)!;const ranges=coverage[face.file as keyof typeof coverage].ranges;
  for(const char of text.normalize('NFC')){if(/\s/u.test(char))continue;const code=char.codePointAt(0)!;if(!ranges.some(([a,b])=>a<=code&&code<=b))missing.add(char);}}
 return [...missing];
}
/** Load selected bundled faces before measuring, avoiding a silent fallback-font export. */
export async function prepareVideoFonts(project:Project):Promise<void>{
 if(!(project.style as Project['style']&{typography?:VideoTypographyId}).typography)return;
 if(typeof document==='undefined'||!document.fonts)throw new Error('Video fonts cannot be loaded in this browser.');
 const unsupported=unsupportedVideoGlyphs(project);if(unsupported.length)throw new Error(`The selected video font does not support: ${unsupported.slice(0,12).join(' ')}. Choose supported copy or a suitable font.`);
 const samples:[string,TypographyRole][]=project.scenes.flatMap(scene=>sceneSubtitleLines(project,scene).map((text,index)=>[text,index?'support':'headline'] as [string,TypographyRole])).filter(([text])=>!!text);
 samples.push([project.brand,'brand']);
 const needed=new Map<string,string>();
 for(const[sample,role]of samples){const style=typographyStyle(project,sample,role)!;const font=`${style.weight} 32px "${style.fontFamily}"`;needed.set(font,(needed.get(font)||'')+sample.slice(0,180));}
 await Promise.all([...needed].map(([font,sample])=>{
  const key=font+'|'+sample;
  if(!fontLoads.has(key))fontLoads.set(key,(async()=>{const faces=await document.fonts.load(font,sample);if(!faces.length||!document.fonts.check(font,sample))throw new Error('The selected video font could not be loaded. Retry before exporting.');})().catch(error=>{fontLoads.delete(key);throw error;}));
  return fontLoads.get(key)!;
 }));
}
