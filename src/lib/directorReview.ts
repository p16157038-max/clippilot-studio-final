import type { Project, Scene, SceneMotion } from '../types';
import { isSceneMotion } from './motion';
import { tText, type UiLocale } from './locale';

export interface DirectorSceneChange { sceneId: string; duration?: number; motion?: SceneMotion }
export interface DirectorProposal {
  id: string;
  kind: 'pacing' | 'motion' | 'story-lens';
  title: string;
  description: string;
  sourceSignature: string;
  sceneIds: string[];
  changes: { order?: string[]; scenes?: DirectorSceneChange[] };
  before: string[];
  after: string[];
}
export interface DirectorFinding {
  id: string;
  sceneId?: string;
  severity: 'attention' | 'suggestion';
  title: string;
  reason: string;
  evidence: string[];
  proposal?: DirectorProposal;
}
export interface DirectorReview {
  method: string;
  sourceSignature: string;
  findings: DirectorFinding[];
  lenses: DirectorProposal[];
  metrics: { totalDuration: number; sceneCount: number; uniqueImageCount: number; productRevealAt: number | null; priceRevealAt: number | null };
}

const FPS = 24;
const frames = (scene: Scene) => Math.round(scene.duration * FPS);
const totalFrames = (project: Project) => project.scenes.reduce((sum, scene) => sum + frames(scene), 0);
const textOf = (scene: Scene) => `${scene.lineZh} ${scene.lineVi}`;
const normalize = (text: string) => text.normalize('NFKC').toLocaleLowerCase().trim();
const includesLiteral = (text: string, value: string) => !!value.trim() && normalize(text).includes(normalize(value));
const compact = (number: number) => Number(number.toFixed(2)).toString();

/** Exact local comparison token, never a security hash or provider result. */
export const directorSourceSignature = (project: Project): string => JSON.stringify(project);

function reading(scene: Scene, project: Project) {
  const characters = scene.lineZh.replace(/\s/g, '').length;
  const words = scene.lineVi.trim().split(/\s+/).filter(Boolean).length;
  const zh = project.brief.language !== 'vi' ? characters / 8 : 0;
  const vi = project.brief.language !== 'zh' ? words / 3 : 0;
  return { characters, words, minimumFrames: Math.max(FPS, Math.ceil(Math.max(zh, vi) * FPS)), zhRate: characters / scene.duration, viRate: words / scene.duration };
}

function priceIn(scene: Scene, price: number) {
  const amounts = [...textOf(scene).matchAll(/(?:NT\$|NTD|TWD|新臺幣|新台幣)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:元|塊)/gi)];
  return amounts.some(amount => Number((amount[1] || amount[2]).replaceAll(',', '')) === price);
}

function sceneRoles(scene: Scene, project: Project) {
  const asset = project.assets.find(item => item.id === scene.assetId);
  // These are textual labels, not recognition of the pixels in a photograph.
  const labels = `${scene.title} ${asset?.name || ''}`;
  return {
    product: includesLiteral(textOf(scene), project.product),
    price: priceIn(scene, project.price),
    brand: includesLiteral(textOf(scene), project.brand),
    detail: /細節|特寫|風味|特色|材質|質地|感官|detail|close.?up|texture|feature|sensory|chi tiết|cận cảnh/i.test(labels),
    context: /生活|日常|情境|片刻|lifestyle|context|moment|daily|đời thường/i.test(labels),
  };
}

function orderWithAnchors(project: Project, first: string[], last: string[]) {
  const existing = new Set(project.scenes.map(scene => scene.id));
  const start = [...new Set(first)].filter(id => existing.has(id));
  const end = [...new Set(last)].filter(id => existing.has(id) && !start.includes(id));
  return [...start, ...project.scenes.map(scene => scene.id).filter(id => !start.includes(id) && !end.includes(id)), ...end];
}

function variedTiming(project: Project): DirectorSceneChange[] | null {
  const budget = totalFrames(project);
  const minimums = project.scenes.map(scene => reading(scene, project).minimumFrames);
  if (minimums.some(value => value > 480) || minimums.reduce((a, b) => a + b, 0) > budget) return null;
  const allocation = [...minimums];
  const weights = project.scenes.map((scene, index) => {
    const role = sceneRoles(scene, project);
    return role.price ? 1.35 : role.detail ? 1.25 : role.product ? 1.1 : index === 0 ? .7 : role.brand ? .8 : 1;
  });
  // A bounded frame allocation keeps the original total and gives denser/decisive scenes room.
  let remaining = budget - allocation.reduce((a, b) => a + b, 0);
  while (remaining > 0) {
    let best = -1;
    for (let i = 0; i < allocation.length; i++) if (allocation[i] < 480 && (best < 0 || allocation[i] / weights[i] < allocation[best] / weights[best])) best = i;
    if (best < 0) return null;
    allocation[best]++; remaining--;
  }
  return project.scenes.flatMap((scene, index) => allocation[index] === frames(scene) ? [] : [{ sceneId: scene.id, duration: allocation[index] / FPS }]);
}

/** Evidence-based editorial review. It does not assess image contents or predict audience results. */
export function analyzeProject(project: Project, locale: UiLocale = 'zh-TW'): DirectorReview {
  const t = (zh: string, en: string) => tText(locale, zh, en);
  const sourceSignature = directorSourceSignature(project);
  const total = totalFrames(project) / FPS;
  const roles = new Map(project.scenes.map(scene => [scene.id, sceneRoles(scene, project)]));
  const productScene = project.scenes.find(scene => roles.get(scene.id)!.product);
  const priceScene = project.scenes.find(scene => roles.get(scene.id)!.price);
  const detailScene = project.scenes.find(scene => roles.get(scene.id)!.detail);
  const contextScene = project.scenes.find(scene => roles.get(scene.id)!.context && scene.id !== detailScene?.id);
  const brandScene = [...project.scenes].reverse().find(scene => roles.get(scene.id)!.brand);
  const startAt = (id?: string): number | null => id ? project.scenes.slice(0, project.scenes.findIndex(scene => scene.id === id)).reduce((sum, scene) => sum + frames(scene) / FPS, 0) : null;
  const productRevealAt = startAt(productScene?.id), priceRevealAt = startAt(priceScene?.id);
  const imageKey = (scene: Scene) => project.assets.find(asset => asset.id === scene.assetId)?.src || null;
  const label = (id: string) => { const scene = project.scenes.find(item => item.id === id)!; return `${project.scenes.indexOf(scene) + 1}. ${scene.title || id}`; };
  const orderText = (order: string[]) => order.map(id => project.scenes.find(scene => scene.id === id)?.title || id).join(' · ');
  function proposal(id: string, kind: DirectorProposal['kind'], title: string, description: string, changes: DirectorProposal['changes']): DirectorProposal {
    const changed = changes.scenes || [];
    const ordered = changes.order || project.scenes.map(scene => scene.id);
    return {
      id, kind, title, description, sourceSignature,
      sceneIds: [...new Set([...(changes.order || []), ...changed.map(change => change.sceneId)])], changes,
      before: [t(`原順序：${orderText(project.scenes.map(scene => scene.id))}`, `Current order: ${orderText(project.scenes.map(scene => scene.id))}`), ...changed.filter(change => change.duration !== undefined).map(change => `${label(change.sceneId)} · ${compact(project.scenes.find(scene => scene.id === change.sceneId)!.duration)} s`)],
      after: [t(`試拍順序：${orderText(ordered)}`, `Proposed order: ${orderText(ordered)}`), ...changed.map(change => `${label(change.sceneId)} · ${change.duration !== undefined ? `${compact(change.duration)} s` : ''}${change.duration !== undefined && change.motion ? ' · ' : ''}${change.motion ? t(`運鏡 ${change.motion.preset}，幅度 ${Math.round(change.motion.intensity * 100)}%`, `${change.motion.preset}, ${Math.round(change.motion.intensity * 100)}% intensity`) : ''}`)],
    };
  }

  const lensSpecs: Array<{ id: 'sensory' | 'choice' | 'reveal'; title: string; description: string; order: string[] }> = [
    { id: 'sensory', title: t('細節先說話', 'Let the detail lead'), description: detailScene ? t(`以「${detailScene.title}」的現有標題／素材標記作為細節線索，先讓畫面建立興趣，再交代資訊；尚未分析照片內容。`, `Use the existing title/asset label of “${detailScene.title}” as a detail cue before the information. Photo contents have not been analyzed.`) : t('目前未找到明確細節標記；保留原順序，以較緩運鏡試拍，若要改成細節開場請先準備相應素材。', 'No explicit detail label was found. Keep the order and try restrained framing; prepare an appropriate photograph before choosing a detail-led opening.'), order: orderWithAnchors(project, detailScene ? [detailScene.id] : [], brandScene ? [brandScene.id] : []) },
    { id: 'choice', title: t('先給觀眾選擇', 'Make the choice clear'), description: priceScene ? t(`把原本已有的「${priceScene.title}」移到開頭，讓 ${project.product} 的售價資訊更早出現；不改寫任何主張。`, `Move the existing “${priceScene.title}” to the opening so the price information for ${project.product} appears earlier. No claims are rewritten.`) : productScene ? t(`先呈現已有商品名稱的「${productScene.title}」；原稿沒有可辨識的正確售價字幕，因此不新增售價。`, `Lead with “${productScene.title}”, which already names the product. No recognizable matching price caption exists, so none is added.`) : t('原稿沒有可辨識的商品名稱或售價字幕；保留順序、加強首幕呈現，請先人工補足所需資訊。', 'No recognizable product-name or matching-price caption exists. Keep the order and emphasize the opening; add the needed information manually first.'), order: orderWithAnchors(project, [priceScene?.id, productScene?.id].filter((id): id is string => !!id), brandScene ? [brandScene.id] : []) },
    { id: 'reveal', title: t('留一個揭曉', 'Build to a reveal'), description: t('把已有商品與價格幕放在品牌收尾前，讓前段保留情境與細節。這是敘事取捨；資訊不會在第一時間出現。', 'Place existing product and price scenes before the brand close, leaving context and detail earlier. This is a narrative tradeoff: key information arrives later.'), order: orderWithAnchors(project, contextScene && !roles.get(contextScene.id)!.product && !roles.get(contextScene.id)!.price && !roles.get(contextScene.id)!.brand ? [contextScene.id] : [], [productScene?.id, priceScene?.id, brandScene?.id].filter((id): id is string => !!id)) },
  ];
  const lenses = project.scenes.length ? lensSpecs.map(lens => {
    const motions: DirectorSceneChange[] = lens.order.map((id, index) => {
      const role = roles.get(id)!;
      const motion: SceneMotion = lens.id === 'sensory'
        ? { preset: role.detail ? 'push-in' : role.brand ? 'still' : 'pull-out', intensity: role.detail ? .5 : .25, fade: true }
        : lens.id === 'choice'
          ? { preset: role.price ? 'still' : index % 2 ? 'pan-left' : 'push-in', intensity: role.price ? 0 : .55, fade: false }
          : { preset: role.product || role.price ? 'pull-out' : 'push-in', intensity: role.product || role.price ? .65 : .3, fade: index > 0 };
      return { sceneId: id, motion };
    });
    return proposal(lens.id, 'story-lens', lens.title, lens.description, { order: lens.order, scenes: motions });
  }) : [];
  const findings: DirectorFinding[] = [];

  for (const scene of project.scenes) {
    const info = reading(scene, project);
    const denseZh = project.brief.language !== 'vi' && info.zhRate > 8;
    const denseVi = project.brief.language !== 'zh' && info.viRate > 3;
    if (denseZh || denseVi) {
      const extra = (info.minimumFrames - frames(scene)) / FPS;
      const canExtend = info.minimumFrames <= 480 && total + extra <= 120;
      findings.push({ id: `reading:${scene.id}`, sceneId: scene.id, severity: 'attention', title: t('這一幕需要更多閱讀時間', 'Give this caption more breathing room'),
        reason: t(`${label(scene.id)} 只有 ${compact(scene.duration)} 秒；${denseZh ? `中文字幕 ${info.characters} 字（${compact(info.zhRate)} 字／秒）` : ''}${denseZh && denseVi ? '，' : ''}${denseVi ? `越文 ${info.words} 詞（${compact(info.viRate)} 詞／秒）` : ''}，超過目前 8 字／秒或 3 詞／秒的參考值。`, `${label(scene.id)} lasts ${compact(scene.duration)} seconds; ${denseZh ? `${info.characters} Chinese characters (${compact(info.zhRate)}/sec)` : ''}${denseZh && denseVi ? ', ' : ''}${denseVi ? `${info.words} Vietnamese words (${compact(info.viRate)}/sec)` : ''} exceed the current guide of 8 characters/sec or 3 words/sec.`),
        evidence: [t(`參考所需 ${compact(info.minimumFrames / FPS)} 秒；這是閱讀密度提示，非可讀性保證。`, `The guide suggests ${compact(info.minimumFrames / FPS)} seconds; this is a density cue, not a readability guarantee.`), ...(canExtend ? [] : [t('延長會超過單幕 20 秒或整片 120 秒，請人工精簡或拆幕。', 'Extending would exceed a 20-second scene or 120-second film; shorten or split the caption manually.')])],
        proposal: canExtend ? proposal(`reading:${scene.id}`, 'pacing', t('試用較充裕的秒數', 'Try a longer hold'), t('只延長本幕，保留字幕、來源與照片；整片會相應變長。', 'Extend this scene only, keeping its caption, sources and photograph. The film becomes correspondingly longer.'), { scenes: [{ sceneId: scene.id, duration: info.minimumFrames / FPS }] }) : undefined });
    }
  }

  for (let i = 1; i < project.scenes.length; i++) {
    const previous = project.scenes[i - 1], scene = project.scenes[i];
    if (!imageKey(previous) || imageKey(previous) !== imageKey(scene)) continue;
    findings.push({ id: `photo:${scene.id}`, sceneId: scene.id, severity: 'suggestion', title: t('連續兩幕使用同一張照片', 'Two consecutive scenes share one photograph'),
      reason: t(`第 ${i} 與 ${i + 1} 幕的圖片來源完全相同；即使素材 ID 不同，也沒有新增拍攝角度。`, `Scenes ${i} and ${i + 1} have the exact same image source; a different asset ID does not add a new camera angle.`),
      evidence: [t(`相鄰分鏡：${previous.title}／${scene.title}`, `Adjacent scenes: ${previous.title} / ${scene.title}`), t('可先試反向運鏡區分節奏；真正的新角度仍需另外拍攝或上傳。', 'Opposing motion can vary the rhythm; an actual new angle still requires another photograph.')],
      proposal: proposal(`photo:${scene.id}`, 'motion', t('試用互補運鏡', 'Try complementary framing'), t('前幕推近、後幕拉遠，只變更呈現方式，不產生新照片。', 'Push into the earlier scene and pull out of the next; this changes framing without producing a new photograph.'), { scenes: [{ sceneId: previous.id, motion: { preset: 'push-in', intensity: .4, fade: false } }, { sceneId: scene.id, motion: { preset: 'pull-out', intensity: .4, fade: false } }] }) });
  }

  if (productRevealAt !== null && productRevealAt > Math.max(3, total * .35)) findings.push({ id: 'late-product', sceneId: productScene!.id, severity: 'suggestion', title: t('商品名稱在後段才出現', 'The product name arrives later'), reason: t(`第一個包含「${project.product}」的字幕是第 ${project.scenes.indexOf(productScene!) + 1} 幕，從 ${compact(productRevealAt)} 秒開始（全片 ${compact(total)} 秒）。若目標是快速介紹，可比較先給選擇的版本；若刻意鋪陳則可保留。`, `The first caption containing “${project.product}” is scene ${project.scenes.indexOf(productScene!) + 1}, starting at ${compact(productRevealAt)} of ${compact(total)} seconds. For a quick introduction, compare the choice-led take; an intentional buildup may stay.`), evidence: [t('只搜尋原有字幕的商品名稱，未分析圖片中的商品。', 'This searches existing caption text, not products visible in the photograph.')], proposal: lenses.find(lens => lens.id === 'choice') });
  if (priceRevealAt !== null && priceRevealAt > total * .6 && /價格|選擇|購買|選購|price|choice|purchase|buy|giá|mua/i.test(project.brief.goal)) findings.push({ id: 'late-price', sceneId: priceScene!.id, severity: 'suggestion', title: t('選購目標與售價出場時間可再對齊', 'Bring the price closer to the choice'), reason: t(`企劃目標提到選購或價格，但第一個與 NT$${project.price} 相符的售價字幕從 ${compact(priceRevealAt)} 秒才開始，占全片進度 ${Math.round(priceRevealAt / total * 100)}%。`, `The brief mentions price or purchase, but the first matching NT$${project.price} price caption starts at ${compact(priceRevealAt)} seconds, ${Math.round(priceRevealAt / total * 100)}% into the film.`), evidence: [t('依企劃目標文字及現有貨幣金額比對；不代表觀看者一定會流失。', 'Based on brief keywords and existing currency amounts; this does not predict viewer drop-off.')], proposal: lenses.find(lens => lens.id === 'choice') });
  if (!productScene && project.scenes.length) findings.push({ id: 'missing-product-name', sceneId: project.scenes[0].id, severity: 'attention', title: t('字幕尚未直接出現商品名稱', 'The captions do not yet name the product'), reason: t(`在現有繁中／越文字幕中找不到完整的「${project.product}」。若以商品記憶為目標，請先人工確認是否需要補足。`, `The complete product name “${project.product}” was not found in the existing Chinese/Vietnamese captions. If product recognition is the goal, review whether it should be included.`), evidence: [t('未自動補字：新事實與來源必須由使用者確認。', 'No text is added automatically: new facts and sources require user confirmation.')] });
  if (project.scenes.length >= 3 && new Set(project.scenes.map(frames)).size === 1) {
    const changed = variedTiming(project);
    if (changed?.length) findings.push({ id: 'uniform-pacing', severity: 'suggestion', title: t('每幕時長相同，可試一次節奏對比', 'Try a rhythm beyond equal scene lengths'), reason: t(`${project.scenes.length} 幕都是 ${compact(project.scenes[0].duration)} 秒。商品、價格與細節目前獲得相同停留時間，可比較依字幕密度與文字角色分配的版本。`, `All ${project.scenes.length} scenes last ${compact(project.scenes[0].duration)} seconds. Product, price and detail receive equal holds; compare a take allocated from caption density and textual roles.`), evidence: [t(`保留整片 ${compact(total)} 秒，24fps 逐格分配；不加入音樂。`, `Keep the ${compact(total)}-second total, allocated in 24fps frames; no music is added.`)], proposal: proposal('uniform-pacing', 'pacing', t('試用有重點的節奏', 'Try weighted pacing'), t('保留總長度；先滿足字幕密度參考，再給資訊與細節更多停留空間。', 'Keep the total duration; honor caption-density guides first, then allocate more room to information and detail.'), { scenes: changed }) });
  }
  const first = project.scenes[0];
  if (first && first.duration > 5) {
    const target = Math.max(60, reading(first, project).minimumFrames);
    if (target < frames(first) - 12 && total - (frames(first) - target) / FPS >= 5) findings.push({ id: 'long-opening', sceneId: first.id, severity: 'suggestion', title: t('開場停留較久，可比較精簡版本', 'Compare a tighter opening'), reason: t(`首幕持續 ${compact(first.duration)} 秒，依目前字幕密度至少約需 ${compact(reading(first, project).minimumFrames / FPS)} 秒。可先試 ${compact(target / FPS)} 秒，再以實際播放決定。`, `The opening holds for ${compact(first.duration)} seconds; the current caption-density guide needs about ${compact(reading(first, project).minimumFrames / FPS)}. Try ${compact(target / FPS)} seconds and judge it in playback.`), evidence: [t('這是可撤回的剪輯選擇，不是觀看成效判定。', 'This is a reversible editing choice, not an audience-performance verdict.')], proposal: proposal('long-opening', 'pacing', t('試用精簡開場', 'Try a tighter opening'), t('只縮短首幕，字幕與圖片不變；整片也會縮短。', 'Shorten the opening only; keep its caption and photograph. The film also becomes shorter.'), { scenes: [{ sceneId: first.id, duration: target / FPS }] }) });
  }
  return { method: t('依現有字幕、標題、來源資料及時間軸進行可解釋的剪輯規則檢查；未呼叫模型、辨識圖片或預測流量。', 'Explainable editorial checks use existing captions, labels, source data and timeline; no model call, image recognition or reach prediction.'), sourceSignature, findings, lenses, metrics: { totalDuration: total, sceneCount: project.scenes.length, uniqueImageCount: new Set(project.scenes.map(imageKey).filter((src): src is string => !!src)).size, productRevealAt, priceRevealAt } };
}

/** Apply only verified presentation changes against exactly the reviewed project. */
export function applyProposal(project: Project, proposal: DirectorProposal, locale: UiLocale = 'zh-TW'): Project {
  const t = (zh: string, en: string) => tText(locale, zh, en);
  if (proposal.sourceSignature !== directorSourceSignature(project)) throw new Error(t('專案已更新，請重新檢視後再試用提案。', 'The project changed. Review it again before trying this proposal.'));
  const fail = () => { throw new Error(t('提案格式不安全或超出影片限制，未套用任何修改。', 'The proposal is unsafe or exceeds film limits. No changes were applied.')); };
  const changes = proposal.changes;
  if (!changes || typeof changes !== 'object' || Object.keys(changes).some(key => !['order', 'scenes'].includes(key))) fail();
  const existing = project.scenes.map(scene => scene.id);
  if (!existing.length || existing.length > 20 || new Set(existing).size !== existing.length) fail();
  if (project.scenes.some(scene => !scene.id || !Number.isFinite(scene.duration) || scene.duration < 1 || scene.duration > 20 || (scene.motion !== undefined && !isSceneMotion(scene.motion)))) fail();
  if (changes.order && (!Array.isArray(changes.order) || changes.order.length !== existing.length || new Set(changes.order).size !== existing.length || changes.order.some(id => !existing.includes(id)))) fail();
  if (changes.scenes && !Array.isArray(changes.scenes)) fail();
  const patches = changes.scenes || [];
  if (new Set(patches.map(patch => patch?.sceneId)).size !== patches.length) fail();
  for (const patch of patches) {
    if (!patch || typeof patch !== 'object' || !existing.includes(patch.sceneId) || Object.keys(patch).some(key => !['sceneId', 'duration', 'motion'].includes(key))) fail();
    if ('duration' in patch && (!Number.isFinite(patch.duration) || patch.duration! < 1 || patch.duration! > 20 || Math.abs(patch.duration! * FPS - Math.round(patch.duration! * FPS)) > 1e-6)) fail();
    if ('motion' in patch && !isSceneMotion(patch.motion)) fail();
  }
  const next = structuredClone(project);
  const sceneMap = new Map(next.scenes.map(scene => [scene.id, scene]));
  for (const patch of patches) {
    const scene = sceneMap.get(patch.sceneId)!;
    if (patch.duration !== undefined) scene.duration = patch.duration;
    if (patch.motion !== undefined) scene.motion = { ...patch.motion };
  }
  if (changes.order) next.scenes = changes.order.map(id => sceneMap.get(id)!);
  const total = totalFrames(next) / FPS;
  if (!Number.isFinite(total) || total < 5 || total > 120) fail();
  if (patches.some(patch => patch.duration !== undefined)) next.brief.duration = total;
  return next;
}
