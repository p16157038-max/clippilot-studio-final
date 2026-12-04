import type { Project, Scene, SceneMotion } from '../types';

export const MOTION_PRESETS = ['push-in', 'pull-out', 'pan-left', 'pan-right', 'still'] as const;
const FPS = 24;
const clamp = (value: number, lower: number, upper: number) => Math.min(upper, Math.max(lower, value));

/** The optional object is strict so a misspelled setting cannot disappear on export. */
export function isSceneMotion(value: unknown): value is SceneMotion {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const motion = value as Record<string, unknown>;
  return Object.keys(motion).length === 3
    && Object.keys(motion).every(key => ['preset', 'intensity', 'fade'].includes(key))
    && MOTION_PRESETS.includes(motion.preset as SceneMotion['preset'])
    && typeof motion.intensity === 'number' && Number.isFinite(motion.intensity) && motion.intensity >= 0 && motion.intensity <= 1
    && typeof motion.fade === 'boolean';
}

export interface MotionFrame { x: number; y: number; width: number; height: number; opacity: number }

/** Use an elapsed frame index in preview and encoding, including the true last fade frame. */
export function sceneFrameProgress(scene: Pick<Scene, 'duration' | 'motion'>, elapsedFrames: number): number {
  const frames = Math.max(1, Math.round(scene.duration * FPS));
  return clamp(elapsedFrames / (scene.motion ? Math.max(1, frames - 1) : frames), 0, 1);
}

/** Quantized cumulative scene starts match MP4/SRT, even for fractional durations. */
export function sceneProgressAtTime(project: Project, sceneId: string, time: number): number {
  const absoluteFrame = Math.floor((Number.isFinite(time) ? time : 0) * FPS + 1e-7);
  let startFrame = 0;
  for (const scene of project.scenes) {
    const frames = Math.max(1, Math.round(scene.duration * FPS));
    if (scene.id === sceneId) return sceneFrameProgress(scene, clamp(absoluteFrame - startFrame, 0, frames - 1));
    startFrame += frames;
  }
  return 0;
}

/** Six original poses, with a brief blink, repeat on a three-second idle cycle. */
export function characterFrameIndex(seconds: number): number {
  const remainder = Number.isFinite(seconds) ? seconds % 3 : 0;
  const time = remainder < 0 ? remainder + 3 : remainder;
  return time < 1.2 ? 0 : time < 1.6 ? 1 : time < 1.9 ? 2 : time < 2.05 ? 3 : time < 2.4 ? 4 : 5;
}

/** Destination image rectangle. New moves always cover the entire output frame. */
export function motionFrame(imageWidth: number, imageHeight: number, width: number, height: number, progress: number, motion?: SceneMotion): MotionFrame {
  if (![imageWidth, imageHeight, width, height].every(value => Number.isFinite(value) && value > 0)) throw new RangeError('Image and output dimensions must be positive finite numbers.');
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  const cover = Math.max(width / imageWidth, height / imageHeight);
  // Preserve the original browser renderer for projects created before motion settings.
  if (motion === undefined) {
    const scale = cover * (1.035 + p * .04);
    return { x: (width - imageWidth * scale) / 2, y: (height - imageHeight * scale) / 2 - p * height * .012, width: imageWidth * scale, height: imageHeight * scale, opacity: 1 };
  }
  if (!isSceneMotion(motion)) throw new RangeError('Invalid scene camera motion settings.');
  const eased = .5 - Math.cos(p * Math.PI) / 2;
  const amount = .18 * motion.intensity;
  const zoom = motion.preset === 'push-in' ? 1 + amount * eased
    : motion.preset === 'pull-out' ? 1 + amount * (1 - eased)
    : motion.preset === 'still' ? 1 : 1 + amount;
  const drawnWidth = imageWidth * cover * zoom, drawnHeight = imageHeight * cover * zoom;
  const extraX = Math.max(0, drawnWidth - width), extraY = Math.max(0, drawnHeight - height);
  let x = -extraX / 2;
  if (motion.preset === 'pan-left' || motion.preset === 'pan-right') {
    const travel = Math.min(extraX, width * .22 * motion.intensity);
    x += (motion.preset === 'pan-left' ? 1 : -1) * (.5 - eased) * travel;
  }
  const edge = clamp(Math.min(p / .12, (1 - p) / .12), 0, 1);
  return { x: clamp(x, -extraX, 0) || 0, y: -extraY / 2 || 0, width: drawnWidth, height: drawnHeight, opacity: motion.fade ? edge * edge * (3 - 2 * edge) : 1 };
}

export type MotionStylePreset = 'signature' | 'editorial' | 'social';

/** Motion alone changes; source claims, images, scene identities and timings stay intact. */
export function applyMotionPreset(project: Project, preset: MotionStylePreset): Project {
  if (!['signature', 'editorial', 'social'].includes(preset)) throw new RangeError('Unknown motion style preset.');
  const patterns: Record<MotionStylePreset, SceneMotion[]> = {
    signature: [{ preset: 'push-in', intensity: .35, fade: true }, { preset: 'pull-out', intensity: .3, fade: true }],
    editorial: [{ preset: 'pan-left', intensity: .4, fade: true }, { preset: 'still', intensity: 0, fade: true }, { preset: 'pan-right', intensity: .4, fade: true }],
    social: [{ preset: 'push-in', intensity: .8, fade: false }, { preset: 'pan-left', intensity: .75, fade: false }, { preset: 'pan-right', intensity: .75, fade: false }],
  };
  const next = structuredClone(project), pattern = patterns[preset];
  next.scenes = next.scenes.map((scene, index) => ({ ...scene, motion: { ...pattern[index % pattern.length] } }));
  return next;
}

/** Round each scene to a whole beat group, then shorten the longest groups to fit 120s. */
export function alignProjectToBeat(project: Project, bpm: number, beats = 4): Project {
  if (!Number.isFinite(bpm) || bpm <= 0 || !Number.isFinite(beats) || beats <= 0) throw new RangeError('Tempo and beats per group must be positive finite numbers.');
  if (!project.scenes.length || project.scenes.length > 20) throw new RangeError('Beat alignment requires 1 to 20 scenes.');
  const groupFrames = 60 / bpm * beats * FPS;
  if (!Number.isFinite(groupFrames) || groupFrames <= 0 || 480 / groupFrames > Number.MAX_SAFE_INTEGER) throw new RangeError('The selected beat spacing cannot be represented safely.');
  // A maximum of 457 distinct frame durations keeps this bounded for any tempo.
  const allowed = [...new Set(Array.from({ length: 457 }, (_, index) => {
    const groups = Math.max(1, Math.round((index + FPS) / groupFrames));
    return Math.round(groups * groupFrames);
  }).filter(frames => frames >= FPS && frames <= 20 * FPS))].sort((a, b) => a - b);
  if (!allowed.length || allowed[0] * project.scenes.length > 120 * FPS) throw new RangeError('These beat groups cannot fit the scene and 120-second film limits. Choose a faster tempo or fewer beats per group.');
  const indices = project.scenes.map(scene => {
    if (!Number.isFinite(scene.duration) || scene.duration < 1 || scene.duration > 20) throw new RangeError('Scene durations must be between 1 and 20 seconds.');
    const target = scene.duration * FPS;
    let closest = 0;
    for (let i = 1; i < allowed.length; i++) if (Math.abs(allowed[i] - target) <= Math.abs(allowed[closest] - target)) closest = i;
    return closest;
  });
  let total = indices.reduce((sum, index) => sum + allowed[index], 0);
  while (total > 120 * FPS) {
    let longest = -1;
    for (let i = 0; i < indices.length; i++) if (indices[i] > 0 && (longest < 0 || allowed[indices[i]] > allowed[indices[longest]])) longest = i;
    if (longest < 0) throw new RangeError('These beat groups cannot fit within 120 seconds.');
    total -= allowed[indices[longest]] - allowed[indices[longest] - 1];
    indices[longest]--;
  }
  const next = structuredClone(project);
  next.scenes = next.scenes.map((scene, i) => ({ ...scene, duration: allowed[indices[i]] / FPS }));
  next.brief.duration = total / FPS;
  return next;
}
