import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, Check, CheckCircle2, ChevronRight, CircleHelp, Clapperboard, Clock3, Columns2, Focus, Image, Layers3, LoaderCircle, MoveRight, Pause, Play, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, Type, X } from 'lucide-react';
import type { Project, Scene } from '../types';
import { useI18n } from '../lib/i18n';
import { alignProjectToBeat, applyMotionPreset } from '../lib/motion';
import { validateProject } from '../lib/video';
import AnimatedDirector from './AnimatedDirector';
import FilmCanvas from './FilmCanvas';
import './CreativeLab.css';

interface Props {
  project: Project;
  active?: boolean;
  onApply: (next: Project) => void | Promise<void>;
  onOpenEditor: (sceneId: string) => void;
}
type Motion = NonNullable<Scene['motion']>;
type Preset = 'signature' | 'editorial' | 'social';
type Scope = 'scene' | 'film';
type Notice = { zh: string; en: string };

const copy = <T,>(value: T): T => structuredClone(value);
const sceneTime = (scene: Scene) => Math.round(scene.duration * 24) / 24;
const sumTime = (project: Project) => project.scenes.reduce((sum, scene) => sum + sceneTime(scene), 0);
const sceneStart = (project: Project, id: string) => project.scenes.slice(0, Math.max(0, project.scenes.findIndex(scene => scene.id === id))).reduce((sum, scene) => sum + sceneTime(scene), 0);
const direction = (scene: Scene): Motion => scene.motion || { preset: 'push-in', intensity: .35, fade: false };
const sceneSignature = (scene: Scene) => JSON.stringify([scene.duration, scene.motion]);
const editSignature = (project: Project) => JSON.stringify([project.brief.duration, project.scenes.map(scene => [scene.id, scene.duration, scene.motion])]);
function sceneAt(project: Project, time: number): Scene | undefined {
  let cursor = 0;
  return project.scenes.find(scene => { cursor += sceneTime(scene); return time < cursor; }) || project.scenes.at(-1);
}
const timecode = (time: number) => `${String(Math.floor(Math.max(0, time) / 60)).padStart(2, '0')}:${Math.max(0, time % 60).toFixed(1).padStart(4, '0')}`;

/** Camera and timing edits are staged separately from the authored project. */
export default function CreativeLab({ project, active = true, onApply, onOpenEditor }: Props) {
  const { locale, t } = useI18n();
  const [original, setOriginal] = useState(() => copy(project));
  const [draft, setDraft] = useState(() => copy(project));
  const [selectedId, setSelectedId] = useState(project.scenes[0]?.id || '');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [compare, setCompare] = useState(true);
  const [singleTake, setSingleTake] = useState<'original' | 'draft'>('draft');
  const [scope, setScope] = useState<Scope>('film');
  const [chosenPreset, setChosenPreset] = useState<Preset | null>(null);
  const [bpmInput, setBpmInput] = useState('100');
  const [beats, setBeats] = useState<4 | 8>(4);
  const [beatGrid, setBeatGrid] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState<Notice | null>(null);
  const [applying, setApplying] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [editorIntent, setEditorIntent] = useState('');
  const frame = useRef(0);
  const navigationDialog = useRef<HTMLDivElement>(null);
  const applyingRef = useRef(applying); applyingRef.current = applying;
  const incomingSignature = useMemo(() => JSON.stringify(project), [project]);
  const originalSignature = useMemo(() => JSON.stringify(original), [original]);
  const dirty = useMemo(() => editSignature(draft) !== editSignature(original), [draft, original]);
  const stale = incomingSignature !== originalSignature;
  const duration = sumTime(draft);
  const originalDuration = sumTime(original);
  const selected = draft.scenes.find(scene => scene.id === selectedId) || draft.scenes[0];
  const selectedIndex = draft.scenes.findIndex(scene => scene.id === selected?.id);
  const playback = sceneAt(draft, time);
  const originalScene = original.scenes.find(scene => scene.id === playback?.id) || original.scenes[0];
  const progress = playback ? Math.min(1, Math.max(0, (time - sceneStart(draft, playback.id)) / sceneTime(playback))) : 0;
  const originalTime = originalScene ? sceneStart(original, originalScene.id) + progress * sceneTime(originalScene) : 0;
  const changedCount = draft.scenes.filter(scene => sceneSignature(scene) !== sceneSignature(original.scenes.find(row => row.id === scene.id) || scene)).length;
  const selectedChanged = !!selected && sceneSignature(selected) !== sceneSignature(original.scenes.find(scene => scene.id === selected.id) || selected);
  const motion = selected ? direction(selected) : { preset: 'still' as const, intensity: 0, fade: false };
  const bpm = Number(bpmInput);
  const validBpm = bpmInput.trim() !== '' && Number.isFinite(bpm) && bpm >= 40 && bpm <= 240;
  const validation = useMemo(() => validateProject(draft, locale), [draft, locale]);
  const missingPhotos = draft.scenes.filter(scene => !draft.assets.some(asset => asset.id === scene.assetId && asset.src));
  const approvedIds = new Set([...draft.facts, ...draft.wiki].filter(source => source.approved).map(source => source.id));
  const unsupportedScenes = draft.scenes.filter(scene => !scene.sourceIds.length || scene.sourceIds.some(id => !approvedIds.has(id)));
  const denseScenes = draft.scenes.filter(scene => (draft.brief.language !== 'vi' && scene.lineZh.replace(/\s/g, '').length / scene.duration > 8) || (draft.brief.language !== 'zh' && scene.lineVi.trim().split(/\s+/).filter(Boolean).length / scene.duration > 3));

  const beatProposal = useMemo(() => {
    if (!validBpm || !draft.scenes.length) return null;
    try {
      const aligned = alignProjectToBeat(draft, bpm, beats);
      if (scope === 'film') return aligned;
      const scenes = draft.scenes.map(scene => scene.id === selectedId ? { ...scene, duration: aligned.scenes.find(row => row.id === scene.id)!.duration } : scene);
      const total = scenes.reduce((sum, scene) => sum + sceneTime(scene), 0);
      if (total < 5 || total > 120) return null;
      return { ...draft, scenes, brief: { ...draft.brief, duration: total } };
    } catch { return null; }
  }, [draft, bpm, beats, validBpm, scope, selectedId]);
  const beatChanges = beatProposal ? beatProposal.scenes.filter(scene => Math.abs(scene.duration - (draft.scenes.find(row => row.id === scene.id)?.duration || 0)) > .001).length : 0;
  const gridSpacing = validBpm && duration > 0 ? 60 / bpm / duration * 100 : 100;

  function reload() {
    setOriginal(copy(project)); setDraft(copy(project)); setSelectedId(project.scenes[0]?.id || '');
    setTime(0); setPlaying(false); setChosenPreset(null); setNotice(null); setError(null); setEditorIntent('');
  }
  useEffect(() => {
    if (stale && !dirty && !applying) {
      setOriginal(copy(project)); setDraft(copy(project)); setSelectedId(project.scenes[0]?.id || '');
      setTime(0); setPlaying(false); setChosenPreset(null);
    }
  }, [project, stale, dirty, applying]);
  useEffect(() => {
    if (!active || !playing) return;
    let previous = performance.now();
    const tick = (now: number) => {
      const delta = Math.min((now - previous) / 1000, .2); previous = now;
      setTime(current => {
        const next = current + delta;
        if (next >= duration) { setPlaying(false); return duration; }
        return next;
      });
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [active, playing, duration]);
  useEffect(() => { if (!active) setPlaying(false); }, [active]);
  useEffect(() => { if (active && playing && playback) setSelectedId(playback.id); }, [active, playing, playback?.id]);
  useEffect(() => { if (stale) setPlaying(false); }, [stale]);
  useEffect(() => {
    if (!active || !notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(timeout);
  }, [active, notice]);
  useEffect(() => {
    if (!active || !editorIntent) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    navigationDialog.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !applyingRef.current) setEditorIntent('');
      if (event.key !== 'Tab' || !navigationDialog.current) return;
      const buttons = navigationDialog.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === navigationDialog.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('keydown', handleKey); previousFocus?.focus(); };
  }, [active, editorIntent]);

  function selectScene(id: string) { setSelectedId(id); setPlaying(false); setTime(sceneStart(draft, id)); }
  function scrub(next: number) { setTime(next); setPlaying(false); const scene = sceneAt(draft, next); if (scene) setSelectedId(scene.id); }
  function updateMotion(values: Partial<Motion>) {
    if (!selected || stale || applying) return;
    setDraft(current => ({ ...current, scenes: current.scenes.map(scene => scene.id === selected.id ? { ...scene, motion: { ...direction(scene), ...values } } : scene) }));
    setChosenPreset(null); setNotice(null); setError(null);
  }
  function stagePreset(preset: Preset) {
    if (stale || applying) return;
    const next = applyMotionPreset(draft, preset);
    const nextDraft = scope === 'film' ? next : { ...draft, scenes: draft.scenes.map(scene => scene.id === selected?.id ? next.scenes.find(row => row.id === scene.id)! : scene) };
    setDraft(nextDraft);
    if (selected) { setTime(sceneStart(nextDraft, selected.id) + Math.min(.4, selected.duration * .2)); setPlaying(true); }
    setChosenPreset(preset); setError(null);
    setNotice({ zh: scope === 'film' ? '鏡頭方案已加入整片草稿。播放 A/B 預覽後，再決定是否套用。' : '鏡頭方案已加入本幕草稿。播放 A/B 預覽後，再決定是否套用。', en: scope === 'film' ? 'Camera direction staged for the film. Play the A/B preview before applying.' : 'Camera direction staged for this scene. Play the A/B preview before applying.' });
  }
  function stageBeat() {
    if (!beatProposal || stale || applying) return;
    const activeId = selected?.id;
    setDraft(copy(beatProposal)); setPlaying(false); setTime(activeId ? sceneStart(beatProposal, activeId) : 0); setBeatGrid(true); setError(null);
    setNotice({ zh: '節奏已加入草稿。只調整分鏡秒數，未加入配樂；請再確認字幕閱讀速度。', en: 'Timing staged. Scene durations changed; no soundtrack was added. Check subtitle reading speed again.' });
  }
  function resetDraft() {
    setDraft(copy(original)); setTime(0); setPlaying(false); setSelectedId(original.scenes[0]?.id || ''); setChosenPreset(null); setError(null);
    setNotice({ zh: '已捨棄本次草稿，回到原始版本。', en: 'Draft discarded. The original take is restored.' });
  }
  function resultForScope(applyScope: Scope): Project {
    if (applyScope === 'film') return copy(draft);
    const scenes = original.scenes.map(scene => scene.id === selected?.id ? { ...scene, duration: selected.duration, motion: selected.motion ? { ...selected.motion } : undefined } : scene);
    const durationChanged = selected && original.scenes.find(scene => scene.id === selected.id)?.duration !== selected.duration;
    return { ...copy(original), scenes, brief: durationChanged ? { ...original.brief, duration: scenes.reduce((sum, scene) => sum + sceneTime(scene), 0) } : { ...original.brief } };
  }
  async function applyTake(applyScope: Scope, openAfter = '') {
    if (stale || applying || !dirty || (applyScope === 'scene' && !selectedChanged)) return;
    const next = resultForScope(applyScope);
    setApplying(true); setPlaying(false); setError(null);
    try {
      await onApply(next);
      setOriginal(copy(next));
      if (applyScope === 'film') setDraft(copy(next));
      setNotice({ zh: applyScope === 'film' ? '新版本已套用。你可以回到編輯區繼續製作與輸出。' : '已套用本幕。其他尚未套用的修改仍留在草稿中。', en: applyScope === 'film' ? 'New take applied. Continue editing or export your film in the editor.' : 'This scene is applied. Other unapplied changes remain in your draft.' });
      if (openAfter) { setEditorIntent(''); onOpenEditor(openAfter); }
    } catch (cause) {
      setError({ zh: cause instanceof Error ? cause.message : '目前無法套用，草稿已保留。請稍後再試。', en: cause instanceof Error ? cause.message : 'The take could not be applied. Your draft is preserved. Try again.' });
    } finally { setApplying(false); }
  }
  function openEditor(id = selected?.id || '') {
    setPlaying(false);
    if (dirty) { setEditorIntent(id); return; }
    onOpenEditor(id);
  }

  const presets = [
    { id: 'signature' as const, number: '01', title: t('慢光敘事', 'Signature'), tag: t('從容 · 細膩', 'CALM · CONSIDERED'), description: t('輕柔推近與拉遠，讓商品細節慢慢說話。', 'Gentle push-ins and pull-outs give product details room to breathe.'), detail: t('推近 ↗ 拉遠 ↙', 'PUSH IN ↗ PULL OUT ↙') },
    { id: 'editorial' as const, number: '02', title: t('雜誌視角', 'Editorial'), tag: t('俐落 · 留白', 'PRECISE · SPACIOUS'), description: t('左右平移搭配定鏡，建立有層次的觀看節奏。', 'Lateral pans and still frames build a composed visual rhythm.'), detail: t('平移 ← 定鏡 →', 'PAN ← HOLD →') },
    { id: 'social' as const, number: '03', title: t('鮮明節拍', 'Social'), tag: t('明確 · 輕快', 'BOLD · LIVELY'), description: t('較明顯的推近與交替平移，讓畫面持續流動。', 'Stronger push-ins and alternating pans keep the image moving.'), detail: t('交替方向 · 較強運動', 'ALTERNATING · MORE MOVEMENT') },
  ];
  const motionOptions = [
    { value: 'push-in' as const, label: t('推近', 'Push in'), Icon: ArrowUpRight },
    { value: 'pull-out' as const, label: t('拉遠', 'Pull out'), Icon: ArrowDownLeft },
    { value: 'pan-left' as const, label: t('向左平移', 'Pan left'), Icon: ArrowLeft },
    { value: 'pan-right' as const, label: t('向右平移', 'Pan right'), Icon: ArrowRight },
    { value: 'still' as const, label: t('定鏡', 'Still'), Icon: Focus },
  ];

  return <section className="creative-lab" aria-label={t('創意實驗室', 'Creative Lab')}>
    <header className="lab-heading">
      <div><span className="lab-eyebrow"><Clapperboard size={16} />{t('創意實驗室', 'CREATIVE LAB')}<i />{t('鏡頭與節奏', 'MOTION & RHYTHM')}</span><h1>{t('同一個故事，', 'The same story. ')}<em>{t('新的觀看方式。', 'A new point of view.')}</em></h1><p>{t('試一種鏡頭語言，並肩比較每一幕。滿意了，再把新版本帶回作品。', 'Try a camera direction and compare every scene side by side. Apply the new take when it feels right.')}</p></div>
      <button className={`lab-help-button ${helpOpen ? 'active' : ''}`} onClick={() => setHelpOpen(!helpOpen)} aria-label={t('怎麼使用', 'How it works')} title={t('怎麼使用', 'How it works')} aria-expanded={helpOpen} aria-controls="lab-help"><CircleHelp size={18} /><span>{t('怎麼使用', 'How it works')}</span></button>
    </header>
    {helpOpen && <div className="lab-help" id="lab-help"><div><strong>{t('01 · 選方向', '01 · Choose a direction')}</strong><p>{t('選取一幕或整片，再試用鏡頭方案。右側可微調每一幕。', 'Choose this scene or the whole film, then try a camera preset. Fine-tune each scene on the right.')}</p></div><div><strong>{t('02 · 看差異', '02 · Compare the takes')}</strong><p>{t('兩個預覽以同一幕的進度同步播放。調整節奏後，原版仍保留原始秒數。', 'Both previews follow the same scene progress. After timing changes, the original keeps its original durations.')}</p></div><div><strong>{t('03 · 決定套用', '03 · Apply your choice')}</strong><p>{t('修改先保留在草稿。可只套用本幕，也能套用全部修改；配樂不會自動加入。', 'Changes stay in your draft. Apply one scene or all changes. A soundtrack is never added automatically.')}</p></div></div>}

    {stale && <div className="lab-alert lab-alert-warning" role="alert"><ShieldCheck size={20} /><div><strong>{t('原始專案已更新', 'The original project has changed')}</strong><p>{t('為避免覆蓋新內容，這份草稿已暫停套用。載入目前作品後，再重新試拍。', 'Applying this draft is paused to protect the newer content. Load the current project before making another take.')}</p></div><button onClick={reload} disabled={applying}><RotateCcw size={15} />{t('捨棄草稿並重新載入', 'Discard draft & reload')}</button></div>}
    {error && <div className="lab-alert lab-alert-error" role="alert"><CircleHelp size={20} /><div><strong>{t('草稿仍在，尚未套用', 'Your draft is preserved; it was not applied')}</strong><p>{t(error.zh, error.en)}</p></div><button aria-label={t('關閉錯誤訊息', 'Dismiss error')} onClick={() => setError(null)}><X size={16} /></button></div>}
    {notice && <div className="lab-notice" role="status"><CheckCircle2 size={16} />{t(notice.zh, notice.en)}</div>}

    {!selected || !playback || !originalScene ? <div className="lab-empty"><Clapperboard size={42} strokeWidth={1} /><h2>{t('先放進故事的第一幕。', 'Start with the first scene.')}</h2><p>{t('到編輯區新增分鏡與商品照片，再回來試試鏡頭與節奏。', 'Add a scene and product photo in the editor, then return to explore camera motion and rhythm.')}</p><button className="lab-primary" onClick={() => onOpenEditor('')}>{t('前往編輯區', 'Open editor')}<ChevronRight size={16} /></button></div> : <>
      <div className="lab-project-strip"><div className="lab-project-identity"><span className="lab-project-thumb">{draft.assets.find(asset => asset.id === selected.assetId)?.src ? <img src={publicAssetUrl(draft.assets.find(asset => asset.id === selected.assetId)!.src)} alt="" /> : <Image size={19} />}</span><div><small>{t('正在打磨', 'ON THE WORKBENCH')}</small><strong>{draft.title}</strong></div></div><div className="lab-project-specs"><span><Layers3 size={15} />{draft.scenes.length} {t('幕', 'scenes')}</span><span><Clock3 size={15} />{duration.toFixed(1)}s</span><span>{draft.brief.aspect}</span></div><span className="lab-source-kept"><ShieldCheck size={15} />{t('原始文案、照片與來源保留', 'Copy, photos & sources preserved')}</span></div>

      <div className="lab-workbench">
        <div className="lab-main-column">
          <section className="lab-theatre" aria-label={t('同步影片比較', 'Synchronized film comparison')}>
            <div className="lab-theatre-top"><span className="lab-panel-title"><span className="lab-live-dot" />{t('試映室', 'SCREENING ROOM')}</span><div className="lab-comparison-controls">{!compare && <div className="lab-take-toggle" aria-label={t('預覽版本', 'Preview take')}><button className={singleTake === 'original' ? 'active' : ''} onClick={() => setSingleTake('original')}>{t('A 原版', 'A Original')}</button><button className={singleTake === 'draft' ? 'active' : ''} onClick={() => setSingleTake('draft')}>{t('B 新版本', 'B New take')}</button></div>}<button className={`lab-compare-button ${compare ? 'active' : ''}`} aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2 size={16} />{t('A/B 比較', 'A/B compare')}</button></div></div>
            <div className={`lab-screen-pair ${compare ? 'is-comparing' : 'is-single'} lab-aspect-${draft.brief.aspect.replace(':', '-')}`}>
              {(compare || singleTake === 'original') && <div className="lab-screen"><div className="lab-screen-label"><span>A</span><div><strong>{t('原始版本', 'Original')}</strong><small>{t('套用前的作品', 'BEFORE THIS TAKE')}</small></div><span className="lab-screen-time">{originalScene.duration.toFixed(1)}s</span></div><div className="lab-screen-stage"><div className="lab-canvas" style={{ aspectRatio: draft.brief.aspect.replace(':', '/') }}><FilmCanvas project={original} scene={originalScene} time={originalTime} /></div></div><div className="lab-screen-caption"><span>{String(draft.scenes.findIndex(scene => scene.id === playback.id) + 1).padStart(2, '0')} / {String(draft.scenes.length).padStart(2, '0')}</span><strong>{originalScene.title}</strong></div></div>}
              {(compare || singleTake === 'draft') && <div className="lab-screen lab-screen-new"><div className="lab-screen-label"><span>B</span><div><strong>{t('新版本', 'New take')}</strong><small>{dirty ? t('草稿 · 尚未套用', 'DRAFT · NOT APPLIED') : t('與原版一致', 'MATCHES ORIGINAL')}</small></div><span className="lab-screen-time">{playback.duration.toFixed(1)}s</span></div><div className="lab-screen-stage"><div className="lab-canvas" style={{ aspectRatio: draft.brief.aspect.replace(':', '/') }}><FilmCanvas project={draft} scene={playback} time={time} /></div></div><div className="lab-screen-caption"><span>{String(draft.scenes.findIndex(scene => scene.id === playback.id) + 1).padStart(2, '0')} / {String(draft.scenes.length).padStart(2, '0')}</span><strong>{playback.title}</strong>{sceneSignature(playback) !== sceneSignature(originalScene) && <i>{t('已調整', 'EDITED')}</i>}</div></div>}
            </div>
            <div className="lab-sync-note"><span><span className="lab-sync-mark" />{t('依同一幕進度同步', 'SYNCHRONIZED BY SCENE PROGRESS')}</span><span>{t('與影片輸出共用畫面引擎', 'Same renderer as video export')}</span></div>
            <div className="lab-transport"><button className="lab-play-button" aria-label={playing ? t('暫停預覽', 'Pause preview') : t('播放同步預覽', 'Play synchronized preview')} disabled={stale || applying} onClick={() => { if (!playing && time >= duration) { setTime(0); setSelectedId(draft.scenes[0].id); } setPlaying(!playing); }}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button><button className="lab-rewind" aria-label={t('回到影片開頭', 'Return to film start')} onClick={() => scrub(0)}><RotateCcw size={16} /></button><span className="lab-timecode">{timecode(time)}<small> / {timecode(duration)}</small></span><input type="range" min={0} max={duration} step={1 / 24} value={Math.min(time, duration)} onChange={event => scrub(Number(event.target.value))} aria-label={t('影片播放位置', 'Film playhead')} /><span className="lab-fps">24 FPS</span></div>
            <div className="lab-timeline-wrap"><div className={`lab-timeline ${beatGrid && validBpm ? 'has-beat-grid' : ''}`} style={{ '--lab-beat-spacing': `${gridSpacing}%` } as CSSProperties}><div className="lab-timeline-track">{draft.scenes.map((scene, index) => { const asset = draft.assets.find(row => row.id === scene.assetId); return <button key={scene.id} className={`lab-timeline-scene ${scene.id === selected.id ? 'selected' : ''} ${playback.id === scene.id && playing ? 'is-playing' : ''}`} style={{ flexGrow: sceneTime(scene) }} onClick={() => selectScene(scene.id)} aria-label={t(`選擇第 ${index + 1} 幕：${scene.title}`, `Select scene ${index + 1}: ${scene.title}`)} aria-pressed={scene.id === selected.id}><span className="lab-timeline-image">{asset?.src ? <img src={publicAssetUrl(asset.src)} alt="" /> : <Image size={20} />}<i>{String(index + 1).padStart(2, '0')}</i>{sceneSignature(scene) !== sceneSignature(original.scenes.find(row => row.id === scene.id) || scene) && <b aria-label={t('草稿已修改', 'Draft modified')} />}</span><span className="lab-timeline-text"><strong>{scene.title}</strong><small>{scene.duration.toFixed(1)}s</small></span></button>; })}</div><div className="lab-timeline-playhead" style={{ left: `${duration ? time / duration * 100 : 0}%` }} aria-hidden="true"><span /></div></div><div className="lab-timeline-endpoints"><span>00:00</span><span>{t('點選分鏡，調整本幕', 'Select a scene to direct it')}</span><span>{timecode(duration)}</span></div></div>
          </section>

          <section className="lab-presets"><div className="lab-section-heading"><div><span className="lab-eyebrow">{t('01 / 鏡頭語言', '01 / CAMERA LANGUAGE')}</span><h2>{t('替故事，試一種語氣。', 'Give the story a different cadence.')}</h2></div><span className="lab-scope-note">{scope === 'film' ? t('試用於整片', 'TRY ON WHOLE FILM') : t(`試用於第 ${selectedIndex + 1} 幕`, `TRY ON SCENE ${selectedIndex + 1}`)}</span></div><div className="lab-preset-grid">{presets.map(preset => <button key={preset.id} className={`lab-preset lab-preset-${preset.id} ${chosenPreset === preset.id ? 'selected' : ''}`} disabled={stale || applying} onClick={() => stagePreset(preset.id)} aria-pressed={chosenPreset === preset.id}><span className="lab-preset-top"><small>{preset.number}</small>{chosenPreset === preset.id ? <Check size={17} /> : <MoveRight size={18} />}</span><span className="lab-motion-sketch" aria-hidden="true"><i /><i /><i /><b /></span><span className="lab-preset-tag">{preset.tag}</span><strong>{preset.title}</strong><p>{preset.description}</p><span className="lab-preset-detail">{preset.detail}</span></button>)}</div></section>

          <section className="lab-tempo"><div className="lab-section-heading"><div><span className="lab-eyebrow">{t('02 / 節奏剪輯', '02 / RHYTHM & TIMING')}</span><h2>{t('讓每一幕，落在節拍上。', 'Let each scene land on the beat.')}</h2></div><AudioLines size={25} strokeWidth={1.3} /></div><p>{t('輸入預計使用的配樂速度，將分鏡時長對齊 4 或 8 拍的倍數。這裡只調整秒數，不會加入配樂。', 'Enter your planned music tempo to align scene durations to multiples of 4 or 8 beats. This changes timing only; it does not add a soundtrack.')}</p><div className="lab-tempo-controls"><label className="lab-bpm-label" htmlFor="lab-bpm">{t('配樂速度', 'Tempo')}<span><input id="lab-bpm" type="number" min={40} max={240} step={1} value={bpmInput} onChange={event => setBpmInput(event.target.value)} aria-invalid={!validBpm} disabled={stale || applying} /> BPM</span></label><div className="lab-beat-choice"><span>{t('每組拍數', 'Beats per group')}</span><div>{([4, 8] as const).map(value => <button key={value} className={beats === value ? 'active' : ''} onClick={() => setBeats(value)} disabled={stale || applying} aria-pressed={beats === value}>{value} {t('拍', 'beats')}</button>)}</div></div><label className="lab-grid-toggle"><input type="checkbox" checked={beatGrid} onChange={event => setBeatGrid(event.target.checked)} />{t('顯示節拍格線', 'Show beat grid')}</label></div>{!validBpm && <p className="lab-field-error" role="alert">{t('請輸入 40–240 BPM。', 'Enter a tempo from 40 to 240 BPM.')}</p>}<div className="lab-beat-result"><div><span>{scope === 'film' ? t('整片時長', 'Film duration') : t(`第 ${selectedIndex + 1} 幕時長`, `Scene ${selectedIndex + 1} duration`)}</span><strong>{(scope === 'film' ? duration : selected.duration).toFixed(1)}s<MoveRight size={20} /><em>{beatProposal ? (scope === 'film' ? sumTime(beatProposal) : beatProposal.scenes.find(scene => scene.id === selected.id)!.duration).toFixed(1) : '—'}s</em></strong><small>{beatProposal ? t(`${beatChanges} 幕將調整 · 整片 ${sumTime(beatProposal).toFixed(1)} 秒`, `${beatChanges} scenes will change · ${sumTime(beatProposal).toFixed(1)}s total`) : (validBpm ? t('無法符合 1–20 秒／幕與 120 秒總長限制；請提高 BPM 或改用 4 拍。', 'These groups cannot fit the scene and film limits. Increase BPM or use 4 beats.') : t('輸入有效速度以預覽', 'Enter a valid tempo to preview'))}</small></div><button className="lab-secondary" disabled={!beatProposal || !beatChanges || stale || applying} onClick={stageBeat}><AudioLines size={16} />{t('試用節奏', 'Stage timing')}</button></div><small className="lab-tempo-footnote">{t('以 24 fps 對齊；單幕維持 1–20 秒。套用後，請逐幕確認字幕。', 'Aligned to 24 fps; each scene stays within 1–20 seconds. Review subtitles after changing timing.')}</small></section>
        </div>

        <aside className="lab-directing"><section className="lab-director-note"><AnimatedDirector className="lab-director-avatar" variant="portrait" state="idle" /><div><span className="lab-eyebrow">{t('小映的剪輯筆記', "PIP’S DIRECTOR NOTE")}</span><p>{t('先感受畫面的呼吸，再決定節奏。每個選擇，都由你掌鏡。', 'Feel the frame first, then find the rhythm. Every creative choice stays yours.')}</p></div></section><section className="lab-control-panel"><div className="lab-control-heading"><SlidersHorizontal size={17} /><h2>{t('導演控制台', 'Direction controls')}</h2></div><div className="lab-range"><span>{t('方案與節奏的試用範圍', 'Preset & timing range')}</span><div className="lab-segmented"><button className={scope === 'scene' ? 'active' : ''} onClick={() => setScope('scene')} disabled={applying} aria-pressed={scope === 'scene'}>{t('選取本幕', 'This scene')}</button><button className={scope === 'film' ? 'active' : ''} onClick={() => setScope('film')} disabled={applying} aria-pressed={scope === 'film'}><Layers3 size={13} />{t('整支影片', 'Whole film')}</button></div></div><div className="lab-selected-scene"><span>{t(`第 ${String(selectedIndex + 1).padStart(2, '0')} 幕`, `SCENE ${String(selectedIndex + 1).padStart(2, '0')}`)}<small>{selected.duration.toFixed(1)}s</small></span><h3>{selected.title}</h3><p>{draft.brief.language === 'vi' ? selected.lineVi : selected.lineZh}</p><button onClick={() => openEditor(selected.id)} disabled={applying}><Type size={13} />{t('編輯文案與來源', 'Edit copy & sources')}<ChevronRight size={13} /></button></div><div className="lab-control-label"><span>{t('本幕鏡頭方向', 'Camera direction · this scene')}</span>{!selected.motion && <small>{t('原始運鏡', 'LEGACY MOTION')}</small>}</div><div className="lab-motion-options">{motionOptions.map(({ value, label, Icon }) => <button key={value} className={motion.preset === value ? 'selected' : ''} disabled={stale || applying} onClick={() => updateMotion({ preset: value })} aria-pressed={motion.preset === value}><Icon size={17} /><span>{label}</span>{motion.preset === value && <Check size={13} />}</button>)}</div><div className="lab-intensity"><label htmlFor="lab-intensity">{t('運動幅度', 'Motion intensity')}<strong>{motion.preset === 'still' ? '—' : `${Math.round(motion.intensity * 100)}%`}</strong></label><input id="lab-intensity" type="range" min={0} max={1} step={.05} value={motion.intensity} disabled={motion.preset === 'still' || stale || applying} onChange={event => updateMotion({ intensity: Number(event.target.value) })} /><div><span>{t('細膩', 'Subtle')}</span><span>{t('鮮明', 'Pronounced')}</span></div></div><label className="lab-fade-toggle"><span><strong>{t('本幕淡入淡出', 'Scene fade in / out')}</strong><small>{t('畫面前後柔和轉黑', 'A gentle fade to black at both ends')}</small></span><input type="checkbox" checked={motion.fade} disabled={stale || applying} onChange={event => updateMotion({ fade: event.target.checked })} /><i aria-hidden="true" /></label><p className="lab-safe-note"><ShieldCheck size={14} />{t('此處只改鏡頭與時長。原始素材、字幕與引用來源會完整保留。', 'Only motion and timing change here. Original photos, subtitles and source references stay intact.')}</p></section><section className="lab-draft-card"><span className="lab-eyebrow"><span className={dirty ? 'lab-draft-dot has-changes' : 'lab-draft-dot'} />{dirty ? t('草稿中', 'DRAFT IN PROGRESS') : t('準備試拍', 'READY FOR A NEW TAKE')}</span><h3>{dirty ? t(`${changedCount} 幕有新選擇`, `${changedCount} scenes with a new direction`) : t('你的原版，安全保留。', 'Your original is preserved.')}</h3><p>{dirty ? t('先播放比較，再選擇要帶回作品的範圍。', 'Play the comparison, then choose what to bring back to your film.') : t('試用鏡頭方案，或調整本幕運鏡。所有修改都會先留在這裡。', 'Try a preset or direct this scene. All changes stay here until you apply them.')}</p><div className="lab-duration-change"><span>{t('原版', 'Original')} <strong>{originalDuration.toFixed(1)}s</strong></span><MoveRight size={15} /><span>{t('草稿', 'Draft')} <strong>{duration.toFixed(1)}s</strong></span></div><button className="lab-primary" disabled={!dirty || stale || applying} onClick={() => void applyTake('film')}>{applying ? <LoaderCircle size={17} className="lab-spin" /> : <Check size={17} />}{applying ? t('正在保存並套用', 'Saving & applying') : t('套用全部修改', 'Apply all changes')}</button><button className="lab-secondary" disabled={!selectedChanged || stale || applying} onClick={() => void applyTake('scene')}>{t(`只套用第 ${selectedIndex + 1} 幕`, `Apply scene ${selectedIndex + 1} only`)}<ChevronRight size={15} /></button><button className="lab-discard" disabled={!dirty || applying} onClick={resetDraft}><RotateCcw size={14} />{t('捨棄草稿，回到原版', 'Discard draft & restore original')}</button><small>{t('套用後，可回編輯區製作影片。', 'Return to the editor to export your applied take.')}</small></section></aside>
      </div>

      <section className="lab-readiness"><div className="lab-section-heading"><div><span className="lab-eyebrow">{t('03 / 作品檢查', '03 / READINESS REVIEW')}</span><h2>{t('好作品，也經得起細看。', 'A closer look before the final cut.')}</h2></div><span>{t('根據目前草稿實際檢查', 'CHECKED AGAINST THIS DRAFT')}</span></div><div className="lab-check-grid"><article className={validation.errors.length || unsupportedScenes.length ? 'needs-attention' : 'is-ready'}><span className="lab-check-icon"><ShieldCheck size={22} /></span><span className="lab-check-state">{validation.errors.length || unsupportedScenes.length ? t('需要確認', 'REVIEW NEEDED') : t('基本檢查通過', 'BASIC CHECKS PASSED')}</span><h3>{t('來源與內容', 'Sources & content')}</h3><p>{validation.errors.length ? t(`${validation.errors.length} 個檢查項目需要處理。請先確認來源、價格與字幕。`, `${validation.errors.length} checks need attention. Review sources, prices and subtitles.`) : t(`所有 ${draft.scenes.length} 幕都連結到已核准來源，並通過現有規則檢查。`, `All ${draft.scenes.length} scenes link to approved sources and pass the existing rule checks.`)}</p>{validation.errors.length > 0 && <details><summary>{t('查看檢查項目', 'View issues')}</summary><ul>{validation.errors.map((issue, index) => <li key={index}>{issue}</li>)}</ul></details>}<button onClick={() => openEditor(unsupportedScenes[0]?.id || selected.id)} disabled={applying}>{t('前往檢查來源', 'Review sources in editor')}<ChevronRight size={14} /></button></article><article className={missingPhotos.length ? 'needs-attention' : 'is-ready'}><span className="lab-check-icon"><Image size={22} /></span><span className="lab-check-state">{missingPhotos.length ? t('缺少素材', 'PHOTOS NEEDED') : t('已指定照片', 'PHOTOS ASSIGNED')}</span><h3>{t('畫面準備', 'Photo coverage')}</h3><p>{missingPhotos.length ? t(`${missingPhotos.length} 幕尚未指定可用照片。請補上商品原圖。`, `${missingPhotos.length} scenes need a photo. Assign an original product image.`) : t(`${draft.scenes.length} 幕皆已指定原始圖片。仍請播放預覽確認載入、裁切與圖片使用權。`, `All ${draft.scenes.length} scenes have a photo. Play the preview to check loading, cropping and image rights.`)}</p><button onClick={() => openEditor(missingPhotos[0]?.id || selected.id)} disabled={applying}>{t('檢查照片與裁切', 'Review photos & framing')}<ChevronRight size={14} /></button></article><article className={denseScenes.length ? 'needs-attention' : 'is-ready'}><span className="lab-check-icon"><Type size={22} /></span><span className="lab-check-state">{denseScenes.length ? t('閱讀偏快', 'READING MAY BE FAST') : t('密度在參考範圍', 'WITHIN DENSITY GUIDE')}</span><h3>{t('字幕呼吸', 'Subtitle breathing room')}</h3><p>{denseScenes.length ? t(`${denseScenes.length} 幕超過參考閱讀速度，可延長時長或精簡文案。`, `${denseScenes.length} scenes exceed the reading guide. Allow more time or simplify the copy.`) : t('目前字幕密度未超過參考值，仍建議完整播放並人工確認。', 'Current subtitle density is within the guide. Play the full film and review it yourself.')}</p><small>{t('參考：中文 8 字／秒；越南文 3 詞／秒。非可讀性保證。', 'Guide: 8 Chinese characters/sec; 3 Vietnamese words/sec. A guide, not a readability guarantee.')}</small><button onClick={() => { if (denseScenes[0]) selectScene(denseScenes[0].id); else scrub(0); }}>{denseScenes.length ? t('預覽第一個偏快分鏡', 'Preview the first dense scene') : t('回到開頭播放檢查', 'Review from the beginning')}<ChevronRight size={14} /></button></article></div><p className="lab-review-footnote"><ShieldCheck size={14} />{t('以上為現有資料與規則的檢查結果。請由你最後確認品牌、價格、文案與圖片權利。', 'These checks use your current data and validation rules. Make the final review of brand facts, prices, copy and image rights.')}</p></section>
    </>}

    {editorIntent && <div className="lab-navigation-backdrop"><div className="lab-navigation-dialog" role="dialog" aria-modal="true" aria-labelledby="lab-navigation-title" tabIndex={-1} ref={navigationDialog}><button className="lab-dialog-close" aria-label={t('取消前往編輯區', 'Cancel opening editor')} onClick={() => setEditorIntent('')} disabled={applying}><X size={19} /></button><Sparkles size={26} /><h2 id="lab-navigation-title">{t('把這次選擇，一起帶走？', 'Bring this take with you?')}</h2><p>{t('這裡還有尚未套用的草稿。前往編輯區前，請決定要套用或捨棄。', 'You have unapplied changes. Apply or discard the draft before opening the editor.')}</p><button className="lab-primary" disabled={stale || applying} onClick={() => void applyTake('film', editorIntent)}>{applying ? <LoaderCircle size={16} className="lab-spin" /> : <Check size={16} />}{t('套用全部修改並前往', 'Apply all & open editor')}</button><button className="lab-secondary" disabled={applying} onClick={() => { const id = editorIntent; setEditorIntent(''); resetDraft(); onOpenEditor(id); }}>{t('捨棄草稿並前往', 'Discard draft & open editor')}</button><button className="lab-discard" disabled={applying} onClick={() => setEditorIntent('')}>{t('繼續比較', 'Keep comparing')}</button>{stale && <p className="lab-field-error">{t('原版已更新，請先重新載入；或捨棄草稿後前往編輯區。', 'The original changed. Reload it first, or discard the draft to open the editor.')}</p>}{error && <p className="lab-field-error" role="alert">{t(error.zh, error.en)}</p>}</div></div>}
  </section>;
}
