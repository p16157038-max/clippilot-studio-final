/** Trusted, pre-rendered frames from the same original HW12 3D rig shown in the UI. */
export const HW12_CHARACTER = {
  atlas: '/assets/character/xiaoying-motion-atlas.png',
  fallback: '/assets/character/xiaoying-director.png',
  columns: 8, rows: 6, frames: 48, fps: 24
} as const;

export function hw12CharacterFrameIndex(seconds: number): number {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return Math.floor(safe * HW12_CHARACTER.fps + 1e-7) % HW12_CHARACTER.frames;
}
