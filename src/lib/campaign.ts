import type { Project, Scene } from '../types';
import { type UiLocale } from './locale';
import { FPS, validateProject } from './video';

export type CampaignId = 'portrait' | 'square' | 'landscape';
export interface CampaignPlan {
  id: CampaignId;
  name: string;
  channel: string;
  purpose: string;
  rationale: string;
  project: Project;
  captionZh: string;
  captionVi: string;
  sourceSceneIds: string[];
}
export interface CampaignSettings { duration?: number; captionZh?: string; captionVi?: string }
export const CAMPAIGN_ORDER: CampaignId[] = ['portrait', 'square', 'landscape'];

export function actualDuration(project: Project): number {
  return project.scenes.reduce((sum, scene) => sum + Math.round(scene.duration * FPS), 0) / FPS;
}

/** Allocate whole frames, respecting the same one-to-twenty-second bounds as the film renderer. */
export function retimeScenes(scenes: Scene[], seconds: number): Scene[] {
  if (!scenes.length) throw new Error('尚無可改編的分鏡。');
  if (!Number.isFinite(seconds)) throw new Error('請輸入有效的目標秒數。');
  const target = Math.round(seconds * FPS);
  const minimum = Math.max(5 * FPS, scenes.length * FPS), maximum = Math.min(120 * FPS, scenes.length * 20 * FPS);
  if (target < minimum || target > maximum) throw new Error(`這個版本的秒數須介於 ${minimum / FPS} 與 ${maximum / FPS} 秒。`);
  const weights = scenes.map(scene => Number.isFinite(scene.duration) && scene.duration > 0 ? scene.duration : 1);
  const total = weights.reduce((sum, value) => sum + value, 0);
  const frames = weights.map(value => Math.max(FPS, Math.min(20 * FPS, Math.floor(target * value / total))));
  let remainder = target - frames.reduce((sum, value) => sum + value, 0), iteration = 0;
  while (remainder !== 0) {
    const index = iteration % frames.length;
    if (remainder > 0 && frames[index] < 20 * FPS) { frames[index]++; remainder--; }
    else if (remainder < 0 && frames[index] > FPS) { frames[index]--; remainder++; }
    iteration++;
    if (iteration > 120 * FPS * (frames.length + 1)) throw new Error('無法配置這組分鏡的秒數，請調整目標。');
  }
  return scenes.map((scene, index) => ({ ...structuredClone(scene), duration: frames[index] / FPS }));
}

function compactScenes(project: Project): Scene[] {
  const approved = project.facts.filter(fact => fact.approved);
  const priceIds = new Set(approved.filter(fact => /價格|售價|定價/.test(fact.label)).map(fact => fact.id));
  const productIds = new Set(approved.filter(fact => fact.value.includes(project.product) || /商品名稱|產品名稱/.test(fact.label)).map(fact => fact.id));
  const brandIds = new Set(approved.filter(fact => fact.value.includes(project.brand) || /品牌名稱/.test(fact.label)).map(fact => fact.id));
  const price = project.scenes.find(scene => scene.sourceIds.some(id => priceIds.has(id)) && /NT\$|NTD|TWD|\d\s*元/.test(scene.lineZh + scene.lineVi));
  const product = project.scenes.find(scene => scene.id !== price?.id && scene.sourceIds.some(id => productIds.has(id)));
  const brand = [...project.scenes].reverse().find(scene => scene.sourceIds.some(id => brandIds.has(id)));
  const candidates = [price || product || project.scenes[0], product, brand || project.scenes.at(-1)];
  const unique: Scene[] = [];
  for (const scene of candidates) if (scene && !unique.some(kept => kept.id === scene.id)) unique.push(scene);
  if (unique.length < Math.min(3, project.scenes.length)) {
    for (const scene of project.scenes) {
      if (unique.length >= Math.min(3, project.scenes.length)) break;
      if (!unique.some(kept => kept.id === scene.id)) unique.push(scene);
    }
  }
  return unique.map(scene => structuredClone(scene));
}

function captionFrom(scenes: Scene[], language: 'zh' | 'vi'): string {
  const key = language === 'zh' ? 'lineZh' : 'lineVi', limit = language === 'zh' ? 100 : 180;
  const first = scenes.find(scene => /NT\$|NTD|TWD|\d\s*元/.test(scene[key])) || scenes[0];
  const last = scenes.at(-1);
  const parts = [first?.[key], last && last.id !== first?.id ? last[key] : ''].filter(Boolean);
  return parts.join('\n').length <= limit ? parts.join('\n') : parts[0] || '';
}

/** Re-edit only approved user-edited scenes. This operation never calls a model or rewrites claims. */
export function makeCampaignPlans(parent: Project, settings: Partial<Record<CampaignId, CampaignSettings>> = {}, locale: UiLocale = 'zh-TW'): CampaignPlan[] {
  if (!parent.scenes?.length) return [];
  const definitions: { id: CampaignId; name: string; channel: string; purpose: string; rationale: string; aspect: Project['brief']['aspect']; scenes: Scene[]; duration: number }[] = [
    { id: 'portrait', name: '直式完整故事', channel: 'Reels ／ Shorts', purpose: '讓第一次看到的人理解商品', rationale: '保留目前的敘事順序與內容，改為直式畫面；重新檢查裁切與字幕，而非只把影片拉伸。', aspect: '9:16', scenes: parent.scenes, duration: actualDuration(parent) },
    { id: 'square', name: '方形商品重點', channel: '動態消息 ／ 商品貼文', purpose: '快速看見商品、價格與品牌', rationale: '從已編輯分鏡選出商品資訊、價格與品牌收尾，先呈現選購資訊；文案與來源保留原稿，縮短的是鏡頭組合與時間。', aspect: '1:1', scenes: compactScenes(parent), duration: 10 },
    { id: 'landscape', name: '橫式品牌故事', channel: '網站 ／ 店內螢幕 ／ 簡報', purpose: '在較寬的展示空間說完整故事', rationale: '使用原有故事與原始照片，以橫式構圖重新排版；所有字幕與品牌文字依輸出尺寸重畫。', aspect: '16:9', scenes: parent.scenes, duration: actualDuration(parent) },
  ];
  return definitions.map(definition => {
    const config = settings[definition.id] || {};
    const project = structuredClone(parent);
    project.id = `${parent.id.slice(0, 145)}-${definition.id}`;
    project.title = `${parent.title.slice(0, 145)} ${definition.name}`;
    project.brief.aspect = definition.aspect;
    project.scenes = retimeScenes(definition.scenes, config.duration ?? definition.duration);
    project.brief.duration = actualDuration(project);
    return { ...definition, ...(locale === 'en' ? campaignEnglish[definition.id] : {}), project, captionZh: config.captionZh ?? captionFrom(project.scenes, 'zh'), captionVi: config.captionVi ?? captionFrom(project.scenes, 'vi'), sourceSceneIds: project.scenes.map(scene => scene.id) };
  });
}

export function validateCampaign(plan: CampaignPlan, locale: UiLocale = 'zh-TW'): { errors: string[]; warnings: string[] } {
  const result = validateProject(plan.project, locale);
  const sourceIds = [...new Set(plan.project.scenes.flatMap(scene => scene.sourceIds))];
  const captionProject = structuredClone(plan.project);
  captionProject.scenes = [{ ...captionProject.scenes[0], id: 'caption-review', title: '貼文文案', lineZh: plan.captionZh, lineVi: plan.captionVi, duration: 20, sourceIds }];
  captionProject.brief.duration = 20;
  const captionResult = validateProject(captionProject, locale);
  return {
    errors: [...new Set([...result.errors, ...captionResult.errors.map(error => `${locale === 'en' ? 'Post caption: ' : '貼文文案：'}${error.replace(locale === 'en' ? /^Scene 1 / : /^分鏡 1 /, '')}`)])],
    warnings: [...new Set(result.warnings)],
  };
}

export function parentSnapshotBytes(project: Project): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(project, null, 2));
}

export async function sha256(bytes: Uint8Array | Blob): Promise<string> {
  const data = bytes instanceof Blob ? await bytes.arrayBuffer() : Uint8Array.from(bytes).buffer;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(value => value.toString(16).padStart(2, '0')).join('');
}

const campaignEnglish: Record<CampaignId, Pick<CampaignPlan, 'name' | 'channel' | 'purpose' | 'rationale'>> = {
  portrait: { name: 'Portrait full story', channel: 'Reels / Shorts', purpose: 'Introduce the product to new viewers', rationale: 'Keep the current narrative and copy, composed for portrait. Review crops and subtitles rather than stretching the film.' },
  square: { name: 'Square product highlights', channel: 'Social feed / Product post', purpose: 'Show the product, price and brand at a glance', rationale: 'Select the edited product, price and brand scenes and lead with purchase information. Preserve the original copy and sources; shorten the scene selection and timing.' },
  landscape: { name: 'Landscape brand story', channel: 'Website / In-store screen / Presentation', purpose: 'Tell the complete story in a wider setting', rationale: 'Recompose the existing story and original photos for landscape. Redraw subtitles and brand text at the export dimensions.' },
};
