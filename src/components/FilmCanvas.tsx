import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { Project, Scene } from '../types';
import { DIMENSIONS, drawFrame } from '../lib/video';

const images = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string) {
  const cached = images.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => { images.delete(src); reject(new Error('無法讀取這張圖片，請在影像素材中更換。')); };
    image.src = src;
  });
  images.set(src, promise);
  return promise;
}

export default function FilmCanvas({ project, scene, time }: { project: Project; scene: Scene; time: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const asset = project.assets.find(row => row.id === scene.assetId);
  const [width, height] = DIMENSIONS[project.brief.aspect];

  useEffect(() => {
    let stale = false;
    async function render() {
      if (!asset) { setError('本幕尚未選擇圖片，請在影像素材中選擇。'); setLoading(false); return; }
      try {
        const image = await loadImage(asset.src);
        const character = project.style.characterInVideo ? await loadImage('/assets/character/director.png') : undefined;
        await document.fonts.ready;
        if (stale || !canvas.current) return;
        const context = canvas.current.getContext('2d', { alpha: false });
        if (!context) throw new Error('瀏覽器無法建立預覽畫布。');
        const index = project.scenes.findIndex(row => row.id === scene.id);
        const start = project.scenes.slice(0, index).reduce((sum, row) => sum + row.duration, 0);
        const progress = Math.max(0, Math.min(1, (time - start) / scene.duration));
        drawFrame(context, project, scene, image, width, height, progress, character);
        setError(''); setLoading(false);
      } catch (cause) { if (!stale) { setError(cause instanceof Error ? cause.message : '預覽讀取失敗。'); setLoading(false); } }
    }
    void render();
    return () => { stale = true; };
  }, [project, scene, time, asset, width, height]);

  return <div className="film-canvas-wrap"><canvas ref={canvas} width={width} height={height} role="img" aria-label={`${scene.title}：${project.brief.language === 'vi' ? scene.lineVi : scene.lineZh}。預覽與瀏覽器影片輸出使用相同版面。`} />{loading && <span className="canvas-loading"><LoaderCircle className="spin" size={20} /><span>正在準備畫面</span></span>}{error && <span className="canvas-error">{error}</span>}</div>;
}
