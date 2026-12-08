import type { LibraryProject, Project, SavedVersion } from '../types';
import { localizeKnownMessage, type UiLocale } from './locale';
import { isSceneMotion } from './motion';
import {isAssetRole,isCreatorSettings,isSoundtrack,isCampaignLook,isMarketingBrief,isTypography} from './creator-contract';
import {isCaptionLanguage,isCaptionMap,isCustomLanguage} from './captions';
import {isSceneDesign} from './creatorFrames';
import {isImportedAudio} from './importedAudio';

const DB = 'clippilot-studio-v2';
function openDb(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const request = indexedDB.open(DB, 1); request.onupgradeneeded = () => request.result.createObjectStore('workspace'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
async function get<T>(key: string): Promise<T | undefined> { const db = await openDb(); return new Promise((resolve, reject) => { const tx = db.transaction('workspace', 'readonly'); const req = tx.objectStore('workspace').get(key); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); tx.oncomplete = () => db.close(); }); }
async function put(key: string, value: unknown): Promise<void> { const db = await openDb(); return new Promise((resolve, reject) => { const tx = db.transaction('workspace', 'readwrite'); tx.objectStore('workspace').put(value, key); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => { db.close(); reject(tx.error); }; }); }
export const loadProject = () => get<Project>('project');
export async function saveProject(project: Project): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('workspace', 'readwrite');
    const store = tx.objectStore('workspace');
    store.put(project, 'project');
    const request = store.get('projects');
    request.onsuccess = () => { const existing: LibraryProject[] = request.result || []; store.put([{ id: project.id, updatedAt: new Date().toISOString(), project }, ...existing.filter(row => row.id !== project.id)].slice(0, 8), 'projects'); };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export const loadProjects = async () => await get<LibraryProject[]>('projects') || [];
export const loadVersions = async () => await get<SavedVersion[]>('versions') || [];
export const saveVersions = (versions: SavedVersion[]) => put('versions', versions);

function parseProjectCore(value: unknown): Project {
  if (!value || typeof value !== 'object') throw new Error('檔案沒有可辨識的專案內容。');
  const p = value as Project;
  if (p.schemaVersion !== 2 || !p.id || !Array.isArray(p.scenes) || !Array.isArray(p.assets) || !Array.isArray(p.facts) || !Array.isArray(p.wiki) || !p.brief || !p.style) throw new Error('請選擇 ClipPilot Studio 第 2 版的專案 JSON。');
  if (p.scenes.length > 12 || p.scenes.length < 1 || p.assets.length > 24 || p.facts.length > 100 || p.wiki.length > 100) throw new Error('專案超出支援的分鏡或素材數量。');
  const text = (s: unknown, max = 1000) => typeof s === 'string' && s.length <= max;
  if (![p.title, p.brand, p.product].every(s => text(s, 200)) || !Number.isFinite(p.price) || p.price < 0 || p.price > 1000000) throw new Error('專案的商品欄位格式不正確。');
  if (!['9:16', '1:1', '16:9'].includes(p.brief.aspect) || !isCaptionLanguage(p.brief.language) || ![p.brief.audience, p.brief.goal, p.brief.tone].every(s => text(s, 1000)) || !Number.isFinite(p.brief.duration) || p.brief.duration < 5 || p.brief.duration > 120) throw new Error('創作簡報的格式不正確。');
  if(('customLanguage'in p.brief&&!isCustomLanguage(p.brief.customLanguage))||(p.brief.language==='custom'&&!isCustomLanguage(p.brief.customLanguage)))throw new Error('A valid video language tag is required.');
  if('typography'in p.style&&!isTypography(p.style.typography))throw new Error('Video typography is invalid.');
  if (!['atelier', 'noir', 'sage'].includes(p.style.theme) || typeof p.style.characterInVideo !== 'boolean' || ('treatment' in p.style && !['cinematic', 'editorial', 'kinetic'].includes(p.style.treatment as string))) throw new Error('影片風格的格式不正確。');
  if(('soundtrack'in p.style&&!isSoundtrack(p.style.soundtrack))||('creator'in p&&!isCreatorSettings(p.creator)))throw new Error('創作設定的格式不正確。');
  if('audioTrack'in p&&!isImportedAudio(p.audioTrack))throw new Error('Imported audio is invalid.');
  if(('campaignLook'in p.style&&!isCampaignLook(p.style.campaignLook))||('marketing'in p&&!isMarketingBrief(p.marketing)))throw new Error('Campaign brief or look is invalid.');
  for(const asset of p.assets)if('role'in asset&&!isAssetRole(asset.role))throw new Error('圖片角色的格式不正確。');
  for (const fact of p.facts) if (!fact || !text(fact.id, 100) || !text(fact.label, 200) || !text(fact.value, 3000) || !text(fact.source, 1000) || typeof fact.approved !== 'boolean') throw new Error('商品資料格式不正確。');
  for (const entry of p.wiki) if (!entry || !text(entry.id, 100) || !text(entry.title, 200) || !text(entry.content, 5000) || !text(entry.source, 1000) || typeof entry.approved !== 'boolean') throw new Error('品牌規範格式不正確。');
  for (const asset of p.assets) if (!asset || !text(asset.id, 100) || !text(asset.name, 500) || !text(asset.origin, 1000) || typeof asset.src !== 'string' || asset.src.length > 12 * 1024 * 1024 || !(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(asset.src) || /^\/assets\/demo\/[\w.-]+\.(png|jpg|jpeg|webp)$/.test(asset.src))) throw new Error('素材只能是有效的內嵌 PNG、JPG、WebP 或內建示範圖。');
  for (const scene of p.scenes) if (!scene || ![scene.id, scene.assetId].every(s => text(s, 100)) || !text(scene.title, 200) || !text(scene.lineZh, 300) || !text(scene.lineVi, 500) || !Number.isFinite(scene.duration) || scene.duration < 1 || scene.duration > 20 || !Array.isArray(scene.sourceIds) || !scene.sourceIds.every(id => text(id, 100))) throw new Error('分鏡資料格式不正確。');
  for(const scene of p.scenes)if('captions'in scene&&!isCaptionMap(scene.captions))throw new Error('Scene language tracks are invalid.');
  for (const scene of p.scenes) if ('motion' in scene && !isSceneMotion(scene.motion)) throw new Error('分鏡的鏡頭運動格式不正確。');
  for(const scene of p.scenes)if('design'in scene&&(!isSceneDesign(scene.design)||('secondaryAssetId'in scene.design!&&!p.assets.some(asset=>asset.id===scene.design!.secondaryAssetId))))throw new Error('分鏡創作編排的格式不正確。');
  if (p.shoot && (!Array.isArray(p.shoot.completedSceneIds) || !p.shoot.completedSceneIds.every(id => text(id, 100)) || typeof p.shoot.notes !== 'object' || p.shoot.notes === null || !Object.entries(p.shoot.notes).every(([id, note]) => text(id, 100) && text(note, 2000)))) throw new Error('拍攝清單格式不正確。');
  return { schemaVersion: 2, id: p.id, title: p.title, brand: p.brand, product: p.product, price: p.price, brief: { audience: p.brief.audience, goal: p.brief.goal, tone: p.brief.tone, language: p.brief.language,...(p.brief.customLanguage?{customLanguage:p.brief.customLanguage}:{}), duration: p.brief.duration, aspect: p.brief.aspect }, facts: p.facts.map(f => ({ id: f.id, label: f.label, value: f.value, source: f.source, approved: f.approved })), wiki: p.wiki.map(w => ({ id: w.id, title: w.title, content: w.content, source: w.source, approved: w.approved })), assets: p.assets.map(a => ({ id: a.id, name: a.name, src: a.src, origin: a.origin,...(a.role?{role:a.role}:{}) })), scenes: p.scenes.map(s => ({ id: s.id, assetId: s.assetId, title: s.title, lineZh: s.lineZh, lineVi: s.lineVi,...(s.captions?{captions:{...s.captions}}:{}), duration: s.duration, sourceIds: [...s.sourceIds], ...(s.motion ? { motion: { ...s.motion } } : {}),...(s.design?{design:{...s.design}}:{}) })), activeStrategyId: typeof p.activeStrategyId === 'string' ? p.activeStrategyId : 'imported', style: { theme: p.style.theme, characterInVideo: p.style.characterInVideo, ...('treatment' in p.style ? { treatment: p.style.treatment } : {}),...('soundtrack'in p.style?{soundtrack:p.style.soundtrack}:{}),...('campaignLook'in p.style?{campaignLook:p.style.campaignLook}:{}),...('typography'in p.style?{typography:p.style.typography}:{}) },...(p.marketing?{marketing:{...p.marketing}}:{}),...(p.audioTrack?{audioTrack:{...p.audioTrack}}:{}),...(p.creator?{creator:{...p.creator}}:{}), ...(p.shoot ? { shoot: { completedSceneIds: [...p.shoot.completedSceneIds], notes: { ...p.shoot.notes } } } : {}) };
}

export function parseProject(value: unknown, locale: UiLocale = 'zh-TW'): Project {
  try { return parseProjectCore(value); }
  catch (error) { throw new Error(localizeKnownMessage(error instanceof Error ? error.message : '檔案沒有可辨識的專案內容。', locale)); }
}
