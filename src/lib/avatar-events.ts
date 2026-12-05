import { AVATAR_ACTION_CLIPS, type AvatarActionClip, type AvatarPerformance } from './avatar-performance';

export interface DirectorActionInput {
  clip: AvatarActionClip;
  source?: string;
  label?: string;
  /** Omit for the currently visible workspace actor; named stages can be targeted. */
  target?: string;
}
export interface DirectorActionEvent extends DirectorActionInput { id: string; createdAt: number }
export interface PlayingDirectorAction { event: DirectorActionEvent; startedAt: number; fadingAt?: number }
const EVENT_NAME = 'clippilot:director-action';
const CANCEL_EVENT_NAME = 'clippilot:director-action-cancel';
const FADE_MS = 180;
const PENDING_MAX_AGE_MS = 8000;
let sequence = 0;
const validClip = (value: unknown): value is AvatarActionClip => typeof value === 'string' && Object.hasOwn(AVATAR_ACTION_CLIPS, value);
const safeTime = (value: number) => Number.isFinite(value) ? Math.max(0, value) : 0;
const clock = () => typeof performance === 'undefined' ? Date.now() : performance.now();
const priority = (event: DirectorActionEvent) => AVATAR_ACTION_CLIPS[event.clip].priority;

/** Local UI event only. No network call, storage write, or delayed global replay. */
export function emitDirectorAction(input: DirectorActionInput): DirectorActionEvent | null {
  if (!validClip(input.clip)) return null;
  const event: DirectorActionEvent = {
    clip: input.clip, id: `director-action-${++sequence}`, createdAt: clock(),
    source: input.source?.slice(0, 80), label: input.label?.slice(0, 180), target: input.target?.slice(0, 80)
  };
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<DirectorActionEvent>(EVENT_NAME, { detail: event }));
  return event;
}

/** Stop a stage's queued gestures; active motion settles over a short blend. */
export function clearDirectorActions(target?: string): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CANCEL_EVENT_NAME, { detail: { target: target?.slice(0, 80) } }));
}

export function subscribeDirectorActions(listener: (event: DirectorActionEvent) => void, scope: string | readonly string[] = 'global', onCancel?: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const receive = (value: Event) => {
    const event = (value as CustomEvent<DirectorActionEvent>).detail;
    if (!event || !validClip(event.clip) || typeof event.id !== 'string' || !Number.isFinite(event.createdAt)) return;
    if (event.target && !(typeof scope === 'string' ? [scope] : scope).includes(event.target)) return;
    listener(event);
  };
  const cancel = (value: Event) => {
    const target = (value as CustomEvent<{ target?: string }>).detail?.target;
    if (target && !(typeof scope === 'string' ? [scope] : scope).includes(target)) return;
    onCancel?.();
  };
  window.addEventListener(EVENT_NAME, receive);
  window.addEventListener(CANCEL_EVENT_NAME, cancel);
  return () => { window.removeEventListener(EVENT_NAME, receive); window.removeEventListener(CANCEL_EVENT_NAME, cancel); };
}

/** Bounded, deterministic player shared by the live actor and timing tests. */
export function createDirectorActionQueue(maxPending = 2) {
  const limit = Math.max(1, Math.min(3, Math.floor(maxPending) || 2));
  let current: PlayingDirectorAction | null = null;
  let pending: DirectorActionEvent[] = [];
  const seen = new Set<string>();
  function remember(id: string) { seen.add(id); if (seen.size > 24) seen.delete(seen.values().next().value!); }
  function prune(now: number) { pending = pending.filter(event => now - event.createdAt <= PENDING_MAX_AGE_MS); }
  function queue(event: DirectorActionEvent) {
    if (event.source !== 'welcome') pending = pending.filter(item => item.source !== 'welcome');
    pending = pending.filter(item => event.source && event.source !== 'welcome' ? item.source !== event.source : !(item.clip === event.clip && item.source === event.source));
    pending.push(event);
    pending.sort((a, b) => priority(b) - priority(a) || b.createdAt - a.createdAt);
    pending = pending.slice(0, limit);
  }
  function begin(event: DirectorActionEvent, now: number) { current = { event, startedAt: now }; }
  return {
    enqueue(event: DirectorActionEvent, at: number, defer = false): boolean {
      if (!validClip(event.clip) || !event.id || seen.has(event.id)) return false;
      const now = safeTime(at); remember(event.id); prune(now);
      if (current?.event.clip === event.clip && current.fadingAt === undefined) return false;
      if (!current && !defer) begin(event, now);
      else {
        queue(event);
        const newerTask = !!event.source && event.source !== 'welcome' && event.source === current?.event.source && event.clip !== current.event.clip;
        if (current && !defer && (newerTask || priority(event) > priority(current.event) || current.event.source === 'welcome' && event.source !== 'welcome') && current.fadingAt === undefined) current.fadingAt = now;
      }
      return true;
    },
    tick(at: number, suppressed = false): { performance: AvatarPerformance; event: DirectorActionEvent; progress: number; pending: number } | null {
      const now = safeTime(at); prune(now);
      if (suppressed && current && current.fadingAt === undefined) current.fadingAt = now;
      if (current) {
        const elapsed = Math.max(0, (now - current.startedAt) / 1000);
        const duration = AVATAR_ACTION_CLIPS[current.event.clip].duration;
        const faded = current.fadingAt !== undefined && now - current.fadingAt >= FADE_MS;
        if (elapsed >= duration || faded) current = null;
      }
      if (!current && !suppressed && pending.length) begin(pending.shift()!, now);
      if (!current) return null;
      const elapsed = Math.max(0, (now - current.startedAt) / 1000);
      const duration = AVATAR_ACTION_CLIPS[current.event.clip].duration;
      const fade = current.fadingAt === undefined ? 1 : Math.max(0, 1 - (now - current.fadingAt) / FADE_MS);
      return { performance: { clip: current.event.clip, elapsed, weight: fade }, event: current.event, progress: Math.min(1, elapsed / duration), pending: pending.length };
    },
    cancel(at: number) { pending = []; if (current && current.fadingAt === undefined) current.fadingAt = safeTime(at); },
    clear() { current = null; pending = []; },
    snapshot() { return { current: current?.event.id || null, clip: current?.event.clip || null, pending: pending.map(item => ({ id: item.id, clip: item.clip })) }; }
  };
}
