import {zipSync,strToU8} from 'fflate';
import {creatorPublishText,type CreatorConcept} from './creator';
import {exportVideo,validateProject} from './video';
import type {UiLocale} from './locale';

/** Export complete independently editable cuts; this never applies a proposal to the live project. */
export async function exportCreatorPack(concepts:CreatorConcept[],onProgress?:(percent:number,label:string)=>void,signal?:AbortSignal,locale:UiLocale='zh-TW'):Promise<Blob>{
 if(concepts.length<2||concepts.length>3)throw new Error(locale==='en'?'Choose two or three ready ideas.':'請選擇兩至三個可製作的創作方案。');
 const frozen=structuredClone(concepts);
 if(frozen.some(c=>!c.ready))throw new Error(locale==='en'?'Complete missing photos or evidence before export.':'請先補齊各方案缺少的照片與依據。');
 if(new Blob([JSON.stringify(frozen)]).size>96*1024*1024)throw new Error(locale==='en'?'These drafts are too large to package together. Export them individually.':'這組草稿過大，請分別輸出或減少素材。');
 const files:Record<string,Uint8Array>={},entries:unknown[]=[];
 for(const [index,concept]of frozen.entries()){
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  const issues=validateProject(concept.project,locale);if(issues.errors.length)throw new Error(issues.errors.join('\n'));
  const bundle=await exportVideo(concept.project,(percent,label)=>onProgress?.(Math.round((index+percent/100)/frozen.length*94),`${index+1}/${frozen.length} · ${label||concept.id}`),signal,locale);
  const folder=concept.id.replace(/[^a-z0-9_-]/gi,'-');
  for(const[name,blob]of Object.entries({ 'film.mp4':bundle.mp4,'subtitles.srt':bundle.srt,'project.json':bundle.json,'manifest.json':bundle.manifest }))files[`${folder}/${name}`]=new Uint8Array(await blob.arrayBuffer());
  const plan=concept.project.scenes.map((scene,i)=>({sceneId:scene.id,role:scene.design?.role,layout:scene.design?.layout,animation:scene.design?.animation,transition:scene.design?.transition,seconds:scene.duration,assetId:scene.assetId,secondaryAssetId:scene.design?.secondaryAssetId,photoFit:scene.design?.photoFit,copyZh:scene.lineZh,copyVi:scene.lineVi,sourceIds:scene.sourceIds,shotInstruction:concept.storyboard[i]}));
  files[`${folder}/shot-plan.json`]=strToU8(JSON.stringify({idea:concept.id,storyboard:plan,missing:concept.missing},null,2));
  const copy=creatorPublishText(concept);
  files[`${folder}/post-copy.txt`]=strToU8(copy);
  entries.push({idea:concept.id,title:concept.titleEn,projectId:concept.project.id,frames:concept.project.scenes.reduce((n,s)=>n+Math.round(s.duration*24),0),creator:concept.project.creator,sceneRoles:concept.project.scenes.map(s=>s.design?.role),sceneLayouts:concept.project.scenes.map(s=>s.design?.layout),soundtrack:concept.project.style.soundtrack||'none'});
 }
 files['campaign.json']=strToU8(JSON.stringify({schemaVersion:1,createdAt:new Date().toISOString(),source:'ClipPilot creator planning rules; no model request implied',cuts:entries},null,2));
 files['READ_ME.txt']=strToU8('Each folder is a different content plan, not a recolor. MP4, SRT, project JSON and manifest use one frozen snapshot per cut. Shot plans and post copy are drafts for review. Audio is present only when selected and encoded successfully. Original procedural music is not an AI music-provider result.\n');
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 onProgress?.(97,locale==='en'?'Packing complete campaign files':'封裝完整內容套組');
 const zip=zipSync(files,{level:3});onProgress?.(100,locale==='en'?'Campaign ready':'內容套組完成');return new Blob([zip as Uint8Array<ArrayBuffer>],{type:'application/zip'});
}
