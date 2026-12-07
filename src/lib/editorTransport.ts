import type { Scene } from '../types';

/** Preview transport follows the same 24 fps scene boundaries as MP4 and SRT. */
export const EDITOR_FPS = 24;
export type EditorScene = Pick<Scene, 'id' | 'duration'>;
export interface EditorPosition { time: number; sceneId: string; index: number; localTime: number }

/** Invalid edits still leave a usable playhead while project validation reports them. */
export function sceneFrameCount(scene: Pick<Scene, 'duration'>): number {
  const frames = Math.round(scene.duration * EDITOR_FPS);
  return Number.isSafeInteger(frames) && frames > 0 ? frames : 1;
}

export function editorDuration(scenes: readonly EditorScene[]): number {
  return scenes.reduce((total, scene) => total + sceneFrameCount(scene), 0) / EDITOR_FPS;
}

export function sceneStartTime(scenes: readonly EditorScene[], sceneId: string): number {
  let frames = 0;
  for (const scene of scenes) {
    if (scene.id === sceneId) return frames / EDITOR_FPS;
    frames += sceneFrameCount(scene);
  }
  return 0;
}

/** Exact cuts belong to the following scene; the film endpoint stays on the last. */
export function editorPosition(scenes: readonly EditorScene[], requestedTime: number): EditorPosition {
  if (!scenes.length) return { time: 0, sceneId: '', index: -1, localTime: 0 };
  const totalFrames = scenes.reduce((total, scene) => total + sceneFrameCount(scene), 0);
  const boundedTime = Number.isNaN(requestedTime) ? 0 : Math.min(totalFrames / EDITOR_FPS, Math.max(0, requestedTime));
  // The tolerance absorbs floating-point roundoff in exact frame timestamps.
  const frame = Math.min(totalFrames, Math.floor(boundedTime * EDITOR_FPS + 1e-7));
  let startFrame = 0;
  for (let index = 0; index < scenes.length; index++) {
    const scene = scenes[index], endFrame = startFrame + sceneFrameCount(scene);
    if (frame < endFrame || index === scenes.length - 1) {
      return { time: frame / EDITOR_FPS, sceneId: scene.id, index, localTime: (frame - startFrame) / EDITOR_FPS };
    }
    startFrame = endFrame;
  }
  return { time: 0, sceneId: '', index: -1, localTime: 0 };
}

/** Resync by stable id after a move, or by the previous index after a deletion. */
export function seekEditorScene(scenes: readonly EditorScene[], sceneId: string, fallbackIndex = 0): EditorPosition {
  if (!scenes.length) return editorPosition(scenes, 0);
  const matchedIndex = scenes.findIndex(scene => scene.id === sceneId);
  const safeFallback = Number.isFinite(fallbackIndex) ? Math.trunc(fallbackIndex) : 0;
  const index = matchedIndex >= 0 ? matchedIndex : Math.min(scenes.length - 1, Math.max(0, safeFallback));
  return editorPosition(scenes, sceneStartTime(scenes, scenes[index].id));
}
