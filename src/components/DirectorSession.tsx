import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Camera, Check, CheckCheck, Clapperboard, Clock3, Focus, Layers3, LoaderCircle, Pause, PencilLine, Play, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Project, Scene } from '../types';
import { sceneSubtitleLines } from '../lib/captions';
import { useI18n } from '../lib/i18n';
import { analyzeProject, applyProposal, type DirectorProposal } from '../lib/directorReview';
import { emitDirectorAction } from '../lib/avatar-events';
import type { AvatarActionClip } from '../lib/avatar-performance';
import AnimatedDirector from './AnimatedDirector';
import DirectorVoiceButton from './DirectorVoiceButton';
import FilmCanvas from './FilmCanvas';
import './DirectorSession.css';

interface Props { project: Project; active?: boolean; onApply: (next: Project) => void | Promise<void>; onOpenEditor?: (sceneId: string) => void; onOpenLab?: () => void; onCharacterStudio?: () => void }
type Phase = 'review' | 'shape' | 'screen';
const clone = <T,>(value: T): T => structuredClone(value);
const seconds = (scene: Scene) => Math.max(1, Math.round(scene.duration * 24)) / 24;
const total = (project: Project) => project.scenes.reduce((sum, scene) => sum + seconds(scene), 0);
const startAt = (project: Project, id: string) => project.scenes.slice(0, Math.max(0, project.scenes.findIndex(scene => scene.id === id))).reduce((sum, scene) => sum + seconds(scene), 0);
const atTime = (project: Project, time: number) => { let end = 0; return project.scenes.find(scene => { end += seconds(scene); return time < end; }) || project.scenes.at(-1); };
const code = (time: number) => `${String(Math.floor(Math.max(0, time) / 60)).padStart(2, '0')}:${Math.max(0, time % 60).toFixed(1).padStart(4, '0')}`;

/** A review is derived from the current project; creative edits stay in a separate take. */
export default function DirectorSession({ project, active = true, onApply, onOpenEditor, onOpenLab, onCharacterStudio }: Props) {
  const { locale, t } = useI18n();
  const [base, setBase] = useState(() => clone(project));
  const [phase, setPhase] = useState<Phase>('review');
  const [findingId, setFindingId] = useState('');
  const [proposalId, setProposalId] = useState('');
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [applying, setApplying] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const raf = useRef(0);
  const confirmationFrame = useRef(0);
  const pendingApproval = useRef('');
  const activeRef = useRef(active); activeRef.current = active;
  const stageElement = useRef<HTMLDivElement>(null);
  const directorColumn = useRef<HTMLElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const incomingSignature = useMemo(() => JSON.stringify(project), [project]);
  const baseSignature = useMemo(() => JSON.stringify(base), [base]);
  const review = useMemo(() => analyzeProject(base, locale), [base, locale]);
  const options = useMemo(() => [...review.lenses, ...review.findings.flatMap(finding => finding.proposal ? [finding.proposal] : [])], [review]);
  const proposal = options.find(item => item.id === proposalId);
  const finding = review.findings.find(item => item.id === findingId) || review.findings[0];
  const result = useMemo(() => {
    if (!proposal) return { project: base, error: '' };
    try { return { project: applyProposal(base, proposal, locale), error: '' }; }
    catch (cause) { return { project: base, error: cause instanceof Error ? cause.message : t('無法準備此方案，請重新檢查。', 'This direction could not be prepared. Review the project again.') }; }
  }, [base, proposal, locale, t]);
  const candidate = result.project;
  const candidateSignature = useMemo(() => JSON.stringify(candidate), [candidate]);
  const changed = !!proposal && candidateSignature !== baseSignature;
  const stale = incomingSignature !== baseSignature;
  const baseDuration = total(base), candidateDuration = total(candidate);
  const beforeTime = progress * baseDuration, afterTime = progress * candidateDuration;
  const beforeScene = atTime(base, beforeTime), afterScene = atTime(candidate, afterTime);
  const focusedScene = base.scenes.find(scene => scene.id === finding?.sceneId) || base.scenes[0];
  const approvedSources = [...base.facts, ...base.wiki].filter(source => source.approved).length;
  const sources = [...base.facts.map(source => ({ id: source.id, label: source.label, value: source.value })), ...base.wiki.map(source => ({ id: source.id, label: source.title, value: source.content }))];
  const focusedAsset = base.assets.find(asset => asset.id === focusedScene?.assetId);
  const note = phase === 'review'
    ? finding ? `${finding.title}${locale === 'en' ? '. ' : '。'}${finding.reason}` : t('你的作品已能進入創作比較。接下來，選擇觀眾應該先感受到什麼。', 'Your film is ready for a creative comparison. Next, choose what the viewer should encounter first.')
    : phase === 'shape'
      ? t(`「${base.product}」不只有一種開場。先決定觀眾是要感受細節、快速選擇，還是先認識品牌；我會用你現有的場景做比較。`, `There is more than one way to introduce ${base.product}. Lead with a feeling, help the viewer choose, or reveal the brand. We will compare using your existing scenes.`)
      : proposal ? `${proposal.title}${locale === 'en' ? '. ' : '。'}${proposal.description}` : t('先選擇一個創作方向，才有值得比較的新版本。', 'Choose a creative direction first, so there is a new take worth comparing.');

  useEffect(() => {
    if (!proposalId && !applying && incomingSignature !== baseSignature) {
      setBase(clone(project)); setProgress(0); setPlaying(false); setFindingId('');
    }
  }, [project, incomingSignature, baseSignature, proposalId, applying]);
  useEffect(() => { if (!active || phase !== 'screen' || stale) setPlaying(false); }, [active, phase, stale]);
  useEffect(() => {
    // Saving replaces the tall screening layout with the shorter review.
    // Restore the visible actor after that DOM change, then let visibility observers settle.
    if (!message || phase !== 'review' || !pendingApproval.current) return;
    const label = pendingApproval.current; pendingApproval.current = '';
    if (!active) return;
    confirmationFrame.current = requestAnimationFrame(() => {
      if (!activeRef.current || !stageElement.current) return;
      directorColumn.current?.scrollTo({ top: 0, behavior: 'instant' });
      stageElement.current.scrollIntoView({ block: 'start', behavior: 'instant' });
      reviewHeading.current?.focus({ preventScroll: true });
      confirmationFrame.current = requestAnimationFrame(() => {
        confirmationFrame.current = requestAnimationFrame(() => {
          if (activeRef.current) emitDirectorAction({ clip: 'approve', source: 'director-room', target: 'director-room', label });
        });
      });
    });
    return () => cancelAnimationFrame(confirmationFrame.current);
  }, [message, phase, active]);
  useEffect(() => {
    if (!active || !playing || !candidateDuration) return;
    let previous = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(.15, (now - previous) / 1000); previous = now;
      setProgress(current => { const next = current + delta / candidateDuration; if (next >= 1) { setPlaying(false); return 1; } return next; });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [active, playing, candidateDuration]);

  function perform(clip: AvatarActionClip, label: string) {
    if (active) emitDirectorAction({ clip, source: 'director-room', target: 'director-room', label });
  }
  function choosePhase(next: Phase) {
    setPhase(next); setPlaying(false);
    perform(next === 'shape' ? 'inspect' : next === 'screen' && proposal ? 'present' : 'look-right', next === 'shape' ? t('整理敘事方向', 'Consider the story direction') : next === 'screen' ? t('準備比較作品', 'Prepare to compare the film') : t('回看作品觀察', 'Return to the film observations'));
  }
  function chooseFinding(id: string) {
    setFindingId(id); setPlaying(false);
    const observation = review.findings.find(item => item.id === id);
    perform('point-right', observation?.title || t('查看分鏡依據', 'Review scene evidence'));
  }
  function toggleScreening() {
    if (progress >= 1) setProgress(0);
    if (!playing) perform('clap', t('開始兩版試映', 'Start the two-take screening'));
    setPlaying(!playing);
  }
  function stage(next: DirectorProposal) {
    if (stale || applying) return;
    setProposalId(next.id); setProgress(.06); setPlaying(false); setMessage(''); setError(''); setPhase('screen');
    perform('present', next.title);
  }
  function reset(announce = true) { setProposalId(''); setProgress(0); setPlaying(false); setError(''); setMessage(''); if (announce) perform('look-left', t('回到原始版本', 'Return to the original take')); }
  function rebase() { setBase(clone(project)); setFindingId(''); reset(false); setPhase('review'); perform('inspect', t('讀取最新作品', 'Read the latest project')); }
  async function accept() {
    if (!changed || stale || applying || result.error) return;
    const next = clone(candidate);
    setApplying(true); setPlaying(false); setError('');
    perform('inspect', t('正在保存你的選擇', 'Saving your creative choice'));
    try {
      await onApply(next);
      setBase(next); setProposalId(''); setProgress(0); setPhase('review');
      setMessage(t('這個方向已成為你的作品。原版已由工作室備份，可從版本記錄找回。', 'This direction is now your film. The studio backed up the original; you can restore it from Versions.'));
      pendingApproval.current = activeRef.current ? t('創作方向已保存', 'Creative direction saved') : '';
    } catch (cause) { setError(cause instanceof Error ? cause.message : t('套用未完成，草稿仍保留。', 'The direction was not applied. Your draft is preserved.')); perform('caution', t('套用未完成，請先確認', 'The direction needs attention before applying')); }
    finally { setApplying(false); }
  }
  function seekScene(which: Project, sceneId: string) { perform(which === base ? 'point-left' : 'point-right', which.scenes.find(item => item.id === sceneId)?.title || t('查看分鏡', 'Review the scene')); setProgress(Math.min(1, startAt(which, sceneId) / Math.max(total(which), 1))); setPlaying(false); if (proposal) setPhase('screen'); else { const observation = review.findings.find(item => item.sceneId === sceneId); if (observation) setFindingId(observation.id); setPhase('review'); } }
  const phases: { id: Phase; zh: string; en: string }[] = [{ id: 'review', zh: '看懂作品', en: 'Read the film' }, { id: 'shape', zh: '選擇意圖', en: 'Choose an intent' }, { id: 'screen', zh: '試映與取捨', en: 'Screen the take' }];

  function storyLane(which: Project, label: string, isAfter: boolean) {
    const current = isAfter ? afterScene : beforeScene;
    return <div className={`ds-story-lane ${isAfter ? 'is-after' : ''}`}><div className="ds-lane-name"><span>{label}</span><small>{total(which).toFixed(1)}s</small></div><div className="ds-story-track">{which.scenes.map((scene, index) => {
      const asset = which.assets.find(item => item.id === scene.assetId);
      const oldIndex = base.scenes.findIndex(item => item.id === scene.id);
      return <button key={scene.id} type="button" className={`ds-story-scene ${current?.id === scene.id ? 'is-current' : ''} ${isAfter && oldIndex !== index ? 'is-moved' : ''}`} style={{ '--scene-weight': seconds(scene) } as CSSProperties} onClick={() => seekScene(which, scene.id)} aria-label={t(`查看第 ${index + 1} 幕：${scene.title}`, `View scene ${index + 1}: ${scene.title}`)}><span className="ds-scene-photo">{asset?.src ? <img src={publicAssetUrl(asset.src)} alt="" /> : <Focus size={20} />}<b>{String(index + 1).padStart(2, '0')}</b>{isAfter && oldIndex !== index && <i>{t('移位', 'Moved')}</i>}</span><span className="ds-scene-caption"><strong>{scene.title}</strong><small>{seconds(scene).toFixed(1)}s</small></span></button>;
    })}</div></div>;
  }

  if (!base.scenes.length) return <section className="director-session ds-empty"><Clapperboard size={36} /><h1>{t('先給故事一個起點。', 'Give the story a starting point.')}</h1><p>{t('請先在分鏡區建立至少一幕，再和小映展開導演會議。', 'Create at least one scene in the editor, then begin your director session with PIP.')}</p></section>;

  return <section className="director-session" data-director-phase={phase} data-selected-proposal={proposalId || undefined} aria-label={t('導演會議室', 'Director’s Room')}>
    <header className="ds-header"><div><span className="ds-eyebrow"><Clapperboard size={16} />{t('導演會議室', 'THE DIRECTOR’S ROOM')}</span><h1>{t('讓創作，', 'Make a choice. ')}<em>{t('有自己的判斷。', 'Give it meaning.')}</em></h1><p>{t('小映陪你看懂每一幕，再一起決定：這個故事，值得怎麼說。', 'Read every scene with PIP. Then decide how this story deserves to be told.')}</p></div><div className="ds-project-mark"><span>{base.brand}</span><strong>{base.product}</strong><small>{base.scenes.length} {t('幕', 'scenes')} · {baseDuration.toFixed(1)}s · {base.brief.aspect}</small></div></header>
    <nav className="ds-steps" aria-label={t('導演會議步驟', 'Director session steps')}>{phases.map((item, index) => <button type="button" key={item.id} className={phase === item.id ? 'is-current' : ''} aria-current={phase === item.id ? 'step' : undefined} onClick={() => choosePhase(item.id)}><span>{index + 1}</span>{t(item.zh, item.en)}{item.id === 'screen' && changed && <i>{t('新版本', 'New take')}</i>}</button>)}</nav>
    {stale && <div className="ds-alert" role="status"><ShieldCheck size={19} /><p>{t('作品已在別處更新。這裡保留你的草稿；重新讀取最新作品後再做決定。', 'The project changed elsewhere. Your draft stays here; reload the current project before applying a direction.')}</p><button type="button" onClick={rebase} disabled={applying}>{t('重新讀取', 'Reload review')}</button></div>}
    {message && <div className="ds-success" role="status"><CheckCheck size={20} /><p>{message}</p></div>}
    {(error || result.error) && <div className="ds-alert" role="alert"><p>{error || result.error}</p></div>}
    <div ref={stageElement} className={`ds-session-stage phase-${phase}`}>
      <aside ref={directorColumn} className="ds-director">
        <div className="ds-portrait-stage"><div className="ds-portrait-light" /><span className="ds-portrait-caption">小映 · PIP <i>CREATIVE DIRECTOR</i></span><AnimatedDirector variant="stage" active={active} scope="director-room" intent={!active ? 'idle' : error || result.error ? 'error' : applying ? 'thinking' : speaking ? 'explaining' : phase === 'shape' ? 'thinking' : 'attentive'} state={speaking ? 'speaking' : applying ? 'thinking' : 'idle'} className="ds-pip" /></div>
        {onCharacterStudio && <button type="button" className="ds-meet-director" onClick={onCharacterStudio}><Camera size={15} />{t('認識小映 · 角色工作室', 'Meet PIP · Character studio')}</button>}<div className="ds-director-voice"><span className="ds-overline">{phase === 'review' ? t('我在作品裡看見', 'WHAT I SEE IN YOUR FILM') : phase === 'shape' ? t('先決定觀眾的第一印象', 'CHOOSE THE FIRST IMPRESSION') : t('現在，看見取捨', 'NOW, SEE THE TRADE-OFF')}<span className="ds-voice-line" /></span><p key={`${phase}-${finding?.id}-${proposal?.id}`}>{note}</p>{active && <DirectorVoiceButton text={note} onSpeakingChange={setSpeaking} />}</div>
        <div className="ds-method"><ShieldCheck size={16} /><span>{t('讀取字幕、來源紀錄、圖片配置與時長。每項觀察都有依據，取捨由你決定。', 'Reads captions, source records, photo assignments and timing. Each observation has evidence; you decide.')}</span></div>
      </aside>
      <div className="ds-workbench">
        {phase === 'review' && <div className="ds-review">
          <div className="ds-section-title"><span>{t('作品閱讀', 'THE FILM, READ CLOSELY')}</span><h2 ref={reviewHeading} tabIndex={-1}>{t('先找到值得改的地方。', 'Find the change that matters.')}</h2></div>
          <div className="ds-fact-ribbon"><span><Clock3 size={16} />{baseDuration.toFixed(1)}s <small>{t('敘事時長', 'of story')}</small></span><span><Layers3 size={16} />{review.metrics.uniqueImageCount}/{base.scenes.length} <small>{t('不同畫面／場景', 'images / scenes')}</small></span><span><ShieldCheck size={16} />{approvedSources} <small>{t('已核准來源', 'approved sources')}</small></span></div>
          <div className="ds-review-layout"><div className="ds-observations" aria-label={t('作品觀察', 'Film observations')}>{review.findings.length ? review.findings.map((item, index) => <button type="button" key={item.id} className={finding?.id === item.id ? 'is-selected' : ''} onClick={() => chooseFinding(item.id)}><span className="ds-observation-index">{String(index + 1).padStart(2, '0')}</span><span><small>{item.severity === 'attention' ? t('先確認', 'REVIEW FIRST') : t('創作機會', 'CREATIVE OPPORTUNITY')}</small><strong>{item.title}</strong><p>{item.reason}</p></span><Focus size={17} /></button>) : <div className="ds-no-observation"><Check size={26} /><h3>{t('目前沒有需要優先處理的規則提示。', 'No rule-based issues need priority attention.')}</h3><p>{t('這不代表創作已完成。接著試一種敘事意圖，看看它是否更適合你的商品。', 'That does not complete the creative work. Try a story intent and judge whether it fits your product better.')}</p></div>}</div>
            <aside className="ds-evidence"><div className="ds-evidence-image">{focusedAsset?.src ? <img src={publicAssetUrl(focusedAsset.src)} alt={focusedScene?.title || ''} /> : <Focus size={32} />}<span>{focusedScene?.title}</span></div><span className="ds-overline">{t('判斷的依據', 'THE EVIDENCE')}</span>{finding?.evidence.map((line, index) => <p className="ds-evidence-line" key={index}>{line}</p>)}<blockquote>{focusedScene ? sceneSubtitleLines(base, focusedScene).filter(Boolean).join(' / ') : ''}</blockquote><div className="ds-citations">{focusedScene?.sourceIds.map(id => <span key={id} title={sources.find(source => source.id === id)?.value}>{id} · {sources.find(source => source.id === id)?.label || t('來源', 'Source')}</span>)}</div>{finding?.proposal && <button type="button" className="ds-primary ds-full" disabled={stale || applying} onClick={() => stage(finding.proposal!)}><Sparkles size={17} />{t('試看這個調整', 'Try this adjustment')}</button>}{onOpenEditor && focusedScene && <button type="button" className="ds-evidence-editor" disabled={stale || applying} onClick={() => onOpenEditor(focusedScene.id)}><PencilLine size={14} />{t('編輯這一幕', 'Edit this scene')}</button>}</aside></div>
          <div className="ds-phase-footer"><p>{t('提示讓問題變清楚；故事仍需要你的選擇。', 'A finding makes the issue visible. The story still needs your choice.')}</p><button type="button" className="ds-primary" onClick={() => choosePhase('shape')}>{t('選擇敘事意圖', 'Choose a story intent')}</button></div>
        </div>}
        {phase === 'shape' && <div className="ds-shape"><div className="ds-section-title"><span>{t('創作意圖', 'A DELIBERATE DIRECTION')}</span><h2>{t('想讓觀眾，先記得什麼？', 'What should the viewer meet first?')}</h2><p>{t('用現有的場景重新安排觀看順序、鏡頭與呼吸。商品事實、字幕與照片保持原樣。', 'Reshape the order, camera moves and breathing room of your existing scenes. Product facts, subtitles and photos stay intact.')}</p></div><div className="ds-intents">{review.lenses.map((item, index) => <button type="button" key={item.id} className={`ds-intent intent-${index} ${proposalId === item.id ? 'is-selected' : ''}`} disabled={stale || applying} onClick={() => stage(item)}><span className="ds-intent-mark" aria-hidden="true">{index === 0 ? <span className="ds-mark-orbit" /> : index === 1 ? <span className="ds-mark-focus" /> : <span className="ds-mark-reveal" />}</span><span className="ds-intent-copy"><small>{index === 0 ? t('從感受開始', 'FEEL IT FIRST') : index === 1 ? t('讓選擇清楚', 'MAKE THE CHOICE CLEAR') : t('留一個揭曉', 'SAVE THE REVEAL')}</small><h3>{item.title}</h3><p>{item.description}</p><span className="ds-intent-invitation">{t('進入試映', 'Screen this direction')}<Play size={15} /></span></span></button>)}</div><div className="ds-authored-note"><ShieldCheck size={18} /><p>{t('這些是可解釋的本機敘事方案，不是模型已讀懂照片的宣稱，也沒有流量預測分數。你可以逐幕檢查，再決定是否採用。', 'These are explainable local story directions. They do not claim image understanding or predict engagement. Inspect every scene before keeping a take.')}</p></div></div>}
        {phase === 'screen' && <div className="ds-screen"><div className="ds-section-title"><span>{t('試映', 'THE PRIVATE SCREENING')}</span><h2>{proposal?.title || t('給比較，一個有意義的方向。', 'Give the comparison a direction.')}</h2><p>{proposal?.description || t('先選擇一個方案，再一起看見它改變了什麼。', 'Choose a direction first, then see what it changes.')}</p></div>{!proposal ? <div className="ds-screen-empty"><Clapperboard size={48} /><p>{t('尚未試用新版本。', 'No new take is staged yet.')}</p><button type="button" className="ds-primary" onClick={() => choosePhase('shape')}>{t('選擇敘事意圖', 'Choose a story intent')}</button></div> : <><div className="ds-films"><article><div className="ds-film-label"><span>A</span><strong>{t('原版', 'Original')}</strong><small>{baseDuration.toFixed(1)}s</small></div><div className="ds-film-surface">{beforeScene && <FilmCanvas project={base} scene={beforeScene} time={beforeTime} />}</div><p>{beforeScene?.title}</p></article><article className="ds-film-new"><div className="ds-film-label"><span>B</span><strong>{t('新方向', 'New direction')}</strong><small>{candidateDuration.toFixed(1)}s</small></div><div className="ds-film-surface">{afterScene && <FilmCanvas project={candidate} scene={afterScene} time={afterTime} />}</div><p>{afterScene?.title}</p></article></div><div className="ds-player"><button type="button" className="ds-play" aria-label={playing ? t('暫停比較', 'Pause comparison') : t('播放兩個版本', 'Play both takes')} onClick={toggleScreening} disabled={!!result.error || stale}>{playing ? <Pause size={18} /> : <Play size={18} />}</button><span>{code(afterTime)}</span><input type="range" min="0" max="1" step="0.001" value={progress} onChange={event => { setProgress(Number(event.target.value)); setPlaying(false); }} aria-label={t('兩版影片進度', 'Both-take film progress')} /><span>{code(candidateDuration)}</span><button type="button" className="ds-rewind" aria-label={t('回到開頭', 'Return to start')} onClick={() => { setProgress(0); setPlaying(false); }}><RotateCcw size={17} /></button></div><p className="ds-sync-note">{t('依整片進度同步；每版保留自己的場景順序與時長。', 'Synchronized by whole-film progress; each take keeps its own scene order and timing.')}</p><div className="ds-edit-receipt"><div><span className="ds-overline">{t('保留原稿的什麼', 'WHAT THE ORIGINAL DOES')}</span>{proposal.before.map((line, index) => <p key={index}>{line}</p>)}</div><div><span className="ds-overline">{t('新方向改了什麼', 'WHAT THIS DIRECTION CHANGES')}</span>{proposal.after.map((line, index) => <p key={index}>{line}</p>)}</div></div><div className="ds-decision"><div><ShieldCheck size={20} /><p>{t('套用前保存完整原版。文字、圖片與來源保持不變。', 'The complete original is backed up before applying. Copy, photos and sources stay intact.')}</p></div><div className="ds-decision-actions"><button type="button" className="ds-secondary" onClick={() => reset()} disabled={applying}><RotateCcw size={16} />{t('捨棄這次試作', 'Discard this take')}</button><button type="button" className="ds-primary" disabled={!changed || stale || applying || !!result.error} onClick={() => void accept()}>{applying ? <LoaderCircle size={17} className="spin" /> : <Check size={17} />}{applying ? t('正在保存', 'Saving direction') : changed ? t('採用這個方向', 'Keep this direction') : t('目前已符合此方向', 'Already matches this direction')}</button></div>{onOpenLab && <button type="button" className="ds-fine-tune" onClick={onOpenLab}><SlidersHorizontal size={15} />{t('開啟運鏡與節奏實驗室', 'Fine-tune camera motion and timing')}</button>}</div></>}</div>}
      </div>
    </div>
    <section className="ds-storyboard" aria-label={t('故事順序圖', 'Story order map')}><div className="ds-section-title"><span>{t('可追溯的故事線', 'A STORY YOU CAN TRACE')}</span><h2>{t('每一幕的位置，都有意義。', 'Every scene has a place.')}</h2><p>{t('點選場景即可移動試映進度。色框標示正在播放；「移位」代表場景在新版本換了位置。', 'Select a scene to move the screening playhead. The outline follows playback; “Moved” marks a changed position in the new take.')}</p></div>{storyLane(base, t('原始順序', 'Original order'), false)}{proposal && storyLane(candidate, t('新方向', 'New direction'), true)}{phase !== 'screen' && <p className="ds-map-hint">{t('選擇一個敘事意圖，並排檢查順序的差異。', 'Choose a story intent to compare the sequence side by side.')}</p>}</section>
  </section>;
}
