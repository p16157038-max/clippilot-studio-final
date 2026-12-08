import type { Asset, Project } from '../types';
import {sceneSubtitleLines,captionLanguageCode,captionReadingRate} from './captions';
import type { UiLocale } from './locale';
import { validateProject } from './video';

export type ProductionDestination = 'studio' | 'wiki' | 'shotcoach' | 'director' | 'campaign';
export type ReviewCheck = 'facts' | 'rights' | 'playback';
export const REVIEW_CHECKS: ReviewCheck[] = ['facts', 'rights', 'playback'];
export interface ProductionReview { fingerprint: string; checked: ReviewCheck[] }
export interface ImageDimensions { width: number; height: number }
export interface ProductionTask { id: string; title: string; reason: string; action: string; destination: ProductionDestination; sceneId?: string }
export interface SceneCoverage {
  id: string; index: number; title: string; assetId: string; image?: string; imageName?: string;
  origin?: string; repeatedFrom?: number; sourceIds: string[]; sourcesReady: boolean;
  copyReady: boolean; duration: number; durationReady: boolean; start: number; end: number;
  dimensions?: ImageDimensions; lowResolution: boolean; captionPressure: boolean;
}
export interface ProductionPlan {
  fingerprint: string; scenes: SceneCoverage[];
  metrics: { sceneCount: number; assignedImages: number; distinctImages: number; supportedScenes: number; duration: number; width: number; height: number };
  steps: { id: string; title: string; detail: string; done: boolean; destination: ProductionDestination }[];
  validation: { errors: string[]; warnings: string[] }; advisories: ProductionTask[]; nextTask: ProductionTask;
}
const translate = (locale: UiLocale, zh: string, en: string) => locale === 'en' ? en : zh;
function captionTooDense(text:string,language:string,seconds:number):boolean {
  if(language==='vi')return text.trim().split(/\s+/u).filter(Boolean).length/seconds>3;
  if(language.startsWith('zh'))return Array.from(text).length/seconds>8;
  return Array.from(text).length/seconds>captionReadingRate(language);
}

function changeToken(text: string): string {
  let first = 0x811c9dc5, second = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    first = Math.imul(first ^ unit, 0x01000193);
    second = Math.imul(second ^ unit, 0x85ebca6b);
  }
  return `${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0).toString(16).padStart(8, '0')}-${text.length}`;
}
const assetTokens = new WeakMap<Asset, { src: string; token: string }>();
/** A local change detector, not a security hash or a commercial-quality score. */
export function productionFingerprint(project: Project): string {
  // Photo bytes can be megabytes long. Reuse their token while their source is
  // unchanged, so typing a caption does not rescan every original photograph.
  const assets = project.assets.map(asset => {
    let cached = assetTokens.get(asset);
    if (!cached || cached.src !== asset.src) { cached = { src: asset.src, token: changeToken(asset.src) }; assetTokens.set(asset, cached); }
    return { ...asset, src: cached.token };
  });
  return `p3-${changeToken(JSON.stringify({ ...project, assets }))}`;
}
export function reviewStorageKey(projectId: string): string { return `clippilot.production-review.v1:${encodeURIComponent(projectId)}`; }
export function readProductionReview(value: unknown, fingerprint: string): ProductionReview {
  if (!value || typeof value !== 'object' || (value as ProductionReview).fingerprint !== fingerprint) return { fingerprint, checked: [] };
  const stored = (value as ProductionReview).checked;
  return { fingerprint, checked: Array.isArray(stored) ? REVIEW_CHECKS.filter(id => stored.includes(id)) : [] };
}
export function updateProductionReview(review: ProductionReview, fingerprint: string, id: ReviewCheck, checked: boolean): ProductionReview {
  const current = readProductionReview(review, fingerprint);
  return { fingerprint, checked: REVIEW_CHECKS.filter(item => item === id ? checked : current.checked.includes(item)) };
}
export function isProductionReviewed(review: ProductionReview, fingerprint: string): boolean {
  return readProductionReview(review, fingerprint).checked.length === REVIEW_CHECKS.length;
}

export function buildProductionPlan(project: Project, locale: UiLocale = 'zh-TW', dimensions: Record<string, ImageDimensions> = {}): ProductionPlan {
  const t = (zh: string, en: string) => translate(locale, zh, en);
  const fingerprint = productionFingerprint(project), validation = validateProject(project, locale);
  const [width, height] = project.brief.aspect === '16:9' ? [1280, 720] : project.brief.aspect === '1:1' ? [720, 720] : [720, 1280];
  const approvedSources = new Set([...project.facts, ...project.wiki].filter(source => source.approved && source.source.trim() && ('value' in source ? source.value.trim() : source.content.trim())).map(source => source.id));
  let cursor = 0;
  const firstImage = new Map<string, number>();
  const scenes: SceneCoverage[] = project.scenes.map((scene, index) => {
    const asset = project.assets.find(item => item.id === scene.assetId), candidate = asset?.src.trim() || '';
    const image = isEmbeddedProductionImage(candidate) || /^\/assets\/demo\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(candidate) ? candidate : undefined;
    const start = cursor, durationReady = Number.isFinite(scene.duration) && scene.duration >= 1 && scene.duration <= 20;
    cursor += durationReady ? Math.round(scene.duration * 24) / 24 : 0;
    const repeatedFrom = image ? firstImage.get(image) : undefined;
    if (image && repeatedFrom === undefined) firstImage.set(image, index + 1);
    const size = image ? dimensions[image] : undefined;
    const validSize = size && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0 ? size : undefined;
    const copyReady = sceneSubtitleLines(project,scene).every(text=>!!text.trim());
    return { id: scene.id, index: index + 1, title: scene.title, assetId: scene.assetId, image, imageName: asset?.name, origin: asset?.origin,
      repeatedFrom, sourceIds: [...scene.sourceIds], sourcesReady: scene.sourceIds.length > 0 && scene.sourceIds.every(id => approvedSources.has(id)),
      copyReady, duration: scene.duration, durationReady, start, end: cursor, dimensions: validSize,
      lowResolution: !!validSize && (validSize.width < width || validSize.height < height),
      captionPressure: durationReady && sceneSubtitleLines(project,scene).some((text,index)=>captionTooDense(text,project.brief.language==='both'?(index===0?'zh-TW':'vi'):captionLanguageCode(project),scene.duration)) };
  });
  const assignedImages = scenes.filter(scene => !!scene.image).length;
  const supportedScenes = scenes.filter(scene => scene.sourcesReady).length;
  for (const scene of scenes) {
    if (!scene.image && project.assets.some(asset => asset.id === scene.assetId)) validation.errors.push(t(`第 ${scene.index} 幕的照片格式不支援，請重新上傳 PNG、JPG 或 WebP。`, `Scene ${scene.index} has an unsupported photo source. Upload a PNG, JPG or WebP again.`));
    if (scene.sourceIds.some(id => [...project.facts, ...project.wiki].some(source => source.id === id && source.approved && (!source.source.trim() || !('value' in source ? source.value.trim() : source.content.trim()))))) validation.errors.push(t(`第 ${scene.index} 幕的核准依據缺少內容或來源說明。`, `Scene ${scene.index} has an approved reference without content or source details.`));
  }
  const factsReady = !!project.brand.trim() && !!project.product.trim() && Number.isFinite(project.price) && project.price >= 0 && project.facts.some(source => source.approved && source.source.trim() && source.value.trim());
  const steps = [
    { id: 'facts', title: t('整理品牌依據', 'Ground the brand'), detail: t('商品、售價與核准來源', 'Product, price and approved sources'), done: factsReady && scenes.length > 0 && supportedScenes === scenes.length, destination: 'wiki' as const },
    { id: 'images', title: t('準備每幕照片', 'Prepare every shot'), detail: t(`${assignedImages} / ${scenes.length} 幕已指定圖片`, `${assignedImages} / ${scenes.length} scenes have an image`), done: scenes.length > 0 && assignedImages === scenes.length, destination: 'shotcoach' as const },
    { id: 'edit', title: t('打磨分鏡與字幕', 'Refine scenes and captions'), detail: t('秒數、文字與素材契約', 'Timing, copy and source contracts'), done: validation.errors.length === 0, destination: 'studio' as const },
    { id: 'story', title: t('比較故事取捨', 'Consider the story'), detail: t('在導演會議室並排試映', 'Screen two takes in the Director’s Room'), done: false, destination: 'director' as const },
  ];
  const advisories: ProductionTask[] = [];
  for (const scene of scenes) {
    if (scene.repeatedFrom !== undefined) advisories.push({ id: `repeat:${scene.id}`, title: t(`第 ${scene.index} 幕沿用同一張照片`, `Scene ${scene.index} reuses a photograph`), reason: t(`圖片與第 ${scene.repeatedFrom} 幕完全相同。可保留作為呼應，或補拍另一個角度。`, `The image source is identical to scene ${scene.repeatedFrom}. Keep it as a deliberate echo, or shoot a different angle.`), action: t('規劃另一個角度', 'Plan another angle'), destination: 'shotcoach', sceneId: scene.id });
    if (scene.lowResolution) advisories.push({ id: `resolution:${scene.id}`, title: t(`第 ${scene.index} 幕可能需要較大原圖`, `Scene ${scene.index} may need a larger original`), reason: t(`原圖 ${scene.dimensions!.width}×${scene.dimensions!.height}，輸出 ${width}×${height}；填滿畫面可能放大或裁切。請實際檢查。`, `Original ${scene.dimensions!.width}×${scene.dimensions!.height}, output ${width}×${height}. Filling the frame can enlarge or crop it. Inspect the preview.`), action: t('檢查照片與裁切', 'Inspect photo and crop'), destination: 'studio', sceneId: scene.id });
    if (scene.captionPressure) advisories.push({ id: `caption:${scene.id}`, title: t(`第 ${scene.index} 幕字幕需要留意`, `Check the reading time in scene ${scene.index}`), reason: t('超過閱讀參考值：中文每秒 8 字、越文每秒 3 詞，其他拉丁語言每秒 24 字元；延長停留或減少文字後，再完整播放。', 'Above the reading reference: 8 Chinese characters, 3 Vietnamese words, or 24 characters in other Latin languages per second. Try a longer hold or less copy, then play it through.'), action: t('調整本幕字幕', 'Refine this caption'), destination: 'studio', sceneId: scene.id });
  }
  let nextTask: ProductionTask;
  const missingPhoto = scenes.find(scene => !scene.image), missingSources = scenes.find(scene => !scene.sourcesReady), missingCopy = scenes.find(scene => !scene.copyReady || !scene.durationReady);
  if (!factsReady || missingSources) nextTask = { id: 'sources', title: t('先讓商品資訊有依據。', 'Start with facts you can stand behind.'), reason: missingSources ? t(`第 ${missingSources.index} 幕缺少完整核准來源，先確認這幕說的內容。`, `Scene ${missingSources.index} needs complete approved source references. Confirm what this scene says.`) : t('確認品牌、商品、售價及至少一筆有來源的核准事實。', 'Confirm the brand, product, price and at least one sourced, approved fact.'), action: t('整理品牌 Wiki', 'Open Brand Wiki'), destination: 'wiki', sceneId: missingSources?.id };
  else if (missingPhoto) nextTask = { id: 'photo', title: t('下一步，補齊這一幕的畫面。', 'Give this scene its own picture.'), reason: t(`第 ${missingPhoto.index} 幕「${missingPhoto.title}」尚未指定可用照片。`, `Scene ${missingPhoto.index}, “${missingPhoto.title}”, has no assigned photograph.`), action: t('準備這一幕', 'Prepare this scene'), destination: 'shotcoach', sceneId: missingPhoto.id };
  else if (missingCopy || validation.errors.length) nextTask = { id: 'edit', title: t('先處理會阻擋輸出的問題。', 'Resolve what would block the export.'), reason: validation.errors[0] || t('補齊本幕字幕與有效秒數。', 'Complete the captions and valid timing.'), action: t('回到分鏡剪輯', 'Open the scene editor'), destination: 'studio', sceneId: missingCopy?.id };
  else nextTask = { id: 'review', title: t('準備好了，讓自己成為最後一位觀眾。', 'Ready for a final viewing.'), reason: t('資料契約已通過。完整播放並核對售價、圖片權利與字幕，再製作成片。', 'The data contracts pass. Watch the whole film and check the price, image rights and captions before creating the final file.'), action: t('開始最後試映', 'Start the final screening'), destination: 'studio' };
  return { fingerprint, scenes, metrics: { sceneCount: scenes.length, assignedImages, distinctImages: firstImage.size, supportedScenes, duration: cursor, width, height }, steps, validation, advisories, nextTask };
}

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
export const isEmbeddedProductionImage = (src: string): boolean => /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(src);

/** No scripts or external requests: images must be explicitly embedded by the caller. */
export function buildProductionBrief(project: Project, review: ProductionReview, locale: UiLocale = 'zh-TW', embeddedImages: Record<string, string> = {}, createdAt = ''): string {
  const t = (zh: string, en: string) => translate(locale, zh, en), plan = buildProductionPlan(project, locale);
  const checked = readProductionReview(review, plan.fingerprint).checked;
  const sourceRows = [...project.facts.map(item => ({ ...item, title: item.label, text: item.value })), ...project.wiki.map(item => ({ ...item, text: item.content }))];
  const checkNames: Record<ReviewCheck, string> = { facts: t('品牌與售價已人工核對', 'Brand and price manually checked'), rights: t('圖片與文案使用權已確認', 'Image and copy rights confirmed'), playback: t('已完整播放並檢查字幕與裁切', 'Full playback, captions and crop reviewed') };
  return `<!doctype html><html lang="${locale === 'en' ? 'en' : 'zh-Hant'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src 'none'"><title>${escapeHtml(project.title)} — ${t('製作手冊', 'Production brief')}</title><style>*{box-sizing:border-box}body{margin:0;background:#f8f5ef;color:#29212d;font:16px/1.7 system-ui,sans-serif}main{max-width:1120px;margin:auto;padding:50px 32px}header{border-bottom:1px solid #bca78c;padding-bottom:28px}small,.meta{color:#70636f}h1,h2,h3{font-family:Georgia,serif;font-weight:500;line-height:1.35}h1{font-size:2.5rem;margin:12px 0}h2{font-size:1.8rem;margin-top:42px}p{white-space:pre-wrap;overflow-wrap:anywhere}.tag{display:inline-block;border:1px solid #cdbfca;padding:3px 9px;margin:3px;font-size:.8rem}.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:15px;padding:22px 0}.facts strong{display:block}.scene{display:grid;grid-template-columns:220px 1fr;gap:25px;border-top:1px solid #d5cbd1;padding:25px 0;break-inside:avoid}.scene img{width:220px;height:260px;object-fit:contain;background:#e7e0e4}.placeholder{height:200px;display:grid;place-items:center;border:1px dashed #958493;padding:20px}.scene h3{margin:0;font-size:1.45rem}.source{border-top:1px solid #d5cbd1;padding:15px 0;break-inside:avoid}.status{background:#e8e1d6;padding:18px;border-left:3px solid #a88c64}footer{border-top:1px solid #bca78c;margin-top:35px;padding-top:20px;font-size:.85rem}@media(max-width:650px){main{padding:28px 18px}.facts{grid-template-columns:1fr}.scene{grid-template-columns:1fr}.scene img{width:100%;height:240px}h1{font-size:2rem}}@media print{body{background:white}main{padding:0;max-width:none}.scene{grid-template-columns:190px 1fr}.scene img{width:190px;height:210px}@page{size:A4;margin:16mm}}</style></head><body><main><header><small>CLIPPILOT STUDIO · ${t('拍攝與交付手冊', 'PRODUCTION & HANDOFF')}</small><h1>${escapeHtml(project.title)}</h1><p>${escapeHtml(project.brand)} · ${escapeHtml(project.product)} · NT$${escapeHtml(project.price)}</p><div class="meta">${escapeHtml(createdAt)}<br>${escapeHtml(plan.fingerprint)} · ${t('本機內容識別，非安全雜湊', 'Local change identifier, not a security hash')}</div></header><section class="facts"><div><small>${t('觀看對象', 'Audience')}</small><strong>${escapeHtml(project.brief.audience)}</strong></div><div><small>${t('創作目標', 'Goal')}</small><strong>${escapeHtml(project.brief.goal)}</strong></div><div><small>${t('交付規格', 'Deliverable')}</small><strong>${project.brief.aspect} · ${plan.metrics.width}×${plan.metrics.height} · ${plan.metrics.duration.toFixed(2)}s · 24fps</strong></div></section><div class="status"><strong>${plan.validation.errors.length ? t('仍有阻擋輸出的問題', 'Export blockers remain') : t('資料契約已通過；人工確認如下', 'Data contracts pass; human review below')}</strong>${plan.validation.errors.map(item => `<p>${escapeHtml(item)}</p>`).join('')}<p>${REVIEW_CHECKS.map(id => `${checked.includes(id) ? '☑' : '☐'} ${checkNames[id]}`).join('<br>')}</p></div><h2>${t('逐幕拍攝與剪輯', 'Scene-by-scene production')}</h2>${plan.scenes.map(row => { const scene = project.scenes[row.index - 1]; const candidate = embeddedImages[row.assetId] || row.image || ''; const image = isEmbeddedProductionImage(candidate) ? `<img src="${candidate}" alt="${escapeHtml(row.imageName || row.title)}">` : `<div class="placeholder">${t('此幕沒有內嵌照片', 'No embedded photo for this scene')}</div>`; return `<article class="scene">${image}<div><small>${String(row.index).padStart(2, '0')} · ${row.start.toFixed(2)}–${row.end.toFixed(2)}s · ${escapeHtml(scene.duration)}s</small><h3>${escapeHtml(scene.title)}</h3>${sceneSubtitleLines(project,scene).map(text=>`<p>${escapeHtml(text)}</p>`).join('')}<p class="meta">${t('畫面', 'Photo')}: ${escapeHtml(row.imageName || t('未指定', 'Unassigned'))}<br>${t('素材來源', 'Image provenance')}: ${escapeHtml(row.origin || t('待確認', 'Needs confirmation'))}<br>${t('鏡頭', 'Motion')}: ${escapeHtml(scene.motion?.preset || 'still')} · ${t('引用', 'Sources')}: ${escapeHtml(scene.sourceIds.join(', ') || '—')}</p>${project.shoot?.notes[scene.id] ? `<p><strong>${t('現場筆記', 'Shoot notes')}</strong><br>${escapeHtml(project.shoot.notes[scene.id])}</p>` : ''}${row.repeatedFrom !== undefined ? `<p>${t(`與第 ${row.repeatedFrom} 幕使用同一張照片，請確認這是有意的敘事選擇。`, `Uses the same photo as scene ${row.repeatedFrom}. Confirm that this repetition is intentional.`)}</p>` : ''}</div></article>`; }).join('')}<h2>${t('品牌依據與創作規則', 'Facts and creative guidelines')}</h2>${sourceRows.map(row => `<article class="source"><span class="tag">${escapeHtml(row.id)} · ${row.approved ? t('已核准', 'Approved') : t('未核准', 'Not approved')}</span><strong>${escapeHtml(row.title)}</strong><p>${escapeHtml(row.text)}</p><small>${t('來源', 'Source')}: ${escapeHtml(row.source)}</small></article>`).join('')}<footer>${t('本手冊來自目前專案快照，可離線閱讀或列印。未發布至社群、未代表客戶核准，也不是權利授權文件。配樂依目前專案選擇，成片需另由工作室輸出並完整播放確認。', 'This brief is an offline, printable snapshot. It has not been published to social media, does not imply client approval, and is not a rights licence. Music follows the project selection; export and review the actual film separately in the studio.')}</footer></main></body></html>`;
}
