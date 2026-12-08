import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { Project, Scene } from '../types';
import { localizeKnownMessage, type UiLocale } from './locale';
import { characterFrameIndex, isSceneMotion, motionFrame, sceneFrameProgress } from './motion';
import { HW12_CHARACTER, hw12CharacterFrameIndex } from './character';
import { drawTreatment, isVideoTreatment } from './treatments';
import {drawCreatorFrame,drawCreatorText,isSceneDesign} from './creatorFrames';
import {isAssetRole,isCreatorSettings,isSoundtrack,isCampaignLook,isMarketingBrief,isTypography} from './creator-contract';
import {AUDIO_RATE,synthesizeSoundtrack} from './soundtrack';
import {isImportedAudio,importedAudioSamples,audioTrackBytes} from './importedAudio';
import {publicAssetUrl} from './assetUrl';
import {requireRenderService} from './renderService';
import {captionLanguageCode,captionCharacterLimit,captionReadingRate,isCaptionLanguage,isCaptionMap,isCustomLanguage,sceneCaption,sceneSubtitleLines} from './captions';
import {prepareVideoFonts,unsupportedVideoGlyphs} from './videoTypography';
import animationMetadata from '../../public/assets/character/pip-animation-metadata.json';

export const FPS = 24;
export const DIMENSIONS = { '9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720] } as const;
const jsonBlob = (value: unknown) => new Blob([JSON.stringify(value, null, 2)], { type: 'application/json;charset=utf-8' });
const idleRegistration = animationMetadata.sheets.find(sheet => sheet.file === 'pip-idle-sheet.png');

function validateProjectCore(project: Project): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  if (!project || project.schemaVersion !== 2) return { errors: ['專案格式不支援，請匯入 ClipPilot v2 專案。'], warnings };
  if(!isCaptionLanguage(project.brief?.language))errors.push('Video caption language is invalid.');
  if(project.brief?.language==='custom'&&!isCustomLanguage(project.brief.customLanguage))errors.push('Set a valid language code for the authored caption track.');
  if(project.brief&&'customLanguage'in project.brief&&!isCustomLanguage(project.brief.customLanguage))errors.push('Custom caption language code is invalid.');
  if (project.style && 'treatment' in project.style && !isVideoTreatment(project.style.treatment)) errors.push('影片構圖風格不支援。');
  if(project.style&&'soundtrack'in project.style&&!isSoundtrack(project.style.soundtrack))errors.push('配樂格式不正確。');
  if(project.style&&'campaignLook'in project.style&&!isCampaignLook(project.style.campaignLook))errors.push('Campaign visual direction is invalid.');
  if(project.style&&'typography'in project.style&&!isTypography(project.style.typography))errors.push('Video typography profile is invalid.');
  if('audioTrack'in project&&!isImportedAudio(project.audioTrack))errors.push('Imported audio is invalid.');
  if('marketing'in project&&!isMarketingBrief(project.marketing))errors.push('Campaign creative brief is invalid.');
  if('creator'in project&&!isCreatorSettings(project.creator))errors.push('創作企劃格式不正確。');
  if(project.assets?.some(asset=>'role'in asset&&!isAssetRole(asset.role)))errors.push('圖片角色格式不正確。');
  if (!project.title?.trim() || !project.brand?.trim() || !project.product?.trim()) errors.push('請填寫專案名稱、品牌與商品。');
  if (!Number.isFinite(project.price) || project.price < 0 || project.price > 1000000) errors.push('商品售價必須是有效的非負金額。');
  if (!project.scenes?.length || project.scenes.length > 20) errors.push('請保留 1–20 個分鏡。');
  const sceneIds = new Set<string>(), assetIds = new Set((project.assets || []).map(a => a.id));
  if (assetIds.size !== project.assets?.length) errors.push('素材 ID 重複。');
  const approved = [...(project.facts || []).filter(f => f.approved).map(f => f.id), ...(project.wiki || []).filter(w => w.approved).map(w => w.id)];
  const allowed = new Set(approved);
  const allSources = [...(project.facts || []).map(f => f.id), ...(project.wiki || []).map(w => w.id)];
  if (new Set(allSources).size !== allSources.length) errors.push('來源 ID 重複，無法唯一追溯。');
  const factText = [...(project.facts || []).filter(f => f.approved).map(f => f.value), ...(project.wiki || []).filter(w => w.approved).map(w => w.content)].join(' ');
  if (!(project.facts || []).some(f => f.approved && f.source?.trim())) errors.push('至少需要一筆已確認且有來源的商品事實。');
  let total = 0;
  for (const [i, scene] of (project.scenes || []).entries()) {
    const prefix = `分鏡 ${i + 1}`;
    if (!scene.id || sceneIds.has(scene.id)) errors.push(`${prefix} 的 ID 空白或重複。`);
    sceneIds.add(scene.id);
    if (!assetIds.has(scene.assetId)) errors.push(`${prefix} 缺少可用圖片。`);
    if (!Number.isFinite(scene.duration) || scene.duration < 1 || scene.duration > 20) errors.push(`${prefix} 秒數須介於 1–20 秒。`);
    else total += Math.round(scene.duration * FPS) / FPS;
    if ('motion' in scene && !isSceneMotion(scene.motion)) errors.push(`${prefix} 的鏡頭運動格式不正確。`);
    if('design'in scene&&(!isSceneDesign(scene.design)||(scene.design?.secondaryAssetId&&!assetIds.has(scene.design.secondaryAssetId))))errors.push(`${prefix} 的創作編排或第二張圖片格式不正確。`);
    if('captions'in scene&&!isCaptionMap(scene.captions))errors.push(`${prefix}: caption language tracks are invalid.`);
    if (!scene.lineZh?.trim() && (project.brief.language === 'zh'||project.brief.language === 'both')) errors.push(`${prefix} 尚未填寫中文字幕。`);
    if (!scene.lineVi?.trim() && (project.brief.language === 'vi'||project.brief.language === 'both')) errors.push(`${prefix} 尚未填寫越南文字幕。`);
    if(!['zh','vi','both'].includes(project.brief.language)&&!sceneCaption(project,scene).trim())errors.push(`${prefix}: write the selected ${captionLanguageCode(project)} caption before export.`);
    if ((scene.lineZh?.length || 0) > 100 || (scene.lineVi?.length || 0) > 180) errors.push(`${prefix} 字幕過長，請拆分鏡頭以維持可讀性。`);
    if(sceneSubtitleLines(project,scene).some(text=>Array.from(text).length>captionCharacterLimit(text)))errors.push(`${prefix}: the selected caption is too long; split this scene.`);
    if (!scene.sourceIds?.length) errors.push(`${prefix} 尚未連結已確認來源。`);
    if (scene.sourceIds?.some(id => !allowed.has(id))) errors.push(`${prefix} 引用了未確認或不存在的來源。`);
    const citedText = [...(project.facts || []).filter(f => scene.sourceIds.includes(f.id) && f.approved).map(f => f.value), ...(project.wiki || []).filter(w => scene.sourceIds.includes(w.id) && w.approved).map(w => w.content)].join(' ');
    const text = [scene.lineZh||'',scene.lineVi||'',...Object.values(isCaptionMap(scene.captions)?scene.captions:{})].join(' ');
    const amounts = [...text.matchAll(/(?:NT\$|NTD|TWD|新臺幣|新台幣)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:元|塊)/gi)];
    for (const amount of amounts) {
      const number = Number((amount[1] || amount[2]).replaceAll(',', ''));
      if (number !== project.price) errors.push(`${prefix} 售價 ${number} 與專案售價 ${project.price} 不一致。`);
      if (!new RegExp(`(?:^|\\D)${String(number).replace('.', '\\.')}元|(?:NT\\$|NTD|TWD)\\s*${number}(?:\\D|$)`, 'i').test(citedText.replaceAll(',', ''))) errors.push(`${prefix} 的價格尚未獲得該鏡頭來源支持。`);
    }
    for (const term of ['買一送一', '限時優惠', '免費', '零糖', '無糖', '治療', '減肥', '排毒', '有機', '100%天然', '全台第一', '世界第一']) {
      if (text.includes(term) && !citedText.includes(term)) errors.push(`${prefix} 的「${term}」缺少引用來源，請修改或補充事實。`);
    }
    for(const match of text.matchAll(/\bfree(?:\s+shipping)?\b|\bbuy\s*1\s*get\s*1\b|miễn phí|giảm cân|không đường/gi))if(!citedText.toLocaleLowerCase().includes(match[0].toLocaleLowerCase()))errors.push(`${prefix} 的外文優惠或功效敘述缺少來源。`);
    if (!scene.title?.trim()) warnings.push(`${prefix} 沒有標題。`);
    if ((scene.lineZh?.length || 0) / scene.duration > 8) warnings.push(`${prefix} 中文字幕偏快，建議延長秒數或精簡。`);
    if(!['zh','vi','both'].includes(project.brief.language)&&Array.from(sceneCaption(project,scene)).length/scene.duration>captionReadingRate(captionLanguageCode(project)))warnings.push(`${prefix}: the selected caption is fast; allow more reading time.`);
  }
  if (total > 120) errors.push('影片總長度最多 120 秒。');
  if (total < 5) errors.push('影片總長度至少 5 秒。');
  if (!(project.brief.aspect in DIMENSIONS)) errors.push('影片比例不支援。');
  if (Math.abs(total - project.brief.duration) > .2) warnings.push(`目前分鏡總長 ${total.toFixed(1)} 秒，與企劃目標 ${project.brief.duration} 秒不同；輸出以實際分鏡為準。`);
  if (!factText.includes(String(project.price))) warnings.push('建議在已確認事實中明確登錄售價。');
  if(!errors.length&&project.style.typography){const missing=unsupportedVideoGlyphs(project);if(missing.length)errors.push(`The selected video font does not support: ${missing.slice(0,12).join(' ')}. Choose supported copy or a suitable font.`);}
  warnings.push('規則檢查無法代替人工查核；輸出前仍須確認品牌、價格、圖片權利與文案。');
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

export function validateProject(project: Project, locale: UiLocale = 'zh-TW'): { errors: string[]; warnings: string[] } {
  const result = validateProjectCore(project);
  return { errors: result.errors.map(text => localizeKnownMessage(text, locale)), warnings: result.warnings.map(text => localizeKnownMessage(text, locale)) };
}

function timeline(project: Project) {
  let cursor = 0;
  return project.scenes.map(scene => {
    const frames = Math.round(scene.duration * FPS), startFrame = cursor;
    cursor += frames;
    return { scene, frames, startFrame, endFrame: cursor };
  });
}

export function buildSrt(project: Project): string {
  const time = (frame: number) => {
    const ms = Math.round(frame / FPS * 1000);
    return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
  };
  return timeline(project).map(({ scene, startFrame, endFrame }, i) => `${i + 1}\n${time(startFrame)} --> ${time(endFrame)}\n${sceneSubtitleLines(project,scene).join('\n')}\n`).join('\n');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function imageFrom(src: string): Promise<HTMLImageElement> {
  if (!/^data:image\/(?:png|jpe?g|webp);base64,/i.test(src) && !/^\/assets\/(?:demo|character)\/[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp)$/i.test(src)) throw new Error('圖片來源不支援，請重新上傳原始 PNG、JPG 或 WebP。');
  const image = new Image(); image.decoding = 'async';
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('圖片讀取失敗，請檢查素材。')); image.src = publicAssetUrl(src); });
  return image;
}

function lines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const output: string[] = []; let line = '';
  for (const char of text) {
    if (char === '\n') { output.push(line); line = ''; continue; }
    if (ctx.measureText(line + char).width > maxWidth && line) { output.push(line); line = char; }
    else line += char;
  }
  if (line) output.push(line);
  return output;
}

function drawLegacyFrame(ctx: CanvasRenderingContext2D, project: Project, scene: Scene, image: HTMLImageElement, width: number, height: number, progress: number, character?: HTMLImageElement): void {
  const portrait = height > width, theme = project.style.theme;
  const base = theme === 'sage' ? '#122d27' : theme === 'noir' ? '#121116' : '#271d2c';
  const accent = theme === 'sage' ? '#d7e3c3' : '#e0c79c';
  const frame = motionFrame(image.naturalWidth, image.naturalHeight, width, height, progress, scene.motion);
  ctx.fillStyle = base; ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, frame.x, frame.y, frame.width, frame.height);
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, 'rgba(14,10,18,.48)'); shade.addColorStop(.35, 'rgba(14,10,18,.02)'); shade.addColorStop(.65, 'rgba(14,10,18,.45)'); shade.addColorStop(1, 'rgba(14,10,18,.94)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
  const pad = width * .075, scaleText = Math.min(width / 720, height / 950);
  ctx.textBaseline = 'top'; ctx.fillStyle = accent; ctx.font = `500 ${Math.round(16 * scaleText)}px Arial, sans-serif`;
  ctx.fillText('CLIPPILOT  /  PRODUCT FILM', pad, height * .046);
  ctx.fillStyle = '#fff8ed'; ctx.font = `500 ${Math.round(24 * scaleText)}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
  if(project.style.typography)drawCreatorText(ctx,project.brand,{x:pad,y:height*.082,width:width-2*pad,height:height*.075},Math.round(24*scaleText),'#fff8ed',500,1,1,project,'brand');
  else ctx.fillText(project.brand, pad, height * .082);
  const visibleText = sceneCaption(project,scene);
  let fontSize = Math.round((portrait ? 43 : 34) * scaleText), wrapped: string[];
  do { ctx.font = `600 ${fontSize}px "Noto Serif TC", "Microsoft JhengHei", serif`; wrapped = lines(ctx, visibleText, width - 2 * pad); if (wrapped.length > 3) fontSize -= 2; } while (wrapped.length > 3 && fontSize > 18);
  const lineHeight = fontSize * 1.42;
  let y = height * (portrait ? .70 : .64);
  if (wrapped.length > 2) y -= lineHeight * .5;
  ctx.fillStyle = '#fffaf0';
  if(project.style.typography){y=height*(portrait?.70:.64);drawCreatorText(ctx,visibleText,{x:pad,y,width:width-2*pad,height:height*(project.brief.language==='both'?.14:.22)},Math.round((portrait?43:34)*scaleText),'#fffaf0',600,1,1,project);y+=height*.16;}
  else{wrapped.forEach((line, i) => ctx.fillText(line, pad, y + i * lineHeight));y += wrapped.length * lineHeight + height * .018;}
  if (project.brief.language === 'both') {
    const viSize = Math.round((portrait ? 22 : 20) * scaleText);
    ctx.font = `400 ${viSize}px Arial, sans-serif`; ctx.fillStyle = '#eee2d4';
    const viLines = lines(ctx, scene.lineVi, width - 2 * pad);
    if(project.style.typography)drawCreatorText(ctx,scene.lineVi,{x:pad,y,width:width-2*pad,height:height*.09},viSize,'#eee2d4',400,1,1,project,'support');
    else viLines.forEach((line, i) => ctx.fillText(line, pad, y + i * viSize * 1.35));
  }
  ctx.strokeStyle = 'rgba(224,199,156,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, height * .93); ctx.lineTo(width - pad, height * .93); ctx.stroke();
  ctx.font = `400 ${Math.round(15 * scaleText)}px Arial, sans-serif`; ctx.fillStyle = accent;
  ctx.fillText('CLIPPILOT STUDIO', pad, height * .951);
  if (character && project.style.characterInVideo) {
    const hw12 = /\/xiaoying-motion-atlas\.png(?:[?#]|$)/.test(character.currentSrc || character.src || '');
    const sprite = /\/pip-idle-sheet\.png(?:[?#]|$)/.test(character.currentSrc || character.src || '');
    const ch = height * .24;
    if (hw12) {
      const cellWidth = character.naturalWidth / HW12_CHARACTER.columns, cellHeight = character.naturalHeight / HW12_CHARACTER.rows;
      const index = hw12CharacterFrameIndex(progress * scene.duration), cw = ch * cellWidth / cellHeight;
      ctx.drawImage(character, index % HW12_CHARACTER.columns * cellWidth, Math.floor(index / HW12_CHARACTER.columns) * cellHeight, cellWidth, cellHeight, width - cw - width * .02, height * .40, cw, ch);
    } else if (sprite) {
      const cellWidth = character.naturalWidth / 3, cellHeight = character.naturalHeight / 2;
      const index = characterFrameIndex(progress * scene.duration), cw = ch * cellWidth / cellHeight;
      const registration = idleRegistration?.frames.find(frame => frame.index === index)?.translation;
      const dx = registration && idleRegistration ? registration.x / idleRegistration.cellWidth * cw : 0;
      const dy = registration && idleRegistration ? registration.y / idleRegistration.cellHeight * ch : 0;
      ctx.drawImage(character, index % 3 * cellWidth, Math.floor(index / 3) * cellHeight, cellWidth, cellHeight, width - cw - width * .02 + dx, height * .40 + dy, cw, ch);
    } else {
      const cw = ch * character.naturalWidth / character.naturalHeight;
      ctx.drawImage(character, width - cw - width * .02, height * .40, cw, ch);
    }
  }
  // Fade the complete composed shot to black, including captions and character.
  if (frame.opacity < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - frame.opacity})`; ctx.fillRect(0, 0, width, height); }
}

export function drawFrame(ctx: CanvasRenderingContext2D, project: Project, scene: Scene, image: HTMLImageElement, width: number, height: number, progress: number, character?: HTMLImageElement,secondary?:HTMLImageElement): void {
  if (!scene.design&&!project.style.treatment) { drawLegacyFrame(ctx,project,scene,image,width,height,progress,character); return; }
  const plan=scene.design?drawCreatorFrame(ctx,project,scene,image,width,height,progress,secondary):drawTreatment(ctx,project,scene,image,width,height,progress);
  if(character&&project.style.characterInVideo){
    const hw12=/\/xiaoying-motion-atlas\.png(?:[?#]|$)/.test(character.currentSrc||character.src||'');
    const columns=hw12?HW12_CHARACTER.columns:1,rows=hw12?HW12_CHARACTER.rows:1;
    const cellWidth=character.naturalWidth/columns,cellHeight=character.naturalHeight/rows;
    const index=hw12?hw12CharacterFrameIndex(progress*scene.duration):0;
    const scale=Math.min(plan.character.width/cellWidth,plan.character.height/cellHeight);
    const cw=cellWidth*scale,ch=cellHeight*scale;
    ctx.drawImage(character,index%columns*cellWidth,Math.floor(index/columns)*cellHeight,cellWidth,cellHeight,plan.character.x+(plan.character.width-cw)/2,plan.character.y+(plan.character.height-ch)/2,cw,ch);
  }
  const frame=scene.design?{opacity:'opacity'in plan?plan.opacity:1}:motionFrame(image.naturalWidth,image.naturalHeight,'image'in plan?plan.image.width:width,'image'in plan?plan.image.height:height,progress,scene.motion);
  if(frame.opacity<1){ctx.fillStyle=`rgba(0,0,0,${1-frame.opacity})`;ctx.fillRect(0,0,width,height);}
}

async function exportVideoCore(project: Project, onProgress?: (percent: number, label?: string) => void, signal?: AbortSignal): Promise<{ mp4: Blob; srt: Blob; json: Blob; manifest: Blob; filename: string }> {
  const snapshot = structuredClone(project);
  const result = validateProject(snapshot);
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  if (!('VideoEncoder' in window)) return serverExport(snapshot, onProgress, signal);
  const [width, height] = DIMENSIONS[snapshot.brief.aspect];
  const config: VideoEncoderConfig = { codec: 'avc1.420028', width, height, bitrate: 4000000, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } };
  const supported = await VideoEncoder.isConfigSupported(config);
  if (!supported.supported) return serverExport(snapshot, onProgress, signal);
  const hasAudio=!!snapshot.audioTrack||(!!snapshot.style.soundtrack&&snapshot.style.soundtrack!=='none');
  const audioConfig:AudioEncoderConfig={codec:'mp4a.40.2',sampleRate:AUDIO_RATE,numberOfChannels:1,bitrate:96000};
  if(hasAudio&&(!('AudioEncoder'in window)||!('AudioData'in window)||!(await AudioEncoder.isConfigSupported(audioConfig)).supported)){
    try{return await serverExport(snapshot,onProgress,signal);}catch(error){if(signal?.aborted)throw error;throw new Error('此瀏覽器無法編碼 AAC 配樂。請選擇「無配樂」後輸出，或使用附帶的本機服務。 / This browser cannot encode AAC music. Choose No soundtrack or use the included local service.');}
  }
  onProgress?.(1, '讀取原始圖片');
  const images = new Map<string, HTMLImageElement>();
  for (const asset of snapshot.assets.filter(a => snapshot.scenes.some(s => s.assetId === a.id||s.design?.secondaryAssetId===a.id))) images.set(asset.id, await imageFrom(asset.src));
  const character = snapshot.style.characterInVideo ? await imageFrom(HW12_CHARACTER.atlas).catch(() => imageFrom(HW12_CHARACTER.fallback)) : undefined;
  await prepareVideoFonts(snapshot);
  await document.fonts.ready;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false }); if (!ctx) throw new Error('無法建立影片畫布。');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width, height, frameRate: FPS },...(hasAudio?{audio:{codec:'aac' as const,numberOfChannels:1,sampleRate:AUDIO_RATE}}:{}),fastStart:'in-memory',firstTimestampBehavior:'offset' });
  let encoderError: Error | undefined;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: error => { encoderError = error; } });
  const tracks = timeline(snapshot), total = tracks.at(-1)!.endFrame;
  let audioEncoder:AudioEncoder|undefined;
  try {
    encoder.configure(config);
    for (const { scene, frames, startFrame } of tracks) {
      for (let f = 0; f < frames; f++) {
        if (signal?.aborted) throw new DOMException('已取消輸出，專案仍完整保留。', 'AbortError');
        if (encoderError) throw encoderError;
        drawFrame(ctx, snapshot, scene, images.get(scene.assetId)!, width, height, sceneFrameProgress(scene, f), character,scene.design?.secondaryAssetId?images.get(scene.design.secondaryAssetId):undefined);
        const frame = new VideoFrame(canvas, { timestamp: Math.round((startFrame + f) * 1000000 / FPS), duration: Math.round(1000000 / FPS) });
        encoder.encode(frame, { keyFrame: f === 0 || f % (FPS * 2) === 0 }); frame.close();
        if (encoder.encodeQueueSize > 8 || f % 8 === 0) { await encoder.flush(); await new Promise(resolve => setTimeout(resolve, 0)); }
        onProgress?.(Math.round(3 + (startFrame + f + 1) / total * 91), `製作 ${scene.title || '分鏡'}`);
      }
    }
    await encoder.flush();
    if (encoderError) throw encoderError;
    if(hasAudio){
      const samples=snapshot.audioTrack?await importedAudioSamples(snapshot):synthesizeSoundtrack(snapshot);let audioError:Error|undefined;
      audioEncoder=new AudioEncoder({output:(chunk,meta)=>muxer.addAudioChunk(chunk,meta),error:error=>{audioError=error;}});audioEncoder.configure(audioConfig);
      for(let offset=0;offset<samples.length;offset+=1024){
        if(signal?.aborted)throw new DOMException('已取消輸出，專案仍完整保留。','AbortError');
        const data=samples.slice(offset,Math.min(offset+1024,samples.length));
        const audio=new AudioData({format:'f32',sampleRate:AUDIO_RATE,numberOfFrames:data.length,numberOfChannels:1,timestamp:Math.round(offset/AUDIO_RATE*1000000),data});
        audioEncoder.encode(audio);audio.close();if(audioError)throw audioError;
        if(audioEncoder.encodeQueueSize>24){await audioEncoder.flush();await new Promise(resolve=>setTimeout(resolve,0));}
      }
      await audioEncoder.flush();if(audioError)throw audioError;
    }
    muxer.finalize();
  } finally { if (encoder.state !== 'closed') encoder.close();if(audioEncoder&&audioEncoder.state!=='closed')audioEncoder.close(); }
  const mp4 = new Blob([target.buffer], { type: 'video/mp4' }), srt = new Blob([buildSrt(snapshot)], { type: 'application/x-subrip;charset=utf-8' }), json = jsonBlob(snapshot);
  const hash = async (blob: Blob) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
  const manifest = jsonBlob({ schemaVersion: 1, projectId: snapshot.id, title: snapshot.title, createdAt: new Date().toISOString(), engine: 'WebCodecs AVC + mp4-muxer', audio: hasAudio?{codec:'AAC',soundtrack:snapshot.audioTrack?'imported':snapshot.style.soundtrack,sampleRate:AUDIO_RATE,channels:1,source:snapshot.audioTrack?'user-provided audio':'original procedural instrumental',...(snapshot.audioTrack?{originalSha256:await hash(new Blob([new Uint8Array(audioTrackBytes(snapshot.audioTrack))]))}:{})}:'silent', width, height, fps: FPS, frames: total, duration: total / FPS, snapshotSha256: await hash(json), files: { 'film.mp4': await hash(mp4), 'subtitles.srt': await hash(srt), 'project.json': await hash(json) }, scenes: tracks.map(t => ({ id: t.scene.id, assetId: t.scene.assetId, sourceIds: t.scene.sourceIds, startFrame: t.startFrame, endFrame: t.endFrame })) });
  const filename = `${snapshot.title.replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').slice(0, 65) || 'ClipPilot'}-${snapshot.brief.aspect.replace(':', 'x')}`;
  onProgress?.(100, '影片、字幕與專案已從同一版本完成');
  return { mp4, srt, json, manifest, filename };
}

async function serverExport(project: Project, onProgress?: (percent: number, label?: string) => void, signal?: AbortSignal) {
  try { await requireRenderService(signal); }
  catch(error){if(signal?.aborted)throw error;throw new Error('未找到可用的 ClipPilot 本機輸出服務，因此未傳送專案。請使用支援的瀏覽器，或先啟動本機服務。 / No ready ClipPilot render service was found, so the project was not sent. Use a supported browser or start the local service.');}
  let response: Response;
  try { response = await fetch('/api/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project }), signal }); }
  catch { throw new Error('這個瀏覽器不支援 MP4 編碼。請使用最新版 Chrome／Edge，或啟動本機 ClipPilot 後端再輸出。'); }
  if (!response.ok) throw new Error('無法啟動後端輸出，請使用 Chrome／Edge 或確認本機服務已啟動。');
  const job = await response.json(); const jobId = job.jobId || job.job_id;
  let status: { status: string; progress?: number; files?: Record<string, string> | string[]; error?: string };
  for (;;) {
    if (signal?.aborted) throw new DOMException('已取消等待，專案仍完整保留。', 'AbortError');
    const poll = await fetch(`/api/render/${encodeURIComponent(jobId)}`, { signal }); if (!poll.ok) throw new Error('影片輸出狀態讀取失敗。');
    status = await poll.json();
    if (['completed', 'complete', 'done', 'succeeded'].includes(status.status)) break;
    if (['failed', 'error'].includes(status.status)) throw new Error(status.error || '影片輸出失敗，專案仍完整保留。');
    onProgress?.(status.progress || 5, '本機影片輸出中');
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  const get = async (filename: string) => { const file = await fetch(`/api/render/${encodeURIComponent(jobId)}/${filename}`, { signal }); if (!file.ok) throw new Error(`輸出檔 ${filename} 讀取失敗。`); return file.blob(); };
  const [mp4, srt, json, manifest] = await Promise.all(['film.mp4', 'subtitles.srt', 'project.json', 'manifest.json'].map(get));
  onProgress?.(100, '完成');
  return { mp4, srt, json, manifest, filename: `ClipPilot-${project.id}` };
}

export async function exportVideo(project: Project, onProgress?: (percent: number, label?: string) => void, signal?: AbortSignal, locale: UiLocale = 'zh-TW') {
  try { return await exportVideoCore(project, (percent, label) => onProgress?.(percent, label ? localizeKnownMessage(label, locale) : undefined), signal); }
  catch (error) {
    if (error instanceof DOMException) throw new DOMException(localizeKnownMessage(error.message, locale), error.name);
    if (error instanceof Error) throw new Error(localizeKnownMessage(error.message, locale));
    throw error;
  }
}
