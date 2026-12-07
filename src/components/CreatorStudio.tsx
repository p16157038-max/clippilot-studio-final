import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, Check, ChevronDown, Clapperboard, Download, ImagePlus, Layers3, LoaderCircle, Pause, Play, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { AssetRole, Project } from '../types';
import { publicAssetUrl } from '../lib/assetUrl';
import { buildCreatorConcepts, chooseCreatorHook, type CreatorConcept, type CreatorObjective, type CreatorPlatform } from '../lib/creator';
import { exportCreatorPack } from '../lib/creatorDelivery';
import { editorDuration, editorPosition, sceneStartTime } from '../lib/editorTransport';
import { useI18n } from '../lib/i18n';
import { AUDIO_RATE, synthesizeSoundtrack, SOUNDTRACK_PROFILES } from '../lib/soundtrack';
import {importedAudioSamples} from '../lib/importedAudio';
import { downloadBlob } from '../lib/video';
import FilmCanvas from './FilmCanvas';
import './CreatorStudio.css';

interface Props {
  project: Project;
  onApply: (next: Project, baseline: Project) => Promise<void>;
  onSetAssetRole: (assetId: string, role: AssetRole | undefined) => void;
  onUpload: () => void;
  onOpenKnowledge: () => void;
  onOpenEditor: () => void;
}
type Soundtrack = NonNullable<Project['style']['soundtrack']>;
type Notice = { zh: string; en: string };
const timecode = (value: number) => `${Math.floor(value / 60).toString().padStart(2, '0')}:${Math.floor(value % 60).toString().padStart(2, '0')}`;
const roleNames: Record<AssetRole, [string, string]> = { hero:['商品全貌','Hero / full product'], detail:['細節','Detail'], context:['使用情境','Context / occasion'], process:['操作過程','Process'], before:['原始前圖','Original before'], after:['原始後圖','Original after'], alternative:['比較對象','Alternative'] };
const storyNames: Record<CreatorConcept['storyboard'][number]['role'], [string, string]> = { hook:['開場','Hook'], problem:['脈絡','Context'], reveal:['揭曉','Reveal'], proof:['依據','Evidence'], process:['步驟','Process'], choice:['選擇','Choice'], cta:['下一步','Next step'] };
const layoutNames: Record<NonNullable<Project['scenes'][number]['design']>['layout'], [string, string]> = { hero:['商品主畫面','Product spotlight'], detail:['局部特寫','Close-up'], split:['圖文分區','Image & text'], poster:['開場字卡','Opening title'], quote:['重點短句','Statement'], steps:['步驟說明','Process step'], comparison:['雙圖對照','Side-by-side'], 'end-card':['品牌收尾','Closing card'] };

/** A production draft is separate from the project until the owner explicitly applies it. */
export default function CreatorStudio({ project, onApply, onSetAssetRole, onUpload, onOpenKnowledge, onOpenEditor }: Props) {
  const { locale, t } = useI18n();
  const [objective, setObjective] = useState<CreatorObjective>(project.creator?.objective || 'awareness');
  const [platform, setPlatform] = useState<CreatorPlatform>(project.creator?.platform || (project.brief.aspect === '1:1' ? 'feed' : 'reels'));
  const [selectedId, setSelectedId] = useState(project.creator?.formatId || 'question-reveal');
  const [leftPanel, setLeftPanel] = useState<'ideas' | 'assets'>('ideas');
  const [readyOnly, setReadyOnly] = useState(false);
  const [hookChoices, setHookChoices] = useState<Record<string, string>>({});
  const [soundChoices, setSoundChoices] = useState<Record<string, Soundtrack>>({});
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [applying, setApplying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState('');
  const [audioError, setAudioError] = useState('');
  const [download, setDownload] = useState<{ blob: Blob; filename: string } | null>(null);
  const exportAbort = useRef<AbortController | null>(null);
  const audio = useRef<{ context: AudioContext; source: AudioBufferSourceNode } | null>(null);
  const audioGeneration = useRef(0);
  const previousProjectId = useRef(project.id);

  const stopAudio = useCallback(() => {
    audioGeneration.current++;
    const active = audio.current; audio.current = null;
    if (active) {
      try { active.source.stop(); } catch { /* A source may have ended naturally. */ }
      active.source.disconnect();
      void active.context.close().catch(() => { /* Closing an already closed context is harmless. */ });
    }
  }, []);
  const generated = useMemo(() => {
    try { return { concepts: buildCreatorConcepts(project, { objective, platform }), error: '' }; }
    catch (cause) { return { concepts: [] as CreatorConcept[], error: cause instanceof Error ? cause.message : 'Unable to prepare creator drafts.' }; }
  }, [project, objective, platform]);
  const concepts = useMemo(() => generated.concepts.map(concept => {
    const hook = hookChoices[concept.id];
    let next = hook && concept.hookOptions.some(option => option.id === hook) ? chooseCreatorHook(concept, hook) : concept;
    const soundtrack = soundChoices[concept.id];
    if (soundtrack) { const value={ ...next.project, style: { ...next.project.style, soundtrack } }; delete value.audioTrack; next={...next,project:value}; }
    return next;
  }), [generated.concepts, hookChoices, soundChoices]);
  const selected = concepts.find(concept => concept.id === selectedId) || concepts[0];
  const draft = selected?.project;
  const duration = draft ? editorDuration(draft.scenes) : 0;
  const position = draft ? editorPosition(draft.scenes, time) : null;
  const currentScene = position && draft ? draft.scenes[position.index] : undefined;
  const currentBeat = position && selected ? selected.storyboard[position.index] : undefined;
  const soundtrack: Soundtrack = draft?.style.soundtrack || 'none';
  const readyCount = concepts.filter(concept => concept.ready).length;
  const visible = readyOnly ? concepts.filter(concept => concept.ready) : concepts;
  const packConcepts = concepts.filter(concept => compareIds.includes(concept.id) && concept.ready);
  const busy = exporting || applying;
  const canPlay = Boolean(currentScene && draft?.assets.some(asset => asset.id === currentScene.assetId));

  useEffect(() => {
    if (previousProjectId.current === project.id) return;
    previousProjectId.current = project.id;
    setObjective(project.creator?.objective || 'awareness');
    setPlatform(project.creator?.platform || (project.brief.aspect === '1:1' ? 'feed' : 'reels'));
    setSelectedId(project.creator?.formatId || 'question-reveal');
    setHookChoices({}); setSoundChoices({}); setCompareIds([]); setNotice(null); setError('');
  }, [project.id, project.creator?.objective, project.creator?.platform, project.creator?.formatId, project.brief.aspect]);
  useEffect(() => { setTime(0); setPlaying(false); setAudioError(''); stopAudio(); }, [draft, stopAudio]);
  useEffect(() => { setDownload(null); exportAbort.current?.abort(); }, [project, objective, platform, hookChoices, soundChoices, compareIds]);
  useEffect(() => {
    const available = new Set(concepts.filter(concept => concept.ready).map(concept => concept.id));
    setCompareIds(current => current.every(id => available.has(id)) ? current : current.filter(id => available.has(id)));
  }, [concepts]);
  useEffect(() => {
    if (!playing || !duration) return;
    const start = performance.now(), offset = time;
    let frame = 0;
    const update = () => {
      const next = offset + (performance.now() - start) / 1000;
      if (next >= duration) { setTime(duration); setPlaying(false); stopAudio(); return; }
      setTime(next); frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
    // The running clock owns time until a deliberate seek pauses it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, duration, stopAudio]);
  useEffect(() => {
    const hidden = () => { if (document.hidden) { setPlaying(false); stopAudio(); } };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); stopAudio(); exportAbort.current?.abort(); };
  }, [stopAudio]);

  function seek(next: number) { setPlaying(false); stopAudio(); if (draft) setTime(editorPosition(draft.scenes, next).time); }
  async function togglePreview() {
    if (playing) { setPlaying(false); stopAudio(); return; }
    if (!draft || !canPlay || document.hidden) return;
    stopAudio(); setAudioError('');
    const generation = audioGeneration.current;
    const offset = time >= duration - 1 / 24 ? 0 : time;
    setTime(offset);
    if (draft.audioTrack || soundtrack !== 'none') {
      try {
        if (typeof AudioContext === 'undefined') throw new Error(t('此瀏覽器無法試聽配樂；畫面仍可預覽。', 'This browser cannot preview the soundtrack. The picture can still play.'));
        const context = new AudioContext();
        const source = context.createBufferSource();
        audio.current = { context, source };
        await context.resume();
        if (generation !== audioGeneration.current) { void context.close().catch(() => {}); return; }
        const samples = draft.audioTrack ? await importedAudioSamples(draft) : synthesizeSoundtrack(draft);
        if (generation !== audioGeneration.current) { void context.close().catch(() => {}); return; }
        const buffer = context.createBuffer(1, samples.length, AUDIO_RATE);
        buffer.getChannelData(0).set(samples);
        source.buffer = buffer; source.connect(context.destination); source.start(0, offset);
      } catch (cause) { if (generation !== audioGeneration.current) return; stopAudio(); setAudioError(cause instanceof Error ? cause.message : t('配樂試聽失敗。', 'The soundtrack preview could not start.')); }
    }
    setPlaying(true);
  }
  function toggleCompare(id: string) {
    setCompareIds(current => current.includes(id) ? current.filter(value => value !== id) : current.length < 3 ? [...current, id] : current);
    setDownload(null);
  }
  async function applyConcept() {
    if (!selected?.ready || busy) return;
    setPlaying(false); stopAudio(); setApplying(true); setError(''); setNotice(null);
    try { await onApply(structuredClone(selected.project), project); setNotice({ zh: '已套用這個創作提案，原稿已先備份。', en: 'The concept is applied with the previous project backed up first.' }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t('提案尚未套用，原稿保留。', 'The concept was not applied. Your original project is preserved.')); }
    finally { setApplying(false); }
  }
  async function exportPack() {
    if (packConcepts.length < 2 || busy) return;
    setPlaying(false); stopAudio(); setExporting(true); setProgress(0); setProgressLabel(''); setError(''); setNotice(null); setDownload(null);
    const controller = new AbortController(); exportAbort.current = controller;
    try {
      const blob = await exportCreatorPack(packConcepts, (percent, label) => { setProgress(percent); setProgressLabel(label || ''); }, controller.signal, locale);
      if (controller.signal.aborted) return;
      const brand = project.brand.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 50) || 'ClipPilot';
      const filename = `${brand}-creator-campaign.zip`;
      setDownload({ blob, filename }); downloadBlob(blob, filename);
      setNotice({ zh: '創作比較套件已完成。每個提案包含實際影片及可回編的資料，原專案未被替換。', en: 'Your campaign pack is ready. Each concept includes the actual film and editable project data. The original project was not replaced.' });
    } catch (cause) {
      if (controller.signal.aborted || cause instanceof DOMException && cause.name === 'AbortError') setNotice({ zh: '已取消輸出；原專案與提案保留。', en: 'Export cancelled. Your project and concepts are preserved.' });
      else setError(cause instanceof Error ? cause.message : t('套件輸出失敗，請保留目前專案後重試。', 'The campaign pack could not be exported. Preserve your project and try again.'));
    } finally { if (exportAbort.current === controller) exportAbort.current = null; setExporting(false); }
  }

  return <section className="creator-workspace" aria-label={t('內容創作工作室', 'Creator studio')}>
    <header className="cs-header"><div><span className="cs-eyebrow"><Clapperboard size={15}/>{t('從商品資料，到值得製作的故事', 'FROM PRODUCT FACTS TO STORIES WORTH MAKING')}</span><h1>{t('這次，讓哪個故事先被看見？', 'Which story deserves the first frame?')}</h1><p>{t('先選內容目的，再比較開場、場景用途與成片。每個提案都能回到你提供的照片及已核准資料。', 'Choose the purpose, then compare hooks, shot intent and the resulting film. Each concept stays connected to your photos and approved facts.')}</p></div><button type="button" className="cs-button cs-button-quiet" disabled={busy} onClick={onOpenEditor}><SlidersHorizontal size={16}/>{t('回到分鏡剪輯', 'Open scene editor')}</button></header>
    <div className="cs-provenance"><ShieldCheck size={16}/><span>{project.brand} · {project.product}</span><span>{t('本機規則規劃，不消耗模型額度', 'Local planning · no model quota used')}</span><span>{t('提案尚未取代原專案', 'Drafts are separate from your project')}</span></div>
    {(error || generated.error) && <div className="cs-alert cs-error" role="alert">{error || generated.error}</div>}
    {notice && <div className="cs-alert cs-notice" role="status">{t(notice.zh, notice.en)}</div>}
    <div className="cs-workbench">
      <aside className="cs-discovery">
        <div className="cs-brief-controls"><label>{t('內容目的', 'Content objective')}<span className="cs-select"><select value={objective} disabled={busy} onChange={event => setObjective(event.target.value as CreatorObjective)}><option value="awareness">{t('讓人記住', 'Build awareness')}</option><option value="consideration">{t('幫助理解與比較', 'Help people consider')}</option><option value="action">{t('引導查看商品', 'Prompt a next step')}</option></select><ChevronDown size={14}/></span></label><label>{t('發表形式', 'Publishing format')}<span className="cs-select"><select value={platform} disabled={busy} onChange={event => setPlatform(event.target.value as CreatorPlatform)}><option value="reels">Reels · 9:16</option><option value="shorts">Shorts · 9:16</option><option value="feed">{t('貼文影片 · 1:1', 'Feed film · 1:1')}</option></select><ChevronDown size={14}/></span></label></div>
        <div className="cs-discovery-tabs" role="tablist" aria-label={t('創作資料', 'Creative inputs')}><button role="tab" aria-selected={leftPanel === 'ideas'} onClick={() => setLeftPanel('ideas')}>{t('故事提案', 'Concepts')}<span>{concepts.length}</span></button><button role="tab" aria-selected={leftPanel === 'assets'} onClick={() => setLeftPanel('assets')}>{t('照片與用途', 'Photos & roles')}<span>{project.assets.length}</span></button></div>
        {leftPanel === 'ideas' ? <div className="cs-idea-panel"><div className="cs-filter"><span>{t(`${readyCount} 個可製作`, `${readyCount} ready to make`)}</span><label><input type="checkbox" checked={readyOnly} disabled={busy} onChange={event => setReadyOnly(event.target.checked)}/>{t('只看可製作', 'Ready only')}</label></div><div className="cs-concept-list">
          {visible.map(concept => <article key={concept.id} className={`cs-concept ${selected?.id === concept.id ? 'cs-concept-active' : ''}`}><button type="button" className="cs-concept-open" aria-pressed={selected?.id === concept.id} disabled={busy} onClick={() => setSelectedId(concept.id)}><span className={`cs-concept-thumb cs-thumb-${concept.project.brief.aspect.replace(':', '-')}`}>{concept.project.scenes[0] && concept.project.assets.some(asset => asset.id === concept.project.scenes[0].assetId) ? <FilmCanvas project={concept.project} scene={concept.project.scenes[0]} time={Math.min(.7, concept.project.scenes[0].duration * .6)}/> : <ImagePlus size={23}/>}</span><span className="cs-concept-copy"><strong>{t(concept.titleZh, concept.titleEn)}</strong><span className="cs-story-pattern">{concept.storyboard.map(beat => t(...storyNames[beat.role])).join(' · ')}</span><span className={`cs-concept-state ${concept.ready ? 'cs-ready' : ''}`}>{concept.ready ? <Check size={12}/> : <ImagePlus size={12}/>} {concept.ready ? t('可預覽與輸出', 'Ready to preview & export') : t(`還缺 ${concept.missing.length} 項`, `${concept.missing.length} inputs needed`)}</span></span></button><label className="cs-add-compare"><input type="checkbox" checked={compareIds.includes(concept.id)} disabled={busy || !concept.ready || compareIds.length >= 3 && !compareIds.includes(concept.id)} onChange={() => toggleCompare(concept.id)}/>{t('加入成片比較', 'Add to film comparison')}</label></article>)}
          {!visible.length && <div className="cs-empty"><ImagePlus size={28}/><h3>{t('先補齊這個故事需要的資料。', 'Give the story the inputs it needs.')}</h3><p>{t('顯示全部提案，查看缺少的照片或核准事實。', 'Show all concepts to see which photos or approved facts are missing.')}</p><button type="button" className="cs-button" onClick={() => setReadyOnly(false)}>{t('顯示全部提案', 'Show all concepts')}</button></div>}
        </div></div> : <div className="cs-assets-panel"><p className="cs-panel-intro">{t('由你標記照片用途，讓故事使用正確的素材。這不是自動辨識照片內容。', 'Tag each photo’s purpose so the story uses the right material. These are your labels, not automatic image recognition.')}</p><button type="button" className="cs-button cs-upload" disabled={busy} onClick={onUpload}><ImagePlus size={16}/>{t('加入自己的照片', 'Add your photos')}</button><div className="cs-asset-list">{project.assets.map(asset => <article className="cs-asset" key={asset.id}><img src={publicAssetUrl(asset.src)} alt={asset.name} loading="lazy"/><div><strong title={asset.name}>{asset.name}</strong><label><span className="cs-sr-only">{t(`「${asset.name}」的照片用途`, `Photo role for ${asset.name}`)}</span><span className="cs-select"><select value={asset.role || ''} disabled={busy} onChange={event => onSetAssetRole(asset.id, event.target.value ? event.target.value as AssetRole : undefined)}><option value="">{t('尚未指定用途', 'Role not assigned')}</option>{(Object.keys(roleNames) as AssetRole[]).map(role => <option key={role} value={role}>{t(...roleNames[role])}</option>)}</select><ChevronDown size={13}/></span></label><small>{asset.origin}</small></div></article>)}</div>{!project.assets.length && <p className="cs-panel-intro">{t('加入原始照片後，即可產生實際預覽。', 'Add original photos to see the actual preview.')}</p>}<button type="button" className="cs-text-button" disabled={busy} onClick={onOpenKnowledge}><ShieldCheck size={14}/>{t('補充／核准商品事實', 'Add / approve product facts')}</button></div>}
      </aside>
      <div className="cs-stage">
        {selected && draft ? <><div className="cs-stage-heading"><div><span className="cs-section-label">{t('獨立創作提案', 'INDEPENDENT CONCEPT')}</span><h2>{t(selected.titleZh, selected.titleEn)}</h2></div><span className="cs-aspect">{draft.brief.aspect} · {duration.toFixed(1)}s</span></div><p className="cs-concept-summary">{t(selected.summaryZh, selected.summaryEn)}</p><div className="cs-preview"><div className={`cs-preview-film cs-preview-${draft.brief.aspect.replace(':', '-')}`}>{currentScene ? <FilmCanvas project={draft} scene={currentScene} time={position?.time || 0}/> : <div className="cs-empty">{t('先選擇一個故事。', 'Select a story to begin.')}</div>}</div><span className="cs-current-role">{currentBeat ? t(...storyNames[currentBeat.role]) : ''} · {position ? position.index + 1 : 0}/{draft.scenes.length}</span></div><div className="cs-transport"><button type="button" aria-label={t('回到提案開頭', 'Go to concept start')} disabled={busy} onClick={() => seek(0)}><RotateCcw size={16}/></button><button type="button" className="cs-play" aria-label={playing ? t('暫停提案預覽', 'Pause concept preview') : t('播放提案預覽', 'Play concept preview')} disabled={!canPlay || busy} onClick={() => void togglePreview()}>{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><span>{timecode(position?.time || 0)} / {timecode(duration)}</span><input aria-label={t('提案播放位置', 'Concept playhead')} type="range" min="0" max={duration || 1} step={1 / 24} value={Math.min(time, duration)} disabled={!duration || busy} onChange={event => seek(Number(event.target.value))}/>{!draft.audioTrack && soundtrack === 'none' ? <VolumeX size={15}/> : <Volume2 size={15}/>}</div>{audioError && <p className="cs-audio-error" role="status">{audioError}</p>}
          <div className="cs-hook-controls"><div className="cs-control-heading"><Sparkles size={15}/><h3>{t('先改開場，不必重做整支片。', 'Change the opening without rebuilding the film.')}</h3></div><div className="cs-hooks" role="radiogroup" aria-label={t('選擇開場文案', 'Choose an opening hook')}>{selected.hookOptions.map((hook, index) => <label key={hook.id} className={draft.creator?.hookId === hook.id ? 'cs-hook-selected' : ''}><input type="radio" name="creator-hook" value={hook.id} checked={draft.creator?.hookId === hook.id} disabled={busy} onChange={() => setHookChoices(current => ({ ...current, [selected.id]: hook.id }))}/><span><small>{t(`開場 ${index + 1}`, `Hook ${index + 1}`)}</small>{t(hook.zh, hook.en)}</span>{draft.creator?.hookId === hook.id && <Check size={14}/>}</label>)}</div><p className="cs-caption-note">{t('上方英文是介面對照；成片保留繁中／越文字幕設定。開場選擇只改動這份提案。', 'English above is an interface translation. The film keeps its Chinese / Vietnamese caption setting. Hook choices only change this draft.')}</p></div>
          <div className="cs-sound"><div><span className="cs-section-label"><AudioLines size={14}/>{t('原創配樂', 'ORIGINAL SOUNDTRACK')}</span><p>{t('可試聽，也會隨支援的 MP4 輸出；不包含人聲。', 'Preview it here and include it in supported MP4 exports. No voiceover.')}</p></div><div className="cs-sound-options" role="radiogroup" aria-label={t('提案配樂', 'Concept soundtrack')}>{SOUNDTRACK_PROFILES.map(profile => {const mode=profile.id;return <label key={mode} className={soundtrack === mode ? 'cs-sound-selected' : ''}><input type="radio" name="creator-soundtrack" checked={!draft.audioTrack && soundtrack === mode} disabled={busy} onChange={() => setSoundChoices(current => ({ ...current, [selected.id]: mode }))}/>{t(profile.labelZh,profile.labelEn)}</label>})}</div></div>
        </> : <div className="cs-empty"><Clapperboard size={34}/><h2>{t('先確認專案的基本資料。', 'Start with the project essentials.')}</h2><p>{t('補齊商品、核准事實與照片後，回來比較創作提案。', 'Add the product, approved facts and photos, then return to compare concepts.')}</p><button type="button" className="cs-button" onClick={onOpenKnowledge}>{t('開啟品牌資料', 'Open brand knowledge')}</button></div>}
      </div>
      <aside className="cs-shot-plan"><div className="cs-shot-heading"><span className="cs-section-label"><Clapperboard size={14}/>{t('這一幕，為什麼存在', 'WHY EACH SHOT EXISTS')}</span><h2>{t('故事與拍攝清單', 'Story & shot plan')}</h2><p>{t('點選分鏡跳到對應畫面，查看內容目的、拍攝方式及引用。', 'Select a shot to view its purpose, what to capture and its sources.')}</p></div>
        {selected && !selected.ready && <div className="cs-missing"><strong>{t('這個提案還不能直接輸出', 'This concept needs more inputs')}</strong><ul>{selected.missing.map((missing, index) => <li key={`${missing.role}-${index}`}>{t(missing.messageZh, missing.messageEn)}</li>)}</ul><div><button type="button" disabled={busy} onClick={() => setLeftPanel('assets')}>{t('標記／加入照片', 'Tag / add photos')}</button><button type="button" disabled={busy} onClick={onOpenKnowledge}>{t('補齊核准資料', 'Review approved facts')}</button></div></div>}
        <div className="cs-shot-list">{selected?.storyboard.map((beat, index) => { const shot = draft?.scenes[index]; const active = position?.index === index; return shot ? <article key={shot.id} className={`cs-shot ${active ? 'cs-shot-active' : ''}`}><button type="button" className="cs-shot-select" disabled={busy} aria-pressed={active} onClick={() => seek(sceneStartTime(draft!.scenes, shot.id))}><span>{t(...storyNames[beat.role])}</span><strong>{shot.lineZh}</strong><small>{shot.duration.toFixed(2)}s · {shot.design ? t(...layoutNames[shot.design.layout]) : t('原始編排', 'Classic layout')}</small></button>{active && <div className="cs-shot-details"><p>{t(beat.intentZh, beat.intentEn)}</p><span className="cs-detail-label">{t('需要拍什麼', 'WHAT TO CAPTURE')}</span><p>{t(beat.shootZh, beat.shootEn)}</p><span className="cs-detail-label">{t('這一幕的來源', 'SHOT SOURCES')}</span><div className="cs-source-chips">{shot.sourceIds.map(id => { const source = project.facts.find(row => row.id === id); const wiki = project.wiki.find(row => row.id === id); return <button type="button" key={id} disabled={busy} onClick={onOpenKnowledge} title={source?.value || wiki?.content || id}>{id} · {source?.label || wiki?.title || t('來源', 'Source')}</button>; })}</div></div>}</article> : null; })}</div><p className="cs-shot-boundary">{t('照片裁切與動畫不代表新拍攝或 AI 生成影片。比較與過程格式需要你提供真實的原圖及說明。', 'Crops and animation are not new footage or generated video. Comparison and process formats require your original photos and supporting information.')}</p>
      </aside>
    </div>
    <footer className="cs-delivery"><div className="cs-comparison"><span className="cs-section-label"><Layers3 size={15}/>{t('把不同的想法，變成可比較的成片', 'TURN DIFFERENT IDEAS INTO COMPARABLE FILMS')}</span><div className="cs-comparison-heading"><h2>{t('創作比較套件', 'Campaign comparison pack')}</h2><span>{packConcepts.length} / 3</span></div><div className="cs-comparison-chips">{packConcepts.map(concept => <button type="button" key={concept.id} disabled={busy} onClick={() => toggleCompare(concept.id)}>{t(concept.titleZh, concept.titleEn)}<X size={13}/><span className="cs-sr-only">{t('從比較移除', 'Remove from comparison')}</span></button>)}</div><p>{t('從左側選 2–3 個可製作提案，輸出各自的 MP4、字幕、專案、檔案紀錄、拍攝清單及貼文文案。', 'Select 2–3 ready concepts on the left. Export each film, subtitles, project, file manifest, shot plan and posting copy.')}</p></div><div className="cs-delivery-actions"><button type="button" className="cs-button cs-button-dark" disabled={!selected?.ready || busy} onClick={() => void applyConcept()}>{applying ? <LoaderCircle size={17} className="spin"/> : <Check size={17}/>} {t('採用此提案並繼續剪輯', 'Apply this concept & edit')}</button><button type="button" className="cs-button cs-button-gold" disabled={packConcepts.length < 2 || busy} onClick={() => void exportPack()}>{exporting ? <LoaderCircle size={17} className="spin"/> : <Download size={17}/>} {t('輸出比較套件 ZIP', 'Export comparison ZIP')}</button>{download && <button type="button" className="cs-text-button" onClick={() => downloadBlob(download.blob, download.filename)}><Download size={14}/>{t('再次下載這份套件', 'Download this pack again')}</button>}<small>{t('採用前先備份；輸出套件不會替換目前作品。', 'Applying creates a backup. Exporting a pack preserves your current project.')}</small></div>{exporting && <div className="cs-export-progress" role="status"><div><span>{progressLabel || t('正在製作實際影片', 'Rendering the actual films')}</span><strong>{Math.round(progress)}%</strong></div><progress max="100" value={progress}/><button type="button" className="cs-text-button" onClick={() => exportAbort.current?.abort()}><X size={14}/>{t('取消輸出', 'Cancel export')}</button></div>}</footer>
  </section>;
}
