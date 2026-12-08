import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { Project, Scene } from '../types';
import { DIMENSIONS, drawFrame } from '../lib/video';
import { sceneProgressAtTime } from '../lib/motion';
import { HW12_CHARACTER } from '../lib/character';
import { useI18n } from '../lib/i18n';
import {sceneCaption} from '../lib/captions';
import {prepareVideoFonts} from '../lib/videoTypography';

const images = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string) {
  const cached = images.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => { images.delete(src); reject(new Error('image-read')); };
    image.src = publicAssetUrl(src);
  });
  images.set(src, promise);
  return promise;
}

export default function FilmCanvas({ project, scene, time }: { project: Project; scene: Scene; time: number }) {
  const { locale, t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const asset = project.assets.find(row => row.id === scene.assetId);
  const [width, height] = DIMENSIONS[project.brief.aspect];

  useEffect(() => {
    let stale = false;
    async function render() {
      if (!asset) { setError(t("本幕尚未選擇圖片，請在影像素材中選擇。", "This scene has no image yet. Choose one from your image assets.")); setLoading(false); return; }
      try {
        const image = await loadImage(asset.src);
        const secondaryAsset=project.assets.find(row=>row.id===scene.design?.secondaryAssetId);
        const secondary=secondaryAsset?await loadImage(secondaryAsset.src):undefined;
        const character = project.style.characterInVideo ? await loadImage(HW12_CHARACTER.atlas).catch(() => loadImage(HW12_CHARACTER.fallback)) : undefined;
        await prepareVideoFonts(project);
        await document.fonts.ready;
        if (stale || !canvas.current) return;
        const context = canvas.current.getContext('2d', { alpha: false });
        if (!context) throw new Error(t("瀏覽器無法建立預覽畫布。", "The browser could not create a preview canvas."));
        const progress = sceneProgressAtTime(project, scene.id, time);
        drawFrame(context, project, scene, image, width, height, progress, character,secondary);
        setError(''); setLoading(false);
      } catch (cause) { if (!stale) { setError(cause instanceof Error && cause.message === "image-read" ? t("無法讀取這張圖片，請在影像素材中更換。", "This image could not be loaded. Replace it in your image assets.") : cause instanceof Error ? cause.message : t("預覽讀取失敗。", "The preview could not be loaded.")); setLoading(false); } }
    }
    void render();
    return () => { stale = true; };
  }, [project, scene, time, asset, width, height, locale]);

  return <div className="film-canvas-wrap"><canvas ref={canvas} width={width} height={height} role="img" aria-label={`${scene.title}: ${sceneCaption(project,scene)}. ${t("預覽與瀏覽器影片輸出使用相同版面。", "Preview and browser video export use the same layout.")}`} />{loading && <span className="canvas-loading"><LoaderCircle className="spin" size={20} /><span>{t("正在準備畫面", "Preparing the frame")}</span></span>}{error && <span className="canvas-error">{error}</span>}</div>;
}
