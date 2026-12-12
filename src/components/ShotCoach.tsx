import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, CheckCircle2, Clapperboard, Download, Focus, ImagePlus, Lightbulb, LoaderCircle, Play, Sparkles, X } from 'lucide-react';
import type { Project, Scene } from '../types';
import { sceneCaption, sceneSubtitleLines } from '../lib/captions';
import { downloadBlob } from '../lib/video';
import { CameraSession } from '../lib/camera';
import { useI18n } from '../lib/i18n';
import AnimatedDirector from './AnimatedDirector';
import { tText, type UiLocale } from '../lib/locale';
import './ShotCoach.css';

interface Props { project: Project; onChange: (next: Project) => void; onOpenEditor: (sceneId: string) => void }

export function shootingAdvice(project: Project, scene: Scene, index: number, locale: UiLocale = 'zh-TW') {
  const t = (zh: string, en: string) => tText(locale, zh, en);
  const price = /NT\$|價格|售價|資訊|選擇|\bprice\b/i.test(`${scene.title} ${sceneSubtitleLines(project, scene).join(' ')}`);
  const detail = /細節|特寫|風味|特色|線索/.test(scene.title);
  const lifestyle = /生活|情境|片刻|日常/.test(scene.title) && !price;
  const closing = index === project.scenes.length - 1;
  return {
    kind: price ? t("商品與資訊", "Product and information") : detail ? t("材質與細節", "Texture and details") : closing ? t("品牌收尾", "Brand closing") : lifestyle ? t("使用情境", "In use") : t("主角登場", "Product reveal"),
    framing: detail ? t("靠近拍攝一個可辨識的細節，點選主體鎖定對焦；避免數位放大。", "Move close to one recognizable detail and tap the subject to lock focus. Avoid digital zoom.") : lifestyle ? t("以中景保留使用情境，讓商品仍清楚可見；人物出鏡前先取得同意。", "Use a medium shot to show the product in context while keeping it clearly visible. Get consent before including people.") : closing ? t("保留乾淨背景，商品放在畫面中央偏下，留出品牌文字空間。", "Use a clean background. Place the product just below the center, leaving space for brand text.") : t("以約 45° 視角拍攝主體，背景保持簡單，讓商品輪廓與相機水平線清楚。", "Photograph the subject at about 45°. Keep the background simple, the product outline clear and the camera level."),
    light: detail ? t("使用窗邊側光呈現表面質感，轉動商品尋找柔和反光；避免強烈高光蓋住細節。", "Use side light from a window to show surface texture. Rotate the product for soft reflections without highlights obscuring details.") : t("讓窗光從側前方照向商品，關閉顏色不同的頂燈；可用白紙在另一側補光。", "Let window light reach the product from the front and side. Turn off overhead lights with a different color, and use white paper opposite the window to fill shadows."),
    movement: detail ? t("先拍一張穩定的近景。影片中的緩慢推近由工作室處理，拍攝時不必手動搖晃。", "Start with a steady close-up. The studio adds a slow push-in to the film, so keep the camera still while shooting.") : lifestyle ? t("拍下自然使用的一個瞬間，手持時靠桌緣穩定；一次只安排一個視覺動作。", "Capture one natural moment of use. Brace against a table edge when shooting handheld, and include just one visual action at a time.") : t("先固定手機並留出裁切餘裕。保持商品完整入鏡，避免廣角讓邊緣變形。", "Secure your phone and leave room around the subject for cropping. Keep the whole product in frame and avoid wide-angle distortion at the edges."),
    safe: project.brief.aspect === '9:16' ? t("直式 9:16：中央 60% 留給主體，下方留字幕空間；原圖四周多留一點。", "Portrait 9:16: keep the subject within the central 60%, leave room below for subtitles and allow extra space around the original photo.") : project.brief.aspect === '1:1' ? t("方形 1:1：主體保持置中，上下留出品牌與字幕的呼吸空間。", "Square 1:1: center the subject and leave breathing room above and below for branding and subtitles.") : t("橫式 16:9：主體置中或略偏右，避免重要細節靠近左右裁切邊界。", "Landscape 16:9: center the subject or place it slightly right. Keep important details away from the left and right crop boundaries."),
  };
}

export default function ShotCoach({ project, onChange, onOpenEditor }: Props) {
  const { locale, t } = useI18n();
  const [selectedId, setSelectedId] = useState(project.scenes[0]?.id || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [printing, setPrinting] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const camera = useRef(new CameraSession());
  const cameraRequest = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(project); latest.current = project;
  const index = Math.max(0, project.scenes.findIndex(s => s.id === selectedId));
  const scene = project.scenes[index];
  const primaryCaption = sceneCaption(project, scene);
  const shotCopy = sceneSubtitleLines(project, scene).filter(Boolean);
  const advice = shootingAdvice(project, scene, index, locale);
  const asset = project.assets.find(a => a.id === scene.assetId);
  const completed = project.shoot?.completedSceneIds || [];
  const count = project.scenes.filter(s => completed.includes(s.id)).length;
  const stopCamera = () => { cameraRequest.current++; camera.current.stop(); setCameraReady(false); setCameraBusy(false); };
  useEffect(() => () => { cameraRequest.current++; camera.current.stop(); }, []);
  useEffect(() => { if (!project.scenes.some(s => s.id === selectedId)) setSelectedId(project.scenes[0].id); }, [project.scenes, selectedId]);
  useEffect(() => {
    if (!cameraOpen) return;
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') { stopCamera(); setCameraOpen(false); } };
    document.addEventListener('keydown', handler); return () => document.removeEventListener('keydown', handler);
  }, [cameraOpen]);

  function updateNotes(text: string) { const p = latest.current; onChange({ ...p, shoot: { completedSceneIds: p.shoot?.completedSceneIds || [], notes: { ...p.shoot?.notes, [scene.id]: text } } }); }
  function toggleComplete() {
    const p = latest.current, ids = new Set(p.shoot?.completedSceneIds || []);
    if (ids.has(scene.id)) ids.delete(scene.id); else ids.add(scene.id);
    onChange({ ...p, shoot: { completedSceneIds: [...ids], notes: p.shoot?.notes || {} } });
  }
  function addPhoto(src: string, name: string, origin: string) {
    const p = latest.current;
    if (p.assets.length >= 24) throw new Error(t("專案最多保留 24 張原始圖片。請先在編輯區整理素材。", "A project can keep up to 24 original photos. Organize your assets in the editor first."));
    const id = `capture-${crypto.randomUUID()}`;
    onChange({ ...p, assets: [...p.assets, { id, name, src, origin }], scenes: p.scenes.map(s => s.id === scene.id ? { ...s, assetId: id } : s) });
    setNotice(t(`已保留「${name}」並套用到「${scene.title}」。請確認後再標記拍攝完成。`, `Saved “${name}” and applied it to “${scene.title}”. Review it before marking the shot complete.`));
  }
  async function upload(file?: File) {
    if (!file) return;
    setError('');
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error(t("請選擇 8 MB 以下的 PNG、JPG 或 WebP 原圖。", "Choose an original PNG, JPG or WebP image under 8 MB."));
      const src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
      const img = new Image(); img.src = publicAssetUrl(src); await img.decode();
      if (img.naturalWidth * img.naturalHeight > 24000000) throw new Error(t("原圖超過 2400 萬像素，請先縮小檔案。", "The original exceeds 24 megapixels. Resize the image first."));
      addPhoto(src, file.name, '使用者依拍攝指引上傳的原始照片');
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("圖片讀取失敗，原專案仍保留。", "The image could not be read. Your original project is preserved.")); }
    if (input.current) input.current.value = '';
  }
  async function openCamera() {
    const request = ++cameraRequest.current;
    setError(''); setCameraOpen(true); setCameraBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(t("這個瀏覽器無法使用相機。請改用上傳照片，或在支援相機的 HTTPS／本機網址操作。", "This browser cannot access the camera. Upload a photo, or use a camera-supported browser on HTTPS or localhost."));
      const media = await camera.current.open(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }));
      if (!media || request !== cameraRequest.current) return;
      if (video.current) { video.current.srcObject = media; await video.current.play(); if (request === cameraRequest.current) setCameraReady(true); }
      else camera.current.stop();
    } catch (cause) { if (request === cameraRequest.current) { stopCamera(); setError(cause instanceof DOMException && cause.name === 'NotAllowedError' ? t("尚未取得相機權限。你仍可直接上傳照片；要使用相機，請在瀏覽器的網站權限允許後重試。", "Camera permission has not been granted. You can upload photos, or allow camera access in your browser’s site settings and try again.") : cause instanceof Error ? cause.message : t("無法開啟相機。", "The camera could not be opened.")); } }
    finally { if (request === cameraRequest.current) setCameraBusy(false); }
  }
  function capture() {
    if (!video.current?.videoWidth) return;
    try {
      const canvas = document.createElement('canvas'); canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
      canvas.getContext('2d')!.drawImage(video.current, 0, 0);
      addPhoto(canvas.toDataURL('image/jpeg', .94), `${scene.title}-${t("現場取景", "on-set-capture")}.jpg`, '使用者透過裝置相機擷取的新照片；保留完整擷取畫面');
      stopCamera(); setCameraOpen(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("相片擷取失敗。", "The photo could not be captured.")); }
  }
  async function downloadPlan() {
    setPrinting(true); setError('');
    try {
      const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
      const pages = await Promise.all(project.scenes.map(async (s, i) => {
        const a = shootingAdvice(project, s, i, locale), image = project.assets.find(row => row.id === s.assetId);
        let src = image?.src || '';
        if (src.startsWith('/assets/demo/')) { const blob = await (await fetch(publicAssetUrl(src))).blob(); src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); }); }
        return `<section><img alt="${esc(t("參考構圖", "Reference framing"))}" src="${esc(src)}"><div><h2>${i + 1}. ${esc(s.title)} ${completed.includes(s.id) ? t("✓ 已完成", "✓ Complete") : ''}</h2><p>${sceneSubtitleLines(project, s).map(esc).filter(Boolean).join('</p><p>')}</p><p><strong>${esc(t("建議構圖", "Suggested framing"))}</strong> ${esc(a.framing)}</p><p><strong>${esc(t("光線", "Light"))}</strong> ${esc(a.light)}</p><p><strong>${esc(t("穩定與動作", "Stability and movement"))}</strong> ${esc(a.movement)}</p><p><strong>${esc(t("字幕安全區", "Subtitle safe area"))}</strong> ${esc(a.safe)}</p><p><strong>${esc(t("成片時長", "Film duration"))}</strong> ${s.duration} {t("秒", "s")}　<strong>${esc(t("來源", "Sources"))}</strong> ${esc(s.sourceIds.join(', '))}</p><p><strong>${esc(t("拍攝筆記", "Shooting notes"))}</strong> ${esc(project.shoot?.notes[s.id] || t("尚未填寫", "No notes yet"))}</p></div></section>`;
      }));
      const html = `<!doctype html><html lang="${locale}"><meta charset="utf-8"><title>${esc(project.title)} ${esc(t("拍攝手冊", "Shooting guide"))}</title><style>body{font-family:Arial,"Microsoft JhengHei",sans-serif;max-width:1100px;margin:45px auto;color:#251c2c;line-height:1.7;padding:0 25px}h1{font-size:30px}small{color:#62596c}section{display:flex;gap:30px;border-top:1px solid #ccc;padding:30px 0;break-inside:avoid}img{width:210px;height:280px;object-fit:cover}h2{margin-top:0}p{margin:9px 0}@media print{body{margin:0;font-size:11pt}section{page-break-inside:avoid}img{width:150px;height:210px}}</style><h1>${esc(project.title)} ${esc(t("拍攝手冊", "Shooting guide"))}</h1><p>${esc(project.brand)} ／ ${esc(project.product)} ／ ${esc(project.brief.aspect)} ／ ${project.scenes.length} ${esc(t("幕", "scenes"))}</p><small>${esc(t("ClipPilot Studio · PIP 小映拍攝指引。以下為創作建議，商品事實以所列來源為準。圖片是目前分鏡參考，不代表已完成拍攝。", "ClipPilot Studio · PIP shooting guide. These are creative suggestions; listed sources govern product facts. Images are current storyboard references and do not indicate completed photography."))}</small>${pages.join('')}</html>`;
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${project.title}-${t("拍攝手冊", "shooting-guide")}.html`);
      setNotice(t("已下載含圖片的離線拍攝手冊。可在瀏覽器開啟並列印成 PDF。", "The offline shooting guide with images has been downloaded. Open it in a browser and print it to PDF."));
    } catch { setError(t("拍攝手冊下載失敗，請確認參考圖片仍可讀取。", "The shooting guide could not be downloaded. Check that the reference images are still available.")); }
    finally { setPrinting(false); }
  }

  return <section className="shot-coach" aria-label={t("商品拍攝教練", "Product photography coach")}>
    <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden-input" onChange={event => void upload(event.target.files?.[0])} />
    <header className="shot-intro"><div><span className="shot-eyebrow"><Focus size={15} /> ON-SET WITH YOUR DIRECTOR</span><h1>{t("把好故事，", "Turn a good story ")}<em>{t("拍成你的畫面。", "into your own images.")}</em></h1><p>{t("小映把目前分鏡轉成現場拍攝指引。用手機補齊照片，再回工作室完成短片。", "PIP turns your storyboard into an on-set shooting guide. Add photos with your phone, then return to the studio to finish your film.")}</p></div><button className="shot-secondary" onClick={() => void downloadPlan()} disabled={printing}>{printing ? <LoaderCircle className="spin" size={17} /> : <Download size={17} />}{t('下載拍攝手冊', 'Download shooting guide')}</button></header>
    <div className="shot-progress"><div><Clapperboard size={21} /><span><strong>{count} / {project.scenes.length}</strong> {t("幕已確認拍攝完成", "shots confirmed complete")}</span></div><progress value={count} max={project.scenes.length} /><span>{t("只依你實際確認的狀態計算", "Only shots you confirm are counted")}</span></div>
    {error && <p className="shot-alert error" role="alert">{error}</p>}{notice && <p className="shot-alert" role="status">{notice}</p>}
    <div className="shot-layout"><nav className="shot-list" aria-label={t("拍攝鏡頭清單", "Shot list")}>{project.scenes.map((s, i) => <button key={s.id} className={s.id === scene.id ? 'selected' : ''} onClick={() => { setSelectedId(s.id); setNotice(''); }}><span className="shot-number">{completed.includes(s.id) ? <Check size={16} /> : String(i + 1).padStart(2, '0')}</span><span><strong>{s.title}</strong><small>{shootingAdvice(project, s, i, locale).kind} · {s.duration} {t("秒", "s")}</small></span><Play size={14} /></button>)}<div className="shot-director"><AnimatedDirector variant="portrait" /><p>{t("先把商品拍清楚，再讓光線和留白說故事。", "Make the product clear first. Then let light and space tell the story.")}</p><small>{t("拍攝建議屬創作指引，請依現場調整。", "These are creative suggestions. Adapt them to your location.")}</small></div></nav>
      <section className="shot-stage"><div className={`shot-reference aspect-${project.brief.aspect.replace(':', '-')}`}>{asset && <img src={publicAssetUrl(asset.src)} alt={t(`${scene.title} 的目前參考圖片`, `Current reference image for ${scene.title}`)} />}<div className="thirds-overlay" aria-hidden="true" /><span className="reference-label">{t("目前分鏡參考 · 原圖保留", "Storyboard reference · original photo preserved")}</span><span className="reference-caption">{primaryCaption}</span></div><div className="shot-capture-actions"><button className="shot-primary" onClick={() => void openCamera()}><Camera size={18} />{t("開啟相機取景", "Open camera")}</button><button className="shot-secondary" onClick={() => input.current?.click()}><ImagePlus size={18} />{t("上傳這一幕的照片", "Upload a photo for this scene")}</button></div><p className="shot-private">{t("相機只在你按下開啟後啟用；照片留在目前瀏覽器專案。關閉取景會停止相機。", "The camera starts only when you open it. Photos stay in this browser’s project. Closing the view stops the camera.")}</p></section>
      <section className="shot-instructions"><span className="shot-eyebrow">DIRECTOR'S NOTES</span><h2>{scene.title}</h2><p className="shot-brief-line">{shotCopy.length ? `「${shotCopy.join(' / ')}」` : t('等待本幕字幕', 'Add copy for this shot')}</p><div className="advice-block"><Focus size={19} /><div><h3>{t("構圖與對焦", "Framing and focus")}</h3><p>{advice.framing}</p></div></div><div className="advice-block"><Lightbulb size={19} /><div><h3>{t("光線與質感", "Light and texture")}</h3><p>{advice.light}</p></div></div><div className="advice-block"><Sparkles size={19} /><div><h3>{t("穩定與畫面空間", "Stability and frame space")}</h3><p>{advice.movement} {advice.safe}</p></div></div><label htmlFor="shot-notes">{t("這一幕的現場筆記", "On-set notes for this scene")}</label><textarea id="shot-notes" value={project.shoot?.notes[scene.id] || ''} maxLength={1500} onChange={event => updateNotes(event.target.value)} placeholder={t("記下光線、道具或下次需要補拍的地方…", "Note lighting, props or shots to retake…")} /><button className={`shot-complete ${completed.includes(scene.id) ? 'done' : ''}`} onClick={toggleComplete} aria-pressed={completed.includes(scene.id)}><CheckCircle2 size={18} />{completed.includes(scene.id) ? t("已確認完成 · 點選取消", "Confirmed complete · click to undo") : t("確認這一幕拍攝完成", "Confirm this scene is photographed")}</button><button className="shot-edit" onClick={() => onOpenEditor(scene.id)}>{t("回工作室打磨這一幕 ", "Refine this scene in the studio ")}<Clapperboard size={16} /></button></section></div>
    {cameraOpen && <div className="camera-backdrop"><section className="camera-dialog" role="dialog" aria-modal="true" aria-label={t("現場相機取景", "On-set camera")}><header><div><span className="shot-eyebrow">LIVE CAMERA</span><h2>{scene.title}</h2></div><button onClick={() => { stopCamera(); setCameraOpen(false); }} aria-label={t("關閉相機", "Close camera")}><X size={23} /></button></header><div className="camera-view"><video ref={video} muted playsInline autoPlay /><div className="thirds-overlay" aria-hidden="true" />{cameraBusy && <span className="camera-message"><LoaderCircle className="spin" />{t("正在等待裝置相機權限", "Waiting for camera permission")}</span>}{!cameraBusy && !cameraReady && <span className="camera-message">{error || t("相機尚未就緒。你可以關閉後改用照片上傳。", "The camera is not ready. Close it and upload a photo instead.")}</span>}</div><p>{advice.framing}</p><button className="shot-primary" disabled={!cameraReady} onClick={capture}><Camera size={19} />{t("擷取照片並套用本幕", "Capture and use for this scene")}</button><small>{t("擷取完整相機畫面，不包含輔助格線；影片版型會在工作室套用。", "Captures the full camera image without the guide grid. The studio applies the film layout.")}</small></section></div>}
  </section>;
}
