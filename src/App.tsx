import { useEffect, useMemo, useRef, useState } from 'react';
import { Aperture, Bookmark, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock3, Download, FileJson, Film, FolderOpen, History, ImagePlus, Layers3, LoaderCircle, Maximize2, MessageCircle, Pause, Play, Plus, RefreshCw, RotateCcw, Save, Search, Send, Settings2, ShieldCheck, Sparkles, Trash2, Upload, WandSparkles, X } from 'lucide-react';
import type { Asset, ChatMessage, ExportBundle, LibraryProject, Project, SavedVersion, Scene, Strategy } from './types';
import { demoReply, formatTime, makeStrategies, projectDiff, retrieveSources, starterProject } from './lib/engine';
import { loadProject, loadProjects, loadVersions, parseProject, saveProject, saveVersions } from './lib/storage';
import { buildSrt, downloadBlob, exportVideo, validateProject } from './lib/video';
import { versionsForProject, insertProjectVersion } from './lib/versions';
import FilmCanvas from './components/FilmCanvas';
import StudioHome from './components/StudioHome';
import ShotCoach from './components/ShotCoach';
import CampaignDelivery from './components/CampaignDelivery';

const uid = () => crypto.randomUUID();
const clone = <T,>(value: T): T => structuredClone(value);
const totalTime = (project: Project) => Math.round(project.scenes.reduce((sum, scene) => sum + scene.duration, 0) * 10) / 10;
type Tab = 'home' | 'studio' | 'wiki' | 'versions' | 'shotcoach' | 'campaign';
type Modal = '' | 'export' | 'brief' | 'settings' | 'new';
type Health = { providerConfigured: boolean; renderReady?: boolean; status?: string; model?: string };

function App() {
  const [project, setProject] = useState<Project>(starterProject);
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState('正在載入');
  const [tab, setTab] = useState<Tab>('home');
  const [selectedId, setSelectedId] = useState('scene-1');
  const [strategies, setStrategies] = useState<Strategy[]>(() => makeStrategies(starterProject()));
  const [generating, setGenerating] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [engine, setEngine] = useState<'demo' | 'live'>('demo');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [modal, setModal] = useState<Modal>('');
  const [toast, setToast] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [versions, setVersions] = useState<SavedVersion[]>([]);
  const [projects, setProjects] = useState<LibraryProject[]>([]);
  const [newDraft, setNewDraft] = useState({ brand: '', product: '', price: 0, tone: '精緻、真誠、簡潔', audience: '想認識這項商品的顧客' });
  const [versionLabel, setVersionLabel] = useState('');
  const [compareId, setCompareId] = useState('');
  const [wikiQuery, setWikiQuery] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'text' | 'image'>('text');
  const [rendering, setRendering] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState('');
  const [exportBundle, setExportBundle] = useState<ExportBundle | null>(null);
  const [exportError, setExportError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const exportAbort = useRef<AbortController | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const notifiedStorageError = useRef(false);
  const activeProjectId = useRef(project.id);
  activeProjectId.current = project.id;
  useEffect(() => { setMessages([]); setChatInput(''); setChatOpen(false); setCompareId(''); }, [project.id]);

  const duration = totalTime(project);
  const selectedIndex = Math.max(0, project.scenes.findIndex(s => s.id === selectedId));
  const scene = project.scenes[selectedIndex];
  let elapsed = 0;
  const playbackScene = project.scenes.find(s => { elapsed += s.duration; return time < elapsed; }) || project.scenes[project.scenes.length - 1];
  const displayScene = playing ? playbackScene : scene;
  const validation = useMemo(() => validateProject(project), [project]);
  const approvedFacts = project.facts.filter(f => f.approved);
  const currentVersions = versionsForProject(versions, project.id);
  const comparedVersion = currentVersions.find(v => v.id === compareId);
  const differences = comparedVersion ? projectDiff(project, comparedVersion.project) : [];
  const filteredSources = retrieveSources(project, wikiQuery);

  useEffect(() => {
    Promise.all([loadProject(), loadVersions(), loadProjects()]).then(([saved, history, library]) => {
      if (saved) { const parsed = parseProject(saved); setProject(parsed); setSelectedId(parsed.scenes[0].id); setStrategies(makeStrategies(parsed)); }
      setVersions(history);
      setProjects(library);
    }).catch(() => setToast('無法讀取這個瀏覽器的儲存空間，暫時使用示範專案。請匯出 JSON 保存工作。')).finally(() => setHydrated(true));
    void checkHealth();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setSaveState('儲存中');
    const timeout = window.setTimeout(() => { saveProject(project).then(() => { setSaveState('已儲存於此瀏覽器'); setProjects(previous => [{ id: project.id, updatedAt: new Date().toISOString(), project: clone(project) }, ...previous.filter(row => row.id !== project.id)].slice(0, 8)); }).catch(() => { setSaveState('尚未儲存'); if (!notifiedStorageError.current) { setToast('瀏覽器儲存空間不足。請下載專案 JSON，避免遺失修改。'); notifiedStorageError.current = true; } }); }, 350);
    return () => clearTimeout(timeout);
  }, [project, hydrated]);

  useEffect(() => { if (!toast) return; const timeout = setTimeout(() => setToast(''), 6000); return () => clearTimeout(timeout); }, [toast]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, chatBusy]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = setInterval(() => { const now = performance.now(); const delta = (now - last) / 1000; last = now; setTime(t => { if (t + delta >= duration) { setPlaying(false); return 0; } return t + delta; }); }, 50);
    return () => clearInterval(id);
  }, [playing, duration]);
  useEffect(() => {
    if (!modal) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !rendering) setModal('');
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, select, [tabindex="0"]');
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previousFocus?.focus(); };
  }, [modal, rendering]);

  async function checkHealth() {
    try { const response = await fetch('/api/health', { signal: AbortSignal.timeout(2500) }); if (response.ok) { const result = await response.json(); setHealth(result); } else setHealth(null); }
    catch { setHealth(null); }
  }
  function updateProject(values: Partial<Project>) { setProject(p => ({ ...p, ...values })); setExportBundle(null); }
  function updateBrief(values: Partial<Project['brief']>) { setProject(p => ({ ...p, brief: { ...p.brief, ...values } })); setExportBundle(null); }
  function updateScene(values: Partial<Scene>) { setProject(p => ({ ...p, scenes: p.scenes.map(s => s.id === scene.id ? { ...s, ...values } : s) })); setExportBundle(null); }
  function selectScene(id: string) { setSelectedId(id); setPlaying(false); const index = project.scenes.findIndex(s => s.id === id); setTime(project.scenes.slice(0, index).reduce((sum, s) => sum + s.duration, 0)); }
  function updateProduct(key: 'brand' | 'product' | 'price', value: string | number) {
    const factId = { brand: 'F01', product: 'F02', price: 'F03' }[key];
    setProject(p => ({ ...p, [key]: value, scenes: key === 'price' ? p.scenes : p.scenes.map(s => ({ ...s, sourceIds: [] })), facts: p.facts.some(f => f.id === factId) ? p.facts.map(f => f.id === factId ? { ...f, value: key === 'price' ? `NT$${value}` : String(value), source: '使用者於專案中提供的資料', approved: true } : key === 'product' && !['F01', 'F02', 'F03'].includes(f.id) ? { ...f, approved: false } : f) : [...p.facts, { id: factId, label: key === 'brand' ? '品牌名稱' : key === 'product' ? '商品名稱' : '商品價格', value: key === 'price' ? `NT$${value}` : String(value), source: '使用者於專案中提供的資料', approved: true }] }));
    setExportBundle(null);
    if (key === 'product') setToast('商品已變更，原本的特色與分鏡引用已停用。請確認新商品資料，再產生並套用新的方向。');
    if (key === 'brand') setToast('品牌已變更，請產生並套用新的方向，讓分鏡與品牌資料一致。');
  }
  async function chooseStrategy(strategy: Strategy) { try { await createVersion('切換方向前自動備份'); updateProject({ activeStrategyId: strategy.id, scenes: clone(strategy.scenes) }); setSelectedId(strategy.scenes[0].id); setPlaying(false); setTime(0); setToast(`已套用「${strategy.title}」，原本的分鏡已自動備份。`); } catch { setToast('目前無法建立備份，因此尚未取代分鏡。請先下載 JSON 保存作品。'); } }
  async function generateStrategies() {
    if (!project.brand.trim() || !project.product.trim() || !Number.isFinite(project.price) || project.price < 0) { setToast('請先填妥品牌、商品與有效價格。'); return; }
    if (approvedFacts.length === 0) { setToast('請先在品牌 Wiki 核准可使用的商品資料。'); return; }
    if (!project.wiki.some(w => w.approved && w.source.trim() && w.content.trim())) { setToast('請先在品牌 Wiki 核准一筆品牌語氣或創作規範，作為情境文案的依據。'); return; }
    setGenerating(true);
    try {
      if (health?.providerConfigured) {
        if (new Blob([JSON.stringify(project)]).size > 24 * 1024 * 1024) throw new Error('這個專案的圖片超過本機模型服務支援的大小。請減少素材；瀏覽器編輯與影片輸出仍可使用。');
        const response = await fetch('/api/direct', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project }), signal: AbortSignal.timeout(120000) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || '模型服務暫時無法完成，原本的分鏡已保留。');
        if (!Array.isArray(result.strategies) || result.strategies.length !== 3) throw new Error('模型沒有回傳完整的三個方向，請重試。');
        setStrategies(result.strategies); setEngine('live'); setToast('三個創作方向已完成來源檢查。點選方向後再套用。');
      } else { setStrategies(makeStrategies(project)); setEngine('demo'); setToast('已依目前品牌資料重新編排三個示範方向。點選方向後再套用。'); }
      setModal('');
      window.setTimeout(() => document.getElementById('strategies')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (error) { setToast(error instanceof Error ? error.message : '產生失敗，原本的內容已保留。'); }
    finally { setGenerating(false); }
  }
  function moveScene(offset: number) { const target = selectedIndex + offset; if (target < 0 || target >= project.scenes.length) return; const scenes = [...project.scenes]; [scenes[selectedIndex], scenes[target]] = [scenes[target], scenes[selectedIndex]]; updateProject({ scenes }); }
  function addScene() {
    if (project.scenes.length >= 8) { setToast('目前支援最多 8 幕，建議保持短片節奏。'); return; }
    const added: Scene = { ...clone(scene), id: `scene-${uid()}`, title: '新的片刻', lineZh: '留一刻，給自己', lineVi: 'Dành một khoảnh khắc cho mình', duration: 3, sourceIds: project.wiki.filter(w => w.approved).slice(0, 1).map(w => w.id) };
    const scenes = [...project.scenes]; scenes.splice(selectedIndex + 1, 0, added); updateProject({ scenes }); setSelectedId(added.id); setToast('已新增分鏡，可在右側編輯。');
  }
  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    const additions: Asset[] = [];
    try {
      if (project.assets.length + files.length > 24) throw new Error('每個專案最多可保留 24 張素材。');
      for (const file of Array.from(files)) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('請使用 PNG、JPG 或 WebP 圖片。');
        if (file.size > 8 * 1024 * 1024) throw new Error(`「${file.name}」超過 8 MB，請先縮小檔案。`);
        const src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('圖片讀取失敗。')); reader.readAsDataURL(file); });
        const img = new Image(); img.src = src; await img.decode();
        if (img.width * img.height > 24000000) throw new Error('圖片解析度超過 2400 萬像素，請先縮小圖片。');
        additions.push({ id: `asset-${uid()}`, name: file.name, src, origin: '使用者上傳的原始圖片' });
      }
      setProject(p => ({ ...p, assets: [...p.assets, ...additions], scenes: p.scenes.map(s => s.id === scene.id ? { ...s, assetId: additions[0].id } : s) }));
      setExportBundle(null); setInspectorTab('image'); setToast(`已保留 ${additions.length} 張原始圖片，並套用第一張到本幕。`);
    } catch (error) { setToast(error instanceof Error ? error.message : '上傳失敗。'); }
    if (fileInput.current) fileInput.current.value = '';
  }
  async function importProject(file?: File) {
    if (!file) return;
    try {
      if (file.size > 60 * 1024 * 1024) throw new Error('專案檔超過 60 MB，請減少圖片後重試。');
      const imported = parseProject(JSON.parse(await file.text()));
      await createVersion('匯入前自動備份');
      setProject(imported); setSelectedId(imported.scenes[0].id); setStrategies(makeStrategies(imported)); setExportBundle(null); setPlaying(false); setTime(0); setToast('已載入完整專案，包含分鏡、原始圖片與品牌知識。');
    } catch (error) { setToast(error instanceof Error ? error.message : '無法開啟此專案。'); }
    if (importInput.current) importInput.current.value = '';
  }
  async function createVersion(label?: string) {
    const version: SavedVersion = { id: uid(), label: label || versionLabel.trim() || `創作版本 ${currentVersions.length + 1}`, createdAt: new Date().toISOString(), project: clone(project) };
    const next = insertProjectVersion(versions, version);
    await saveVersions(next); setVersions(next); setVersionLabel('');
    return version;
  }
  async function saveVersion() { try { await createVersion(); setToast('版本已保存，包含完整分鏡、素材與品牌知識。'); } catch { setToast('版本儲存失敗。請先下載 JSON 保存工作。'); } }
  async function restoreVersion(version: SavedVersion) {
    try { await createVersion('還原前自動備份'); setProject(clone(version.project)); setSelectedId(version.project.scenes[0].id); setStrategies(makeStrategies(version.project)); setPlaying(false); setTime(0); setExportBundle(null); setTab('studio'); setToast(`已完整還原「${version.label}」，還原前的工作也已備份。`); } catch { setToast('無法建立還原前備份，因此尚未變更目前專案。'); }
  }
  async function sendMessage(text = chatInput) {
    if (!text.trim() || chatBusy) return;
    const requestProjectId = project.id;
    setChatInput(''); setMessages(m => [...m, { id: uid(), role: 'user', text: text.trim() }]); setChatBusy(true);
    try {
      let reply: Omit<ChatMessage, 'id' | 'role'>;
      if (health?.providerConfigured) {
        if (new Blob([JSON.stringify(project)]).size > 24 * 1024 * 1024) throw new Error('這個專案的圖片超過本機模型服務支援的大小。請減少素材；瀏覽器編輯與影片輸出仍可使用。');
        const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project, message: text, sceneId: scene.id, history: messages.slice(-8).map(m => ({ role: m.role, content: m.text })) }), signal: AbortSignal.timeout(60000) });
        const result = await response.json(); if (!response.ok) throw new Error(result.detail || '導演服務暫時無法回覆。');
        reply = { text: result.reply, citations: (result.citations || []).map((citation: string | { id: string }) => typeof citation === 'string' ? citation : citation.id).filter((id: unknown) => typeof id === 'string'), scene: result.scene, engine: result.engine || 'live' };
      } else reply = demoReply(project, text, scene);
      if (activeProjectId.current === requestProjectId) setMessages(m => [...m, { id: uid(), role: 'assistant', ...reply }]);
    } catch (error) { if (activeProjectId.current === requestProjectId) setMessages(m => [...m, { id: uid(), role: 'assistant', text: `${error instanceof Error ? error.message : '回覆失敗。'} 目前專案內容已保留。` }]); }
    finally { setChatBusy(false); }
  }
  function applySuggestion(suggested: Scene) { if (!project.scenes.some(s => s.id === suggested.id)) { setToast('原本的分鏡已刪除，請重新取得修改建議。'); return; } setProject(p => ({ ...p, scenes: p.scenes.map(s => s.id === suggested.id ? clone(suggested) : s) })); setExportBundle(null); setToast('已套用本幕提案，其他分鏡保持原狀。'); }
  async function startExport() {
    if (validation.errors.length) return;
    setRendering(true); setPlaying(false); setExportError(''); setExportBundle(null); setExportProgress(0);
    const controller = new AbortController(); exportAbort.current = controller;
    const snapshot = clone(project);
    try { const bundle = await exportVideo(snapshot, (percent, label) => { setExportProgress(percent); setExportLabel(label || '正在製作影片'); }, controller.signal); setExportBundle(bundle); setToast('影片、字幕、專案與輸出紀錄已從同一版本完成。'); }
    catch (error) { setExportError(error instanceof Error ? error.message : '影片輸出未完成，分鏡與素材已保留。'); }
    finally { setRendering(false); exportAbort.current = null; }
  }
  function downloadProject() { downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `${project.title || 'ClipPilot'}_project.json`); }
  const sourceLabel = (id: string) => project.facts.find(f => f.id === id)?.label || (project.wiki.find(w => w.id === id) ? `創作規範 · ${project.wiki.find(w => w.id === id)?.title}` : id);
  async function openLibraryProject(next: Project) { try { await saveProject(project); setProject(clone(next)); setSelectedId(next.scenes[0].id); setStrategies(makeStrategies(next)); setExportBundle(null); setTime(0); setPlaying(false); setTab('studio'); } catch { setToast('目前專案無法保存，請先下載 JSON 備份後再切換。'); } }
  async function createProject() {
    if (!newDraft.brand.trim() || !newDraft.product.trim() || !Number.isFinite(newDraft.price) || newDraft.price < 0) { setToast('請填寫品牌、商品與有效價格。'); return; }
    try {
      await saveProject(project);
      const next: Project = { schemaVersion: 2, id: `project-${uid()}`, title: `${newDraft.product.trim()}・品牌短片`, brand: newDraft.brand.trim(), product: newDraft.product.trim(), price: newDraft.price, brief: { audience: newDraft.audience, goal: '介紹商品，建立品牌印象', tone: newDraft.tone, language: 'both', duration: 20, aspect: '9:16' }, facts: [{ id: 'F01', label: '品牌名稱', value: newDraft.brand.trim(), source: '使用者建立專案時提供', approved: true }, { id: 'F02', label: '商品名稱', value: newDraft.product.trim(), source: '使用者建立專案時提供', approved: true }, { id: 'F03', label: '商品價格', value: `NT$${newDraft.price}`, source: '使用者建立專案時提供', approved: true }], wiki: [{ id: 'W01', title: '品牌語氣與創作規範', content: `${newDraft.tone}。情境文案可以表達生活感受；不得加入未核准的商品功效、產地、折扣或優惠。`, source: '使用者指定的語氣與專案創作規範', approved: true }], assets: [], scenes: [], activeStrategyId: 'introduction', style: { theme: 'noir', characterInVideo: false } };
      const directions = makeStrategies(next); next.scenes = clone(directions[0].scenes); setProject(next); setStrategies(directions); setSelectedId(next.scenes[0].id); setEngine('demo'); setExportBundle(null); setTime(0); setPlaying(false); setModal(''); setTab('studio'); setInspectorTab('image'); setMessages([]); setToast('專案已建立。先上傳自己的商品照片，或到拍攝教練規劃要拍的畫面。');
    } catch { setToast('目前工作尚未保存，請先下載專案 JSON 再建立新作品。'); }
  }

  return (
    <div className={`app theme-${project.style.theme}`}>
      <a href="#workspace" className="skip-link">跳至創作區</a>
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden-input" onChange={event => void uploadImages(event.target.files)} />
      <input ref={importInput} type="file" accept="application/json,.json" className="hidden-input" onChange={event => void importProject(event.target.files?.[0])} />
      <header className="topbar">
        <button className="brand-lockup" onClick={() => setTab('home')} aria-label="ClipPilot Studio 首頁"><span className="brand-mark"><Aperture size={27} strokeWidth={1.3} /></span><span className="wordmark">ClipPilot<span>STUDIO</span></span></button>
        <nav className="main-nav" aria-label="工作區"><button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}><Aperture size={17} />工作室</button><button className={tab === 'studio' ? 'active' : ''} onClick={() => setTab('studio')}><Clapperboard size={17} />分鏡剪輯</button><button className={tab === 'shotcoach' ? 'active' : ''} onClick={() => setTab('shotcoach')}><Aperture size={17} />拍攝教練</button><button className={tab === 'wiki' ? 'active' : ''} onClick={() => setTab('wiki')}><BookOpen size={17} />品牌 Wiki</button><button className={tab === 'campaign' ? 'active' : ''} onClick={() => setTab('campaign')}><Film size={17} />內容套組</button><button className={tab === 'versions' ? 'active' : ''} onClick={() => setTab('versions')}><History size={17} />版本{currentVersions.length > 0 && <span className="nav-count">{currentVersions.length}</span>}</button></nav>
        <div className="top-actions"><button className="icon-btn settings-button" title="工作室設定" aria-label="工作室設定" onClick={() => setModal('settings')}><Settings2 size={19} /></button><span className="account-mark">陳</span></div>
      </header>

      <main id="workspace" className={`main-${tab}`}>
        {tab === 'home' && <StudioHome project={project} projects={projects} onResume={() => setTab('studio')} onNew={() => setModal('new')} onOpen={next => void openLibraryProject(next)} onTemplate={strategy => { void chooseStrategy(strategy).then(() => setTab('studio')); }} onCoach={() => setTab('shotcoach')} />}
        {!['home', 'shotcoach', 'campaign'].includes(tab) && <div className="page-heading">
          <div><div className="eyebrow"><span className="tiny-rule" />YOUR CREATIVE ATELIER</div><h1>{tab === 'studio' ? <>讓商品，<em>成為主角。</em></> : tab === 'wiki' ? <>好故事，<em>從真實開始。</em></> : tab === 'shotcoach' ? <>先拍對，<em>才有好故事。</em></> : tab === 'campaign' ? <>從一支片，<em>到一組品牌內容。</em></> : <>每一次靈感，<em>都值得留下。</em></>}</h1><p>{tab === 'studio' ? '從品牌知識到有故事的短片，讓每一幕都有自己的理由。' : tab === 'wiki' ? '整理可信的商品資訊，讓腳本創作有依據，也有界線。' : tab === 'shotcoach' ? '把分鏡變成能執行的拍攝計畫，先知道要拍什麼。' : tab === 'campaign' ? '把同一個故事，整理成適合不同版位的完整內容。' : '保存完整創作狀態，比較差異，隨時找回你喜歡的版本。'}</p></div>
          <div className="heading-actions"><button className="btn btn-quiet" onClick={() => importInput.current?.click()}><FolderOpen size={17} />開啟專案</button><button className="btn btn-quiet" onClick={downloadProject}><Save size={17} />儲存專案</button><button className="btn btn-dark" onClick={() => setModal('export')}><Film size={17} />製作影片</button></div>
        </div>}

        {tab !== 'home' && <div className="project-bar"><div className="project-ident"><span className="project-icon"><Clapperboard size={19} /></span><div><input aria-label="專案名稱" value={project.title} maxLength={80} onChange={event => updateProject({ title: event.target.value })} /><span><Check size={12} />{saveState}</span></div></div><div className="project-meta"><span className="demo-badge"><Sparkles size={13} />{engine === 'live' ? '模型腳本' : '示範引擎'}</span><span>{project.scenes.length} 幕</span><span>{duration.toFixed(1)} 秒</span><button className="text-button" onClick={() => setModal('brief')}>創作簡報<ChevronRight size={14} /></button></div></div>}

        {tab === 'shotcoach' && <ShotCoach project={project} onChange={next => { setProject(next); setExportBundle(null); }} onOpenEditor={sceneId => { setSelectedId(sceneId); setTab('studio'); }} />}
        {tab === 'campaign' && <CampaignDelivery project={project} />}

        {tab === 'studio' && <>
          <div className="studio-grid">
            <aside className="creative-sidebar">
              <section className="brief-panel panel"><div className="section-label"><span>創作方向</span><span className="label-icon"><WandSparkles size={15} /></span></div><h2>這次，想說什麼？</h2><label className="field-label" htmlFor="product">主角商品</label><input id="product" className="input" value={project.product} maxLength={60} onChange={event => updateProduct('product', event.target.value)} /><div className="field-row"><div><label className="field-label" htmlFor="brand">品牌</label><input id="brand" className="input" value={project.brand} maxLength={50} onChange={event => updateProduct('brand', event.target.value)} /></div><div className="price-field"><label className="field-label" htmlFor="price">價格 NT$</label><input id="price" className="input" type="number" min="0" max="1000000" value={project.price} onChange={event => updateProduct('price', Number(event.target.value))} /></div></div><label className="field-label" htmlFor="audience">想對誰說</label><textarea id="audience" className="input compact-textarea" rows={2} value={project.brief.audience} maxLength={200} onChange={event => updateBrief({ audience: event.target.value })} /><div className="brief-summary"><span><ShieldCheck size={14} />{approvedFacts.length} 筆已核准資料</span><button onClick={() => setTab('wiki')}>查看來源</button></div><button className="btn btn-dark generate-button" disabled={generating} onClick={() => void generateStrategies()}>{generating ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}{generating ? '導演正在構思' : '產生三個創作方向'}</button><p className="field-hint">{health?.providerConfigured ? '使用已連接的模型，批次產生並檢查三個方向。' : '先用已核准資料體驗完整創作；可於設定連接模型服務。'}</p></section>
              <section className="director-note"><div className="director-note-copy"><span className="eyebrow">MEET YOUR DIRECTOR</span><h3>靈感，有人陪你接住。</h3><p>{validation.errors.length ? '我發現幾個需要確認的地方，先一起檢查，讓作品更穩妥。' : '先選一個說故事的方向，再把每一幕磨成你的樣子。'}</p><button className="text-button" onClick={() => setChatOpen(true)}>和小拍聊聊<MessageCircle size={14} /></button></div><img src={generating || chatBusy || rendering ? "/assets/character/thinking.png" : "/assets/character/director.png"} alt="小拍，ClipPilot 原創創作導演" className="director-note-image" /></section>
            </aside>

            <section className="preview-panel" aria-label="影片預覽">
              <div className="preview-top"><span className="preview-label"><span className="preview-dot" />FILM PREVIEW</span><div className="aspect-options" aria-label="畫面比例">{(['9:16', '1:1', '16:9'] as const).map(aspect => <button key={aspect} className={project.brief.aspect === aspect ? 'selected' : ''} onClick={() => updateBrief({ aspect })}>{aspect}</button>)}</div><button className="icon-btn light-icon" aria-label="開啟影片輸出預覽" title="開啟影片輸出" onClick={() => setModal('export')}><Maximize2 size={16} /></button></div>
              <div className="film-stage-wrap"><div className={`film-stage ratio-${project.brief.aspect.replace(':', '-')} film-${project.style.theme}`}><FilmCanvas project={project} scene={displayScene} time={time} /></div></div>
<div className="player-controls"><button className="play-button" aria-label={playing ? '暫停預覽' : '播放預覽'} onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><span className="player-time">{formatTime(time)}<span> / {formatTime(duration)}</span></span><input aria-label="預覽播放位置" type="range" min="0" max={duration || 1} step="0.1" value={Math.min(time, duration)} onChange={event => { setTime(Number(event.target.value)); setPlaying(true); }} /><span className="player-resolution">720p · 24 fps</span></div>
            </section>

            <aside className="inspector panel"><div className="section-label"><span>打磨這一幕</span><span className="scene-position">{String(selectedIndex + 1).padStart(2, '0')} / {String(project.scenes.length).padStart(2, '0')}</span></div><div className="inspector-tabs"><button className={inspectorTab === 'text' ? 'active' : ''} onClick={() => setInspectorTab('text')}>文案與節奏</button><button className={inspectorTab === 'image' ? 'active' : ''} onClick={() => setInspectorTab('image')}>影像素材</button></div>
              {inspectorTab === 'text' ? <><label className="field-label" htmlFor="scene-title">分鏡名稱</label><input id="scene-title" className="input" maxLength={50} value={scene.title} onChange={event => updateScene({ title: event.target.value })} /><label className="field-label" htmlFor="scene-zh">繁體中文</label><textarea id="scene-zh" className="input script-textarea" rows={3} maxLength={100} value={scene.lineZh} onChange={event => updateScene({ lineZh: event.target.value })} /><div className="textarea-meta"><span>短句，讓畫面呼吸。</span><span>{scene.lineZh.length}/100</span></div><label className="field-label" htmlFor="scene-vi">越南文 <span>Vietnamese</span></label><textarea id="scene-vi" className="input script-textarea vi-textarea" rows={2} maxLength={180} value={scene.lineVi} lang="vi" onChange={event => updateScene({ lineVi: event.target.value })} /><div className="duration-control"><label className="field-label" htmlFor="scene-duration"><Clock3 size={14} />本幕時長</label><div><input id="scene-duration" type="number" min="1" max="20" step="0.5" value={scene.duration} onChange={event => updateScene({ duration: Number(event.target.value) })} /><span>秒</span></div></div><div className="source-block"><span className="field-label"><ShieldCheck size={14} />本幕依據</span><div className="source-chips">{scene.sourceIds.length ? scene.sourceIds.map(id => <button key={id} title={id} onClick={() => { setWikiQuery(sourceLabel(id)); setTab('wiki'); }}>{sourceLabel(id)}</button>) : <span className="field-hint">情境創作文案，沒有商品事實引用。</span>}</div><details className="source-picker"><summary>調整引用來源<ChevronDown size={12} /></summary>{project.facts.map(f => <label key={f.id}><input type="checkbox" checked={scene.sourceIds.includes(f.id)} disabled={!f.approved && !scene.sourceIds.includes(f.id)} onChange={event => updateScene({ sourceIds: event.target.checked ? [...scene.sourceIds, f.id] : scene.sourceIds.filter(id => id !== f.id) })} />{f.label}{!f.approved && '（未核准）'}</label>)}{project.wiki.map(w => <label key={w.id}><input type="checkbox" checked={scene.sourceIds.includes(w.id)} disabled={!w.approved && !scene.sourceIds.includes(w.id)} onChange={event => updateScene({ sourceIds: event.target.checked ? [...scene.sourceIds, w.id] : scene.sourceIds.filter(id => id !== w.id) })} />創作規範 · {w.title}{!w.approved && '（未核准）'}</label>)}</details></div><button className="btn btn-outline director-rewrite" onClick={() => { setChatOpen(true); void sendMessage('幫我修改這一幕，讓文案更簡潔'); }}><WandSparkles size={15} />請導演提個改稿方向</button></> : <><div className="asset-heading"><span>{project.assets.length} 張素材</span><button className="text-button" onClick={() => fileInput.current?.click()}><ImagePlus size={15} />上傳</button></div><div className="asset-grid">{project.assets.map(asset => <button className={`asset-tile ${scene.assetId === asset.id ? 'selected' : ''}`} key={asset.id} onClick={() => updateScene({ assetId: asset.id })} title={asset.name}><img src={asset.src} alt={asset.name} />{scene.assetId === asset.id && <span className="asset-check"><Check size={13} /></span>}<span>{asset.name}</span></button>)}</div><button className="upload-zone" onClick={() => fileInput.current?.click()}><Upload size={22} /><strong>放入你的商品影像</strong><span>PNG / JPG / WebP，每張最多 8 MB<br />原始圖片會隨專案保留。</span></button></>}
            </aside>
          </div>

          <section className="timeline panel" aria-label="分鏡時間軸"><div className="timeline-heading"><div><Layers3 size={17} /><h2>故事，在這裡展開。</h2><span>{duration.toFixed(1)} 秒</span></div><div className="timeline-tools"><button className="icon-btn" aria-label="將本幕往前移" title="將本幕往前移" disabled={selectedIndex === 0} onClick={() => moveScene(-1)}><ChevronLeft size={17} /></button><button className="icon-btn" aria-label="將本幕往後移" title="將本幕往後移" disabled={selectedIndex === project.scenes.length - 1} onClick={() => moveScene(1)}><ChevronRight size={17} /></button><span className="tool-separator" /><button className="icon-btn" aria-label="刪除本幕" title="刪除本幕" disabled={project.scenes.length <= 3} onClick={() => { const scenes = project.scenes.filter(s => s.id !== scene.id); updateProject({ scenes }); setSelectedId(scenes[Math.min(selectedIndex, scenes.length - 1)].id); }}><Trash2 size={15} /></button><button className="text-button add-scene" disabled={project.scenes.length >= 8} onClick={addScene}><Plus size={15} />新增分鏡</button></div></div><div className="timeline-track">{project.scenes.map((s, i) => <button key={s.id} className={`timeline-scene ${s.id === scene.id ? 'selected' : ''} ${playing && s.id === playbackScene.id ? 'playing' : ''}`} onClick={() => selectScene(s.id)}><div className="timeline-image">{project.assets.find(a => a.id === s.assetId) ? <img src={project.assets.find(a => a.id === s.assetId)?.src} alt="" /> : <span className="timeline-no-image"><ImagePlus size={22} /></span>}<span className="timeline-index">{String(i + 1).padStart(2, '0')}</span><span className="timeline-duration">{s.duration.toFixed(1)}s</span>{s.id === scene.id && <span className="timeline-selected"><Check size={12} /></span>}</div><div className="timeline-caption"><strong>{s.title}</strong><span>{s.lineZh}</span></div></button>)}</div></section>

          <section id="strategies" className="strategies-section"><div className="section-heading"><div><div className="eyebrow">THREE WAYS TO TELL YOUR STORY</div><h2>同一個主角，三種說法。</h2></div><span className="strategy-explainer">{engine === 'live' ? '模型根據品牌知識產生的方向' : '以品牌資料編排的示範方向'}<br />選擇方向會取代目前分鏡，建議先保存版本。</span></div><div className="strategy-grid">{strategies.map((strategy, i) => <button key={strategy.id} className={`strategy-card ${project.activeStrategyId === strategy.id ? 'selected' : ''}`} onClick={() => void chooseStrategy(strategy)}><div className="strategy-card-top"><span className={`strategy-symbol strategy-symbol-${i}`}>{i === 0 ? <Aperture size={23} /> : i === 1 ? <Sparkles size={23} /> : <Bookmark size={22} />}</span><span className="strategy-angle">{strategy.angle}</span>{project.activeStrategyId === strategy.id ? <span className="strategy-selected"><Check size={13} />使用中</span> : <span className="strategy-select-label">套用方向</span>}</div><h3>{strategy.title}</h3><p>{strategy.description}</p><div className="strategy-hook"><span>開場提案</span><strong>「{strategy.hook}」</strong></div></button>)}</div></section>
        </>}

        {tab === 'wiki' && <div className="wiki-layout"><section className="wiki-main"><div className="wiki-toolbar"><div><h2>品牌知識庫</h2><p>只有已核准的資料會成為創作依據。</p></div><button className="btn btn-dark" onClick={() => updateProject({ facts: [...project.facts, { id: `F-${uid().slice(0, 8)}`, label: '新的商品資料', value: '', source: '', approved: false }] })}><Plus size={16} />新增商品資料</button></div><div className="wiki-section-title"><span>商品事實</span><span>{project.facts.length} 筆</span></div><div className="facts-grid">{project.facts.map(fact => <article className={`fact-card ${fact.approved ? 'approved' : ''}`} key={fact.id}><div className="fact-top"><input aria-label="資料名稱" value={fact.label} maxLength={80} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, label: event.target.value } : f) })} /><button className="icon-btn" aria-label={`刪除${fact.label}`} title="刪除此資料" onClick={() => updateProject({ facts: project.facts.filter(f => f.id !== fact.id) })}><Trash2 size={14} /></button></div><textarea aria-label={`${fact.label}的內容`} className="fact-value" rows={2} maxLength={1000} value={fact.value} placeholder="輸入可確認的商品資訊" onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, value: event.target.value, approved: false } : f) })} /><label className="field-label">來源說明</label><input aria-label={`${fact.label}的來源`} className="input source-input" value={fact.source} placeholder="例如：店家菜單、使用者提供的商品資料" maxLength={500} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, source: event.target.value, approved: false } : f) })} /><div className="fact-footer"><code>{fact.id}</code><label className="approval-switch"><input type="checkbox" checked={fact.approved} disabled={!fact.value.trim() || !fact.source.trim()} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, approved: event.target.checked } : f) })} /><span className="switch-track" /><span>{fact.approved ? '已核准使用' : '待確認'}</span></label></div></article>)}</div><div className="wiki-section-title"><span>品牌語氣與創作規範</span><button className="text-button" onClick={() => updateProject({ wiki: [...project.wiki, { id: `W-${uid().slice(0, 8)}`, title: '新的品牌規範', content: '', source: '', approved: false }] })}><Plus size={14} />新增規範</button></div>{project.wiki.map(entry => <article className="wiki-entry panel" key={entry.id}><div className="wiki-entry-top"><BookOpen size={18} /><input aria-label="規範名稱" value={entry.title} maxLength={100} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, title: event.target.value } : w) })} /><button className="icon-btn" aria-label={`刪除${entry.title}`} onClick={() => updateProject({ wiki: project.wiki.filter(w => w.id !== entry.id) })}><Trash2 size={15} /></button></div><textarea aria-label={`${entry.title}的內容`} className="input" value={entry.content} rows={3} maxLength={3000} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, content: event.target.value, approved: false } : w) })} /><div className="wiki-entry-bottom"><input className="input" aria-label={`${entry.title}的來源`} value={entry.source} maxLength={500} placeholder="規範來源" onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, source: event.target.value, approved: false } : w) })} /><label className="approval-switch"><input type="checkbox" checked={entry.approved} disabled={!entry.source.trim() || !entry.content.trim()} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, approved: event.target.checked } : w) })} /><span className="switch-track" /><span>{entry.approved ? '已核准' : '待確認'}</span></label></div></article>)}</section><aside className="wiki-aside"><div className="source-search panel"><div className="eyebrow">KNOWLEDGE, IN CONTEXT</div><h3>找到這句話的依據。</h3><p>用關鍵詞搜尋已核准資料，查看創作可引用的來源。</p><div className="search-field"><Search size={17} /><input aria-label="搜尋品牌知識" value={wikiQuery} placeholder="例如：價格、氣泡、品牌語氣" onChange={event => setWikiQuery(event.target.value)} /></div><div className="retrieved-sources">{filteredSources.length === 0 && <p className="field-hint" role="status">沒有找到相關的已核准資料。請換個關鍵詞，或補充來源後再核准。</p>}{filteredSources.map(source => <div key={source.id}><span>{source.id}</span><h4>{source.title}</h4><p>{source.content}</p><small>{source.source}</small></div>)}</div></div><div className="wiki-reminder"><ShieldCheck size={22} /><h3>好的創作，也懂得克制。</h3><p>新增資料後請確認來源並核准。若變更商品價格，請重新產生方向或同步修改文案，輸出前會再次檢查。</p><p>目前內建的晴青飲所與所有商品圖片均為虛構示範。</p></div></aside></div>}

        {tab === 'versions' && <div className="versions-layout"><section className="versions-main"><div className="version-save-card"><span className="version-save-icon"><History size={27} strokeWidth={1.4} /></span><div><h2>替這次靈感，留個名字。</h2><p>保存當下的分鏡、原始圖片、品牌知識與視覺設定。</p><div className="version-save-form"><input className="input" aria-label="版本名稱" placeholder="例如：感官版・第一輪修稿" maxLength={80} value={versionLabel} onChange={event => setVersionLabel(event.target.value)} /><button className="btn btn-dark" onClick={() => void saveVersion()}><Save size={16} />保存版本</button></div></div></div><div className="wiki-section-title"><span>已保存的版本</span><span>{currentVersions.length} / 12</span></div>{currentVersions.length === 0 ? <div className="empty-state panel"><Bookmark size={33} strokeWidth={1.2} /><h3>值得留下的版本，從這裡開始。</h3><p>先保存目前作品，再放心探索下一個方向。</p></div> : currentVersions.map(version => <article className="version-card panel" key={version.id}><div className="version-thumb"><img src={version.project.assets.find(a => a.id === version.project.scenes[0]?.assetId)?.src} alt="" /></div><div className="version-card-copy"><h3>{version.label}</h3><p>{new Date(version.createdAt).toLocaleString('zh-TW', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p><span>{version.project.scenes.length} 幕 · {totalTime(version.project).toFixed(1)} 秒 · {version.project.brief.aspect}</span></div><div className="version-card-actions"><button className={`btn btn-quiet ${compareId === version.id ? 'selected' : ''}`} onClick={() => setCompareId(version.id)}><Layers3 size={15} />比較</button><button className="btn btn-outline" onClick={() => void restoreVersion(version)}><RotateCcw size={15} />完整還原</button></div></article>)}</section><aside className="comparison-panel panel"><div className="eyebrow">A NEW PERSPECTIVE</div><h3>看見每一次進步。</h3><p>比較目前作品與保存版本的差異。</p>{comparedVersion ? <><div className="compare-labels"><span>目前作品</span><span>{comparedVersion.label}</span></div>{differences.length ? <ul className="diff-list">{differences.map((diff, i) => <li key={i}><span /><p>{diff}</p></li>)}</ul> : <div className="compare-matching"><CheckCircle2 size={26} /><p>內容一致，這就是當時保存的樣子。</p></div>}</> : <div className="compare-placeholder"><Layers3 size={30} strokeWidth={1} /><p>選擇一個版本的「比較」，<br />查看文案、節奏、素材與資料差異。</p></div>}<p className="field-hint">還原前會自動備份目前作品。最多保留 12 個版本，請定期下載專案 JSON。</p></aside></div>}

        <footer className="studio-footer"><span><Aperture size={14} />CLIPPILOT STUDIO</span><p>每一個日常商品，都值得一個好故事。</p><button onClick={() => setModal('settings')}><CircleHelp size={14} />使用與服務說明</button></footer>
      </main>

      {!chatOpen && <button className="director-launcher" onClick={() => setChatOpen(true)} aria-label="開啟小拍導演助手"><span className="launcher-portrait"><img src="/assets/character/portrait.png" alt="" /></span><span><small>YOUR CREATIVE DIRECTOR</small><strong>小拍，陪你打磨下一幕</strong></span><MessageCircle size={19} /></button>}
      {chatOpen && <aside className="chat-panel" aria-label="小拍導演助手"><div className="chat-header"><span className="chat-avatar"><img src={chatBusy ? "/assets/character/thinking.png" : "/assets/character/portrait.png"} alt="小拍" /></span><div><h3>小拍 · 創作導演</h3><span>{health?.providerConfigured ? '已連接模型服務' : '示範導演 · 根據專案資料回覆'}</span></div><button className="icon-btn" aria-label="關閉導演助手" onClick={() => setChatOpen(false)}><X size={19} /></button></div><div className="chat-context"><Clapperboard size={14} />正在一起打磨：{scene.title}</div><div className="chat-body">{messages.length === 0 && <div className="chat-welcome"><span className="eyebrow">A GOOD STORY STARTS HERE</span><h3>你掌鏡，我陪你找方向。</h3><p>想比較創作方向，或讓某一幕更有記憶點？從一個問題開始。</p><div className="chat-suggestions">{['三個方向有什麼差異？', '目前有哪些已核准資料？', '幫我修改這一幕'].map(text => <button key={text} onClick={() => void sendMessage(text)}>{text}<Plus size={13} /></button>)}</div></div>}{messages.map(message => <div key={message.id} className={`chat-message ${message.role}`}><span className="message-role">{message.role === 'user' ? '你' : '小拍'}</span><p>{message.text}</p>{message.citations && message.citations.length > 0 && <div className="message-citations">{message.citations.map(id => <button key={id} onClick={() => { setTab('wiki'); setWikiQuery(sourceLabel(id)); }}>{sourceLabel(id)}</button>)}</div>}{message.scene && <div className="scene-suggestion"><span>本幕提案</span><p>{message.scene.lineZh}</p><small>{message.scene.lineVi}</small><button className="btn btn-outline" onClick={() => applySuggestion(message.scene!)}><Check size={14} />套用這一幕</button></div>}</div>)}{chatBusy && <div className="chat-thinking"><LoaderCircle size={15} className="spin" />正在整理這個專案的線索…</div>}<div ref={chatEnd} /></div><form className="chat-input" onSubmit={event => { event.preventDefault(); void sendMessage(); }}><input aria-label="傳訊給小拍" value={chatInput} maxLength={1000} onChange={event => setChatInput(event.target.value)} placeholder="和導演聊聊這一幕…" /><button aria-label="傳送訊息" disabled={chatBusy || !chatInput.trim()}><Send size={17} /></button></form></aside>}

      {modal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !rendering) setModal(''); }}><div className={`modal modal-${modal}`} role="dialog" aria-modal="true" aria-label={modal === 'export' ? '製作影片' : modal === 'brief' ? '創作簡報' : modal === 'new' ? '建立新專案' : '工作室設定'} tabIndex={-1} ref={dialogRef}><button className="modal-close icon-btn" disabled={rendering} aria-label="關閉視窗" onClick={() => setModal('')}><X size={21} /></button>
        {modal === 'new' && <><div className="eyebrow">YOUR NEXT ORIGINAL</div><h2>下一個主角，是誰？</h2><p className="modal-intro">先帶入品牌與商品，再上傳自己的照片。每份專案都會獨立保留，現在的作品也會保存。</p><label className="field-label" htmlFor="new-brand">品牌名稱</label><input id="new-brand" className="input" value={newDraft.brand} maxLength={50} placeholder="例如：一間你喜歡的咖啡店" onChange={event => setNewDraft(d => ({ ...d, brand: event.target.value }))} /><div className="field-row"><div><label className="field-label" htmlFor="new-product">商品名稱</label><input id="new-product" className="input" value={newDraft.product} maxLength={60} placeholder="這支影片的主角" onChange={event => setNewDraft(d => ({ ...d, product: event.target.value }))} /></div><div className="price-field"><label className="field-label" htmlFor="new-price">價格 NT$</label><input id="new-price" className="input" type="number" min="0" max="1000000" value={newDraft.price} onChange={event => setNewDraft(d => ({ ...d, price: Number(event.target.value) }))} /></div></div><label className="field-label" htmlFor="new-audience">想對誰說</label><input id="new-audience" className="input" value={newDraft.audience} maxLength={200} onChange={event => setNewDraft(d => ({ ...d, audience: event.target.value }))} /><label className="field-label" htmlFor="new-tone">品牌語氣</label><input id="new-tone" className="input" value={newDraft.tone} maxLength={200} onChange={event => setNewDraft(d => ({ ...d, tone: event.target.value }))} /><p className="field-hint">你提供的資料會成為品牌 Wiki 的起點。新專案不會沿用示範商品照片；請上傳擁有使用權的影像。</p><button className="btn btn-champagne full-width" onClick={() => void createProject()}><Plus size={17} />建立專案，開始創作</button></>}
        {modal === 'brief' && <><div className="eyebrow">THE CREATIVE BRIEF</div><h2>先把方向，說清楚。</h2><p className="modal-intro">讓每個選擇，都回到你想傳達的故事。</p><label className="field-label" htmlFor="goal">這支影片想達成什麼</label><textarea id="goal" className="input" rows={2} maxLength={300} value={project.brief.goal} onChange={event => updateBrief({ goal: event.target.value })} /><label className="field-label" htmlFor="tone">希望呈現的語氣</label><input id="tone" className="input" value={project.brief.tone} maxLength={200} onChange={event => updateBrief({ tone: event.target.value })} /><div className="field-row"><div><label className="field-label" htmlFor="target-duration">目標時長</label><select id="target-duration" className="input" value={project.brief.duration} onChange={event => updateBrief({ duration: Number(event.target.value) })}>{[15, 20, 30, 45, 60].map(n => <option key={n} value={n}>{n} 秒</option>)}</select></div><div><label className="field-label" htmlFor="language">字幕語言</label><select id="language" className="input" value={project.brief.language} onChange={event => updateBrief({ language: event.target.value as Project['brief']['language'] })}><option value="both">繁中＋越南文</option><option value="zh">繁體中文</option><option value="vi">越南文</option></select></div></div><p className="field-hint">目標時長於產生新方向時套用；目前影片長度由每一幕的實際時長決定。</p><button className="btn btn-dark full-width" disabled={generating} onClick={() => void generateStrategies()}>{generating ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={17} />}依簡報產生三個方向</button></>}

        {modal === 'settings' && <><div className="eyebrow">MAKE IT YOUR STUDIO</div><h2>創作，也有自己的風格。</h2><p className="modal-intro">設定畫面的語氣，保留作品的主導權。</p><span className="field-label">影片視覺主題</span><div className="theme-picker">{([{ id: 'atelier', name: '香檳光影', desc: '溫暖、精緻、有留白' }, { id: 'noir', name: '午夜劇場', desc: '深邃、俐落、聚焦主角' }, { id: 'sage', name: '青綠日常', desc: '自然、清新、輕盈' }] as const).map(theme => <button key={theme.id} className={project.style.theme === theme.id ? 'selected' : ''} onClick={() => updateProject({ style: { ...project.style, theme: theme.id } })}><span className={`theme-swatch swatch-${theme.id}`} /><strong>{theme.name}</strong><small>{theme.desc}</small>{project.style.theme === theme.id && <Check size={15} />}</button>)}</div><label className="character-toggle"><div><strong>讓小拍在影片中出鏡</strong><span>可選的角落角色，不會影響品牌資料。</span></div><input type="checkbox" checked={project.style.characterInVideo} onChange={event => updateProject({ style: { ...project.style, characterInVideo: event.target.checked } })} /></label><div className="service-status"><div><span className="field-label">模型服務</span><strong>{health?.providerConfigured ? '已設定，可產生模型腳本' : '目前使用示範引擎'}</strong></div><button className="icon-btn" title="重新檢查服務" aria-label="重新檢查模型服務" onClick={() => void checkHealth()}><RefreshCw size={16} /></button></div><p className="field-hint">示範引擎可完成編輯、版本保存與影片輸出。自由對話與模型改稿需啟動專案附帶的本機服務，並在伺服器設定模型金鑰。金鑰不會儲存在瀏覽器或專案檔。</p><details className="service-details"><summary>本機服務與資料保存說明<ChevronDown size={14} /></summary><p>依 GitHub 的 README 啟動服務，再重新檢查連線。品牌資料與原始圖片預設保存在此瀏覽器；清除網站資料或更換裝置前，請先下載專案 JSON。請使用你擁有使用權的商品圖片。</p></details><button className="btn btn-outline full-width" onClick={() => { downloadProject(); setToast('已下載完整專案 JSON，可在其他裝置透過「開啟專案」載入。'); }}><FileJson size={16} />下載可攜式專案</button></>}

        {modal === 'export' && <><div className="export-modal-heading"><div><div className="eyebrow">FROM STORY TO SCREEN</div><h2>讓故事，開始播放。</h2><p className="modal-intro">從同一份分鏡製作影片、字幕與專案，保留每個創作選擇。</p></div><span className="export-heading-icon"><Film size={31} strokeWidth={1.2} /></span></div><div className="export-summary"><img src={project.assets.find(a => a.id === project.scenes[0]?.assetId)?.src} alt="作品封面" /><div><h3>{project.title}</h3><span>{project.scenes.length} 幕 · {duration.toFixed(1)} 秒 · {project.brief.aspect}</span><p>{project.brief.language === 'both' ? '繁體中文＋越南文字幕' : project.brief.language === 'zh' ? '繁體中文字幕' : '越南文字幕'} · 720p · MP4</p></div></div><div className={`validation-box ${validation.errors.length ? 'has-errors' : 'passed'}`}><div><ShieldCheck size={18} /><strong>{validation.errors.length ? `有 ${validation.errors.length} 個項目需要修正` : '已完成輸出前檢查'}</strong>{!validation.errors.length && <CheckCircle2 size={17} />}</div>{validation.errors.length > 0 ? <ul>{validation.errors.map((error, i) => <li key={i}>{error}</li>)}</ul> : <p>分鏡、圖片、來源與字幕時長已通過基本檢查。</p>}{validation.warnings.length > 0 && <details><summary>{validation.warnings.length} 項提醒<ChevronDown size={13} /></summary><ul>{validation.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></details>}</div>{rendering && <div className="render-progress" role="status"><div><LoaderCircle size={17} className="spin" /><span>{exportLabel}</span><strong>{Math.round(exportProgress)}%</strong></div><progress max="100" value={exportProgress} /><p>請保留此視窗，作品會在你的裝置上製作。</p><button className="text-button" onClick={() => exportAbort.current?.abort()}>取消製作</button></div>}{exportError && <p className="export-error" role="alert">{exportError}</p>}{exportBundle ? <div className="download-grid"><div className="export-done"><CheckCircle2 size={21} /><div><strong>你的作品，準備好了。</strong><span>四個檔案均來自這次製作的同一版本。</span></div></div><button className="btn btn-dark" onClick={() => downloadBlob(exportBundle.mp4, `${exportBundle.filename}.mp4`)}><Film size={17} />下載 MP4 影片</button><button className="btn btn-outline" onClick={() => downloadBlob(exportBundle.srt, `${exportBundle.filename}.srt`)}><Download size={17} />下載 SRT 字幕</button><button className="btn btn-outline" onClick={() => downloadBlob(exportBundle.json, `${exportBundle.filename}.json`)}><FileJson size={17} />下載完整專案</button><button className="btn btn-quiet" onClick={() => downloadBlob(exportBundle.manifest, `${exportBundle.filename}_manifest.json`)}><ShieldCheck size={16} />下載輸出紀錄</button></div> : <button className="btn btn-dark full-width export-start" disabled={rendering || validation.errors.length > 0} onClick={() => void startExport()}>{rendering ? <LoaderCircle size={18} className="spin" /> : <Film size={18} />}{rendering ? '正在製作影片' : '製作 MP4 與同版檔案'}</button>}<div className="export-secondary"><button className="text-button" onClick={() => { if (validation.errors.length) { setToast('請先完成輸出前檢查。'); return; } downloadBlob(new Blob([buildSrt(project)], { type: 'application/x-subrip' }), `${project.title}.srt`); }}>只下載目前字幕</button><button className="text-button" onClick={() => { setModal(''); setTab('versions'); }}>先保存一個版本</button></div><p className="export-footnote">影片包含畫面與字幕，未加入配音。輸出後請播放檢查，再用於正式發佈。</p></>}
      </div></div>}
      {toast && <div className="toast" role="status"><CheckCircle2 size={19} /><span>{toast}</span><button aria-label="關閉通知" onClick={() => setToast('')}><X size={17} /></button></div>}
    </div>
  );
}

export default App;


