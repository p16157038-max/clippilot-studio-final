import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useRef, useState } from 'react';
import { createHW12AvatarStage, type AvatarIntent, type HW12AvatarStage } from '../lib/avatar-rig';
import { createDirectorActionQueue, subscribeDirectorActions, type DirectorActionEvent } from '../lib/avatar-events';
import { AVATAR_ACTION_CLIPS, type AvatarActionClip } from '../lib/avatar-performance';
import { createAvatarDynamics } from '../lib/avatar-dynamics';
import './DirectorAvatar3D.css';

export const HW12_DIRECTOR_FALLBACK = '/assets/character/xiaoying-director.png';
const welcomedScopes = new Set<string>();

/** A visibility-owned actor: real workspace events drive bounded one-shot performances. */
export default function DirectorAvatar3D({ intent = 'idle', active = true, scope = 'global', eventTarget = '', welcome = true, speechActive = false, fallbackSrc = HW12_DIRECTOR_FALLBACK, onReady }: {
  intent?: AvatarIntent; active?: boolean; scope?: string; eventTarget?: string; welcome?: boolean;
  speechActive?: boolean; fallbackSrc?: string; onReady?: () => void;
}) {
  const holder = useRef<HTMLSpanElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HW12AvatarStage | null>(null);
  const frame = useRef(0), frames = useRef(0), actorTime = useRef(0), lastTick = useRef(0);
  const pointer = useRef({ x: 0, y: 0 }), gaze = useRef({ x: 0, y: 0 });
  const view = useRef({ yaw: 0, pitch: 0 }), smoothView = useRef({ yaw: 0, pitch: 0 });
  const ambient = useRef<{ clip: AvatarActionClip; startedAt: number } | null>(null);
  const nextAmbientAt = useRef(0), ambientIndex = useRef(0);
  const queue = useRef(createDirectorActionQueue());
  const dynamics = useRef(createAvatarDynamics());
  const [manualPaused, setManualPaused] = useState(false);
  const paused = useRef(false); paused.current = manualPaused;
  const lastPlayingId = useRef('');
  const currentIntent = useRef(intent), previousIntent = useRef<AvatarIntent>(intent), transitionAt = useRef(0);
  const onReadyRef = useRef(onReady); onReadyRef.current = onReady;
  const [visible, setVisible] = useState(false), [started, setStarted] = useState(false);
  const [status, setStatus] = useState<'loading' | 'webgl' | 'fallback'>('loading');
  const [reducedMotion, setReducedMotion] = useState(false), [pageVisible, setPageVisible] = useState(true);
  const live = useRef({ active, visible, reducedMotion, pageVisible, speechActive });
  live.current = { active, visible, reducedMotion, pageVisible, speechActive };

  function clearPerformance(reason = 'cleared') {
    const hadPerformance = !!queue.current.snapshot().current || queue.current.snapshot().pending.length > 0;
    queue.current.clear();
    if (reason !== 'user-paused') dynamics.current.reset();
    ambient.current = null; nextAmbientAt.current = performance.now() + 14000;
    lastPlayingId.current = '';
    if (holder.current) { if (hadPerformance) holder.current.dataset.avatarLastStopReason = reason; holder.current.dataset.avatarAction = 'rest'; holder.current.dataset.avatarActionProgress = '0'; holder.current.dataset.avatarQueued = '0'; }
  }
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches); update(); media.addEventListener('change', update);
    const visibility = () => setPageVisible(document.visibilityState !== 'hidden'); visibility(); document.addEventListener('visibilitychange', visibility);
    return () => { media.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => {
    if (!holder.current) return;
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)), { threshold: .04 });
    observer.observe(holder.current); return () => observer.disconnect();
  }, []);
  useEffect(() => { if (active && visible && pageVisible) setStarted(true); }, [active, visible, pageVisible]);
  useEffect(() => {
    previousIntent.current = currentIntent.current; currentIntent.current = intent; transitionAt.current = performance.now();
  }, [intent]);
  useEffect(() => {
    const control = (value: Event) => {
      const data = (value as CustomEvent<{ target: string; yaw: number; pitch: number }>).detail;
      if (scope !== 'character-studio' || data?.target !== scope) return;
      view.current = { yaw: Math.max(-Math.PI, Math.min(Math.PI, Number.isFinite(data.yaw) ? data.yaw : 0)), pitch: Math.max(-.4, Math.min(.4, Number.isFinite(data.pitch) ? data.pitch : 0)) };
      if (live.current.reducedMotion) { smoothView.current = { ...view.current }; stage.current?.setView(view.current.yaw, view.current.pitch); stage.current?.render(0, currentIntent.current); }
    };
    window.addEventListener('clippilot:avatar-view', control);
    return () => window.removeEventListener('clippilot:avatar-view', control);
  }, [scope]);
  useEffect(() => {
    const receive = (value: Event) => {
      const data=(value as CustomEvent<{target?:string;kind?:string;x?:number;y?:number}>).detail;
      if(!data || data.target!==scope || !['seek','nudge','reset','pause','resume'].includes(data.kind || ''))return;
      if(data.kind==='pause'){setManualPaused(true);return;}
      if(data.kind==='resume'){setManualPaused(false);return;}
      if(data.kind==='reset'){clearPerformance('user-reset');setManualPaused(false);pointer.current={x:0,y:0};view.current={yaw:0,pitch:0};return;}
      if(!live.current.active||!live.current.visible||!live.current.pageVisible||live.current.reducedMotion||paused.current)return;
      const x=Math.max(-1,Math.min(1,Number.isFinite(data.x)?data.x!:0)), y=Math.max(-1,Math.min(1,Number.isFinite(data.y)?data.y!:0));
      if(data.kind==='seek'){dynamics.current.setTarget(x,y);pointer.current={x,y:y*.7};}
      if(data.kind==='nudge'){dynamics.current.impulse(x,y || .65);}
      if(holder.current){holder.current.dataset.avatarInteraction=data.kind || '';holder.current.dataset.avatarTargetX=x.toFixed(3);}
    };
    window.addEventListener('clippilot:pip-interaction',receive);
    return()=>window.removeEventListener('clippilot:pip-interaction',receive);
  },[scope]);
  useEffect(()=>{window.dispatchEvent(new CustomEvent('clippilot:pip-status',{detail:{target:scope,renderer:status,paused:manualPaused}}));},[scope,status,manualPaused]);
  useEffect(() => subscribeDirectorActions(event => {
    const state = live.current;
    const element = holder.current;
    if (element) { element.dataset.avatarLastEvent = event.clip; element.dataset.avatarLastEventId = event.id; element.dataset.avatarLastEventSource = event.source || ''; }
    const blocked = !state.active ? 'inactive' : !state.visible ? 'offscreen' : !state.pageVisible ? 'page-hidden' : state.reducedMotion ? 'reduced-motion' : paused.current ? 'user-paused' : !stage.current ? 'not-ready' : '';
    if (blocked) { if (element) element.dataset.avatarLastEventStatus = 'dropped-' + blocked; return; }
    const accepted = queue.current.enqueue(event, performance.now(), state.speechActive);
    if (accepted) { ambient.current = null; nextAmbientAt.current = performance.now() + 15000; }
    if (element) element.dataset.avatarLastEventStatus = accepted ? state.speechActive ? 'deferred-for-narration' : 'accepted' : 'deduplicated';
  }, [scope, eventTarget], () => { queue.current.cancel(performance.now()); ambient.current = null; nextAmbientAt.current = performance.now() + 15000; if (holder.current) holder.current.dataset.avatarLastStopReason = 'cancel-requested'; }), [scope, eventTarget]);

  useEffect(() => {
    if (!started || !canvas.current || !holder.current) return;
    const element = canvas.current, box = holder.current;
    let actor: HW12AvatarStage | undefined;
    const dimensions = () => { const rect = box.getBoundingClientRect(), ratio = Math.min(window.devicePixelRatio || 1, 1.5); return { width: Math.max(1, Math.round(rect.width * ratio)), height: Math.max(1, Math.round(rect.height * ratio)) }; };
    try {
      const size = dimensions(); actor = createHW12AvatarStage(element, size.width, size.height, scope === 'pip-experience' || scope === 'character-studio' ? 1.18 : 1); stage.current = actor;
      const now = performance.now();
      nextAmbientAt.current = now + 12000;
      actor.setView(view.current.yaw, view.current.pitch);
      smoothView.current = { ...view.current };
      if (welcome && !welcomedScopes.has(scope) && !live.current.reducedMotion && !live.current.speechActive) {
        welcomedScopes.add(scope);
        const local = (clip: DirectorActionEvent['clip']): DirectorActionEvent => ({ clip, id: 'welcome-' + scope + '-' + clip, source: 'welcome', createdAt: now });
        queue.current.enqueue(local('enter'), now); queue.current.enqueue(local('greet'), now);
      }
      const action = queue.current.tick(now, live.current.speechActive);
      actor.render(0, currentIntent.current, { x: 0, y: 0 }, undefined, action?.performance);
      element.dataset.renderedFrames = '1'; frames.current = 1; actorTime.current = 0;
      setStatus('webgl'); onReadyRef.current?.();
    } catch { actor?.dispose(); stage.current = null; setStatus('fallback'); return; }
    const resize = new ResizeObserver(() => { const size = dimensions(); if (size.width > 1 && size.height > 1) actor?.resize(size.width, size.height); }); resize.observe(box);
    const lost = (event: Event) => { event.preventDefault(); clearPerformance('context-lost'); setStatus('fallback'); };
    const restored = () => setStatus('webgl');
    element.addEventListener('webglcontextlost', lost); element.addEventListener('webglcontextrestored', restored);
    return () => { resize.disconnect(); element.removeEventListener('webglcontextlost', lost); element.removeEventListener('webglcontextrestored', restored); cancelAnimationFrame(frame.current); clearPerformance('disposed'); stage.current = null; actor?.dispose(); };
  }, [started]);

  useEffect(() => {
    if (status !== 'webgl' || !active || !visible || !pageVisible || !stage.current || manualPaused) { if (status !== 'loading') clearPerformance(manualPaused ? 'user-paused' : !active ? 'inactive' : !visible ? 'offscreen' : !pageVisible ? 'page-hidden' : 'renderer-unavailable'); lastTick.current = 0; return; }
    if (reducedMotion) clearPerformance('reduced-motion');
    lastTick.current = 0;
    const tick = (now: number) => {
      const actor = stage.current; if (!actor) return;
      const delta = lastTick.current ? Math.min(.1, Math.max(0, (now - lastTick.current) / 1000)) : 0; lastTick.current = now;
      if (!reducedMotion) actorTime.current += delta;
      const gazeRate = 1 - Math.exp(-Math.max(delta, 1 / 60) * 5);
      gaze.current.x += (pointer.current.x - gaze.current.x) * gazeRate; gaze.current.y += (pointer.current.y - gaze.current.y) * gazeRate;
      const transition = reducedMotion ? 1 : Math.min(1, (now - transitionAt.current) / 420);
      const action = reducedMotion ? null : queue.current.tick(now, speechActive);
      // A quiet idle repertoire yields immediately to actual work and never queues an old gesture.
      if (action || speechActive || reducedMotion || !['idle', 'attentive'].includes(currentIntent.current)) ambient.current = null;
      if (ambient.current && now - ambient.current.startedAt >= AVATAR_ACTION_CLIPS[ambient.current.clip].duration * 1000) { ambient.current = null; nextAmbientAt.current = now + 12000 + ambientIndex.current % 3 * 2500; }
      if (!action && !ambient.current && !speechActive && !reducedMotion && ['global', 'home', 'director-room', 'production-desk'].includes(scope) && ['idle', 'attentive'].includes(currentIntent.current) && now >= nextAmbientAt.current) {
        const repertoire: AvatarActionClip[] = ['listen', 'look-right', 'stretch', 'look-left'];
        ambient.current = { clip: repertoire[ambientIndex.current++ % repertoire.length], startedAt: now };
      }
      const ambientPerformance = ambient.current ? { clip: ambient.current.clip, elapsed: (now - ambient.current.startedAt) / 1000 } : undefined;
      smoothView.current.yaw += (view.current.yaw - smoothView.current.yaw) * gazeRate;
      smoothView.current.pitch += (view.current.pitch - smoothView.current.pitch) * gazeRate;
      actor.setView(smoothView.current.yaw, smoothView.current.pitch);
      const livePose=reducedMotion?undefined:dynamics.current.tick(delta);
      actor.render(reducedMotion ? 0 : actorTime.current, currentIntent.current, reducedMotion ? { x: 0, y: 0 } : gaze.current, { from: previousIntent.current, progress: transition }, action?.performance || ambientPerformance,livePose);
      frames.current += 1; if (canvas.current) canvas.current.dataset.renderedFrames = String(frames.current);
      if (holder.current) {
        if (action && action.event.id !== lastPlayingId.current) {
          holder.current.dataset.avatarLastStarted = action.performance.clip;
          holder.current.dataset.avatarLastStartedId = action.event.id;
          holder.current.dataset.avatarLastStartedSource = action.event.source || '';
          holder.current.dataset.avatarLastStartedAt = String(Math.round(now));
          lastPlayingId.current = action.event.id;
        } else if (!action && lastPlayingId.current) {
          holder.current.dataset.avatarLastReturnedId = lastPlayingId.current;
          holder.current.dataset.avatarLastStopReason = 'returned-to-baseline';
          lastPlayingId.current = '';
        }
        holder.current.dataset.avatarAction = action?.performance.clip || ambientPerformance?.clip || 'rest';
        holder.current.dataset.avatarActionProgress = action ? action.progress.toFixed(3) : '0';
        holder.current.dataset.avatarActionId = action?.event.id || '';
        holder.current.dataset.avatarActionSource = action?.event.source || (ambientPerformance ? 'ambient' : '');
        holder.current.dataset.avatarViewYaw = smoothView.current.yaw.toFixed(3);
        holder.current.dataset.avatarViewPitch = smoothView.current.pitch.toFixed(3);
        holder.current.dataset.avatarQueued = String(action?.pending || 0);
        holder.current.dataset.avatarRootX=(livePose?.rootX || 0).toFixed(3);
        holder.current.dataset.avatarStepLeft=(livePose?.leftFootY || 0).toFixed(3);
        holder.current.dataset.avatarStepRight=(livePose?.rightFootY || 0).toFixed(3);
      }
      if (!reducedMotion) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [status, active, visible, pageVisible, reducedMotion, intent, speechActive,manualPaused]);

  useEffect(() => {
    if (!active || !visible || !pageVisible || reducedMotion) return;
    const follow = (event: PointerEvent) => {
      const box = holder.current?.getBoundingClientRect(); if (!box) return;
      pointer.current = { x: Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / Math.max(160, box.width * .65))), y: Math.max(-.7, Math.min(.7, (event.clientY - box.top - box.height / 2) / Math.max(180, box.height * .75))) };
    };
    const settle = () => { pointer.current = { x: 0, y: 0 }; };
    window.addEventListener('pointermove', follow, { passive: true }); window.addEventListener('blur', settle);
    return () => { window.removeEventListener('pointermove', follow); window.removeEventListener('blur', settle); settle(); };
  }, [active, visible, pageVisible, reducedMotion]);

  return <span ref={holder} className={'director-avatar-3d ' + (status === 'webgl' ? 'avatar-webgl-ready' : '')} data-avatar-renderer={status === 'webgl' ? 'webgl' : 'fallback'} data-avatar-paused={manualPaused?'true':'false'} data-avatar-state={intent} data-avatar-active={active && visible && pageVisible ? 'true' : 'false'} data-avatar-scope={scope} data-avatar-action="rest" data-avatar-action-progress="0" data-avatar-queued="0">
    <img className="director-avatar-fallback" src={publicAssetUrl(fallbackSrc)} alt="" onLoad={() => onReadyRef.current?.()} />
    <canvas ref={canvas} className="director-avatar-canvas" aria-hidden="true" />
  </span>;
}

