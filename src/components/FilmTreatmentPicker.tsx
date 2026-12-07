import { useEffect, useState } from 'react';
import { Check, Film, Pause, Play } from 'lucide-react';
import type { Project, Scene } from '../types';
import { useI18n } from '../lib/i18n';
import { sceneStartTime } from '../lib/editorTransport';
import FilmCanvas from './FilmCanvas';
import './FilmTreatmentPicker.css';

type Treatment = Project['style']['treatment'];
const names = {
  cinematic: ['電影敘事', 'Cinematic'],
  editorial: ['雜誌編排', 'Editorial'],
  kinetic: ['動態節奏', 'Kinetic'],
  classic: ['原始經典', 'Original classic'],
} as const;

export function filmTreatmentName(value: Treatment, locale: string): string {
  return names[value || 'classic'][locale === 'en' ? 1 : 0];
}

export default function FilmTreatmentPicker({ project, scene, onChange }: {
  project: Project;
  scene: Scene;
  onChange: (value: Treatment) => void;
}) {
  const { locale, t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(.45);
  const asset = project.assets.find(row => row.id === scene.assetId);
  const previewScene={...scene};delete previewScene.design;
  useEffect(() => {
    if (!playing) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setPlaying(false); return; }
    const start = performance.now();
    const timer = window.setInterval(() => setProgress(((performance.now() - start) / (scene.duration * 1000)) % 1), 100);
    return () => window.clearInterval(timer);
  }, [playing, scene.duration]);
  const time = sceneStartTime(project.scenes, scene.id) + scene.duration * progress;
  const choices = [
    { id: 'cinematic' as const, description: t('沉浸滿版、景框與漸進字幕，讓影像主導故事。', 'Immersive photography, framing and gradual caption entrances.') },
    { id: 'editorial' as const, description: t('圖文分欄、象牙白留白與交替版面，像一本會動的品牌誌。', 'Split photography and type, ivory space and alternating magazine layouts.') },
    { id: 'kinetic' as const, description: t('大字、色塊與移動影像卡，讓短句與視覺節奏一起出場。', 'Bold type, graphic blocks and moving photo cards for a lively rhythm.') },
    { id: undefined, description: t('保留舊版的滿版照片、固定下方字幕與緩慢運鏡。', 'The existing full-frame photo, lower captions and gentle camera treatment.') },
  ];

  return <div className="ftp-picker">
    <div className="ftp-heading"><div><span className="eyebrow">{t('為同一段故事，選擇不同的視覺語言', 'A DIFFERENT VISUAL LANGUAGE FOR THE SAME STORY')}</span><h2>{t('先看差異，再選風格。', 'See the difference. Choose your film.')}</h2><p>{t('以下使用目前這一幕的同一張照片與字幕。選擇後，整片預覽與 MP4 都會採用此編排。', 'Each preview uses this scene’s same photo and captions. Your choice applies to the full-film preview and the MP4.')}</p></div><button className="ftp-motion-button" disabled={!asset} aria-pressed={playing} onClick={() => { if (playing) setProgress(.45); setPlaying(!playing); }}>{playing ? <Pause size={15}/> : <Play size={15}/>} {playing ? t('暫停比較', 'Pause comparison') : t('預覽動態', 'Preview motion')}</button></div>
    <div className="ftp-scene"><Film size={15}/><span>{t('比較中的分鏡', 'Comparing scene')} · {scene.title}</span><span>{project.brief.aspect}</span></div>
    <div className="ftp-grid">
      {choices.map(choice => {
        const selected = !scene.design&&project.style.treatment === choice.id;
        const label = filmTreatmentName(choice.id, locale);
        return <button key={choice.id || 'classic'} className={`ftp-card ${selected ? 'ftp-selected' : ''}`} aria-pressed={selected} aria-label={t(`套用影片風格：${label}`, `Apply film style: ${label}`)} onClick={() => onChange(choice.id)}>
          <span className={`ftp-image ftp-ratio-${project.brief.aspect.replace(':', '-')}`}>
            {asset ? <FilmCanvas project={{ ...project, style: { ...project.style, treatment: choice.id } }} scene={previewScene} time={time}/> : <span className="ftp-empty">{t('先為這一幕選擇圖片，即可比較實際畫面。', 'Choose an image for this scene to compare the actual frames.')}</span>}
          </span>
          <span className="ftp-card-title"><strong>{label}</strong>{selected && <span><Check size={14}/>{t('使用中', 'In use')}</span>}</span>
          <span className="ftp-card-description">{choice.description}</span>
        </button>;
      })}
    </div>
    <div className="ftp-explainer"><strong>{t('故事方向決定「說什麼」，影片風格決定「如何呈現」。', 'Directions shape the story. Film styles shape its presentation.')}</strong><p>{scene.design?t('這會把創作方案的逐幕編排改為整片統一風格；原稿會先備份。文案、圖片、時長及來源保留。若要保留不同場景的版型，請返回編輯器逐幕調整。','This replaces the creator plan’s scene compositions with one film-wide style, after a backup. Copy, photos, timing and sources stay intact. To keep varied scene layouts, return to the editor and adjust each scene.'):t('此處只更換視覺編排與入場動畫，保留你寫好的文案、圖片、分鏡時長與來源。使用原始照片製作動態圖像，不會生成新的拍攝畫面。', 'This changes composition and entrance animation while preserving your copy, photos, scene lengths and sources. It creates motion graphics from your photos rather than generating new footage.')}</p></div>
  </div>;
}
