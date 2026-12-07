import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Check, CheckCircle2, Download, Film, Layers3, LoaderCircle, Pause, Play, RotateCcw, ShieldCheck, TriangleAlert, X } from 'lucide-react';
import { zipSync } from 'fflate';
import type { ExportBundle, Project, Scene } from '../types';
import { DIMENSIONS, downloadBlob, exportVideo, validateProject } from '../lib/video';
import { actualDuration, CAMPAIGN_ORDER, makeCampaignPlans, parentSnapshotBytes, sha256, validateCampaign } from '../lib/campaign';
import type { CampaignId, CampaignPlan, CampaignSettings } from '../lib/campaign';
import FilmCanvas from './FilmCanvas';
import { useI18n } from '../lib/i18n';
import { tText, type UiLocale } from '../lib/locale';
import './CampaignDelivery.css';

interface CompletedDelivery { plan: CampaignPlan; bundle: ExportBundle; parentHash: string; outputHash: string; modelCalls: 0 }
type Settings = Partial<Record<CampaignId, CampaignSettings>>;
const clone = <T,>(value: T): T => structuredClone(value);
const encoder = new TextEncoder();
const safeName = (value: string) => value.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 60) || 'ClipPilot';

function Preview({ plan, complete }: { plan: CampaignPlan; complete?: CompletedDelivery }) {
  const { t } = useI18n();
  const [time, setTime] = useState(0), [playing, setPlaying] = useState(false), [url, setUrl] = useState('');
  const duration = actualDuration(plan.project);
  useEffect(() => { setTime(0); setPlaying(false); }, [duration, plan.id]);
  useEffect(() => {
    if (!complete) { setUrl(''); return; }
    const next = URL.createObjectURL(complete.bundle.mp4); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [complete]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => { const now = performance.now(), delta = (now - last) / 1000; last = now; setTime(previous => { if (previous + delta >= duration) { setPlaying(false); return 0; } return previous + delta; }); }, 65);
    return () => clearInterval(timer);
  }, [playing, duration]);
  let cursor = 0;
  const scene: Scene = plan.project.scenes.find(item => { cursor += item.duration; return time < cursor; }) || plan.project.scenes.at(-1)!;
  return <div className={`campaign-preview campaign-preview-${plan.id}`}>
    <div className="campaign-preview-stage" style={{ aspectRatio: plan.project.brief.aspect.replace(':', ' / ') }}>
      {url ? <video controls preload="metadata" src={url} aria-label={t(`${plan.name} 已輸出影片`, `Exported film: ${plan.name}`)} /> : <FilmCanvas project={plan.project} scene={scene} time={time} />}
    </div>
    {!url && <div className="campaign-preview-controls"><button type="button" onClick={() => setPlaying(value => !value)} aria-label={playing ? t(`暫停${plan.name}預覽`, `Pause ${plan.name} preview`) : t(`播放${plan.name}預覽`, `Play ${plan.name} preview`)}>{playing ? <Pause size={15} /> : <Play size={15} />}</button><input type="range" min={0} max={Math.max(.1, duration - .01)} step={.05} value={Math.min(time, duration - .01)} onChange={event => { setPlaying(false); setTime(Number(event.target.value)); }} aria-label={t(`${plan.name}預覽位置`, `${plan.name} preview position`)} /><span>{Math.floor(time).toString().padStart(2, '0')} / {duration.toFixed(1)}s</span></div>}
    {url && <span className="campaign-ready-label"><CheckCircle2 size={14} />{t("實際輸出成片", "Exported film")}</span>}
  </div>;
}

export async function archiveDeliveries(parent: Project, deliveries: CompletedDelivery[], locale: UiLocale = 'zh-TW'): Promise<Blob> {
  const t = (zh: string, en: string) => tText(locale, zh, en);
  if (!deliveries.length) throw new Error(t("尚無已完成的影片可打包。", "There are no completed films to package yet."));
  const actualParentHash = await sha256(parentSnapshotBytes(parent));
  if (deliveries.some(item => item.parentHash !== actualParentHash)) throw new Error(t("原稿已變更，請重新製作交付組；已完成影片仍可單獨下載。", "The source project has changed. Rebuild the delivery set; completed films can still be downloaded individually."));
  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 | 6 }]> = {};
  const manifest: Record<string, unknown> = { schemaVersion: 1, kind: 'ClipPilot campaign delivery', createdAt: new Date().toISOString(), parentProjectId: parent.id, parentSnapshotSha256: deliveries[0].parentHash, modelCallsForAdaptation: 0, deliveries: [] };
  const listing: Record<string, unknown>[] = [];
  entries['parent-project.json'] = [parentSnapshotBytes(parent), { level: 6 }];
  for (const item of deliveries) {
    if (await sha256(item.bundle.json) !== item.outputHash) throw new Error(t("交付專案的雜湊不一致，已停止打包。", "The delivery project hash does not match. Packaging has stopped."));
    const folder = item.plan.id;
    const bytes: Record<string, Uint8Array> = {};
    for (const [filename, blob] of Object.entries({ 'film.mp4': item.bundle.mp4, 'subtitles.srt': item.bundle.srt, 'project.json': item.bundle.json, 'manifest.json': item.bundle.manifest })) {
      bytes[filename] = new Uint8Array(await blob.arrayBuffer());
      entries[`${folder}/${filename}`] = [bytes[filename], { level: filename.endsWith('.mp4') ? 0 : 6 }];
    }
    const metadata = { id: item.plan.id, name: item.plan.name, channel: item.plan.channel, parentSnapshotSha256: item.parentHash, outputSnapshotSha256: item.outputHash, sourceSceneIds: item.plan.sourceSceneIds, aspect: item.plan.project.brief.aspect, duration: actualDuration(item.plan.project), captionZh: item.plan.captionZh, captionVi: item.plan.captionVi, modelCallsForAdaptation: 0 };
    entries[`${folder}/delivery.json`] = [encoder.encode(JSON.stringify(metadata, null, 2)), { level: 6 }];
    entries[`${folder}/post-caption.txt`] = encoder.encode(`${item.plan.captionZh}\n\n${item.plan.captionVi}\n`);
    listing.push({ ...metadata, files: Object.fromEntries(await Promise.all(Object.entries(bytes).map(async ([name, value]) => [name, await sha256(value)]))) });
  }
  manifest.deliveries = listing;
  entries['campaign-manifest.json'] = encoder.encode(JSON.stringify(manifest, null, 2));
  entries['READ_ME.txt'] = encoder.encode(t('ClipPilot Campaign Delivery\n\nparent-project.json 是本次改編前的完整快照。每個資料夾包含同一版本的 film.mp4、subtitles.srt、project.json、manifest.json，以及貼文與改編關係。改編只重排與調整既有分鏡，未呼叫模型、未新增促銷或商品事實。配樂依各專案選擇；未選擇時輸出靜音。\n\n請依各平台的實際發布規則及人工查核結果決定是否發布。此套件不會自動上傳社群。\n', 'ClipPilot Campaign Delivery\n\nparent-project.json is the complete snapshot before adaptation. Each folder contains the same version of film.mp4, subtitles.srt, project.json and manifest.json, plus post captions and adaptation relationships. Adaptation only reorders and retimes existing scenes: no model calls, new offers or product facts are added. Soundtracks follow each project setting; no selection produces a silent film.\n\nDecide whether to publish after reviewing each platform’s actual requirements and completing a manual review. This package does not upload to social media automatically.\n'));
  await new Promise(resolve => setTimeout(resolve, 0));
  const data = zipSync(entries);
  return new Blob([Uint8Array.from(data).buffer], { type: 'application/zip' });
}

export default function CampaignDelivery({ project, onClose }: { project: Project; onClose?: () => void }) {
  const { locale, t } = useI18n();
  const [settings, setSettings] = useState<Settings>({});
  const [durationDrafts, setDurationDrafts] = useState<Partial<Record<CampaignId, string>>>({});
  const [selected, setSelected] = useState<CampaignId[]>(CAMPAIGN_ORDER);
  const [completed, setCompleted] = useState<Partial<Record<CampaignId, CompletedDelivery>>>({});
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [stage, setStage] = useState('');
  const [error, setError] = useState(''), [archive, setArchive] = useState<Blob | null>(null), [archiveCount, setArchiveCount] = useState(0);
  const [checked, setChecked] = useState(false);
  const controller = useRef<AbortController | null>(null), revision = useRef(0);
  const currentParent = useMemo(() => clone(project), [project]);
  const parentKey = useMemo(() => JSON.stringify(currentParent), [currentParent]);
  const computed = useMemo(() => { try { return { plans: makeCampaignPlans(currentParent, settings, locale), error: '' }; } catch (cause) { return { plans: [] as CampaignPlan[], error: cause instanceof Error ? cause.message : t("無法規劃交付版本。", "The delivery versions could not be planned.") }; } }, [currentParent, settings, locale]);
  const parentCheck = useMemo(() => validateProject(currentParent, locale), [currentParent, locale]);
  const validations = useMemo(() => Object.fromEntries(computed.plans.map(plan => [plan.id, validateCampaign(plan, locale)])) as Partial<Record<CampaignId, ReturnType<typeof validateCampaign>>>, [computed.plans, locale]);
  const allIssues = [...parentCheck.errors, ...computed.plans.filter(plan => selected.includes(plan.id)).flatMap(plan => (validations[plan.id]?.errors || []).map(text => `${plan.name}：${text}`))];
  const readyCount = Object.keys(completed).length;

  useEffect(() => { revision.current++; controller.current?.abort(); setBusy(false); setProgress(0); setCompleted({}); setArchive(null); setArchiveCount(0); setChecked(false); setError(''); setDurationDrafts({}); }, [parentKey]);
  useEffect(() => () => controller.current?.abort(), []);
  function updateSetting(id: CampaignId, values: CampaignSettings) { setSettings(previous => ({ ...previous, [id]: { ...previous[id], ...values } })); setCompleted({}); setArchive(null); setArchiveCount(0); setChecked(false); setError(''); }
  function toggle(id: CampaignId) { setSelected(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]); setArchive(null); }
  async function generate(ids: CampaignId[]) {
    if (busy) return;
    const plans = computed.plans.filter(plan => ids.includes(plan.id));
    const issues = [...parentCheck.errors, ...plans.flatMap(plan => validateCampaign(plan, locale).errors)];
    if (computed.error || !plans.length || issues.length || !checked) { setError(computed.error || issues[0] || t("請先選擇版本並確認本次畫面與文字。", "Select a version and confirm its images and text first.")); return; }
    const activeRevision = revision.current, frozenParent = clone(currentParent), frozenPlans = clone(plans);
    const abort = new AbortController(); controller.current = abort;
    setBusy(true); setError(''); setArchive(null); setProgress(0);
    try {
      const parentHash = await sha256(parentSnapshotBytes(frozenParent));
      const outputs: CompletedDelivery[] = [];
      for (const [index, plan] of frozenPlans.entries()) {
        if (abort.signal.aborted) throw new DOMException(t("已取消製作；原專案與已完成版本仍保留。", "Production cancelled. The original project and completed versions are preserved."), 'AbortError');
        setStage(t(`正在製作${plan.name}`, `Producing ${plan.name}`));
        const bundle = await exportVideo(plan.project, (percent, label) => { setProgress(Math.round((index + percent / 100) / frozenPlans.length * 94)); setStage(`${plan.name} · ${label || t("製作中", "Producing")}`); }, abort.signal, locale);
        const outputHash = await sha256(bundle.json), fileManifest = JSON.parse(await bundle.manifest.text()) as { snapshotSha256?: string };
        if (fileManifest.snapshotSha256 && fileManifest.snapshotSha256 !== outputHash) throw new Error(t("輸出快照雜湊與交付紀錄不一致，已停止打包。", "The output snapshot hash does not match the delivery record. Packaging has stopped."));
        const delivery: CompletedDelivery = { plan, bundle, parentHash, outputHash, modelCalls: 0 };
        outputs.push(delivery);
        if (revision.current === activeRevision) setCompleted(previous => ({ ...previous, [plan.id]: delivery }));
        const bytes = outputs.reduce((sum, output) => sum + output.bundle.mp4.size + output.bundle.json.size, 0);
        if (bytes > 250 * 1024 * 1024) throw new Error(t("本次交付超過批次記憶體額度。已完成影片可分別下載，請改為單版輸出。", "This delivery exceeds the batch memory limit. Download completed films individually and produce one version at a time."));
      }
      if (abort.signal.aborted) throw new DOMException(t("已取消打包；已完成版本仍可下載。", "Packaging cancelled. Completed versions can still be downloaded."), 'AbortError');
      setStage(t("核對版本關係與檔案雜湊，打包交付", "Checking version relationships and file hashes, then packaging the delivery")); setProgress(96);
      const zip = await archiveDeliveries(frozenParent, outputs, locale);
      if (revision.current === activeRevision) { setArchive(zip); setArchiveCount(outputs.length); setProgress(100); setStage(t(`${outputs.length} 個版本已完成，同一份原稿可追溯`, `${outputs.length} versions complete, traceable to the same source project`)); }
    } catch (cause) {
      if (revision.current === activeRevision) setError(cause instanceof Error ? cause.message : t("製作未完成，原始專案已保留。", "Production did not finish. The original project is preserved."));
    } finally { if (revision.current === activeRevision) setBusy(false); if (controller.current === abort) controller.current = null; }
  }
  async function downloadSingle(item: CompletedDelivery) {
    try { const blob = await archiveDeliveries(currentParent, [item], locale); downloadBlob(blob, `${safeName(project.title)}-${item.plan.id}-${t("交付", "delivery")}.zip`); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("打包失敗，影片仍可單獨下載。", "Packaging failed. Films can still be downloaded individually.")); }
  }

  return <section className="campaign-delivery" aria-labelledby="campaign-title">
    <header className="campaign-heading"><div><span className="campaign-eyebrow"><Layers3 size={15} /> CAMPAIGN DELIVERY</span><h1 id="campaign-title">{t("一個故事，準備好每個舞台。", "One story, ready for every stage.")}</h1><p>{t("把目前的分鏡改編為可交付的多版成片。先看構圖、節奏與貼文，再一次帶走完整檔案。", "Adapt this storyboard into a set of finished films. Review framing, pacing and captions, then take every file with you.")}</p></div>{onClose && <button type="button" className="campaign-icon-button" onClick={onClose} disabled={busy} aria-label={t("返回創作工作室", "Return to the studio")}><X size={21} /></button>}</header>
    <div className="campaign-source-bar"><div><ShieldCheck size={19} /><span>{t("共同原稿", "Shared source project")}<strong>{project.title}</strong></span></div><span>{project.scenes.length} {t("幕", "scenes")} · {actualDuration(project).toFixed(1)} {t("秒", "s")}</span><span className="campaign-zero-calls">{t("重編與輸出不呼叫模型", "Re-editing and export make no model calls")}</span></div>
    <div className="campaign-intent"><span>{t("創作的下一步", "The next step for your story")}</span><p>{t("完整故事用來建立印象，商品重點版先交代選購資訊，橫式版走進網站與展示空間。三版保留同一份商品知識與原始照片，交付時一起記錄來源。", "Build an impression with the full story, lead with buying information in the product highlights, and bring the landscape version to websites and displays. All three retain the same product knowledge and original photos, with sources recorded in the delivery.")}</p></div>
    {computed.error && <div className="campaign-notice campaign-notice-error" role="alert"><TriangleAlert size={18} /><p>{computed.error}</p><button type="button" onClick={() => setSettings({})} disabled={busy}><RotateCcw size={15} />{t("回復預設秒數", "Reset durations")}</button></div>}
    <div className="campaign-grid">{computed.plans.map(plan => {
      const [width, height] = DIMENSIONS[plan.project.brief.aspect], validation = validations[plan.id], done = completed[plan.id];
      const minDuration = Math.max(5, plan.project.scenes.length), maxDuration = Math.min(120, plan.project.scenes.length * 20);
      return <article key={plan.id} className={`campaign-card ${selected.includes(plan.id) ? 'campaign-card-selected' : ''}`}>
        <div className="campaign-card-top"><label><input type="checkbox" checked={selected.includes(plan.id)} onChange={() => toggle(plan.id)} disabled={busy} /><span>{plan.channel}</span></label><span className="campaign-aspect">{plan.project.brief.aspect}</span></div>
        <Preview plan={plan} complete={done} />
        <div className="campaign-card-body"><div className="campaign-name-row"><div><h2>{plan.name}</h2><p>{plan.purpose}</p></div>{done && <CheckCircle2 className="campaign-done-icon" size={20} />}</div>
          <div className="campaign-specs"><span>{width} × {height}</span><span>{plan.project.scenes.length} {t("幕", "scenes")}</span><span>24 fps · MP4</span></div>
          <p className="campaign-rationale">{plan.rationale}</p>
          <label className="campaign-duration-label"><span>{t("目標時長", "Target duration")}</span><span><input type="number" min={minDuration} max={maxDuration} step={.5} value={durationDrafts[plan.id] ?? Number(plan.project.brief.duration.toFixed(3))} disabled={busy} onChange={event => setDurationDrafts(previous => ({ ...previous, [plan.id]: event.target.value }))} onBlur={() => { const draft = durationDrafts[plan.id]; if (draft === undefined) return; const value = Number(draft); if (draft.trim() && Number.isFinite(value) && value >= minDuration && value <= maxDuration) updateSetting(plan.id, { duration: value }); else setError(t(`${plan.name}的秒數須介於 ${minDuration} 與 ${maxDuration} 秒。`, `${plan.name} must be between ${minDuration} and ${maxDuration} seconds.`)); setDurationDrafts(previous => { const next = { ...previous }; delete next[plan.id]; return next; }); }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} aria-label={t(`${plan.name}目標秒數`, `${plan.name} target duration in seconds`)} />{t("秒", "s")}</span></label>
          <details className="campaign-details"><summary>{t("分鏡編排與貼文文案 ", "Storyboard and post captions ")}<span>{plan.project.scenes.length} {t("幕", "scenes")}</span></summary><ol>{plan.project.scenes.map(scene => <li key={scene.id}><strong>{scene.title}</strong><span>{scene.duration.toFixed(2)}s</span></li>)}</ol><label><span>{t("繁體中文貼文", "Traditional Chinese post caption")}</span><textarea value={plan.captionZh} maxLength={100} disabled={busy} onChange={event => updateSetting(plan.id, { captionZh: event.target.value })} aria-label={t(`${plan.name}繁體中文貼文`, `${plan.name} Traditional Chinese post caption`)} /></label><label><span>{t("越南文貼文", "Vietnamese post caption")}</span><textarea value={plan.captionVi} maxLength={180} disabled={busy} onChange={event => updateSetting(plan.id, { captionVi: event.target.value })} aria-label={t(`${plan.name}越南文貼文`, `${plan.name} Vietnamese post caption`)} /></label><p>{t("貼文初稿只取自本版分鏡。自行改字後仍會檢查價格與來源；外文語意請人工確認。", "Draft captions use only this version’s storyboard. Price and source checks still apply after editing. Review translated meaning manually.")}</p></details>
          {!!validation?.errors.length && <div className="campaign-card-issues" role="status"><TriangleAlert size={15} /><span>{validation.errors[0]}{validation.errors.length > 1 ? t(`（另 ${validation.errors.length - 1} 項）`, ` (${validation.errors.length - 1} more)`) : ''}</span></div>}
          <div className="campaign-card-actions">{done ? <><button type="button" className="campaign-secondary" onClick={() => downloadBlob(done.bundle.mp4, `${safeName(project.title)}-${plan.id}.mp4`)}><Download size={15} />{t("下載 MP4", "Download MP4")}</button><button type="button" className="campaign-secondary" onClick={() => void downloadSingle(done)}><Archive size={15} />{t("本版套件", "Version package")}</button></> : <button type="button" className="campaign-secondary" disabled={busy || !!parentCheck.errors.length || !!validation?.errors.length || !checked} onClick={() => void generate([plan.id])}><Film size={16} />{t("製作這個版本", "Produce this version")}</button>}</div>
        </div>
      </article>;
    })}</div>
    <section className="campaign-review" aria-labelledby="campaign-review-title"><div className="campaign-review-header"><ShieldCheck size={23} /><div><h2 id="campaign-review-title">{t("讓交付有依據，也有主次。", "A clear, traceable handoff.")}</h2><p>{t("重編保留目前文案，不會自行增加優惠、功效或新的商品事實。配樂依目前專案設定。", "Re-editing preserves the current copy without adding offers, benefits or product facts. Soundtracks follow each project setting; no selection produces a silent film.")}</p></div></div>
      {!!allIssues.length && <div className="campaign-notice campaign-notice-error"><TriangleAlert size={18} /><div><strong>{t("請先修正原稿或本版文案", "Correct the source project or this version’s copy first")}</strong><ul>{[...new Set(allIssues)].slice(0, 5).map(issue => <li key={issue}>{issue}</li>)}</ul>{allIssues.length > 5 && <span>{t("其餘問題請回到工作室的輸出檢查處理。", "Resolve remaining issues in the studio’s export checks.")}</span>}</div></div>}
      <label className="campaign-confirm"><input type="checkbox" checked={checked} disabled={busy} onChange={event => setChecked(event.target.checked)} /><span>{t("我已檢查三種構圖、字幕、商品資料與圖片使用權，並確認所選版本可以製作。", "I have reviewed all three compositions, subtitles, product information and image rights, and confirm that the selected versions are ready to produce.")}</span></label>
      <div className="campaign-export-row"><div><strong>{t(`已選取 ${selected.length} 個版本`, `${selected.length} versions selected`)}</strong><span>{t("每版包含 MP4、SRT、可還原 JSON、貼文與 SHA-256 紀錄", "Each version includes MP4, SRT, restorable JSON, post captions and SHA-256 records")}</span></div><button type="button" className="campaign-primary" disabled={busy || !selected.length || !checked || !!allIssues.length || !!computed.error} onClick={() => void generate(selected)}>{busy ? <LoaderCircle size={19} className="campaign-spin" /> : <Archive size={19} />}{busy ? t("正在製作交付組", "Producing delivery set") : t(`製作 ${selected.length} 版交付組`, `Produce ${selected.length} delivery versions`)}</button></div>
      {busy && <div className="campaign-progress" role="status" aria-live="polite"><div><span>{stage}</span><strong>{progress}%</strong></div><progress value={progress} max={100} aria-label={t("交付組製作進度", "Delivery set production progress")} /><button type="button" onClick={() => controller.current?.abort()}>{t("取消製作", "Cancel production")}</button><p>{t("依序處理影片以控制記憶體；原稿不會被改寫。", "Films are processed in sequence to manage memory. The source project stays intact.")}</p></div>}
      {!!error && <div className="campaign-notice campaign-notice-error" role="alert"><TriangleAlert size={18} /><div><p>{error}</p>{readyCount > 0 && <span>{t(`已完成的 ${readyCount} 版仍可由各卡片下載。`, `Download the ${readyCount} completed versions from their cards.`)}</span>}</div></div>}
      {archive && <div className="campaign-success" role="status"><div><CheckCircle2 size={26} /><span><strong>{t(`${archiveCount} 個版本，準備交付。`, `${archiveCount} versions ready to deliver.`)}</strong><span>{t("同一份原稿、各版快照與檔案雜湊已一起封存。", "The source project, version snapshots and file hashes are archived together.")}</span></span></div><button type="button" className="campaign-primary" onClick={() => downloadBlob(archive, `${safeName(project.title)}-campaign.zip`)}><Download size={19} />{t("下載整組 ZIP ", "Download full ZIP ")}<small>{(archive.size / 1024 / 1024).toFixed(1)} MB</small></button></div>}
    </section>
    <footer className="campaign-footer"><Check size={15} /><span>{t("只製作檔案，不會自動發布到社群。各平台發布規格與廣告文字仍需最後確認。", "Creates files without posting to social media. Check each platform’s publishing requirements and advertising copy before posting.")}</span></footer>
  </section>;
}
