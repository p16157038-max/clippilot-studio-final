import { useEffect, useState, type CSSProperties } from 'react';
import { useI18n } from '../lib/i18n';
import metadata from '../../public/assets/character/pip-animation-metadata.json';
import './AnimatedDirector.css';

export type DirectorState = 'idle' | 'thinking' | 'speaking' | 'celebrating';

export default function AnimatedDirector({ state = 'idle', className = '', variant = 'full', onInteract }: {
  state?: DirectorState; className?: string; variant?: 'full' | 'portrait'; onInteract?: () => void;
}) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const sheet = state === 'speaking' || state === 'celebrating' ? '/assets/character/pip-speaking-sheet.png' : '/assets/character/pip-idle-sheet.png';
  useEffect(() => {
    let active = true;
    setReady(false);
    const image = new Image();
    image.onload = () => { if (active) setReady(true); };
    image.onerror = () => { if (active) setReady(false); };
    image.src = sheet;
    return () => { active = false; };
  }, [sheet]);
  const label = state === 'thinking' ? t('小拍正在整理創作方向', 'PIP is reviewing the creative direction') : state === 'speaking' ? t('小拍正在說明', 'PIP is explaining') : state === 'celebrating' ? t('小拍確認這次創作已完成', 'PIP confirms this creative step is complete') : t('小拍，一位會眨眼與回應的創作導演', 'PIP, your animated creative director');
  const registration = metadata.sheets.find(item => sheet.endsWith(item.file));
  const offsets = Object.fromEntries((registration?.frames || []).flatMap(frame => [[`--pip-x${frame.index}`, `${frame.translation.xPercent}%`], [`--pip-y${frame.index}`, `${frame.translation.yPercent}%`]])) as CSSProperties;
  const visual = <span className="pip-visual" aria-hidden="true"><img className="pip-fallback" src="/assets/character/director.png" alt="" style={{ opacity: ready ? 0 : 1 }} /><span className="pip-sprite" style={{ ...offsets, backgroundImage: `url("${sheet}")`, opacity: ready ? 1 : 0 }} /></span>;
  const classes = `animated-director pip-${variant} pip-state-${state} ${ready ? 'pip-ready' : ''} ${className}`;
  return onInteract ? <button type="button" className={classes} onClick={onInteract} aria-label={t('和小拍導演互動', 'Talk with PIP')} title={t('點選，和小拍討論作品', 'Click to discuss your film with PIP')}>{visual}</button> : <span className={classes} role="img" aria-label={label}>{visual}</span>;
}
