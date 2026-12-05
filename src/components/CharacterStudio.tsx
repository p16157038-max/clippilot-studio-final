import { useEffect, useRef, useState } from 'react';
import { Aperture, Check, Clapperboard, Download, Film, LoaderCircle, Play, RotateCcw, Square } from 'lucide-react';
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
const actionPurpose: Record<AvatarActionClip, { zh: string; en: string }> = {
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
  goodbye: { zh: '以揮手和離場動作為一段創作工作收尾。', en: 'Waves and moves out to close a creative session.' }
};
const actionIds = Object.keys(actionPurpose) as AvatarActionClip[];

export default function CharacterStudio() {
  const { t } = useI18n();
  const [intent, setIntent] = useState<AvatarIntent>('attentive');
  const [mode, setMode] = useState<'poses' | 'clips'>('clips');
  const [clip, setClip] = useState<AvatarActionClip>('enter');
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [failed, setFailed] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof exportAvatarAtlas>> | null>(null);
  const abort = useRef<AbortController | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; abort.current?.abort(); }; }, []);
  const current = gestures.find(item => item.id === intent)!;
  const currentClip = AVATAR_ACTION_CLIPS[clip];
  const title = mode === 'clips' ? t(currentClip.labelZh, currentClip.labelEn) : t(current.zh, current.en);
  function clearExport() { setResult(null); setFailed(false); }
  function previewClip(next: AvatarActionClip) {
    if (busy) return;
    setClip(next); setMode('clips'); clearExport();
    const item = AVATAR_ACTION_CLIPS[next];
    emitDirectorAction({ clip: next, source: 'character-studio', target: 'character-studio', label: t(item.labelZh, item.labelEn) });
  }
  async function makeAtlas() {
    if (busy) return;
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
      <div className="cs-stage"><div className="cs-stage-halo" /><AnimatedDirector variant="stage" scope="character-studio" welcome={false} intent={intent} className="cs-avatar" /><span className="cs-stage-caption"><Film size={14} />{t('即時 3D 演出 · 可轉向與回應', 'REAL-TIME 3D · MOVEMENT & RESPONSE')}</span></div>
      <div className="cs-directions">
        <div className="cs-mode-switch" aria-label={t('角色動作類型', 'Character motion type')}>
          <button type="button" aria-pressed={mode === 'clips'} className={mode === 'clips' ? 'is-selected' : ''} disabled={busy} onClick={() => { setMode('clips'); clearDirectorActions('character-studio'); clearExport(); }}><Clapperboard size={15} />{t('情境演出', 'Action scenes')}<small>{actionIds.length}</small></button>
          <button type="button" aria-pressed={mode === 'poses'} className={mode === 'poses' ? 'is-selected' : ''} disabled={busy} onClick={() => { setMode('poses'); clearDirectorActions('character-studio'); clearExport(); }}>{t('工作狀態', 'Working states')}<small>{gestures.length}</small></button>
        </div>
        {mode === 'clips' ? <><span className="cs-eyebrow">{t('點選一段演出，讓小映動起來', 'CHOOSE A SCENE TO PERFORM')}</span><div className="cs-action-grid">{actionIds.map(id => {
          const item = AVATAR_ACTION_CLIPS[id];
          return <button type="button" key={id} className={clip === id ? 'is-selected' : ''} aria-pressed={clip === id} disabled={busy} onClick={() => previewClip(id)}><Play size={12} /><span>{t(item.labelZh, item.labelEn)}</span><small>{item.duration.toFixed(1)}s</small></button>;
        })}</div></> : <><span className="cs-eyebrow">{t('每個狀態，都有任務', 'EVERY STATE HAS A PURPOSE')}</span><div className="cs-gestures">{gestures.map(item => <button type="button" key={item.id} className={intent === item.id ? 'is-selected' : ''} aria-pressed={intent === item.id} disabled={busy} onClick={() => { clearDirectorActions('character-studio'); setIntent(item.id); clearExport(); }}>{intent === item.id ? <Check size={15} /> : <span />}{t(item.zh, item.en)}</button>)}</div></>}
        <div className="cs-selected-scene"><h3>{title}</h3><p className="cs-purpose">{mode === 'clips' ? t(actionPurpose[clip].zh, actionPurpose[clip].en) : t(current.whyZh, current.whyEn)}</p>{mode === 'clips' && <div className="cs-scene-controls"><button type="button" className="cs-play-action" disabled={busy} onClick={() => previewClip(clip)}><Play size={15} />{t('播放這段演出', 'Play this scene')}</button><button type="button" className="cs-stop-action" disabled={busy} onClick={() => clearDirectorActions('character-studio')}><Square size={13} />{t('停止演出', 'Stop scene')}</button></div>}</div>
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