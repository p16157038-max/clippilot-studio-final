import { createHW12AvatarStage, type AvatarIntent } from './avatar-rig';
import { AVATAR_ACTION_CLIPS, type AvatarActionClip } from './avatar-performance';

/** Rasterize our original code-native rig; no uploaded image is modified. */
export async function exportAvatarAtlas(intent: AvatarIntent, onProgress?: (progress: number) => void, signal?: AbortSignal, clip?: AvatarActionClip) {
  const columns = 8, frameWidth = 192, frameHeight = 256, fps = 24;
  const frameCount = clip ? Math.ceil(AVATAR_ACTION_CLIPS[clip].duration * fps) + 1 : 48;
  const rows = Math.ceil(frameCount / columns);
  const output = document.createElement('canvas');
  output.width = columns * frameWidth; output.height = rows * frameHeight;
  const context = output.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  const surface = document.createElement('canvas');
  const stage = createHW12AvatarStage(surface, frameWidth, frameHeight);
  try {
    for (let frame = 0; frame < frameCount; frame++) {
      signal?.throwIfAborted();
      stage.render(frame / fps, intent, { x: 0, y: 0 }, undefined, clip ? { clip, elapsed: frame / fps } : undefined);
      context.drawImage(surface, frame % columns * frameWidth, Math.floor(frame / columns) * frameHeight, frameWidth, frameHeight);
      onProgress?.((frame + 1) / frameCount);
      if (frame % 4 === 3) await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
    signal?.throwIfAborted();
    const image = await new Promise<Blob>((resolve, reject) => output.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
    return {
      image,
      metadata: {
        schemaVersion: 1, characterId: 'xiaoying-hw12', intent, clip, loop: !clip,
        source: 'Original procedural 3D rig derived from the HW12 camera identity',
        columns, rows, frameWidth, frameHeight, frameCount, fps, duration: frameCount / fps,
        alpha: true, generatedAt: new Date().toISOString()
      }
    };
  } finally { stage.dispose(); surface.width = 0; surface.height = 0; }
}
