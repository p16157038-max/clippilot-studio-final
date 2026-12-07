import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useMemo, useState } from 'react';
import { Aperture, BookOpen, Check, CheckCheck, CheckCircle2, ChevronRight, Circle, ClipboardCheck, Download, Film, ImagePlus, LoaderCircle, Play, Plus, Save, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react';
import type { Project } from '../types';
import { useI18n } from '../lib/i18n';
import { buildProductionBrief, buildProductionPlan, isEmbeddedProductionImage, isProductionReviewed, readProductionReview, REVIEW_CHECKS, reviewStorageKey, updateProductionReview, type ImageDimensions, type ProductionDestination, type ProductionReview, type ProductionTask, type ReviewCheck } from '../lib/production';
import { downloadBlob } from '../lib/video';
import { emitDirectorAction } from '../lib/avatar-events';
import AnimatedDirector from './AnimatedDirector';
import './ProductionDesk.css';

export interface ProductionDeskProps {
  project: Project;
  active?: boolean;
  onNavigate: (destination: ProductionDestination) => void;
  onSelectScene: (sceneId: string) => void;
  onExport: () => void;
  onSaveProject: () => void;
  onNewProject?: () => void;
  onCharacterStudio?: () => void;
}

export default function ProductionDesk({ project, active = true, onNavigate, onSelectScene, onExport, onSaveProject, onNewProject, onCharacterStudio }: ProductionDeskProps) {
  const { locale, t } = useI18n();
  const [dimensions, setDimensions] = useState<Record<string, ImageDimensions>>({});
  const [review, setReview] = useState<ProductionReview>({ fingerprint: '', checked: [] });
  const [savingBrief, setSavingBrief] = useState(false);
  const [briefMessage, setBriefMessage] = useState<'done' | 'failed' | ''>('');
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const plan = useMemo(() => buildProductionPlan(project, locale, dimensions), [project, locale, dimensions]);
  const effectiveReview = readProductionReview(review, plan.fingerprint);
  const reviewed = isProductionReviewed(review, plan.fingerprint);
  const canExport = plan.validation.errors.length === 0 && reviewed;
  const [coverageFilter, setCoverageFilter] = useState<'all' | 'attention'>('all');

  useEffect(() => {
    try { setReview(readProductionReview(JSON.parse(localStorage.getItem(reviewStorageKey(project.id)) || 'null'), plan.fingerprint)); setStorageUnavailable(false); }
    catch { setReview({ fingerprint: plan.fingerprint, checked: [] }); setStorageUnavailable(true); }
  }, [project.id, plan.fingerprint]);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const pending: HTMLImageElement[] = [];
    for (const asset of project.assets) {
      if (dimensions[asset.src] || !isAllowedImage(asset.src)) continue;
      const image = new Image(); pending.push(image);
      image.onload = () => { if (!cancelled && image.naturalWidth && image.naturalHeight) setDimensions(previous => ({ ...previous, [asset.src]: { width: image.naturalWidth, height: image.naturalHeight } })); };
      image.src = publicAssetUrl(asset.src);
    }
    return () => { cancelled = true; for (const image of pending) { image.onload = null; image.onerror = null; } };
    // Dimensions are an observational cache. A changed source is a new key.
  }, [active, project.assets]);
  useEffect(() => { setBriefMessage(''); }, [plan.fingerprint]);

  const reviewLabels: Record<ReviewCheck, { title: string; detail: string }> = {
    facts: { title: t('品牌、商品與售價已核對', 'I checked the brand, product and price'), detail: t('逐幕看過主張，並核對目前核准的來源。', 'I checked the claims in every scene against the approved sources.') },
    rights: { title: t('圖片與文案的使用權已確認', 'I confirmed image and copy rights'), detail: t('包含自己上傳與 AI 概念素材的使用情境。', 'This includes uploaded originals and the intended use of AI concept imagery.') },
    playback: { title: t('已完整播放，檢查字幕與裁切', 'I watched the full film and checked captions and crop'), detail: t('確認文字有時間讀完，重要畫面沒有被切掉。', 'I checked that captions can be read and key details remain in frame.') },
  };
  function follow(task: ProductionTask) {
    emitDirectorAction({ clip: 'point-right', source: 'production-desk', target: 'production-desk' });
    if (task.sceneId) onSelectScene(task.sceneId);
    onNavigate(task.destination);
  }
  function changeReview(id: ReviewCheck, checked: boolean) {
    const next = updateProductionReview(review, plan.fingerprint, id, checked);
    setReview(next);
    try { localStorage.setItem(reviewStorageKey(project.id), JSON.stringify(next)); setStorageUnavailable(false); }
    catch { setStorageUnavailable(true); }
    if (checked) emitDirectorAction({ clip: 'approve', source: 'production-desk', target: 'production-desk' });
  }
  async function downloadBrief() {
    if (savingBrief) return;
    setSavingBrief(true); setBriefMessage('');
    const snapshot = structuredClone(project), snapshotReview = readProductionReview(review, plan.fingerprint);
    emitDirectorAction({ clip: 'inspect', source: 'production-desk', target: 'production-desk' });
    try {
      const embedded: Record<string, string> = {};
      const usedIds = new Set(snapshot.scenes.map(scene => scene.assetId));
      for (const asset of snapshot.assets.filter(asset => usedIds.has(asset.id))) {
        if (isEmbeddedProductionImage(asset.src)) { embedded[asset.id] = asset.src; continue; }
        if (!/^\/assets\/demo\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(asset.src)) continue;
        const response = await fetch(publicAssetUrl(asset.src), { signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new Error('Image load failed');
        const blob = await response.blob();
        embedded[asset.id] = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
      }
      const html = buildProductionBrief(snapshot, snapshotReview, locale, embedded, new Date().toLocaleString(locale === 'en' ? 'en-GB' : 'zh-TW'));
      const name = snapshot.title.replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').slice(0, 60) || 'ClipPilot';
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${name}-Production-Brief.html`);
      setBriefMessage('done'); emitDirectorAction({ clip: 'approve', source: 'production-desk', target: 'production-desk' });
    } catch { setBriefMessage('failed'); emitDirectorAction({ clip: 'caution', source: 'production-desk', target: 'production-desk' }); }
    finally { setSavingBrief(false); }
  }
  const attentionScenes = plan.scenes.filter(scene => !scene.image || !scene.sourcesReady || !scene.copyReady || !scene.durationReady || scene.captionPressure || scene.lowResolution || scene.repeatedFrom !== undefined);
  const shownScenes = coverageFilter === 'all' ? plan.scenes : attentionScenes;
  const mainAction = canExport ? { title: t('這個版本，準備好交付了。', 'This take is ready for delivery.'), reason: t('規則檢查與三項人工確認已完成。製作同版影片、字幕與專案，交付後仍可繼續修改。', 'The rule checks and three human reviews are complete. Create matching film, subtitles and project files; you can keep refining afterwards.'), action: t('製作這個版本', 'Create this version') } : plan.nextTask;

  return <section className="production-desk" aria-label={t('製作工作台', 'Production desk')}>
    <header className="pd-heading"><div><span className="pd-eyebrow"><Aperture size={16} />YOUR PRODUCTION DESK</span><h1>{t('少一點摸索，', 'Less searching. ')}<em>{t('多一點完成。', 'More making.')}</em></h1><p>{t('你的作品、目前缺口、下一個值得做的動作。都在這裡。', 'Your film, what it needs, and the next useful step. All in one place.')}</p></div><div className="pd-header-actions"><button className="pd-quiet" onClick={onSaveProject}><Save size={16} />{t('備份專案', 'Back up project')}</button>{onNewProject && <button className="pd-quiet" onClick={onNewProject}><Plus size={16} />{t('新建作品', 'New film')}</button>}</div></header>
    <div className="pd-hero">
      <div className="pd-concierge"><div className="pd-character"><AnimatedDirector variant="stage" scope="production-desk" active={active} welcome intent={canExport ? 'confirming' : plan.validation.errors.length ? 'attentive' : 'thinking'} className="pd-actor" /><span>{t('小映 · 你的製作夥伴', 'XIAOYING · YOUR CREATIVE PARTNER')}</span></div><div className="pd-next"><span className="pd-eyebrow">{canExport ? t('可以交付', 'READY TO DELIVER') : t('現在最值得做的事', 'YOUR NEXT USEFUL STEP')}</span><h2>{mainAction.title}</h2><p>{mainAction.reason}</p><button className="pd-primary" onClick={() => canExport ? onExport() : follow(plan.nextTask)}>{canExport ? <Film size={18} /> : <Sparkles size={18} />}{mainAction.action}</button>{onCharacterStudio && <button className="pd-character-link" onClick={onCharacterStudio}>{t('和小映互動', 'Meet your creative partner')}</button>}</div></div>
      <div className="pd-project-card"><div className="pd-project-cover">{plan.scenes[0]?.image && isAllowedImage(plan.scenes[0].image) ? <img src={publicAssetUrl(plan.scenes[0].image)} alt={project.product} /> : <div className="pd-no-cover"><ImagePlus size={48} strokeWidth={1} /><span>{t('等你的第一張商品照片', 'Waiting for your first product photo')}</span></div>}<span className="pd-project-format">{project.brief.aspect} · {plan.metrics.width}×{plan.metrics.height}</span></div><div className="pd-project-summary"><span>{project.brand}</span><h2>{project.title}</h2><p>{project.product} · NT${project.price.toLocaleString()}</p><dl><div><dt>{t('分鏡', 'SCENES')}</dt><dd>{plan.metrics.sceneCount}</dd></div><div><dt>{t('已備畫面', 'PHOTOS SET')}</dt><dd>{plan.metrics.assignedImages}<small> / {plan.metrics.sceneCount}</small></dd></div><div><dt>{t('實際片長', 'RUN TIME')}</dt><dd>{plan.metrics.duration.toFixed(1)}<small>s</small></dd></div></dl><button className="pd-inline" onClick={() => onNavigate('studio')}><Play size={15} />{t('打開影片與時間軸', 'Open film and timeline')}<ChevronRight size={16} /></button></div></div>
    </div>

    <nav className="pd-workflow" aria-label={t('製作流程', 'Production workflow')}>{plan.steps.map((step, index) => <button key={step.id} className={step.done ? 'is-complete' : ''} onClick={() => onNavigate(step.destination)}><span className="pd-step-mark">{step.done ? <Check size={18} /> : String(index + 1).padStart(2, '0')}</span><span><strong>{step.title}</strong><small>{step.detail}</small></span><ChevronRight size={15} /></button>)}</nav>

    <section className="pd-coverage"><div className="pd-section-heading"><div><span className="pd-eyebrow">THE WHOLE STORY, AT A GLANCE</span><h2>{t('每一幕，都有準備。', 'A place for every shot.')}</h2><p>{t('原始圖片、字幕與依據放在一起。點選分鏡，直接處理該幕。', 'Keep each original image, caption and source together. Select a scene to work on it.')}</p></div><div className="pd-filter" aria-label={t('分鏡顯示範圍', 'Scene coverage filter')}><button aria-pressed={coverageFilter === 'all'} onClick={() => setCoverageFilter('all')}>{t('全部', 'All')} <span>{plan.scenes.length}</span></button><button aria-pressed={coverageFilter === 'attention'} onClick={() => setCoverageFilter('attention')}>{t('值得留意', 'Needs a look')} <span>{attentionScenes.length}</span></button></div></div>
      <div className="pd-contact-sheet">{shownScenes.map(scene => <button className="pd-scene-card" key={scene.id} onClick={() => { onSelectScene(scene.id); onNavigate('studio'); }}><div className="pd-scene-image">{scene.image && isAllowedImage(scene.image) ? <img src={publicAssetUrl(scene.image)} alt={scene.imageName || scene.title} loading="lazy" /> : <span className="pd-missing-image"><ImagePlus size={27} /><span>{t('尚缺照片', 'Photo needed')}</span></span>}<b>{String(scene.index).padStart(2, '0')}</b><span className="pd-scene-duration">{Number.isFinite(scene.duration) ? scene.duration.toFixed(1) : '—'} s</span></div><div className="pd-scene-copy"><h3>{scene.title || t('未命名分鏡', 'Untitled scene')}</h3><p>{project.brief.language === 'vi' ? project.scenes[scene.index - 1].lineVi : project.scenes[scene.index - 1].lineZh || t('等待本幕字幕', 'Caption needed')}</p><div className="pd-scene-status"><span className={scene.sourcesReady ? 'is-good' : 'is-warning'}>{scene.sourcesReady ? <ShieldCheck size={13} /> : <TriangleAlert size={13} />}{scene.sourcesReady ? t('依據已連結', 'Sources linked') : t('依據待補', 'Sources needed')}</span>{scene.repeatedFrom !== undefined && <span>{t('重複畫面', 'Same photo')}</span>}{scene.captionPressure && <span>{t('字幕偏快', 'Dense caption')}</span>}{scene.lowResolution && <span>{t('檢查解析度', 'Check resolution')}</span>}</div><small>{scene.dimensions ? `${scene.dimensions.width} × ${scene.dimensions.height}` : scene.image ? t('圖片尺寸待確認', 'Image dimensions not confirmed') : t('可到拍攝教練規劃', 'Plan it with Shot Coach')}</small></div></button>)}</div>
      {shownScenes.length === 0 && <div className="pd-coverage-empty"><CheckCircle2 size={25} /><p>{plan.scenes.length ? t('這份畫面清單目前沒有標記缺口；仍請完整試映。', 'No gaps are flagged in this contact sheet. Still watch the complete film.') : t('先建立分鏡，再為故事準備畫面。', 'Create a storyboard, then prepare its images.')}</p><button className="pd-inline" onClick={() => onNavigate('studio')}>{t('前往分鏡剪輯', 'Open the scene editor')}</button></div>}
    </section>

    <div className="pd-final-grid"><section className="pd-preflight"><div className="pd-section-heading"><div><span className="pd-eyebrow"><ShieldCheck size={15} />BEFORE IT LEAVES THE STUDIO</span><h2>{t('看得見的交付檢查。', 'Know what is ready.')}</h2></div><span className={`pd-preflight-state ${plan.validation.errors.length ? 'has-errors' : ''}`}>{plan.validation.errors.length ? <TriangleAlert size={16} /> : <CheckCheck size={17} />}{plan.validation.errors.length ? t(`${plan.validation.errors.length} 項需處理`, `${plan.validation.errors.length} blockers`) : t('輸出檢查通過', 'Export checks passed')}</span></div>
      {plan.validation.errors.length > 0 ? <div className="pd-blockers"><strong>{t('這些會阻擋影片輸出', 'These block the film export')}</strong><ul>{plan.validation.errors.map((error, index) => <li key={`${index}:${error}`}>{error}</li>)}</ul><button className="pd-inline" onClick={() => follow(plan.nextTask)}>{t('處理下一項', 'Resolve the next issue')}<ChevronRight size={15} /></button></div> : <div className="pd-clear"><CheckCircle2 size={23} /><p>{t('目前分鏡通過既有的來源、圖片、字幕與時長規則。這不是內容品質或權利的自動保證。', 'The current scenes pass the source, photo, caption and timing rules. This does not automatically confirm content quality or usage rights.')}</p></div>}
      <details className="pd-advisories"><summary>{t('編輯提醒', 'Editorial notes')}<span>{plan.advisories.length}</span><ChevronRight size={15} /></summary>{plan.advisories.length ? plan.advisories.map(item => <article key={item.id}><h3>{item.title}</h3><p>{item.reason}</p><button className="pd-inline" onClick={() => follow(item)}>{item.action}<ChevronRight size={14} /></button></article>) : <p>{t('沒有額外的圖片重複、已知解析度或閱讀密度提醒。', 'No extra photo reuse, known resolution or reading-density notes.')}</p>}<p className="pd-method-note">{t('這些是根據目前資料的本機檢查；沒有預測流量或辨識圖片內容。', 'These are local checks on the current data, without traffic prediction or image-content recognition.')}</p></details>
      <div className="pd-brief"><ClipboardCheck size={24} /><div><h3>{t('帶著完整計畫，去拍攝或交接。', 'Take the whole plan with you.')}</h3><p>{t('離線製作手冊包含內嵌圖片、逐幕文案、時碼、拍攝筆記與來源。可列印，也可交給協作夥伴閱讀。', 'An offline brief with embedded photos, scene copy, timing, shoot notes and sources. Print it or hand it to a collaborator.')}</p><button className="pd-inline" disabled={savingBrief} onClick={() => void downloadBrief()}>{savingBrief ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}{savingBrief ? t('整理手冊中', 'Preparing brief') : t('下載製作手冊', 'Download production brief')}</button>{briefMessage && <p role="status">{briefMessage === 'done' ? t('手冊已下載。請用瀏覽器開啟，亦可列印為 PDF。', 'Brief downloaded. Open it in a browser or print to PDF.') : t('手冊未完成，請確認圖片可載入後重試。專案未變更。', 'The brief could not finish. Check that its images load and try again. Your project is unchanged.')}</p>}</div></div>
    </section>
    <section className="pd-human-review"><span className="pd-eyebrow">YOUR FINAL CALL</span><h2>{t('由你，確認最後一幕。', 'The final call is yours.')}</h2><p>{t('人工確認只對目前版本有效。修改作品後，三項確認會重新開啟。', 'Your review applies to this version. Editing the project reopens all three checks.')}</p><div className="pd-review-checks">{REVIEW_CHECKS.map(id => <label key={id} className={effectiveReview.checked.includes(id) ? 'is-checked' : ''}><input type="checkbox" checked={effectiveReview.checked.includes(id)} onChange={event => changeReview(id, event.target.checked)} /><span className="pd-checkbox-mark">{effectiveReview.checked.includes(id) ? <Check size={15} /> : <Circle size={14} />}</span><span><strong>{reviewLabels[id].title}</strong><small>{reviewLabels[id].detail}</small></span></label>)}</div><div className="pd-review-total"><span>{t('本版本人工確認', 'THIS VERSION REVIEWED')}</span><strong>{effectiveReview.checked.length}<small> / 3</small></strong></div><button className="pd-primary" disabled={!canExport} onClick={onExport}><Film size={18} />{t('製作同版交付檔案', 'Create matching deliverables')}</button>{!canExport && <p className="pd-export-help">{plan.validation.errors.length ? t('先處理資料問題，再完成三項人工確認。', 'Resolve the data issues and complete the three review checks.') : t('完成三項人工確認後，即可從這裡製作影片。', 'Complete the three review checks to create the film from here.')}</p>}{storageUnavailable && <p className="pd-storage-note" role="status">{t('此瀏覽器無法保存確認記錄；目前勾選在這次開啟期間仍有效。請另備份專案。', 'This browser cannot save review records. The current checks work for this session. Back up your project separately.')}</p>}<div className="pd-delivery-note"><BookOpen size={15} /><span>{t('MP4、SRT、專案 JSON 與輸出紀錄。', 'MP4, SRT, project JSON and export record.')} {project.style.soundtrack&&project.style.soundtrack!=='none'?t('包含所選原創配樂；請播放確認。','Includes your selected original instrumental; review playback.'):t('目前選擇無配樂。','No soundtrack selected.')}</span></div></section></div>
  </section>;
}

function isAllowedImage(src: string): boolean { return isEmbeddedProductionImage(src) || /^\/assets\/demo\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(src); }
