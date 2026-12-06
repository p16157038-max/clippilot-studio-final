import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Aperture, Bookmark, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock3, Download, FileJson, Film, FolderOpen, History, ImagePlus, Layers3, LoaderCircle, Maximize2, MessageCircle, Pause, Play, Plus, RefreshCw, RotateCcw, Save, Search, Send, Settings2, ShieldCheck, Sparkles, Trash2, Upload, WandSparkles, X } from 'lucide-react';
import type { Asset, ChatMessage, ExportBundle, LibraryProject, Project, SavedVersion, Scene, Strategy } from './types';
import { demoReply, formatTime, makeStrategies, projectDiff, retrieveSources, starterProject, localizeStrategy } from './lib/engine';
import { loadProject, loadProjects, loadVersions, parseProject, saveProject, saveVersions } from './lib/storage';
import { buildSrt, downloadBlob, exportVideo, validateProject, FPS } from './lib/video';
import { versionsForProject, insertProjectVersion } from './lib/versions';
import FilmCanvas from './components/FilmCanvas';
import StudioHome from './components/StudioHome';
import ShotCoach from './components/ShotCoach';
import CampaignDelivery from './components/CampaignDelivery';
import CreativeLab from './components/CreativeLab';
import DirectorSession from './components/DirectorSession';
import ProductionDesk from './components/ProductionDesk';
const PipExperience = lazy(() => import('./components/PipExperience'));
import { BRAND_STARTERS_KEY, brandStarterFromProject, brandStarterDraft, parseBrandStarters, upsertBrandStarter, type BrandStarter } from './lib/brandStarters';
const CharacterStudio = lazy(() => import('./components/CharacterStudio'));
import AnimatedDirector from './components/AnimatedDirector';
import DirectorVoiceButton from './components/DirectorVoiceButton';
import LanguageSwitcher from './components/LanguageSwitcher';
import { useI18n } from './lib/i18n';
import { localizeKnownMessage } from './lib/locale';
import { emitDirectorAction } from './lib/avatar-events';

const uid = () => crypto.randomUUID();
const clone = <T,>(value: T): T => structuredClone(value);
const totalTime = (project: Project) => project.scenes.reduce((sum, scene) => sum + Math.round(scene.duration * FPS), 0) / FPS;
type Tab = 'pip' | 'production' | 'home' | 'studio' | 'wiki' | 'versions' | 'shotcoach' | 'campaign' | 'lab' | 'director';
type Modal = '' | 'export' | 'brief' | 'settings' | 'new' | 'character';
type Health = { providerConfigured: boolean; renderReady?: boolean; status?: string; model?: string };

type UiNotice = string | { zh: string; en: string };
const notice = (zh: string, en: string): UiNotice => ({ zh, en });
const noticeTranslations: Record<string, string> = {
  "正在載入": "Loading",
  "無法讀取這個瀏覽器的儲存空間，暫時使用示範專案。請匯出 JSON 保存工作。": "Browser storage could not be read. A demo project is open. Export a project JSON to keep your work.",
  "儲存中": "Saving",
  "已儲存於此瀏覽器": "Saved in this browser",
  "尚未儲存": "Not saved",
  "瀏覽器儲存空間不足。請下載專案 JSON，避免遺失修改。": "Browser storage is full. Download your project JSON to keep your changes.",
  "商品已變更，原本的特色與分鏡引用已停用。請確認新商品資料，再產生並套用新的方向。": "The product changed. Previous features and scene references are disabled. Confirm the new facts, then generate and apply a new direction.",
  "品牌已變更，請產生並套用新的方向，讓分鏡與品牌資料一致。": "The brand changed. Generate and apply a new direction to align the scenes with the brand.",
  "目前無法建立備份，因此尚未取代分鏡。請先下載 JSON 保存作品。": "A backup could not be saved, so the scenes were kept. Download a project JSON first.",
  "請先填妥品牌、商品與有效價格。": "Enter a brand, product, and valid price first.",
  "請先在品牌 Wiki 核准可使用的商品資料。": "Approve product facts in Brand Wiki first.",
  "請先在品牌 Wiki 核准一筆品牌語氣或創作規範，作為情境文案的依據。": "Approve a brand voice or creative guideline in Brand Wiki before creating scene copy.",
  "這個專案的圖片超過本機模型服務支援的大小。請減少素材；瀏覽器編輯與影片輸出仍可使用。": "This project's images exceed the model service limit. Reduce the assets. Browser editing and video export are still available.",
  "模型服務暫時無法完成，原本的分鏡已保留。": "The model service could not complete this request. Your scenes are preserved.",
  "模型沒有回傳完整的三個方向，請重試。": "The model did not return all three directions. Try again.",
  "三個創作方向已完成來源檢查。點選方向後再套用。": "All three directions have passed source checks. Choose a direction to apply it.",
  "已依目前品牌資料重新編排三個示範方向。點選方向後再套用。": "Three demo directions are ready using your current brand information. Choose one to apply it.",
  "產生失敗，原本的內容已保留。": "Generation failed. Your existing content is preserved.",
  "目前支援最多 8 幕，建議保持短片節奏。": "A project supports up to 8 scenes to keep the film concise.",
  "已新增分鏡，可在右側編輯。": "Scene added. Edit it in the panel on the right.",
  "每個專案最多可保留 24 張素材。": "A project can contain up to 24 images.",
  "請使用 PNG、JPG 或 WebP 圖片。": "Use PNG, JPG, or WebP images.",
  "圖片讀取失敗。": "The image could not be read.",
  "圖片解析度超過 2400 萬像素，請先縮小圖片。": "The image exceeds 24 megapixels. Resize it first.",
  "上傳失敗。": "Upload failed.",
  "專案檔超過 60 MB，請減少圖片後重試。": "The project exceeds 60 MB. Reduce the images and try again.",
  "已載入完整專案，包含分鏡、原始圖片與品牌知識。": "The full project is open, including scenes, original images, and brand knowledge.",
  "無法開啟此專案。": "This project could not be opened.",
  "版本已保存，包含完整分鏡、素材與品牌知識。": "Version saved with all scenes, assets, and brand knowledge.",
  "版本儲存失敗。請先下載 JSON 保存工作。": "The version could not be saved. Download a project JSON first.",
  "無法建立還原前備份，因此尚未變更目前專案。": "A backup could not be saved, so the current project has not changed.",
  "導演服務暫時無法回覆。": "The director service is temporarily unavailable.",
  "原本的分鏡已刪除，請重新取得修改建議。": "The original scene was deleted. Request a new suggestion.",
  "已套用本幕提案，其他分鏡保持原狀。": "The suggestion is applied to this scene. Other scenes are unchanged.",
  "正在製作影片": "Creating video",
  "影片、字幕、專案與輸出紀錄已從同一版本完成。": "Video, subtitles, project, and export record are ready from the same version.",
  "影片輸出未完成，分鏡與素材已保留。": "Video export did not finish. Your scenes and assets are preserved.",
  "目前專案無法保存，請先下載 JSON 備份後再切換。": "The current project could not be saved. Download a project JSON before switching.",
  "請填寫品牌、商品與有效價格。": "Enter a brand, product, and valid price.",
  "專案已建立。先上傳自己的商品照片，或到拍攝教練規劃要拍的畫面。": "Project created. Upload your product photos or plan the shots with Shot Coach.",
  "目前工作尚未保存，請先下載專案 JSON 再建立新作品。": "Your current work has not been saved. Download a project JSON before creating another project.",
  "已下載完整專案 JSON，可在其他裝置透過「開啟專案」載入。": "Full project JSON downloaded. Use Open project to load it on another device.",
  "請先完成輸出前檢查。": "Resolve the export checks first."
};

function App() {
  const { locale, t } = useI18n();
  const renderNotice = (value: UiNotice) => typeof value === 'string' ? (noticeTranslations[value] ? t(value, noticeTranslations[value]) : localizeKnownMessage(value, locale)) : t(value.zh, value.en);
  const [project, setProject] = useState<Project>(starterProject);
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState('正在載入');
  const [tab, setTabState] = useState<Tab>(() => { try { const view = new URLSearchParams(window.location.search).get('view'); return ['home', 'pip', 'production', 'studio', 'wiki', 'versions', 'shotcoach', 'campaign', 'lab', 'director'].includes(view || '') ? view as Tab : 'home'; } catch { return 'home'; } });
  const [selectedId, setSelectedId] = useState('scene-1');
  const [strategies, setStrategies] = useState<Strategy[]>(() => makeStrategies(starterProject()));
  const [generating, setGenerating] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [engine, setEngine] = useState<'demo' | 'live'>('demo');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [modal, setModal] = useState<Modal>('');
  const [toast, setToast] = useState<UiNotice>('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [directorSpeaking, setDirectorSpeaking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [versions, setVersions] = useState<SavedVersion[]>([]);
  const [projects, setProjects] = useState<LibraryProject[]>([]);
  const [newDraft, setNewDraft] = useState({ brand: '', product: '', price: 0, tone: t("精緻、真誠、簡潔", "Refined, sincere, concise"), audience: t("想認識這項商品的顧客", "Customers discovering this product") });
  const [brandStarters, setBrandStarters] = useState<BrandStarter[]>(() => { try { return parseBrandStarters(JSON.parse(localStorage.getItem(BRAND_STARTERS_KEY) || '[]')); } catch { return []; } });
  const [newStarterId, setNewStarterId] = useState('');
  const [newTheme, setNewTheme] = useState<Project['style']['theme']>('noir');
  const [newUseCase, setNewUseCase] = useState('introduction');
  const [newAspect, setNewAspect] = useState<Project['brief']['aspect']>('9:16');
  const [newDuration, setNewDuration] = useState(20);
  const [versionLabel, setVersionLabel] = useState('');
  const [compareId, setCompareId] = useState('');
  const [wikiQuery, setWikiQuery] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'text' | 'image'>('text');
  const [rendering, setRendering] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState<UiNotice>('');
  const [exportBundle, setExportBundle] = useState<ExportBundle | null>(null);
  const [exportError, setExportError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const exportAbort = useRef<AbortController | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const notifiedStorageError = useRef(false);
  const currentProject = useRef(project); currentProject.current = project;
  const activeProjectId = useRef(project.id);
  activeProjectId.current = project.id;
  useEffect(() => { setMessages([]); setChatInput(''); setChatOpen(false); setCompareId(''); }, [project.id]);
  function setTab(next: Tab) {
    const url = new URL(window.location.href);
    if ((url.searchParams.get('view') || 'home') !== next) {
      if (next === 'home') url.searchParams.delete('view'); else url.searchParams.set('view', next);
      window.history.pushState(null, '', url);
    }
    setTabState(next);
  }
  useEffect(() => {
    const restoreView = () => {
      const view = new URLSearchParams(window.location.search).get('view') || 'home';
      setTab(['home', 'pip', 'production', 'studio', 'wiki', 'versions', 'shotcoach', 'campaign', 'lab', 'director'].includes(view) ? view as Tab : 'home');
      setPlaying(false);
    };
    window.addEventListener('popstate', restoreView);
    return () => window.removeEventListener('popstate', restoreView);
  }, []);

  const duration = totalTime(project);
  const selectedIndex = Math.max(0, project.scenes.findIndex(s => s.id === selectedId));
  const scene = project.scenes[selectedIndex];
  let elapsed = 0;
  const playbackScene = project.scenes.find(s => { elapsed += Math.round(s.duration * FPS) / FPS; return time < elapsed; }) || project.scenes[project.scenes.length - 1];
  const displayScene = playing ? playbackScene : scene;
  const validation = useMemo(() => validateProject(project, locale), [project, locale]);
  const approvedFacts = project.facts.filter(f => f.approved);
  const currentVersions = versionsForProject(versions, project.id);
  const comparedVersion = currentVersions.find(v => v.id === compareId);
  const differences = comparedVersion ? projectDiff(project, comparedVersion.project, locale) : [];
  const filteredSources = retrieveSources(project, wikiQuery);

  useEffect(() => {
    Promise.all([loadProject(), loadVersions(), loadProjects()]).then(([saved, history, library]) => {
      if (saved) { const parsed = parseProject(saved, locale); setProject(parsed); setSelectedId(parsed.scenes[0].id); setStrategies(makeStrategies(parsed)); }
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
  function selectScene(id: string) { setSelectedId(id); setPlaying(false); const index = project.scenes.findIndex(s => s.id === id); setTime(project.scenes.slice(0, index).reduce((sum, s) => sum + Math.round(s.duration * FPS), 0) / FPS); }
  function updateProduct(key: 'brand' | 'product' | 'price', value: string | number) {
    const factId = { brand: 'F01', product: 'F02', price: 'F03' }[key];
    setProject(p => ({ ...p, [key]: value, scenes: key === 'price' ? p.scenes : p.scenes.map(s => ({ ...s, sourceIds: [] })), facts: p.facts.some(f => f.id === factId) ? p.facts.map(f => f.id === factId ? { ...f, value: key === 'price' ? `NT$${value}` : String(value), source: t("使用者於專案中提供的資料", "Information provided by the user in this project"), approved: true } : key === 'product' && !['F01', 'F02', 'F03'].includes(f.id) ? { ...f, approved: false } : f) : [...p.facts, { id: factId, label: key === 'brand' ? t("品牌名稱", "Brand name") : key === 'product' ? t("商品名稱", "Product name") : t("商品價格", "Product price"), value: key === 'price' ? `NT$${value}` : String(value), source: t("使用者於專案中提供的資料", "Information provided by the user in this project"), approved: true }] }));
    setExportBundle(null);
    if (key === 'product') setToast('商品已變更，原本的特色與分鏡引用已停用。請確認新商品資料，再產生並套用新的方向。');
    if (key === 'brand') setToast('品牌已變更，請產生並套用新的方向，讓分鏡與品牌資料一致。');
  }
  async function chooseStrategy(strategy: Strategy) { try { await createVersion(t("切換方向前自動備份", "Automatic backup before changing direction")); updateProject({ activeStrategyId: strategy.id, scenes: clone(strategy.scenes) }); setSelectedId(strategy.scenes[0].id); setPlaying(false); setTime(0); setToast(notice(`已套用「${strategy.title}」，原本的分鏡已自動備份。`, `Applied “${localizeStrategy(strategy, locale).title}”. Your previous scenes were backed up.`)); } catch { setToast('目前無法建立備份，因此尚未取代分鏡。請先下載 JSON 保存作品。'); } }
  async function generateStrategies() {
    if (!project.brand.trim() || !project.product.trim() || !Number.isFinite(project.price) || project.price < 0) { setToast('請先填妥品牌、商品與有效價格。'); return; }
    if (approvedFacts.length === 0) { setToast('請先在品牌 Wiki 核准可使用的商品資料。'); return; }
    if (!project.wiki.some(w => w.approved && w.source.trim() && w.content.trim())) { setToast('請先在品牌 Wiki 核准一筆品牌語氣或創作規範，作為情境文案的依據。'); return; }
    setGenerating(true); emitDirectorAction({clip:"inspect",source:"strategy-generation"});
    try {
      if (health?.providerConfigured) {
        if (new Blob([JSON.stringify(project)]).size > 24 * 1024 * 1024) throw new Error('這個專案的圖片超過本機模型服務支援的大小。請減少素材；瀏覽器編輯與影片輸出仍可使用。');
        const response = await fetch('/api/direct', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project }), signal: AbortSignal.timeout(120000) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || '模型服務暫時無法完成，原本的分鏡已保留。');
        if (!Array.isArray(result.strategies) || result.strategies.length !== 3) throw new Error('模型沒有回傳完整的三個方向，請重試。');
        setStrategies(result.strategies); setEngine('live'); setToast('三個創作方向已完成來源檢查。點選方向後再套用。');
      } else { setStrategies(makeStrategies(project)); setEngine('demo'); setToast('已依目前品牌資料重新編排三個示範方向。點選方向後再套用。'); }
      emitDirectorAction({clip:"present",source:"strategy-ready"});
      setModal('');
      window.setTimeout(() => document.getElementById('strategies')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (error) { emitDirectorAction({clip:"caution",source:"strategy-error"}); setToast(error instanceof Error ? error.message : '產生失敗，原本的內容已保留。'); }
    finally { setGenerating(false); }
  }
  function moveScene(offset: number) { const target = selectedIndex + offset; if (target < 0 || target >= project.scenes.length) return; const scenes = [...project.scenes]; [scenes[selectedIndex], scenes[target]] = [scenes[target], scenes[selectedIndex]]; updateProject({ scenes }); }
  function addScene() {
    if (project.scenes.length >= 8) { setToast('目前支援最多 8 幕，建議保持短片節奏。'); return; }
    const added: Scene = { ...clone(scene), id: `scene-${uid()}`, title: t("新的片刻", "A new moment"), lineZh: '留一刻，給自己', lineVi: 'Dành một khoảnh khắc cho mình', duration: 3, sourceIds: project.wiki.filter(w => w.approved).slice(0, 1).map(w => w.id) };
    const scenes = [...project.scenes]; scenes.splice(selectedIndex + 1, 0, added); updateProject({ scenes }); setSelectedId(added.id); setToast('已新增分鏡，可在右側編輯。');
  }
  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    const additions: Asset[] = [];
    try {
      if (project.assets.length + files.length > 24) throw new Error('每個專案最多可保留 24 張素材。');
      for (const file of Array.from(files)) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('請使用 PNG、JPG 或 WebP 圖片。');
        if (file.size > 8 * 1024 * 1024) throw new Error(t(`「${file.name}」超過 8 MB，請先縮小檔案。`, `“${file.name}” exceeds 8 MB. Resize the file first.`));
        const src = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('圖片讀取失敗。')); reader.readAsDataURL(file); });
        const img = new Image(); img.src = src; await img.decode();
        if (img.width * img.height > 24000000) throw new Error('圖片解析度超過 2400 萬像素，請先縮小圖片。');
        additions.push({ id: `asset-${uid()}`, name: file.name, src, origin: t("使用者上傳的原始圖片", "Original image uploaded by the user") });
      }
      setProject(p => ({ ...p, assets: [...p.assets, ...additions], scenes: p.scenes.map(s => s.id === scene.id ? { ...s, assetId: additions[0].id } : s) }));
      emitDirectorAction({clip:"approve",source:"photos-added"}); setExportBundle(null); setInspectorTab('image'); setToast(notice(`已保留 ${additions.length} 張原始圖片，並套用第一張到本幕。`, `${additions.length} original images saved. The first image is applied to this scene.`));
    } catch (error) { setToast(error instanceof Error ? error.message : '上傳失敗。'); }
    if (fileInput.current) fileInput.current.value = '';
  }
  async function importProject(file?: File) {
    if (!file) return;
    try {
      if (file.size > 60 * 1024 * 1024) throw new Error('專案檔超過 60 MB，請減少圖片後重試。');
      const imported = parseProject(JSON.parse(await file.text()), locale);
      await createVersion(t("匯入前自動備份", "Automatic backup before import"));
      setProject(imported); setSelectedId(imported.scenes[0].id); setStrategies(makeStrategies(imported)); setExportBundle(null); setPlaying(false); setTime(0); setToast('已載入完整專案，包含分鏡、原始圖片與品牌知識。');
    } catch (error) { setToast(error instanceof Error ? error.message : '無法開啟此專案。'); }
    if (importInput.current) importInput.current.value = '';
  }
  async function createVersion(label?: string) {
    const version: SavedVersion = { id: uid(), label: label || versionLabel.trim() || t(`創作版本 ${currentVersions.length + 1}`, `Creative version ${currentVersions.length + 1}`), createdAt: new Date().toISOString(), project: clone(project) };
    const next = insertProjectVersion(versions, version);
    await saveVersions(next); setVersions(next); setVersionLabel('');
    return version;
  }
  async function saveVersion() { try { await createVersion(); setToast('版本已保存，包含完整分鏡、素材與品牌知識。'); } catch { setToast('版本儲存失敗。請先下載 JSON 保存工作。'); } }
  async function restoreVersion(version: SavedVersion) {
    try { await createVersion(t("還原前自動備份", "Automatic backup before restoring")); setProject(clone(version.project)); setSelectedId(version.project.scenes[0].id); setStrategies(makeStrategies(version.project)); setPlaying(false); setTime(0); setExportBundle(null); setTab('studio'); setToast(notice(`已完整還原「${version.label}」，還原前的工作也已備份。`, `Restored “${version.label}”. Your previous work was backed up.`)); } catch { setToast('無法建立還原前備份，因此尚未變更目前專案。'); }
  }
  async function sendMessage(text = chatInput) {
    if (!text.trim() || chatBusy) return;
    const requestProjectId = project.id;
    setChatInput(''); setMessages(m => [...m, { id: uid(), role: 'user', text: text.trim() }]); setChatBusy(true); emitDirectorAction({clip:"inspect",source:"chat-request"});
    try {
      let reply: Omit<ChatMessage, 'id' | 'role'>;
      if (health?.providerConfigured) {
        if (new Blob([JSON.stringify(project)]).size > 24 * 1024 * 1024) throw new Error('這個專案的圖片超過本機模型服務支援的大小。請減少素材；瀏覽器編輯與影片輸出仍可使用。');
        const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project, uiLanguage: locale, message: text, sceneId: scene.id, history: messages.slice(-8).map(m => ({ role: m.role, content: m.text })) }), signal: AbortSignal.timeout(60000) });
        const result = await response.json(); if (!response.ok) throw new Error(result.detail || '導演服務暫時無法回覆。');
        reply = { text: result.reply, citations: (result.citations || []).map((citation: string | { id: string }) => typeof citation === 'string' ? citation : citation.id).filter((id: unknown) => typeof id === 'string'), scene: result.scene, engine: result.engine || 'live' };
      } else reply = demoReply(project, text, scene, locale);
      if (activeProjectId.current === requestProjectId) { setMessages(m => [...m, { id: uid(), role: 'assistant', ...reply }]); emitDirectorAction({clip:"present",source:"chat-reply"}); }
    } catch (error) { if (activeProjectId.current === requestProjectId) emitDirectorAction({clip:"caution",source:"chat-error"}); if (activeProjectId.current === requestProjectId) setMessages(m => [...m, { id: uid(), role: 'assistant', text: `${error instanceof Error ? localizeKnownMessage(error.message, locale) : t("回覆失敗。", "The reply could not be completed.")} ${t("目前專案內容已保留。", "Your current project is preserved.")}` }]); }
    finally { setChatBusy(false); }
  }
  function applySuggestion(suggested: Scene) { if (!project.scenes.some(s => s.id === suggested.id)) { setToast('原本的分鏡已刪除，請重新取得修改建議。'); return; } setProject(p => ({ ...p, scenes: p.scenes.map(s => s.id === suggested.id ? clone(suggested) : s) })); setExportBundle(null); setToast('已套用本幕提案，其他分鏡保持原狀。'); }
  async function startExport() {
    if (validation.errors.length) return;
    setRendering(true); emitDirectorAction({clip:"clap",source:"film-export-start"}); setPlaying(false); setExportError(''); setExportBundle(null); setExportProgress(0);
    const controller = new AbortController(); exportAbort.current = controller;
    const snapshot = clone(project);
    try { const bundle = await exportVideo(snapshot, (percent, label) => { setExportProgress(percent); setExportLabel(label || '正在製作影片'); }, controller.signal, locale); setExportBundle(bundle); emitDirectorAction({clip:"celebrate",source:"film-export-complete"}); setToast('影片、字幕、專案與輸出紀錄已從同一版本完成。'); }
    catch (error) { emitDirectorAction({clip:"caution",source:"film-export-error"}); setExportError(error instanceof Error ? error.message : '影片輸出未完成，分鏡與素材已保留。'); }
    finally { setRendering(false); exportAbort.current = null; }
  }
  async function applyCreativeTake(next: Project) {
    const baseline = JSON.stringify(project);
    if (next.id !== project.id || activeProjectId.current !== next.id) throw new Error(t('目前專案已變更，請重新開啟實驗室。', 'The project changed. Reopen the lab.'));
    await createVersion(t('套用創意版本前自動備份', 'Automatic backup before creative take'));
    if (JSON.stringify(currentProject.current) !== baseline) throw new Error(t('備份期間專案已有更新，未覆蓋目前作品。請重新預覽。', 'The project changed while saving the backup. Nothing was overwritten. Preview the latest version again.'));
    updateProject(clone(next)); setSelectedId(next.scenes[0].id); setPlaying(false); setTime(0);
    setToast(notice('創作方案已套用，原稿也已備份。接下來製作的 MP4 會使用這組分鏡與設定。', 'Creative direction applied; the original was backed up. Your next MP4 uses this storyboard and its settings.'));
  }
  function downloadProject() { downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `${project.title || 'ClipPilot'}_project.json`); }
  const sourceLabel = (id: string) => project.facts.find(f => f.id === id)?.label || (project.wiki.find(w => w.id === id) ? t(`創作規範 · ${project.wiki.find(w => w.id === id)?.title}`, `Guideline · ${project.wiki.find(w => w.id === id)?.title}`) : id);
  async function openLibraryProject(next: Project) { try { await saveProject(project); setProject(clone(next)); setSelectedId(next.scenes[0].id); setStrategies(makeStrategies(next)); setExportBundle(null); setTime(0); setPlaying(false); setTab('studio'); } catch { setToast('目前專案無法保存，請先下載 JSON 備份後再切換。'); } }
  function beginNewProject(starter?: BrandStarter) {
    setNewStarterId(starter?.id || ''); setNewTheme(starter?.theme || 'noir');
    setNewUseCase('introduction'); setNewAspect('9:16'); setNewDuration(20);
    setNewDraft(starter ? brandStarterDraft(starter) : { brand: '', product: '', price: 0, tone: t('精緻、真誠、簡潔', 'Refined, sincere, concise'), audience: t('想認識這項商品的顧客', 'Customers discovering this product') });
    setModal('new');
  }
  function saveBrandStarter() {
    try {
      const starter = brandStarterFromProject(project, uid(), new Date().toISOString());
      const next = upsertBrandStarter(brandStarters, starter);
      localStorage.setItem(BRAND_STARTERS_KEY, JSON.stringify(next)); setBrandStarters(next);
      emitDirectorAction({ clip: 'approve', source: 'brand-saved' });
      setToast(notice('品牌起點已保存。下次建立商品時可沿用語氣與主題，價格與照片會重新建立。', 'Brand starter saved. Reuse its voice and theme next time, with a fresh product, price and photographs.'));
    } catch { setToast(notice('目前無法保存品牌起點。請下載完整專案保留工作。', 'The brand starter could not be saved. Download the full project to keep your work.')); }
  }
  async function createProject() {
    if (!newDraft.brand.trim() || !newDraft.product.trim() || !Number.isFinite(newDraft.price) || newDraft.price < 0) { setToast('請填寫品牌、商品與有效價格。'); return; }
    try {
      await saveProject(project);
      const next: Project = { schemaVersion: 2, id: `project-${uid()}`, title: t(`${newDraft.product.trim()}・品牌短片`, `${newDraft.product.trim()} · Brand film`), brand: newDraft.brand.trim(), product: newDraft.product.trim(), price: newDraft.price, brief: { audience: newDraft.audience, goal: newUseCase === 'choice' ? t("清楚交代商品與售價，幫助顧客選擇", "Make the product and price clear so customers can choose") : newUseCase === 'sensory' ? t("以現有細節與情境建立品牌印象", "Build a brand impression through existing details and context") : t("介紹商品，建立品牌印象", "Introduce the product and build brand awareness"), tone: newDraft.tone, language: 'both', duration: newDuration, aspect: newAspect }, facts: [{ id: 'F01', label: t("品牌名稱", "Brand name"), value: newDraft.brand.trim(), source: t("使用者建立專案時提供", "Provided by the user when creating this project"), approved: true }, { id: 'F02', label: t("商品名稱", "Product name"), value: newDraft.product.trim(), source: t("使用者建立專案時提供", "Provided by the user when creating this project"), approved: true }, { id: 'F03', label: t("商品價格", "Product price"), value: `NT$${newDraft.price}`, source: t("使用者建立專案時提供", "Provided by the user when creating this project"), approved: true }], wiki: [{ id: 'W01', title: t("品牌語氣與創作規範", "Brand voice and creative guidelines"), content: t(`${newDraft.tone}。情境文案可以表達生活感受；不得加入未核准的商品功效、產地、折扣或優惠。`, `${newDraft.tone}. Creative copy may describe everyday feelings. Do not add unapproved product effects, origins, discounts, or promotions.`), source: t("使用者指定的語氣與專案創作規範", "User-defined brand voice and project guidelines"), approved: true }], assets: [], scenes: [], activeStrategyId: newUseCase, style: { theme: newTheme, characterInVideo: false } };
      const directions = makeStrategies(next); next.scenes = clone((directions.find(item => item.id === newUseCase) || directions[0]).scenes); setProject(next); setStrategies(directions); setSelectedId(next.scenes[0].id); setEngine('demo'); setExportBundle(null); setTime(0); setPlaying(false); setModal(''); setTab('production'); setInspectorTab('image'); setMessages([]); setToast('專案已建立。先上傳自己的商品照片，或到拍攝教練規劃要拍的畫面。');
    } catch { setToast('目前工作尚未保存，請先下載專案 JSON 再建立新作品。'); }
  }

  return (
    <div className={`app theme-${project.style.theme}`}>
      <a href="#workspace" className="skip-link">{t("跳至創作區", "Skip to workspace")}</a>
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden-input" onChange={event => void uploadImages(event.target.files)} />
      <input ref={importInput} type="file" accept="application/json,.json" className="hidden-input" onChange={event => void importProject(event.target.files?.[0])} />
      <header className="topbar">
        <button className="brand-lockup" onClick={() => setTab('home')} aria-label={t("ClipPilot Studio 首頁", "ClipPilot Studio home")}><span className="brand-mark"><Aperture size={27} strokeWidth={1.3} /></span><span className="wordmark">ClipPilot<span>STUDIO</span></span></button>
        <nav className="main-nav" aria-label={t("工作區", "Workspace")}><button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}><Aperture size={17} />{t("工作室", "Studio")}</button><button className={tab === 'production' ? 'active' : ''} onClick={() => setTab('production')}><Layers3 size={17}/>{t("製作工作台", "Production desk")}</button><button className={tab === 'studio' ? 'active' : ''} onClick={() => setTab('studio')}><Clapperboard size={17} />{t("分鏡剪輯", "Scene editor")}</button><button className={`creative-lab-tab ${tab === 'director' || tab === 'lab' ? 'active' : ''}`} onClick={() => setTab('director')}><WandSparkles size={17} />{t("導演會議室", "Director’s Room")}</button><button className={tab === 'shotcoach' ? 'active' : ''} onClick={() => setTab('shotcoach')}><Aperture size={17} />{t("拍攝教練", "Shot Coach")}</button><button className={tab === 'wiki' ? 'active' : ''} onClick={() => setTab('wiki')}><BookOpen size={17} />{t("品牌 Wiki", "Brand Wiki")}</button><button className={tab === 'campaign' ? 'active' : ''} onClick={() => setTab('campaign')}><Film size={17} />{t("內容套組", "Campaign kit")}</button><button className={tab === 'versions' ? 'active' : ''} onClick={() => setTab('versions')}><History size={17} />{t("版本", "Versions")}{currentVersions.length > 0 && <span className="nav-count">{currentVersions.length}</span>}</button></nav>
        <div className="top-actions"><LanguageSwitcher /><button className="icon-btn settings-button" title={t("工作室設定", "Studio settings")} aria-label={t("工作室設定", "Studio settings")} onClick={() => setModal('settings')}><Settings2 size={19} /></button><span className="account-mark">陳</span></div>
      </header>

      <main id="workspace" className={`main-${tab}`}>
        {tab === 'home' && <StudioHome project={project} projects={projects} onResume={() => setTab('studio')} onNew={() => beginNewProject()} onOpen={next => void openLibraryProject(next)} onTemplate={strategy => { void chooseStrategy(strategy).then(() => setTab('studio')); }} brandStarters={brandStarters} onSaveBrand={saveBrandStarter} onUseBrand={beginNewProject} onProduction={() => setTab('production')} onCharacter={() => setTab('pip')} onCoach={() => setTab('shotcoach')} onLab={() => setTab('lab')} onDirector={() => setTab('director')} active={!modal} directorState={directorSpeaking ? 'speaking' : chatBusy || generating || rendering ? 'thinking' : 'idle'} onTalk={() => setChatOpen(true)} />}
        {!['home', 'pip', 'production', 'shotcoach', 'campaign', 'lab', 'director'].includes(tab) && <div className="page-heading">
          <div><div className="eyebrow"><span className="tiny-rule" />{t("你的創作工作室", "YOUR CREATIVE ATELIER")}</div><h1>{tab === 'studio' ? <>{t("讓商品，", "Let your product ")}<em>{t("成為主角。", "take the spotlight.")}</em></> : tab === 'wiki' ? <>{t("好故事，", "Good stories ")}<em>{t("從真實開始。", "start with facts.")}</em></> : tab === 'shotcoach' ? <>{t("先拍對，", "Get the shots")}<em>{t("才有好故事。", "that tell the story.")}</em></> : tab === 'campaign' ? <>{t("從一支片，", "From one film ")}<em>{t("到一組品牌內容。", "to a complete campaign.")}</em></> : <>{t("每一次靈感，", "Every spark ")}<em>{t("都值得留下。", "is worth keeping.")}</em></>}</h1><p>{tab === 'studio' ? t("從品牌知識到有故事的短片，讓每一幕都有自己的理由。", "Turn brand knowledge into a short film where every scene has a purpose.") : tab === 'wiki' ? t("整理可信的商品資訊，讓腳本創作有依據，也有界線。", "Organize trusted product facts to guide your script and keep claims grounded.") : tab === 'shotcoach' ? t("把分鏡變成能執行的拍攝計畫，先知道要拍什麼。", "Turn your scenes into a practical shot plan before you start filming.") : tab === 'campaign' ? t("把同一個故事，整理成適合不同版位的完整內容。", "Adapt one story into a complete set of content for different placements.") : t("保存完整創作狀態，比較差異，隨時找回你喜歡的版本。", "Save the full project, compare changes, and return to your favorite version.")}</p></div>
          <div className="heading-actions"><button className="btn btn-quiet" onClick={() => importInput.current?.click()}><FolderOpen size={17} />{t("開啟專案", "Open project")}</button><button className="btn btn-quiet" onClick={downloadProject}><Save size={17} />{t("儲存專案", "Save project")}</button><button className="btn btn-dark" onClick={() => setModal('export')}><Film size={17} />{t("製作影片", "Create video")}</button></div>
        </div>}

        {!['home', 'pip', 'production', 'lab', 'director'].includes(tab) && <div className="project-bar"><div className="project-ident"><span className="project-icon"><Clapperboard size={19} /></span><div><input aria-label={t("專案名稱", "Project name")} value={project.title} maxLength={80} onChange={event => updateProject({ title: event.target.value })} /><span><Check size={12} />{renderNotice(saveState)}</span></div></div><div className="project-meta"><span className="demo-badge"><Sparkles size={13} />{engine === 'live' ? t("模型腳本", "Model script") : t("示範引擎", "Demo engine")}</span><span>{project.scenes.length} {t("幕", "scenes")}</span><span>{duration.toFixed(1)} {t("秒", "sec")}</span><button className="text-button" onClick={() => setModal('brief')}>{t("創作簡報", "Creative brief")}<ChevronRight size={14} /></button></div></div>}

        {tab === 'pip' && <Suspense fallback={<p className="field-hint">{t('準備 PIP 的互動舞台…','Preparing PIP’s live stage…')}</p>}><PipExperience project={project} active={!modal} onOpenLibrary={() => setModal('character')} onNavigate={setTab}/></Suspense>}
        {tab === 'production' && <ProductionDesk project={project} active={!modal} onNavigate={setTab} onSelectScene={sceneId => { selectScene(sceneId); setTab('studio'); }} onExport={() => setModal('export')} onSaveProject={downloadProject} onNewProject={() => beginNewProject()} onCharacterStudio={() => setTab('pip')} />}
        {tab === 'shotcoach' && <ShotCoach project={project} onChange={next => { setProject(next); setExportBundle(null); }} onOpenEditor={sceneId => { setSelectedId(sceneId); setTab('studio'); }} />}
        {tab === 'campaign' && <CampaignDelivery project={project} />}
        {hydrated && <div hidden={tab !== 'director'}><DirectorSession project={project} active={tab === 'director' && !modal} onApply={applyCreativeTake} onOpenLab={() => setTab('lab')} onCharacterStudio={() => setTab('pip')} onOpenEditor={sceneId => { setSelectedId(sceneId); setTab('studio'); }} /></div>}
        {hydrated && <div hidden={tab !== 'lab'}><CreativeLab project={project} active={tab === 'lab'} onApply={applyCreativeTake} onOpenEditor={sceneId => { setSelectedId(sceneId); setTab('studio'); }} /></div>}

        {tab === 'studio' && <>
          <div className="studio-grid">
            <aside className="creative-sidebar">
              <section className="brief-panel panel"><div className="section-label"><span>{t("創作方向", "Creative direction")}</span><span className="label-icon"><WandSparkles size={15} /></span></div><h2>{t("這次，想說什麼？", "What is your story?")}</h2><label className="field-label" htmlFor="product">{t("主角商品", "Featured product")}</label><input id="product" className="input" value={project.product} maxLength={60} onChange={event => updateProduct('product', event.target.value)} /><div className="field-row"><div><label className="field-label" htmlFor="brand">{t("品牌", "Brand")}</label><input id="brand" className="input" value={project.brand} maxLength={50} onChange={event => updateProduct('brand', event.target.value)} /></div><div className="price-field"><label className="field-label" htmlFor="price">{t("價格 NT$", "Price NT$")}</label><input id="price" className="input" type="number" min="0" max="1000000" value={project.price} onChange={event => updateProduct('price', Number(event.target.value))} /></div></div><label className="field-label" htmlFor="audience">{t("想對誰說", "Who is it for?")}</label><textarea id="audience" className="input compact-textarea" rows={2} value={project.brief.audience} maxLength={200} onChange={event => updateBrief({ audience: event.target.value })} /><div className="brief-summary"><span><ShieldCheck size={14} />{approvedFacts.length} {t("筆已核准資料", "approved facts")}</span><button onClick={() => setTab('wiki')}>{t("查看來源", "View sources")}</button></div><button className="btn btn-dark generate-button" disabled={generating} onClick={() => void generateStrategies()}>{generating ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}{generating ? t("導演正在構思", "Developing directions") : t("產生三個創作方向", "Generate three directions")}</button><p className="field-hint">{health?.providerConfigured ? t("使用已連接的模型，批次產生並檢查三個方向。", "Generate and check three directions with the connected model.") : t("先用已核准資料體驗完整創作；可於設定連接模型服務。", "Create with approved facts in demo mode. Connect a model service in settings.")}</p></section>
              <section className="director-note"><div className="director-note-copy"><span className="eyebrow">{t("認識你的創作導演", "MEET YOUR DIRECTOR")}</span><h3>{t("靈感，有人陪你接住。", "A partner for your ideas.")}</h3><p>{validation.errors.length ? t("我發現幾個需要確認的地方，先一起檢查，讓作品更穩妥。", "A few details need attention. Let's check them together before moving on.") : t("先選一個說故事的方向，再把每一幕磨成你的樣子。", "Choose a storytelling direction, then make every scene your own.")}</p><button className="text-button" onClick={() => setChatOpen(true)}>{t("和小映聊聊", "Talk with Pip")}<MessageCircle size={14} /></button></div><AnimatedDirector className="director-note-image" active={!modal} state={directorSpeaking ? "speaking" : generating || chatBusy || rendering ? "thinking" : "idle"} onInteract={() => setChatOpen(true)} /></section>
            </aside>

            <section className="preview-panel" aria-label={t("影片預覽", "Video preview")}>
              <div className="preview-top"><span className="preview-label"><span className="preview-dot" />{t("影片預覽", "FILM PREVIEW")}</span><div className="aspect-options" aria-label={t("畫面比例", "Aspect ratio")}>{(['9:16', '1:1', '16:9'] as const).map(aspect => <button key={aspect} className={project.brief.aspect === aspect ? 'selected' : ''} onClick={() => updateBrief({ aspect })}>{aspect}</button>)}</div><button className="icon-btn light-icon" aria-label={t("開啟影片輸出預覽", "Open video export preview")} title={t("開啟影片輸出", "Open video export")} onClick={() => setModal('export')}><Maximize2 size={16} /></button></div>
              <div className="film-stage-wrap"><div className={`film-stage ratio-${project.brief.aspect.replace(':', '-')} film-${project.style.theme}`}><FilmCanvas project={project} scene={displayScene} time={time} /></div></div>
<div className="player-controls"><button className="play-button" aria-label={playing ? t("暫停預覽", "Pause preview") : t("播放預覽", "Play preview")} onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><span className="player-time">{formatTime(time)}<span> / {formatTime(duration)}</span></span><input aria-label={t("預覽播放位置", "Preview position")} type="range" min="0" max={duration || 1} step="0.1" value={Math.min(time, duration)} onChange={event => { setTime(Number(event.target.value)); setPlaying(true); }} /><span className="player-resolution">720p · 24 fps</span></div>
            </section>

            <aside className="inspector panel"><div className="section-label"><span>{t("打磨這一幕", "Refine this scene")}</span><span className="scene-position">{String(selectedIndex + 1).padStart(2, '0')} / {String(project.scenes.length).padStart(2, '0')}</span></div><div className="inspector-tabs"><button className={inspectorTab === 'text' ? 'active' : ''} onClick={() => setInspectorTab('text')}>{t("文案與節奏", "Copy and pacing")}</button><button className={inspectorTab === 'image' ? 'active' : ''} onClick={() => setInspectorTab('image')}>{t("影像素材", "Images")}</button></div>
              {inspectorTab === 'text' ? <><label className="field-label" htmlFor="scene-title">{t("分鏡名稱", "Scene name")}</label><input id="scene-title" className="input" maxLength={50} value={scene.title} onChange={event => updateScene({ title: event.target.value })} /><label className="field-label" htmlFor="scene-zh">{t("繁體中文", "Traditional Chinese")}</label><textarea id="scene-zh" className="input script-textarea" rows={3} maxLength={100} value={scene.lineZh} onChange={event => updateScene({ lineZh: event.target.value })} /><div className="textarea-meta"><span>{t("短句，讓畫面呼吸。", "Keep it brief. Let the image breathe.")}</span><span>{scene.lineZh.length}/100</span></div><label className="field-label" htmlFor="scene-vi">{t("越南文", "Vietnamese")} {locale !== 'en' && <span>Vietnamese</span>}</label><textarea id="scene-vi" className="input script-textarea vi-textarea" rows={2} maxLength={180} value={scene.lineVi} lang="vi" onChange={event => updateScene({ lineVi: event.target.value })} /><div className="duration-control"><label className="field-label" htmlFor="scene-duration"><Clock3 size={14} />{t("本幕時長", "Scene duration")}</label><div><input id="scene-duration" type="number" min="1" max="20" step="0.5" value={scene.duration} onChange={event => updateScene({ duration: Number(event.target.value) })} /><span>{t("秒", "sec")}</span></div></div><div className="source-block"><span className="field-label"><ShieldCheck size={14} />{t("本幕依據", "Scene sources")}</span><div className="source-chips">{scene.sourceIds.length ? scene.sourceIds.map(id => <button key={id} title={id} onClick={() => { setWikiQuery(sourceLabel(id)); setTab('wiki'); }}>{sourceLabel(id)}</button>) : <span className="field-hint">{t("情境創作文案，沒有商品事實引用。", "Creative scene copy with no product fact citations.")}</span>}</div><details className="source-picker"><summary>{t("調整引用來源", "Edit source references")}<ChevronDown size={12} /></summary>{project.facts.map(f => <label key={f.id}><input type="checkbox" checked={scene.sourceIds.includes(f.id)} disabled={!f.approved && !scene.sourceIds.includes(f.id)} onChange={event => updateScene({ sourceIds: event.target.checked ? [...scene.sourceIds, f.id] : scene.sourceIds.filter(id => id !== f.id) })} />{f.label}{!f.approved && t("（未核准）", "(not approved)")}</label>)}{project.wiki.map(w => <label key={w.id}><input type="checkbox" checked={scene.sourceIds.includes(w.id)} disabled={!w.approved && !scene.sourceIds.includes(w.id)} onChange={event => updateScene({ sourceIds: event.target.checked ? [...scene.sourceIds, w.id] : scene.sourceIds.filter(id => id !== w.id) })} />{t("創作規範 ·", "Guideline ·")} {w.title}{!w.approved && t("（未核准）", "(not approved)")}</label>)}</details></div><button className="btn btn-outline director-rewrite" onClick={() => { setChatOpen(true); void sendMessage(t("幫我修改這一幕，讓文案更簡潔", "Revise this scene to make the copy more concise")); }}><WandSparkles size={15} />{t("請導演提個改稿方向", "Ask for a revision idea")}</button></> : <><div className="asset-heading"><span>{project.assets.length} {t("張素材", "images")}</span><button className="text-button" onClick={() => fileInput.current?.click()}><ImagePlus size={15} />{t("上傳", "Upload")}</button></div><div className="asset-grid">{project.assets.map(asset => <button className={`asset-tile ${scene.assetId === asset.id ? 'selected' : ''}`} key={asset.id} onClick={() => updateScene({ assetId: asset.id })} title={asset.name}><img src={asset.src} alt={asset.name} />{scene.assetId === asset.id && <span className="asset-check"><Check size={13} /></span>}<span>{asset.name}</span></button>)}</div><button className="upload-zone" onClick={() => fileInput.current?.click()}><Upload size={22} /><strong>{t("放入你的商品影像", "Add your product images")}</strong><span>{t("PNG / JPG / WebP，每張最多 8 MB", "PNG / JPG / WebP, up to 8 MB each")}<br />{t("原始圖片會隨專案保留。", "Original images are saved with your project.")}</span></button></>}
            </aside>
          </div>

          <section className="timeline panel" aria-label={t("分鏡時間軸", "Scene timeline")}><div className="timeline-heading"><div><Layers3 size={17} /><h2>{t("故事，在這裡展開。", "Your story unfolds here.")}</h2><span>{duration.toFixed(1)} {t("秒", "sec")}</span></div><div className="timeline-tools"><button className="icon-btn" aria-label={t("將本幕往前移", "Move scene earlier")} title={t("將本幕往前移", "Move scene earlier")} disabled={selectedIndex === 0} onClick={() => moveScene(-1)}><ChevronLeft size={17} /></button><button className="icon-btn" aria-label={t("將本幕往後移", "Move scene later")} title={t("將本幕往後移", "Move scene later")} disabled={selectedIndex === project.scenes.length - 1} onClick={() => moveScene(1)}><ChevronRight size={17} /></button><span className="tool-separator" /><button className="icon-btn" aria-label={t("刪除本幕", "Delete scene")} title={t("刪除本幕", "Delete scene")} disabled={project.scenes.length <= 3} onClick={() => { const scenes = project.scenes.filter(s => s.id !== scene.id); updateProject({ scenes }); setSelectedId(scenes[Math.min(selectedIndex, scenes.length - 1)].id); }}><Trash2 size={15} /></button><button className="text-button add-scene" disabled={project.scenes.length >= 8} onClick={addScene}><Plus size={15} />{t("新增分鏡", "Add scene")}</button></div></div><div className="timeline-track">{project.scenes.map((s, i) => <button key={s.id} className={`timeline-scene ${s.id === scene.id ? 'selected' : ''} ${playing && s.id === playbackScene.id ? 'playing' : ''}`} onClick={() => selectScene(s.id)}><div className="timeline-image">{project.assets.find(a => a.id === s.assetId) ? <img src={project.assets.find(a => a.id === s.assetId)?.src} alt="" /> : <span className="timeline-no-image"><ImagePlus size={22} /></span>}<span className="timeline-index">{String(i + 1).padStart(2, '0')}</span><span className="timeline-duration">{s.duration.toFixed(1)}s</span>{s.id === scene.id && <span className="timeline-selected"><Check size={12} /></span>}</div><div className="timeline-caption"><strong>{s.title}</strong><span>{s.lineZh}</span></div></button>)}</div></section>

          <section id="strategies" className="strategies-section"><div className="section-heading"><div><div className="eyebrow">{t("三種方式，說你的故事", "THREE WAYS TO TELL YOUR STORY")}</div><h2>{t("同一個主角，三種說法。", "One product. Three stories.")}</h2></div><span className="strategy-explainer">{engine === 'live' ? t("模型根據品牌知識產生的方向", "Model directions grounded in your brand knowledge") : t("以品牌資料編排的示範方向", "Demo directions based on your brand information")}<br />{t("選擇方向會取代目前分鏡，建議先保存版本。", "Applying a direction replaces the scenes. Save a version first.")}</span></div><div className="strategy-grid">{strategies.map((strategy, i) => { const displayStrategy = localizeStrategy(strategy, locale); return <button key={strategy.id} className={`strategy-card ${project.activeStrategyId === strategy.id ? 'selected' : ''}`} onClick={() => void chooseStrategy(strategy)}><div className="strategy-card-top"><span className={`strategy-symbol strategy-symbol-${i}`}>{i === 0 ? <Aperture size={23} /> : i === 1 ? <Sparkles size={23} /> : <Bookmark size={22} />}</span><span className="strategy-angle">{displayStrategy.angle}</span>{project.activeStrategyId === strategy.id ? <span className="strategy-selected"><Check size={13} />{t("使用中", "In use")}</span> : <span className="strategy-select-label">{t("套用方向", "Apply direction")}</span>}</div><h3>{displayStrategy.title}</h3><p>{displayStrategy.description}</p><div className="strategy-hook"><span>{t("開場提案", "Opening idea")}</span><strong>「{displayStrategy.hook}」</strong></div></button>; })}</div></section>
        </>}

        {tab === 'wiki' && <div className="wiki-layout"><section className="wiki-main"><div className="wiki-toolbar"><div><h2>{t("品牌知識庫", "Brand knowledge")}</h2><p>{t("只有已核准的資料會成為創作依據。", "Only approved information is used as a creative source.")}</p></div><button className="btn btn-dark" onClick={() => updateProject({ facts: [...project.facts, { id: `F-${uid().slice(0, 8)}`, label: t("新的商品資料", "New product fact"), value: '', source: '', approved: false }] })}><Plus size={16} />{t("新增商品資料", "Add product fact")}</button></div><div className="wiki-section-title"><span>{t("商品事實", "Product facts")}</span><span>{project.facts.length} {t("筆", "entries")}</span></div><div className="facts-grid">{project.facts.map(fact => <article className={`fact-card ${fact.approved ? 'approved' : ''}`} key={fact.id}><div className="fact-top"><input aria-label={t("資料名稱", "Fact name")} value={fact.label} maxLength={80} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, label: event.target.value } : f) })} /><button className="icon-btn" aria-label={t(`刪除${fact.label}`, `Delete ${fact.label}`)} title={t("刪除此資料", "Delete this fact")} onClick={() => updateProject({ facts: project.facts.filter(f => f.id !== fact.id) })}><Trash2 size={14} /></button></div><textarea aria-label={t(`${fact.label}的內容`, `Content of ${fact.label}`)} className="fact-value" rows={2} maxLength={1000} value={fact.value} placeholder={t("輸入可確認的商品資訊", "Enter verifiable product information")} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, value: event.target.value, approved: false } : f) })} /><label className="field-label">{t("來源說明", "Source description")}</label><input aria-label={t(`${fact.label}的來源`, `Source for ${fact.label}`)} className="input source-input" value={fact.source} placeholder={t("例如：店家菜單、使用者提供的商品資料", "For example: a store menu or product information from the owner")} maxLength={500} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, source: event.target.value, approved: false } : f) })} /><div className="fact-footer"><code>{fact.id}</code><label className="approval-switch"><input type="checkbox" checked={fact.approved} disabled={!fact.value.trim() || !fact.source.trim()} onChange={event => updateProject({ facts: project.facts.map(f => f.id === fact.id ? { ...f, approved: event.target.checked } : f) })} /><span className="switch-track" /><span>{fact.approved ? t("已核准使用", "Approved for use") : t("待確認", "Needs review")}</span></label></div></article>)}</div><div className="wiki-section-title"><span>{t("品牌語氣與創作規範", "Brand voice and creative guidelines")}</span><button className="text-button" onClick={() => updateProject({ wiki: [...project.wiki, { id: `W-${uid().slice(0, 8)}`, title: t("新的品牌規範", "New brand guideline"), content: '', source: '', approved: false }] })}><Plus size={14} />{t("新增規範", "Add guideline")}</button></div>{project.wiki.map(entry => <article className="wiki-entry panel" key={entry.id}><div className="wiki-entry-top"><BookOpen size={18} /><input aria-label={t("規範名稱", "Guideline name")} value={entry.title} maxLength={100} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, title: event.target.value } : w) })} /><button className="icon-btn" aria-label={t(`刪除${entry.title}`, `Delete ${entry.title}`)} onClick={() => updateProject({ wiki: project.wiki.filter(w => w.id !== entry.id) })}><Trash2 size={15} /></button></div><textarea aria-label={t(`${entry.title}的內容`, `Content of ${entry.title}`)} className="input" value={entry.content} rows={3} maxLength={3000} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, content: event.target.value, approved: false } : w) })} /><div className="wiki-entry-bottom"><input className="input" aria-label={t(`${entry.title}的來源`, `Source for ${entry.title}`)} value={entry.source} maxLength={500} placeholder={t("規範來源", "Guideline source")} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, source: event.target.value, approved: false } : w) })} /><label className="approval-switch"><input type="checkbox" checked={entry.approved} disabled={!entry.source.trim() || !entry.content.trim()} onChange={event => updateProject({ wiki: project.wiki.map(w => w.id === entry.id ? { ...w, approved: event.target.checked } : w) })} /><span className="switch-track" /><span>{entry.approved ? t("已核准", "Approved") : t("待確認", "Needs review")}</span></label></div></article>)}</section><aside className="wiki-aside"><div className="source-search panel"><div className="eyebrow">{t("有依據的品牌知識", "KNOWLEDGE, IN CONTEXT")}</div><h3>{t("找到這句話的依據。", "Find the source behind the words.")}</h3><p>{t("用關鍵詞搜尋已核准資料，查看創作可引用的來源。", "Search approved information for sources your story can cite.")}</p><div className="search-field"><Search size={17} /><input aria-label={t("搜尋品牌知識", "Search brand knowledge")} value={wikiQuery} placeholder={t("例如：價格、氣泡、品牌語氣", "For example: price, bubbles, brand voice")} onChange={event => setWikiQuery(event.target.value)} /></div><div className="retrieved-sources">{filteredSources.length === 0 && <p className="field-hint" role="status">{t("沒有找到相關的已核准資料。請換個關鍵詞，或補充來源後再核准。", "No matching approved information. Try another keyword, or add and approve a source.")}</p>}{filteredSources.map(source => <div key={source.id}><span>{source.id}</span><h4>{source.title}</h4><p>{source.content}</p><small>{source.source}</small></div>)}</div></div><div className="wiki-reminder"><ShieldCheck size={22} /><h3>{t("好的創作，也懂得克制。", "Good stories know their limits.")}</h3><p>{t("新增資料後請確認來源並核准。若變更商品價格，請重新產生方向或同步修改文案，輸出前會再次檢查。", "Check and approve sources after adding information. If the price changes, regenerate directions or update the copy. Export checks will run again.")}</p><p>{t("目前內建的晴青飲所與所有商品圖片均為虛構示範。", "The built-in Qingqing brand and all product images are fictional examples.")}</p></div></aside></div>}

        {tab === 'versions' && <div className="versions-layout"><section className="versions-main"><div className="version-save-card"><span className="version-save-icon"><History size={27} strokeWidth={1.4} /></span><div><h2>{t("替這次靈感，留個名字。", "Give this idea a name.")}</h2><p>{t("保存當下的分鏡、原始圖片、品牌知識與視覺設定。", "Save your scenes, original images, brand knowledge, and visual settings.")}</p><div className="version-save-form"><input className="input" aria-label={t("版本名稱", "Version name")} placeholder={t("例如：感官版・第一輪修稿", "For example: Sensory story, first revision")} maxLength={80} value={versionLabel} onChange={event => setVersionLabel(event.target.value)} /><button className="btn btn-dark" onClick={() => void saveVersion()}><Save size={16} />{t("保存版本", "Save version")}</button></div></div></div><div className="wiki-section-title"><span>{t("已保存的版本", "Saved versions")}</span><span>{currentVersions.length} / 12</span></div>{currentVersions.length === 0 ? <div className="empty-state panel"><Bookmark size={33} strokeWidth={1.2} /><h3>{t("值得留下的版本，從這裡開始。", "Start a collection of your best ideas.")}</h3><p>{t("先保存目前作品，再放心探索下一個方向。", "Save your current work, then explore your next direction.")}</p></div> : currentVersions.map(version => <article className="version-card panel" key={version.id}><div className="version-thumb"><img src={version.project.assets.find(a => a.id === version.project.scenes[0]?.assetId)?.src} alt="" /></div><div className="version-card-copy"><h3>{version.label}</h3><p>{new Date(version.createdAt).toLocaleString(locale === 'en' ? 'en-US' : 'zh-TW', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p><span>{version.project.scenes.length} {t("幕 ·", "scenes ·")} {totalTime(version.project).toFixed(1)} {t("秒 ·", "sec ·")} {version.project.brief.aspect}</span></div><div className="version-card-actions"><button className={`btn btn-quiet ${compareId === version.id ? 'selected' : ''}`} onClick={() => setCompareId(version.id)}><Layers3 size={15} />{t("比較", "Compare")}</button><button className="btn btn-outline" onClick={() => void restoreVersion(version)}><RotateCcw size={15} />{t("完整還原", "Restore project")}</button></div></article>)}</section><aside className="comparison-panel panel"><div className="eyebrow">{t("看見新的可能", "A NEW PERSPECTIVE")}</div><h3>{t("看見每一次進步。", "See how your story grows.")}</h3><p>{t("比較目前作品與保存版本的差異。", "Compare your current work with a saved version.")}</p>{comparedVersion ? <><div className="compare-labels"><span>{t("目前作品", "Current project")}</span><span>{comparedVersion.label}</span></div>{differences.length ? <ul className="diff-list">{differences.map((diff, i) => <li key={i}><span /><p>{diff}</p></li>)}</ul> : <div className="compare-matching"><CheckCircle2 size={26} /><p>{t("內容一致，這就是當時保存的樣子。", "The content matches this saved version.")}</p></div>}</> : <div className="compare-placeholder"><Layers3 size={30} strokeWidth={1} /><p>{t("選擇一個版本的「比較」，", "Choose Compare on a saved version")}<br />{t("查看文案、節奏、素材與資料差異。", "to see changes in copy, pacing, assets, and sources.")}</p></div>}<p className="field-hint">{t("還原前會自動備份目前作品。最多保留 12 個版本，請定期下載專案 JSON。", "Your current project is backed up before restoring. Up to 12 versions are kept. Download a project JSON regularly.")}</p></aside></div>}

        <footer className="studio-footer"><span><Aperture size={14} />CLIPPILOT STUDIO</span><p>{t("每一個日常商品，都值得一個好故事。", "Every product deserves a good story.")}</p><button onClick={() => setModal('settings')}><CircleHelp size={14} />{t("使用與服務說明", "Help and service details")}</button></footer>
      </main>

      {!chatOpen && <button className="director-launcher" onClick={() => setChatOpen(true)} aria-label={t("開啟小映導演助手", "Open Pip, your director assistant")}><span className="launcher-portrait"><AnimatedDirector variant="portrait" /></span><span><small>{t("你的創作導演", "YOUR CREATIVE DIRECTOR")}</small><strong>{t("小映，陪你打磨下一幕", "Pip helps you shape the next scene")}</strong></span><MessageCircle size={19} /></button>}
      {chatOpen && <aside className="chat-panel" aria-label={t("小映導演助手", "Pip director assistant")}><div className="chat-header"><span className="chat-avatar"><AnimatedDirector variant="portrait" state={directorSpeaking ? "speaking" : chatBusy ? "thinking" : "idle"} /></span><div><h3>{t("小映 · 創作導演", "Pip · Creative director")}</h3><span>{health?.providerConfigured ? t("已連接模型服務", "Model service connected") : t("示範導演 · 根據專案資料回覆", "Demo director · Based on your project")}</span></div><button className="icon-btn" aria-label={t("關閉導演助手", "Close director assistant")} onClick={() => setChatOpen(false)}><X size={19} /></button></div><div className="chat-context"><Clapperboard size={14} />{t("正在一起打磨：", "Working on:")}{scene.title}</div><div className="director-voice-toolbar"><DirectorVoiceButton text={[...messages].reverse().find(m => m.role === 'assistant')?.text || t("我是小映。你可以在創意實驗室試試鏡頭運動、比較原稿和新版本，再決定要保留哪一種風格。", "I am PIP. Try camera movements in Creative Lab, compare your original and new take, then keep the style that works for your story.")} onSpeakingChange={setDirectorSpeaking} /><small>{t("點選才朗讀 · 使用瀏覽器語音", "Plays only when selected · browser voice")}</small></div><div className="chat-body">{messages.length === 0 && <div className="chat-welcome"><span className="eyebrow">{t("好故事，從這裡開始", "A GOOD STORY STARTS HERE")}</span><h3>{t("你掌鏡，我陪你找方向。", "Your vision. A little direction.")}</h3><p>{t("想比較創作方向，或讓某一幕更有記憶點？從一個問題開始。", "Compare creative directions or make a scene more memorable. Start with a question.")}</p><div className="chat-suggestions">{[t("三個方向有什麼差異？", "How do the three directions differ?"), t("目前有哪些已核准資料？", "Which facts are currently approved?"), t("幫我修改這一幕", "Help me revise this scene")].map(text => <button key={text} onClick={() => void sendMessage(text)}>{text}<Plus size={13} /></button>)}</div></div>}{messages.map(message => <div key={message.id} className={`chat-message ${message.role}`}><span className="message-role">{message.role === 'user' ? t("你", "You") : t("小映", "Pip")}</span><p>{message.text}</p>{message.citations && message.citations.length > 0 && <div className="message-citations">{message.citations.map(id => <button key={id} onClick={() => { setTab('wiki'); setWikiQuery(sourceLabel(id)); }}>{sourceLabel(id)}</button>)}</div>}{message.scene && <div className="scene-suggestion"><span>{t("本幕提案", "Scene suggestion")}</span><p>{message.scene.lineZh}</p><small>{message.scene.lineVi}</small><button className="btn btn-outline" onClick={() => applySuggestion(message.scene!)}><Check size={14} />{t("套用這一幕", "Apply to this scene")}</button></div>}</div>)}{chatBusy && <div className="chat-thinking"><LoaderCircle size={15} className="spin" />{t("正在整理這個專案的線索…", "Reviewing your project's details…")}</div>}<div ref={chatEnd} /></div><form className="chat-input" onSubmit={event => { event.preventDefault(); void sendMessage(); }}><input aria-label={t("傳訊給小映", "Message Pip")} value={chatInput} maxLength={1000} onChange={event => setChatInput(event.target.value)} placeholder={t("和導演聊聊這一幕…", "Talk to your director about this scene…")} /><button aria-label={t("傳送訊息", "Send message")} disabled={chatBusy || !chatInput.trim()}><Send size={17} /></button></form></aside>}

      {modal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !rendering) setModal(''); }}><div className={`modal modal-${modal}`} role="dialog" aria-modal="true" aria-label={modal === 'export' ? t("製作影片", "Create video") : modal === 'brief' ? t("創作簡報", "Creative brief") : modal === 'new' ? t("建立新專案", "Create a project") : modal === 'character' ? t("小映角色工作室", "Xiaoying character studio") : t("工作室設定", "Studio settings")} tabIndex={-1} ref={dialogRef}><button className="modal-close icon-btn" disabled={rendering} aria-label={t("關閉視窗", "Close dialog")} onClick={() => setModal('')}><X size={21} /></button>
        {modal === 'new' && <><div className="eyebrow">{t("你的下一件原創作品", "YOUR NEXT ORIGINAL")}</div><h2>{t("下一個主角，是誰？", "What will you feature next?")}</h2><p className="modal-intro">{t("先帶入品牌與商品，再上傳自己的照片。每份專案都會獨立保留，現在的作品也會保存。", "Add your brand and product, then upload your photos. Each project is kept separately, and your current work will be saved.")}</p><div className="brand-starter-picker"><label className="field-label" htmlFor="new-starter">{t('品牌起點', 'Brand starter')}</label><select id="new-starter" className="input" value={newStarterId} onChange={event => beginNewProject(brandStarters.find(item=>item.id===event.target.value))}><option value="">{t('從空白品牌開始', 'Start with a fresh brand')}</option>{brandStarters.map(item=><option key={item.id} value={item.id}>{item.brand}</option>)}</select><p className="field-hint">{t('只帶入名稱、語氣、受眾與主題；商品、價格及照片重新建立。', 'Only name, voice, audience and theme are reused. Product, price and images start fresh.')}</p></div><div className="new-project-format"><label className="field-label" htmlFor="new-use-case">{t('這次要做什麼', 'What are you making?')}</label><select id="new-use-case" className="input" value={newUseCase} onChange={event=>setNewUseCase(event.target.value)}><option value="introduction">{t('新品介紹 · 先建立商品印象', 'Product introduction · establish recognition')}</option><option value="sensory">{t('細節故事 · 建立品牌感受', 'Detail story · build a brand impression')}</option><option value="choice">{t('商品與價格 · 幫助顧客選擇', 'Product and price · help customers choose')}</option></select><div className="field-row"><div><label className="field-label" htmlFor="new-aspect">{t('使用版位', 'Placement')}</label><select id="new-aspect" className="input" value={newAspect} onChange={event=>setNewAspect(event.target.value as Project['brief']['aspect'])}><option value="9:16">9:16 · {t('直式短片', 'Vertical short')}</option><option value="1:1">1:1 · {t('方形貼文', 'Square post')}</option><option value="16:9">16:9 · {t('橫式展示', 'Landscape display')}</option></select></div><div><label className="field-label" htmlFor="new-duration">{t('目標時長', 'Target length')}</label><select id="new-duration" className="input" value={newDuration} onChange={event=>setNewDuration(Number(event.target.value))}>{[15,20,30,45,60].map(n=><option key={n} value={n}>{n} s</option>)}</select></div></div></div><label className="field-label" htmlFor="new-brand">{t("品牌名稱", "Brand name")}</label><input id="new-brand" className="input" value={newDraft.brand} maxLength={50} placeholder={t("例如：一間你喜歡的咖啡店", "For example: your favorite coffee shop")} onChange={event => setNewDraft(d => ({ ...d, brand: event.target.value }))} /><div className="field-row"><div><label className="field-label" htmlFor="new-product">{t("商品名稱", "Product name")}</label><input id="new-product" className="input" value={newDraft.product} maxLength={60} placeholder={t("這支影片的主角", "The star of this film")} onChange={event => setNewDraft(d => ({ ...d, product: event.target.value }))} /></div><div className="price-field"><label className="field-label" htmlFor="new-price">{t("價格 NT$", "Price NT$")}</label><input id="new-price" className="input" type="number" min="0" max="1000000" value={newDraft.price} onChange={event => setNewDraft(d => ({ ...d, price: Number(event.target.value) }))} /></div></div><label className="field-label" htmlFor="new-audience">{t("想對誰說", "Who is it for?")}</label><input id="new-audience" className="input" value={newDraft.audience} maxLength={200} onChange={event => setNewDraft(d => ({ ...d, audience: event.target.value }))} /><label className="field-label" htmlFor="new-tone">{t("品牌語氣", "Brand voice")}</label><input id="new-tone" className="input" value={newDraft.tone} maxLength={200} onChange={event => setNewDraft(d => ({ ...d, tone: event.target.value }))} /><p className="field-hint">{t("你提供的資料會成為品牌 Wiki 的起點。新專案不會沿用示範商品照片；請上傳擁有使用權的影像。", "Your information starts the Brand Wiki. New projects need your own images. Upload images you have permission to use.")}</p><button className="btn btn-champagne full-width" onClick={() => void createProject()}><Plus size={17} />{t("建立專案，開始創作", "Create project and start")}</button></>}
        {modal === 'brief' && <><div className="eyebrow">{t("創作簡報", "THE CREATIVE BRIEF")}</div><h2>{t("先把方向，說清楚。", "Set a clear direction.")}</h2><p className="modal-intro">{t("讓每個選擇，都回到你想傳達的故事。", "Connect every choice to the story you want to tell.")}</p><label className="field-label" htmlFor="goal">{t("這支影片想達成什麼", "What should this film achieve?")}</label><textarea id="goal" className="input" rows={2} maxLength={300} value={project.brief.goal} onChange={event => updateBrief({ goal: event.target.value })} /><label className="field-label" htmlFor="tone">{t("希望呈現的語氣", "Desired tone")}</label><input id="tone" className="input" value={project.brief.tone} maxLength={200} onChange={event => updateBrief({ tone: event.target.value })} /><div className="field-row"><div><label className="field-label" htmlFor="target-duration">{t("目標時長", "Target duration")}</label><select id="target-duration" className="input" value={project.brief.duration} onChange={event => updateBrief({ duration: Number(event.target.value) })}>{[15, 20, 30, 45, 60].map(n => <option key={n} value={n}>{n} {t("秒", "sec")}</option>)}</select></div><div><label className="field-label" htmlFor="language">{t("字幕語言", "Subtitle language")}</label><select id="language" className="input" value={project.brief.language} onChange={event => updateBrief({ language: event.target.value as Project['brief']['language'] })}><option value="both">{t("繁中＋越南文", "Traditional Chinese + Vietnamese")}</option><option value="zh">{t("繁體中文", "Traditional Chinese")}</option><option value="vi">{t("越南文", "Vietnamese")}</option></select></div></div><p className="field-hint">{t("目標時長於產生新方向時套用；目前影片長度由每一幕的實際時長決定。", "The target applies when generating directions. The current film length is the sum of its scene durations.")}</p><button className="btn btn-dark full-width" disabled={generating} onClick={() => void generateStrategies()}>{generating ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={17} />}{t("依簡報產生三個方向", "Generate three directions from brief")}</button></>}

        {modal === 'settings' && <><div className="eyebrow">{t("打造你的工作室", "MAKE IT YOUR STUDIO")}</div><h2>{t("創作，也有自己的風格。", "Make the style your own.")}</h2><p className="modal-intro">{t("設定畫面的語氣，保留作品的主導權。", "Set the visual mood and keep control of your story.")}</p><span className="field-label">{t("影片視覺主題", "Video theme")}</span><div className="theme-picker">{([{ id: 'atelier', name: t("香檳光影", "Champagne light"), desc: t("溫暖、精緻、有留白", "Warm, refined, spacious") }, { id: 'noir', name: t("午夜劇場", "Midnight theater"), desc: t("深邃、俐落、聚焦主角", "Deep, crisp, focused") }, { id: 'sage', name: t("青綠日常", "Sage moments"), desc: t("自然、清新、輕盈", "Natural, fresh, light") }] as const).map(theme => <button key={theme.id} className={project.style.theme === theme.id ? 'selected' : ''} onClick={() => updateProject({ style: { ...project.style, theme: theme.id } })}><span className={`theme-swatch swatch-${theme.id}`} /><strong>{theme.name}</strong><small>{theme.desc}</small>{project.style.theme === theme.id && <Check size={15} />}</button>)}</div><label className="character-toggle"><div><strong>{t("讓小映在影片中出鏡", "Include Pip in the video")}</strong><span>{t("可選的角落角色，不會影響品牌資料。", "An optional corner character with no effect on brand facts.")}</span></div><input type="checkbox" checked={project.style.characterInVideo} onChange={event => updateProject({ style: { ...project.style, characterInVideo: event.target.checked } })} /></label><div className="service-status"><div><span className="field-label">{t("模型服務", "Model service")}</span><strong>{health?.providerConfigured ? t("已設定，可產生模型腳本", "Connected and ready to generate scripts") : t("目前使用示範引擎", "Currently using the demo engine")}</strong></div><button className="icon-btn" title={t("重新檢查服務", "Check service again")} aria-label={t("重新檢查模型服務", "Check model service again")} onClick={() => void checkHealth()}><RefreshCw size={16} /></button></div><p className="field-hint">{t("示範引擎可完成編輯、版本保存與影片輸出。自由對話與模型改稿需啟動專案附帶的本機服務，並在伺服器設定模型金鑰。金鑰不會儲存在瀏覽器或專案檔。", "The demo engine supports editing, versions, and video export. Model chat and revisions need the included local service and a server-side model key. Keys are never saved in the browser or project file.")}</p><details className="service-details"><summary>{t("本機服務與資料保存說明", "Local service and storage details")}<ChevronDown size={14} /></summary><p>{t("依 GitHub 的 README 啟動服務，再重新檢查連線。品牌資料與原始圖片預設保存在此瀏覽器；清除網站資料或更換裝置前，請先下載專案 JSON。請使用你擁有使用權的商品圖片。", "Start the service using the GitHub README, then check the connection again. Brand facts and original images are saved in this browser. Download a project JSON before clearing site data or changing devices. Use images you have permission to use.")}</p></details><button className="btn btn-outline full-width" onClick={() => { downloadProject(); setToast('已下載完整專案 JSON，可在其他裝置透過「開啟專案」載入。'); }}><FileJson size={16} />{t("下載可攜式專案", "Download portable project")}</button></>}

        {modal === 'character' && <Suspense fallback={<p role="status">{t('正在準備角色工作室…', 'Preparing the character studio…')}</p>}><CharacterStudio /></Suspense>}
        {modal === 'export' && <><div className="export-modal-heading"><div><div className="eyebrow">{t("從故事到銀幕", "FROM STORY TO SCREEN")}</div><h2>{t("讓故事，開始播放。", "Bring your story to the screen.")}</h2><p className="modal-intro">{t("從同一份分鏡製作影片、字幕與專案，保留每個創作選擇。", "Create the video, subtitles, and project from one scene snapshot, keeping every creative choice.")}</p></div><span className="export-heading-icon export-actor"><AnimatedDirector variant="stage" scope="export" welcome={false} intent={rendering ? "thinking" : exportError ? "error" : "attentive"} /></span></div><div className="export-summary"><img src={project.assets.find(a => a.id === project.scenes[0]?.assetId)?.src} alt={t("作品封面", "Project cover")} /><div><h3>{project.title}</h3><span>{project.scenes.length} {t("幕 ·", "scenes ·")} {duration.toFixed(1)} {t("秒 ·", "sec ·")} {project.brief.aspect}</span><p>{project.brief.language === 'both' ? t("繁體中文＋越南文字幕", "Traditional Chinese + Vietnamese subtitles") : project.brief.language === 'zh' ? t("繁體中文字幕", "Traditional Chinese subtitles") : t("越南文字幕", "Vietnamese subtitles")} · 720p · MP4</p></div></div><div className={`validation-box ${validation.errors.length ? 'has-errors' : 'passed'}`}><div><ShieldCheck size={18} /><strong>{validation.errors.length ? t(`有 ${validation.errors.length} 個項目需要修正`, `${validation.errors.length} items need attention`) : t("已完成輸出前檢查", "Export checks passed")}</strong>{!validation.errors.length && <CheckCircle2 size={17} />}</div>{validation.errors.length > 0 ? <ul>{validation.errors.map((error, i) => <li key={i}>{error}</li>)}</ul> : <p>{t("分鏡、圖片、來源與字幕時長已通過基本檢查。", "Scenes, images, sources, and subtitle durations passed basic checks.")}</p>}{validation.warnings.length > 0 && <details><summary>{validation.warnings.length} {t("項提醒", "reminders")}<ChevronDown size={13} /></summary><ul>{validation.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></details>}</div>{rendering && <div className="render-progress" role="status"><div><LoaderCircle size={17} className="spin" /><span>{renderNotice(exportLabel)}</span><strong>{Math.round(exportProgress)}%</strong></div><progress max="100" value={exportProgress} /><p>{t("請保留此視窗，作品會在你的裝置上製作。", "Keep this window open while your video is created on your device.")}</p><button className="text-button" onClick={() => exportAbort.current?.abort()}>{t("取消製作", "Cancel export")}</button></div>}{exportError && <p className="export-error" role="alert">{renderNotice(exportError)}</p>}{exportBundle ? <div className="download-grid"><div className="export-done"><CheckCircle2 size={21} /><div><strong>{t("你的作品，準備好了。", "Your film is ready.")}</strong><span>{t("四個檔案均來自這次製作的同一版本。", "All four files come from the same export snapshot.")}</span></div></div><button className="btn btn-dark" onClick={() => downloadBlob(exportBundle.mp4, `${exportBundle.filename}.mp4`)}><Film size={17} />{t("下載 MP4 影片", "Download MP4 video")}</button><button className="btn btn-outline" onClick={() => downloadBlob(exportBundle.srt, `${exportBundle.filename}.srt`)}><Download size={17} />{t("下載 SRT 字幕", "Download SRT subtitles")}</button><button className="btn btn-outline" onClick={() => downloadBlob(exportBundle.json, `${exportBundle.filename}.json`)}><FileJson size={17} />{t("下載完整專案", "Download full project")}</button><button className="btn btn-quiet" onClick={() => downloadBlob(exportBundle.manifest, `${exportBundle.filename}_manifest.json`)}><ShieldCheck size={16} />{t("下載輸出紀錄", "Download export record")}</button></div> : <button className="btn btn-dark full-width export-start" disabled={rendering || validation.errors.length > 0} onClick={() => void startExport()}>{rendering ? <LoaderCircle size={18} className="spin" /> : <Film size={18} />}{rendering ? t("正在製作影片", "Creating video") : t("製作 MP4 與同版檔案", "Create MP4 and matching files")}</button>}<div className="export-secondary"><button className="text-button" onClick={() => { if (validation.errors.length) { setToast('請先完成輸出前檢查。'); return; } downloadBlob(new Blob([buildSrt(project)], { type: 'application/x-subrip' }), `${project.title}.srt`); }}>{t("只下載目前字幕", "Download current subtitles only")}</button><button className="text-button" onClick={() => { setModal(''); setTab('versions'); }}>{t("先保存一個版本", "Save a version first")}</button></div><p className="export-footnote">{t("影片包含畫面與字幕，未加入配音。輸出後請播放檢查，再用於正式發佈。", "The video includes images and subtitles without a voiceover. Play it back and check it before publishing.")}</p></>}
      </div></div>}
      {toast && <div className="toast" role="status"><CheckCircle2 size={19} /><span>{renderNotice(toast)}</span><button aria-label={t("關閉通知", "Dismiss notification")} onClick={() => setToast('')}><X size={17} /></button></div>}
    </div>
  );
}

export default App;
