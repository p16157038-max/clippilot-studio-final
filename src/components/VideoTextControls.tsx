import {useId} from 'react';
import type {Project,Scene,VideoTypography} from '../types';
import {useI18n} from '../lib/i18n';
import {SUPPORTED_CAPTION_LANGUAGES,captionLanguageCode,canonicalLanguageTag,sceneCaption} from '../lib/captions';
import {VIDEO_TYPOGRAPHY,typographyStyle} from '../lib/videoTypography';

export function VideoLanguagePicker({project,onChange,disabled=false}:{project:Project;onChange:(patch:Partial<Project['brief']>)=>void;disabled?:boolean}){
 const {t}=useI18n(),id=useId();
 const selected=SUPPORTED_CAPTION_LANGUAGES.find(l=>l.id===project.brief.language);
 return <div className="video-language-control"><label htmlFor={id}>{t('影片文字語言','Video text language')}</label><select id={id} disabled={disabled} value={project.brief.language} onChange={e=>onChange({language:e.target.value as Project['brief']['language'],...(e.target.value==='custom'?{customLanguage:project.brief.customLanguage||'it'}:{})})}>{SUPPORTED_CAPTION_LANGUAGES.map(l=><option key={l.id} value={l.id}>{l.native===t(l.zh,l.en)?l.native:`${l.native} · ${t(l.zh,l.en)}`}</option>)}</select>{project.brief.language==='custom'&&<label>{t('語言代碼（例如 it、nl）','Language code, for example it or nl')}<input disabled={disabled} maxLength={32} value={project.brief.customLanguage||''} onChange={e=>onChange({customLanguage:canonicalLanguageTag(e.target.value)||e.target.value})}/></label>}<p className="video-control-note">{selected?.automaticDraft?t('只變更影片文字軌，不會翻譯簡報。請用影片語言撰寫簡報，或提供帶語言前綴的資料；介面語言與既有譯稿會保留。','This selects a video text track; it does not translate your brief. Write the brief in the video language, or use explicit language-prefixed entries. Interface language and saved tracks are preserved.'):t('請逐幕填寫此語言的譯稿；未填寫時不會用其他語言代替。內附字體涵蓋拉丁字母與繁體中文，其他文字系統需另確認。','Enter authored translations scene by scene. Missing copy is never replaced by another language. Bundled fonts cover Latin scripts and Traditional Chinese; other writing systems need separate verification.')}</p></div>;
}

export function VideoCaptionField({project,scene,onChange,disabled=false,reference}:{project:Project;scene:Scene;onChange:(patch:Partial<Scene>)=>void;disabled?:boolean;reference?:string}){
 const {t}=useI18n();const code=captionLanguageCode(project),id=useId();
 const write=(value:string)=>onChange(project.brief.language==='zh'?{lineZh:value}:project.brief.language==='vi'?{lineVi:value}:{captions:{...scene.captions,[code]:value}});
 if(project.brief.language==='both')return <div className="video-caption-fields"><label>{t('繁體中文文字','Traditional Chinese copy')}<textarea disabled={disabled} rows={2} maxLength={100} lang="zh-TW" value={scene.lineZh} onChange={e=>onChange({lineZh:e.target.value})}/></label><label>{t('越文文字','Vietnamese copy')}<textarea disabled={disabled} rows={2} maxLength={180} lang="vi" value={scene.lineVi} onChange={e=>onChange({lineVi:e.target.value})}/></label></div>;
 return <div className="video-caption-fields"><label htmlFor={id}>{t('本幕影片文字','Text shown in this scene')} · {code}</label><textarea id={id} disabled={disabled} rows={2} maxLength={project.brief.language==='zh'?100:180} lang={code} value={sceneCaption(project,scene)} onChange={e=>write(e.target.value)} placeholder={t('填寫這個語言的文字','Write this scene in the selected language')}/>{reference&&!sceneCaption(project,scene)&&<small className="video-reference-copy">{t('英文草稿參考','English draft reference')}: {reference}</small>}</div>;
}

export function VideoTypographyPicker({project,onChange,disabled=false}:{project:Project;onChange:(value:VideoTypography)=>void;disabled?:boolean}){
 const {t}=useI18n(),id=useId();const selected=VIDEO_TYPOGRAPHY.find(f=>f.id===project.style.typography),sample=project.brief.language==='zh'||project.brief.language==='both'?'讓每一個字，成為品牌的一部分。':project.brief.language==='vi'?'Một dấu ấn riêng. Một câu chuyện đáng nhớ.':'Make every word part of the story.';
 const face=typographyStyle(project,sample);
 return <div className="video-typography-control"><label htmlFor={id}>{t('影片字體與文字層級','Video typography')}</label><select id={id} disabled={disabled} value={project.style.typography||''} onChange={e=>onChange(e.target.value as VideoTypography)}>{!project.style.typography&&<option value="">{t('原版字體','Original typography')}</option>}{VIDEO_TYPOGRAPHY.map(f=><option key={f.id} value={f.id}>{t(f.labelZh,f.labelEn)}</option>)}</select><p className="video-font-sample" style={{fontFamily:face?`"${face.fontFamily}"`:undefined,fontWeight:face?.weight,letterSpacing:face?face.trackingEm+'em':undefined,lineHeight:face?.lineHeight}}>{sample}</p>{selected&&<p className="video-control-note">{t(selected.descriptionZh,selected.descriptionEn)}</p>}</div>;
}
