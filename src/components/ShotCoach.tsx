import { useEffect, useRef, useState } from 'react';
import { Camera, Check, CheckCircle2, Clapperboard, Download, Focus, ImagePlus, Lightbulb, LoaderCircle, Play, Sparkles, X } from 'lucide-react';
import type { Project, Scene } from '../types';
import { downloadBlob } from '../lib/video';
import { CameraSession } from '../lib/camera';
import './ShotCoach.css';

interface Props { project: Project; onChange: (next: Project) => void; onOpenEditor: (sceneId: string) => void }

export function shootingAdvice(project: Project, scene: Scene, index: number) {
  const price = /NT\$|價格|售價|資訊|選擇/.test(`${scene.title} ${scene.lineZh}`);
  const detail = /細節|特寫|風味|特色|線索/.test(scene.title);
  const lifestyle = /生活|情境|片刻|日常/.test(scene.title) && !price;
  const closing = index === project.scenes.length - 1;
  return {
    kind: price ? '商品與資訊' : detail ? '材質與細節' : closing ? '品牌收尾' : lifestyle ? '使用情境' : '主角登場',
    framing: detail ? '靠近拍攝一個可辨識的細節，點選主體鎖定對焦；避免數位放大。' : lifestyle ? '以中景保留使用情境，讓商品仍清楚可見；人物出鏡前先取得同意。' : closing ? '保留乾淨背景，商品放在畫面中央偏下，留出品牌文字空間。' : '以約 45° 視角拍攝主體，背景保持簡單，讓商品輪廓與相機水平線清楚。',
    light: detail ? '使用窗邊側光呈現表面質感，轉動商品尋找柔和反光；避免強烈高光蓋住細節。' : '讓窗光從側前方照向商品，關閉顏色不同的頂燈；可用白紙在另一側補光。',
    movement: detail ? '先拍一張穩定的近景。影片中的緩慢推近由工作室處理，拍攝時不必手動搖晃。' : lifestyle ? '拍下自然使用的一個瞬間，手持時靠桌緣穩定；一次只安排一個視覺動作。' : '先固定手機並留出裁切餘裕。保持商品完整入鏡，避免廣角讓邊緣變形。',
    safe: project.brief.aspect === '9:16' ? '直式 9:16：中央 60% 留給主體，下方留字幕空間；原圖四周多留一點。' : project.brief.aspect === '1:1' ? '方形 1:1：主體保持置中，上下留出品牌與字幕的呼吸空間。' : '橫式 16:9：主體置中或略偏右，避免重要細節靠近左右裁切邊界。',
  };
}

export default function ShotCoach({ project, onChange, onOpenEditor }: Props) {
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
  const advice = shootingAdvice(project, scene, index);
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
    if (p.assets.length >= 24) throw new Error('專案最多保留 24 張原始圖片。請先在編輯區整理素材。');
    const id = `capture-${crypto.randomUUID()}`;
    onChange({ ...p, assets: [...p.assets, { id, name, src, origin }], scenes: p.scenes.map(s => s.id === scene.id ? { ...s, assetId: id } : s) });
    setNotice(`已保留「${name}」並套用到「${scene.title}」。請確認後再標記拍攝完成。`);
  }
  async function upload(file?: File) {
    if (!file) return;
    setError('');
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('請選擇 8 MB 以下的 PNG、JPG 或 WebP 原圖。');
      const src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
      const img = new Image(); img.src = src; await img.decode();
      if (img.naturalWidth * img.naturalHeight > 24000000) throw new Error('原圖超過 2400 萬像素，請先縮小檔案。');
      addPhoto(src, file.name, '使用者依拍攝指引上傳的原始照片');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '圖片讀取失敗，原專案仍保留。'); }
    if (input.current) input.current.value = '';
  }
  async function openCamera() {
    const request = ++cameraRequest.current;
    setError(''); setCameraOpen(true); setCameraBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('這個瀏覽器無法使用相機。請改用上傳照片，或在支援相機的 HTTPS／本機網址操作。');
      const media = await camera.current.open(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }));
      if (!media || request !== cameraRequest.current) return;
      if (video.current) { video.current.srcObject = media; await video.current.play(); if (request === cameraRequest.current) setCameraReady(true); }
      else camera.current.stop();
    } catch (cause) { if (request === cameraRequest.current) { stopCamera(); setError(cause instanceof DOMException && cause.name === 'NotAllowedError' ? '尚未取得相機權限。你仍可直接上傳照片；要使用相機，請在瀏覽器的網站權限允許後重試。' : cause instanceof Error ? cause.message : '無法開啟相機。'); } }
    finally { if (request === cameraRequest.current) setCameraBusy(false); }
  }
  function capture() {
    if (!video.current?.videoWidth) return;
    try {
      const canvas = document.createElement('canvas'); canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
      canvas.getContext('2d')!.drawImage(video.current, 0, 0);
      addPhoto(canvas.toDataURL('image/jpeg', .94), `${scene.title}-現場取景.jpg`, '使用者透過裝置相機擷取的新照片；保留完整擷取畫面');
      stopCamera(); setCameraOpen(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '相片擷取失敗。'); }
  }
  async function downloadPlan() {
    setPrinting(true); setError('');
    try {
      const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
      const pages = await Promise.all(project.scenes.map(async (s, i) => {
        const a = shootingAdvice(project, s, i), image = project.assets.find(row => row.id === s.assetId);
        let src = image?.src || '';
        if (src.startsWith('/assets/demo/')) { const blob = await (await fetch(src)).blob(); src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); }); }
        return `<section><img alt="參考構圖" src="${esc(src)}"><div><h2>${i + 1}. ${esc(s.title)} ${completed.includes(s.id) ? '✓ 已完成' : ''}</h2><p>${esc(s.lineZh)}</p><p>${esc(s.lineVi)}</p><p><strong>建議構圖</strong> ${esc(a.framing)}</p><p><strong>光線</strong> ${esc(a.light)}</p><p><strong>穩定與動作</strong> ${esc(a.movement)}</p><p><strong>字幕安全區</strong> ${esc(a.safe)}</p><p><strong>成片時長</strong> ${s.duration} 秒　<strong>來源</strong> ${esc(s.sourceIds.join(', '))}</p><p><strong>拍攝筆記</strong> ${esc(project.shoot?.notes[s.id] || '尚未填寫')}</p></div></section>`;
      }));
      const html = `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>${esc(project.title)} 拍攝手冊</title><style>body{font-family:Arial,"Microsoft JhengHei",sans-serif;max-width:1100px;margin:45px auto;color:#251c2c;line-height:1.7;padding:0 25px}h1{font-size:30px}small{color:#62596c}section{display:flex;gap:30px;border-top:1px solid #ccc;padding:30px 0;break-inside:avoid}img{width:210px;height:280px;object-fit:cover}h2{margin-top:0}p{margin:9px 0}@media print{body{margin:0;font-size:11pt}section{page-break-inside:avoid}img{width:150px;height:210px}}</style><h1>${esc(project.title)} 拍攝手冊</h1><p>${esc(project.brand)} ／ ${esc(project.product)} ／ ${esc(project.brief.aspect)} ／ ${project.scenes.length} 幕</p><small>ClipPilot Studio · PIP 小拍拍攝指引。以下為創作建議，商品事實以所列來源為準。圖片是目前分鏡參考，不代表已完成拍攝。</small>${pages.join('')}</html>`;
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${project.title}-拍攝手冊.html`);
      setNotice('已下載含圖片的離線拍攝手冊。可在瀏覽器開啟並列印成 PDF。');
    } catch { setError('拍攝手冊下載失敗，請確認參考圖片仍可讀取。'); }
    finally { setPrinting(false); }
  }

  return <section className="shot-coach" aria-label="商品拍攝教練">
    <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden-input" onChange={event => void upload(event.target.files?.[0])} />
    <header className="shot-intro"><div><span className="shot-eyebrow"><Focus size={15} /> ON-SET WITH YOUR DIRECTOR</span><h1>把好故事，<em>拍成你的畫面。</em></h1><p>小拍把目前分鏡轉成現場拍攝指引。用手機補齊照片，再回工作室完成短片。</p></div><button className="shot-secondary" onClick={() => void downloadPlan()} disabled={printing}>{printing ? <LoaderCircle className="spin" size={17} /> : <Download size={17} />}下載拍攝手冊</button></header>
    <div className="shot-progress"><div><Clapperboard size={21} /><span><strong>{count} / {project.scenes.length}</strong> 幕已確認拍攝完成</span></div><progress value={count} max={project.scenes.length} /><span>只依你實際確認的狀態計算</span></div>
    {error && <p className="shot-alert error" role="alert">{error}</p>}{notice && <p className="shot-alert" role="status">{notice}</p>}
    <div className="shot-layout"><nav className="shot-list" aria-label="拍攝鏡頭清單">{project.scenes.map((s, i) => <button key={s.id} className={s.id === scene.id ? 'selected' : ''} onClick={() => { setSelectedId(s.id); setNotice(''); }}><span className="shot-number">{completed.includes(s.id) ? <Check size={16} /> : String(i + 1).padStart(2, '0')}</span><span><strong>{s.title}</strong><small>{shootingAdvice(project, s, i).kind} · {s.duration} 秒</small></span><Play size={14} /></button>)}<div className="shot-director"><img src="/assets/character/portrait.png" alt="小拍導演" /><p>先把商品拍清楚，再讓光線和留白說故事。</p><small>拍攝建議屬創作指引，請依現場調整。</small></div></nav>
      <section className="shot-stage"><div className={`shot-reference aspect-${project.brief.aspect.replace(':', '-')}`}>{asset && <img src={asset.src} alt={`${scene.title} 的目前參考圖片`} />}<div className="thirds-overlay" aria-hidden="true" /><span className="reference-label">目前分鏡參考 · 原圖保留</span><span className="reference-caption">{scene.lineZh}</span></div><div className="shot-capture-actions"><button className="shot-primary" onClick={() => void openCamera()}><Camera size={18} />開啟相機取景</button><button className="shot-secondary" onClick={() => input.current?.click()}><ImagePlus size={18} />上傳這一幕的照片</button></div><p className="shot-private">相機只在你按下開啟後啟用；照片留在目前瀏覽器專案。關閉取景會停止相機。</p></section>
      <section className="shot-instructions"><span className="shot-eyebrow">DIRECTOR'S NOTES</span><h2>{scene.title}</h2><p className="shot-brief-line">「{scene.lineZh}」</p><div className="advice-block"><Focus size={19} /><div><h3>構圖與對焦</h3><p>{advice.framing}</p></div></div><div className="advice-block"><Lightbulb size={19} /><div><h3>光線與質感</h3><p>{advice.light}</p></div></div><div className="advice-block"><Sparkles size={19} /><div><h3>穩定與畫面空間</h3><p>{advice.movement} {advice.safe}</p></div></div><label htmlFor="shot-notes">這一幕的現場筆記</label><textarea id="shot-notes" value={project.shoot?.notes[scene.id] || ''} maxLength={1500} onChange={event => updateNotes(event.target.value)} placeholder="記下光線、道具或下次需要補拍的地方…" /><button className={`shot-complete ${completed.includes(scene.id) ? 'done' : ''}`} onClick={toggleComplete} aria-pressed={completed.includes(scene.id)}><CheckCircle2 size={18} />{completed.includes(scene.id) ? '已確認完成 · 點選取消' : '確認這一幕拍攝完成'}</button><button className="shot-edit" onClick={() => onOpenEditor(scene.id)}>回工作室打磨這一幕 <Clapperboard size={16} /></button></section></div>
    {cameraOpen && <div className="camera-backdrop"><section className="camera-dialog" role="dialog" aria-modal="true" aria-label="現場相機取景"><header><div><span className="shot-eyebrow">LIVE CAMERA</span><h2>{scene.title}</h2></div><button onClick={() => { stopCamera(); setCameraOpen(false); }} aria-label="關閉相機"><X size={23} /></button></header><div className="camera-view"><video ref={video} muted playsInline autoPlay /><div className="thirds-overlay" aria-hidden="true" />{cameraBusy && <span className="camera-message"><LoaderCircle className="spin" />正在等待裝置相機權限</span>}{!cameraBusy && !cameraReady && <span className="camera-message">{error || '相機尚未就緒。你可以關閉後改用照片上傳。'}</span>}</div><p>{advice.framing}</p><button className="shot-primary" disabled={!cameraReady} onClick={capture}><Camera size={19} />擷取照片並套用本幕</button><small>擷取完整相機畫面，不包含輔助格線；影片版型會在工作室套用。</small></section></div>}
  </section>;
}
