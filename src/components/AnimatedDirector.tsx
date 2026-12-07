import { publicAssetUrl } from '../lib/assetUrl';
import { lazy, Suspense, useId, useState, type CSSProperties } from 'react';
import { useI18n } from '../lib/i18n';
import type { AvatarIntent } from '../lib/avatar-rig';
import { emitDirectorAction } from '../lib/avatar-events';
import './AnimatedDirector.css';

const DirectorAvatar3D = lazy(() => import('./DirectorAvatar3D'));
const fallback = '/assets/character/xiaoying-director.png';
export type DirectorState = 'idle' | 'thinking' | 'speaking' | 'celebrating';
export interface DirectorArtwork {
  rest: string; blink?: string; speaking?: string; columns?: number; rows?: number; restFrame?: number; blinkFrame?: number; speakingFrame?: number; aspectRatio?: number | string; blinkClip?: string; frameOffsets?: Record<number, { xPercent: number; yPercent: number }>;
}

/** Same original HW12 mascot throughout: live 3D on stages, raster on small thumbnails. */
export default function AnimatedDirector({ state = 'idle', intent, className = '', variant = 'full', active = true, scope = 'global', welcome = true, speechActive = false, onInteract, artwork }: {
  state?: DirectorState;
  intent?: AvatarIntent;
  className?: string;
  variant?: 'full' | 'portrait' | 'stage';
  active?: boolean;
  scope?: string;
  welcome?: boolean;
  speechActive?: boolean;
  onInteract?: () => void;
  artwork?: DirectorArtwork;
}) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const actorId = useId();
  const eventTarget = `actor-${actorId}`;
  const speaking = speechActive || state === 'speaking';
  const actualIntent: AvatarIntent = speaking ? 'explaining' : intent || (state === 'celebrating' ? 'confirming' : state);
  const label = actualIntent === 'thinking' ? t('小映正在檢視創作方向', 'XiaoYing is reviewing your creative direction') : actualIntent === 'explaining' ? t('小映正在說明', 'XiaoYing is explaining') : actualIntent === 'pointing' ? t('小映正在指出本幕的調整方向', 'XiaoYing is pointing out a scene adjustment') : actualIntent === 'confirming' ? t('小映確認這次創作已完成', 'XiaoYing confirms this creative step is complete') : actualIntent === 'error' ? t('小映提醒你檢查目前的問題', 'XiaoYing asks you to review the current issue') : t('小映，來自 HW12 的原創相機導演', 'XiaoYing, your original HW12 camera director');
  const raster = <img className="pip-raster" src={publicAssetUrl(artwork?.rest || fallback)} alt="" onLoad={() => setReady(true)} />;
  const visual = <span className="pip-visual" aria-hidden="true">{variant === 'portrait' || artwork ? raster : <Suspense fallback={raster}><DirectorAvatar3D intent={actualIntent} active={active} scope={scope} eventTarget={eventTarget} welcome={welcome} speechActive={speaking} fallbackSrc={fallback} onReady={() => setReady(true)} /></Suspense>}</span>;
  const classes = `animated-director pip-${variant} pip-state-${state} pip-intent-${actualIntent} ${ready ? 'pip-ready' : ''} ${className}`;
  const style = { '--pip-art-ratio': artwork?.aspectRatio || '1' } as CSSProperties;
  function interact() { emitDirectorAction({ clip: 'greet', source: 'character-tap', target: eventTarget }); onInteract?.(); }
  return onInteract || variant !== 'portrait' && !artwork ? <button type="button" className={classes} style={style} onClick={interact} aria-label={onInteract ? t('和小映導演互動', 'Talk with XiaoYing') : t('向小映打招呼', 'Greet XiaoYing')} title={onInteract ? t('點選，和小映討論作品', 'Click to discuss your film with XiaoYing') : t('點選，讓小映向你揮手', 'Click to wave hello with XiaoYing')}>{visual}</button> : <span className={classes} style={style} role="img" aria-label={label}>{visual}</span>;
}
