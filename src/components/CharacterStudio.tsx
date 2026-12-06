import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Aperture, Check, ChevronLeft, ChevronRight, Clapperboard, Download, Film, Hand, LoaderCircle, Move3D, Play, RotateCcw, Square } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { AvatarIntent } from '../lib/avatar-rig';
import { AVATAR_ACTION_CLIPS, type AvatarActionClip } from '../lib/avatar-performance';
import { clearDirectorActions, emitDirectorAction } from '../lib/avatar-events';
import { exportAvatarAtlas } from '../lib/avatarAtlas';
import { downloadBlob } from '../lib/video';
import AnimatedDirector from './AnimatedDirector';
import './CharacterStudio.css';

const gestures: { id: AvatarIntent; zh: string; en: string; whyZh: string; whyEn: string }[] = [
  { id: 'idle', zh: '陪伴', en: 'At ease', whyZh: '在工作室等你，保留輕微呼吸與鏡頭反應。', whyEn: 'A quiet presence while you work, with a gentle body and lens response.' },
  { id: 'attentive', zh: '聆聽', en: 'Listening', whyZh: '讀取作品時面向你，先理解這次要說的故事。', whyEn: 'Faces you while reading the project and its creative brief.' },
  { id: 'thinking', zh: '思考', en: 'Considering', whyZh: '比較分鏡的順序、密度與依據時，轉向分鏡板。', whyEn: 'Turns toward the storyboard while considering order, density and evidence.' },
  { id: 'explaining', zh: '說明', en: 'Explaining', whyZh: '朗讀導演筆記時以手勢輔助，鏡頭仍保留相機的身份。', whyEn: 'Accompanies the director note with gestures while keeping its camera identity.' },
  { id: 'pointing', zh: '指引', en: 'Directing', whyZh: '將注意力帶到選取的分鏡，讓建議連到具體畫面。', whyEn: 'Draws attention to the selected scene and a concrete creative choice.' },
  { id: 'confirming', zh: '確認', en: 'Acknowledging', whyZh: '修改完成後的短暫回應；工作區會回到陪伴狀態。', whyEn: 'A response to a completed edit; the workspace settles back afterwards.' },
  { id: 'error', zh: '提醒', en: 'Taking care', whyZh: '遇到未完成操作時收斂動作，提醒你先處理問題。', whyEn: 'Settles when something needs attention before you continue.' }
];
const actionPurpose: Partial<Record<AvatarActionClip, { zh: string; en: string }>> = {
  enter: { zh: '以步伐走入鏡頭、停穩，再準備和你一起工作。', en: 'Steps into the frame, settles, and gets ready to work with you.' },
  greet: { zh: '轉向使用者並揮手，建立會議開始時的第一個回應。', en: 'Turns towards you and waves at the start of the session.' },
  'look-left': { zh: '將鏡頭與身體轉向左側，回看原始版本。', en: 'Turns its lens and body left to revisit the original take.' },
  'look-right': { zh: '轉向右側的新方向，接住你正在比較的內容。', en: 'Looks right towards the direction you are comparing.' },
  'point-left': { zh: '抬手引導左側內容，指出要一起查看的位置。', en: 'Raises a hand towards the material on the left.' },
  'point-right': { zh: '用手勢將注意力帶到證據或選取的分鏡。', en: 'Draws attention to the evidence or selected scene.' },
  present: { zh: '先準備、再展開手勢，陪你看見一個可比較的提案。', en: 'Prepares, then opens its gesture to present a direction worth comparing.' },
  inspect: { zh: '低頭查看分鏡，像導演讀稿一樣整理眼前的線索。', en: 'Looks down at the storyboard and considers the details in front of it.' },
  clap: { zh: '以開拍動作為試映揭幕；這個動作本身不產生音效。', en: 'Calls action before the screening. The gesture itself does not add a sound effect.' },
  approve: { zh: '以短暫點頭確認已完成的操作，再回到自然待機。', en: 'Acknowledges a completed action with a short nod, then settles.' },
  celebrate: { zh: '以身體和手臂分享完成作品的喜悅，演出後自然收回。', en: 'Shares the delight of finishing a task, then gently settles back.' },
  caution: { zh: '放慢動作、抬手提醒，為需要確認的問題留出空間。', en: 'Slows down and raises a careful reminder when something needs attention.' },
  goodbye: { zh: '以揮手和離場動作為一段創作工作收尾。', en: 'Waves and moves out to close a creative session.' },
  bow: { zh: '稍稍退讓、低頭致意，以安定而完整的動作歡迎你。', en: 'Settles into a courteous bow, then returns to face you.' },
  'high-five': { zh: '向你伸高手臂、向前擊掌，再以小幅回彈收回。', en: 'Reaches towards you for a high five, then follows through and settles.' },
  'offer-hand': { zh: '向前伸出手，邀請你選擇下一個創作步驟。', en: 'Offers a hand and invites you to choose the next creative step.' },
  listen: { zh: '微微靠近、側頭並點頭，讓等待輸入也有自然回應。', en: 'Leans in, tilts its head and acknowledges you while waiting for input.' },
  idea: { zh: '由低頭思索轉為抬手呈現，讓新方向有清楚的出場。', en: 'Moves from consideration into an open, upward gesture for a new direction.' },
  search: { zh: '左右查看分鏡板與鏡頭，將尋找線索的過程表現出來。', en: 'Looks across the storyboard and lens while searching for a useful clue.' },
  'photo-scan': { zh: '低頭掃視版面並調整對焦；動作不代表已辨識圖片內容。', en: 'Scans the layout with a focus adjustment. The gesture does not imply image recognition.' },
  'frame-shot': { zh: '抬起雙手比出觀看範圍，陪你思考照片構圖。', en: 'Frames the viewing area with both arms while you consider the composition.' },
  countdown: { zh: '三次節拍手勢提醒試映準備；不會自動啟動錄影或加音效。', en: 'Marks three beats before a take. It does not start recording or add audio.' },
  teach: { zh: '交替指引與停頓，逐步呈現工作流程的重點。', en: 'Alternates emphasis and pauses while introducing the next steps.' },
  compare: { zh: '依次看向左右版本，手勢跟隨比較方向。', en: 'Looks from the original to the new take, guiding attention between them.' },
  balance: { zh: '雙手交替抬起，提醒每個方案都有值得比較的取捨。', en: 'Balances its hands to suggest weighing the strengths of each choice.' },
  stretch: { zh: '伸展手臂、左右舒展，再回到可以工作的狀態。', en: 'Stretches its arms and shifts its weight, then returns ready to work.' },
  'turn-around': { zh: '以交替步伐完整轉身，從不同角度看同一個原創角色。', en: 'Turns with alternating steps so you can see the same original character from every side.' },
  'take-note': { zh: '查看分鏡板並以短筆觸記錄；你的專案文字仍由實際編輯操作保存。', en: 'Looks down and makes short writing gestures. Project text is saved through actual editing controls.' }
};
const actionIds = Object.keys(AVATAR_ACTION_CLIPS) as AvatarActionClip[];
const actionGroups: { id: string; zh: string; en: string; clips: AvatarActionClip[] }[] = [
  { id: 'all', zh: '全部', en: 'All', clips: actionIds },
  { id: 'body', zh: '全身演出', en: 'Full-body acting', clips: ['walk-left','walk-right','peek','dodge','recover','jump','wave-both','hand-heart','ready-listen','proud','yes','no','spotlight','catch-spark'] },
  { id: 'welcome', zh: '與你互動', en: 'Together', clips: ['enter','greet','bow','offer-hand','listen','high-five','goodbye'] },
  { id: 'work', zh: '創作工作', en: 'Creative work', clips: ['inspect','search','photo-scan','frame-shot','teach','take-note','caution'] },
  { id: 'choices', zh: '比較與決定', en: 'Choices', clips: ['look-left','look-right','point-left','point-right','present','idea','compare','balance'] },
  { id: 'moments', zh: '工作室片刻', en: 'Studio moments', clips: ['clap','countdown','approve','celebrate','stretch','turn-around'] }
];
const rehearsals: { id: string; zh: string; en: string; clips: AvatarActionClip[] }[] = [
  { id: 'meet', zh: '初次見面', en: 'First meeting', clips: ['greet','listen','offer-hand'] },
  { id: 'review', zh: '一起找方向', en: 'Find a direction', clips: ['search','take-note','idea','present'] },
  { id: 'take', zh: '準備到完成', en: 'Ready for the take', clips: ['countdown','clap','celebrate'] }
];

export default function CharacterStudio() {
  const { t } = useI18n();
  const [intent, setIntent] = useState<AvatarIntent>('attentive');
  const [mode, setMode] = useState<'poses' | 'clips'>('clips');
  const [clip, setClip] = useState<AvatarActionClip>('enter');
  const [group, setGroup] = useState('all');
  const [view, setView] = useState({ yaw: 0, pitch: 0 });
  const [rehearsal, setRehearsal] = useState(''), [rehearsalStep, setRehearsalStep] = useState(0);
  const [motionReduced, setMotionReduced] = useState(false);
  const timers = useRef<number[]>([]), drag = useRef<{x:number; y:number; yaw:number; pitch:number; moved:number} | null>(null);
  const dragged = useRef(false);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [failed, setFailed] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof exportAvatarAtlas>> | null>(null);
  const abort = useRef<AbortController | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; const hidden = () => { if (document.hidden) stopRehearsal(); }; document.addEventListener('visibilitychange', hidden); return () => { alive.current = false; timers.current.forEach(window.clearTimeout); clearDirectorActions('character-studio'); abort.current?.abort(); document.removeEventListener('visibilitychange', hidden); }; }, []);
  useEffect(() => { window.dispatchEvent(new CustomEvent('clippilot:avatar-view', { detail: { target: 'character-studio', ...view } })); }, [view]);
  useEffect(() => { const media = window.matchMedia('(prefers-reduced-motion: reduce)'); const update = () => { setMotionReduced(media.matches); if (media.matches) stopRehearsal(); }; update(); media.addEventListener('change',update); return () => media.removeEventListener('change',update); }, []);
  const current = gestures.find(item => item.id === intent)!;
  const currentClip = AVATAR_ACTION_CLIPS[clip];
  const title = mode === 'clips' ? t(currentClip.labelZh, currentClip.labelEn) : t(current.zh, current.en);
  function clearExport() { setResult(null); setFailed(false); }
  function stopRehearsal() { timers.current.forEach(window.clearTimeout); timers.current = []; setRehearsal(''); setRehearsalStep(0); clearDirectorActions('character-studio'); }
  function perform(next: AvatarActionClip) {
    setClip(next); setMode('clips'); clearExport();
    const item = AVATAR_ACTION_CLIPS[next];
    emitDirectorAction({ clip: next, source: 'character-studio', target: 'character-studio', label: t(item.labelZh, item.labelEn) });
  }
  function previewClip(next: AvatarActionClip) {
    if (busy) return;
    stopRehearsal(); perform(next);
  }
  function startRehearsal(id: string) {
    if (busy || motionReduced) return;
    stopRehearsal(); const plan = rehearsals.find(item => item.id === id); if (!plan) return;
    setMode('clips'); setRehearsal(id); let delay = 220;
    plan.clips.forEach((next, index) => {
      timers.current.push(window.setTimeout(() => { setRehearsalStep(index + 1); perform(next); }, delay));
      delay += AVATAR_ACTION_CLIPS[next].duration * 1000 + 260;
    });
    timers.current.push(window.setTimeout(() => { setRehearsal(''); setRehearsalStep(0); timers.current = []; }, delay));
  }
  function moveView(yaw: number, pitch = view.pitch) { setView({ yaw: Math.max(-Math.PI, Math.min(Math.PI, yaw)), pitch: Math.max(-.4, Math.min(.4, pitch)) }); }
  function dragStart(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('.cs-view-controls')) return;
    drag.current = { x:event.clientX, y:event.clientY, ...view, moved:0 }; dragged.current = false;
  }
  function dragMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y;
    drag.current.moved = Math.hypot(dx,dy); dragged.current = drag.current.moved > 7;
    if (dragged.current) { if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId); moveView(drag.current.yaw + dx * .009, drag.current.pitch + dy * .003); }
  }
  async function makeAtlas() {
    if (busy) return;
    stopRehearsal();
    const controller = new AbortController(); abort.current = controller;
    setBusy(true); setProgress(0); setFailed(false); setResult(null);
    try {
      const next = await exportAvatarAtlas(intent, value => { if (alive.current) setProgress(value); }, controller.signal, mode === 'clips' ? clip : undefined);
      if (alive.current) setResult(next);
    } catch { if (alive.current && !controller.signal.aborted) setFailed(true); }
    finally { if (alive.current) setBusy(false); abort.current = null; }
  }
  const outputName = result ? `Xiaoying_${result.metadata.clip || result.metadata.intent}_${result.metadata.frameCount}frames` : '';
  return <section className="character-studio">
    <header><span className="cs-eyebrow"><Aperture size={16} />{t('小映 · 角色工作室', 'XIAOYING · CHARACTER ATELIER')}</span><h2>{t('從 HW12，', 'From HW12. ')}<em>{t('走進你的故事。', 'Into your story.')}</em></h2><p>{t('同一枚金色鏡頭、雙取景器與綠領巾。從自然待機，到有起承轉合的走位、手勢與回應。', 'One gold lens, twin viewfinders and a sage scarf. From a quiet presence to staged movement, gestures and responses.')}</p></header>
    <div className="cs-layout">
      <div className="cs-stage-wrap"><div className="cs-stage" role="group" tabIndex={0} aria-label={t('旋轉查看小映。拖曳或用方向鍵，Home 復位。', 'Orbit XiaoYing. Drag or use arrow keys; Home resets the view.')} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onClickCapture={event => { if (dragged.current) { event.stopPropagation(); event.preventDefault(); dragged.current = false; } }} onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === 'ArrowLeft') { event.preventDefault(); moveView(view.yaw - .25); } if (event.key === 'ArrowRight') { event.preventDefault(); moveView(view.yaw + .25); } if (event.key === 'ArrowUp') { event.preventDefault(); moveView(view.yaw,view.pitch - .08); } if (event.key === 'ArrowDown') { event.preventDefault(); moveView(view.yaw,view.pitch + .08); } if (event.key === 'Home') { event.preventDefault(); setView({yaw:0,pitch:0}); } }}><div className="cs-stage-halo" /><AnimatedDirector variant="stage" scope="character-studio" welcome={false} intent={intent} className="cs-avatar" /><span className="cs-stage-caption"><Move3D size={14} />{t('拖曳轉動視角 · 小映會跟隨游標', 'DRAG TO ORBIT · XIAOYING FOLLOWS YOUR POINTER')}</span></div><div className="cs-view-controls"><button type="button" onClick={() => moveView(view.yaw - .35)} aria-label={t('向左轉動視角', 'Orbit view left')}><ChevronLeft size={17}/></button><button type="button" onClick={() => setView({yaw:0,pitch:0})}><RotateCcw size={14}/>{t('視角復位','Reset view')}</button><button type="button" onClick={() => moveView(view.yaw + .35)} aria-label={t('向右轉動視角', 'Orbit view right')}><ChevronRight size={17}/></button><button type="button" disabled={busy} onClick={() => previewClip('high-five')}><Hand size={16}/>{t('跟小映擊掌','High five')}</button></div><div className="cs-rehearsal"><span className="cs-eyebrow">{t('一起演一小段', 'A LITTLE SCENE TOGETHER')}</span><p>{t('選一段連續演出，看小映如何從聆聽、思考到呈現；你隨時可以打斷。','Choose a short sequence from listening to presenting. You can interrupt at any time.')}</p>{motionReduced && <p role="status">{t("目前依照減少動態偏好保留靜止姿態。仍可手動旋轉視角或匯出圖集。", "Reduced-motion preferences keep a still pose. You can still orbit manually or export an atlas.")}</p>}<div>{rehearsals.map(item => <button type="button" key={item.id} disabled={busy || motionReduced} className={rehearsal === item.id ? 'is-selected' : ''} onClick={() => startRehearsal(item.id)}><Play size={13}/>{t(item.zh,item.en)}</button>)}</div>{rehearsal && <p role="status" className="cs-rehearsal-status">{t(rehearsals.find(item=>item.id===rehearsal)!.zh,rehearsals.find(item=>item.id===rehearsal)!.en)} · {rehearsalStep} / {rehearsals.find(item=>item.id===rehearsal)!.clips.length}<button type="button" onClick={stopRehearsal}><Square size={12}/>{t('停止','Stop')}</button></p>}</div></div>
      <div className="cs-directions">
        <div className="cs-mode-switch" aria-label={t('角色動作類型', 'Character motion type')}>
          <button type="button" aria-pressed={mode === 'clips'} className={mode === 'clips' ? 'is-selected' : ''} disabled={busy} onClick={() => { stopRehearsal(); setMode('clips'); clearExport(); }}><Clapperboard size={15} />{t('情境演出', 'Action scenes')}<small>{actionIds.length}</small></button>
          <button type="button" aria-pressed={mode === 'poses'} className={mode === 'poses' ? 'is-selected' : ''} disabled={busy} onClick={() => { stopRehearsal(); setMode('poses'); clearExport(); }}>{t('工作狀態', 'Working states')}<small>{gestures.length}</small></button>
        </div>
        {mode === 'clips' ? <><span className="cs-eyebrow">{t('點選一段演出，讓小映動起來', 'CHOOSE A SCENE TO PERFORM')}</span><div className="cs-action-groups" aria-label={t('動作分類','Action categories')}>{actionGroups.map(item=><button type="button" key={item.id} aria-pressed={group===item.id} onClick={()=>setGroup(item.id)}>{t(item.zh,item.en)}</button>)}</div><div className="cs-action-grid">{actionGroups.find(item=>item.id===group)!.clips.map(id => {
          const item = AVATAR_ACTION_CLIPS[id];
          return <button type="button" key={id} className={clip === id ? 'is-selected' : ''} aria-pressed={clip === id} disabled={busy} onClick={() => previewClip(id)}><Play size={12} /><span>{t(item.labelZh, item.labelEn)}</span><small>{item.duration.toFixed(1)}s</small></button>;
        })}</div></> : <><span className="cs-eyebrow">{t('每個狀態，都有任務', 'EVERY STATE HAS A PURPOSE')}</span><div className="cs-gestures">{gestures.map(item => <button type="button" key={item.id} className={intent === item.id ? 'is-selected' : ''} aria-pressed={intent === item.id} disabled={busy} onClick={() => { clearDirectorActions('character-studio'); setIntent(item.id); clearExport(); }}>{intent === item.id ? <Check size={15} /> : <span />}{t(item.zh, item.en)}</button>)}</div></>}
        <div className="cs-selected-scene"><h3>{title}</h3><p className="cs-purpose">{mode === 'clips' ? t(actionPurpose[clip]?.zh || `${currentClip.labelZh}：由準備、主要動作到自然收尾的全身演出。`, actionPurpose[clip]?.en || `${currentClip.labelEn}: a full-body performance with preparation, action and a gentle settle.`) : t(current.whyZh, current.whyEn)}</p>{mode === 'clips' && <div className="cs-scene-controls"><button type="button" className="cs-play-action" disabled={busy} onClick={() => previewClip(clip)}><Play size={15} />{t('播放這段演出', 'Play this scene')}</button><button type="button" className="cs-stop-action" disabled={busy} onClick={stopRehearsal}><Square size={13} />{t('停止演出', 'Stop scene')}</button></div>}</div>
        <p className="cs-note">{t('這裡可以手動試演；工作區會將動作連到你的實際操作。演出後會回到自然狀態。減少動態效果時保留靜止姿態。', 'Try a performance here. In the workspace, gestures respond to your actual actions and settle afterwards. Reduced-motion preferences keep a still pose.')}</p>
        <div className="cs-export">
          <div><strong>{t('帶走這段角色動作', 'Keep this character motion')}</strong><small>{result ? t(`${result.metadata.frameCount} 格 · 24 fps · 透明 PNG 圖集＋規格 JSON`, `${result.metadata.frameCount} frames · 24 fps · transparent PNG atlas + JSON specification`) : mode === 'clips' ? t(`${currentClip.duration.toFixed(1)} 秒情境演出 · 24 fps · 透明 PNG 圖集＋規格 JSON`, `${currentClip.duration.toFixed(1)}s action scene · 24 fps · transparent PNG atlas + JSON specification`) : t('48 格循環 · 24 fps · 透明 PNG 圖集＋規格 JSON', '48-frame loop · 24 fps · transparent PNG atlas + JSON specification')}</small></div>
          <button type="button" className="btn btn-champagne" onClick={() => void makeAtlas()} disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : <Film size={16} />}{busy ? t(`繪製中 ${Math.round(progress * 100)}%`, `Rendering ${Math.round(progress * 100)}%`) : t('製作動作圖集', 'Render motion atlas')}</button>
          {busy && <progress max={1} value={progress} aria-label={t('圖集製作進度', 'Atlas rendering progress')} />}
          {failed && <p role="alert">{t('這個裝置目前無法製作 3D 圖集。原創角色預覽和專案仍保留，可換用支援 WebGL 的瀏覽器。', 'This device could not render the 3D atlas. Your project is preserved. Try a browser with WebGL support.')}</p>}
          {result && <div className="cs-downloads"><button type="button" className="btn btn-outline" onClick={() => downloadBlob(result.image, `${outputName}.png`)}><Download size={15} />{t(`下載 ${result.metadata.frameCount} 格 PNG`, `Download ${result.metadata.frameCount}-frame PNG`)}</button><button type="button" className="btn btn-quiet" onClick={() => downloadBlob(new Blob([JSON.stringify(result.metadata, null, 2)], { type: 'application/json' }), `${outputName}_motion.json`)}><Download size={15} />{t('下載動作規格', 'Download motion JSON')}</button></div>}
        </div>
      </div>
    </div>
    <footer><RotateCcw size={14} />{t('原 HW12 為水粉插畫；此處是保留身份特徵的期末立體延伸。角色展示與實際商品事實分開。', 'HW12 used gouache illustration. This is a final-project 3D interpretation of its identity. Character presentation is separate from product facts.')}</footer>
  </section>;
}
