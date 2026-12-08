import type { Project, Scene, VideoTreatment } from '../types';
import specs from './treatment-spec.json';
import { motionFrame } from './motion';
import {sceneCaption} from './captions';
import {drawCreatorText} from './creatorFrames';

export const VIDEO_TREATMENTS = ['cinematic', 'editorial', 'kinetic'] as const;
export const isVideoTreatment = (value: unknown): value is VideoTreatment => VIDEO_TREATMENTS.includes(value as VideoTreatment);
export interface Rect { x: number; y: number; width: number; height: number }
export interface TreatmentPlan {
  treatment: VideoTreatment; background: string; foreground: string; accent: string;
  image: Rect; caption: Rect; secondary: Rect; brand: Rect; character: Rect;
  index: number; reveal: number; progress: number; captionSize: number; secondarySize: number; brandSize: number;
}
const clamp = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));

/** Normalized specification is also read by the native renderer. Never infer layout from authored copy. */
export function treatmentPlan(project: Project, scene: Scene, width: number, height: number, progress: number): TreatmentPlan {
  const treatment = project.style.treatment;
  if (!isVideoTreatment(treatment)) throw new RangeError('Unknown film treatment');
  if (![width, height].every(x => Number.isFinite(x) && x > 0)) throw new RangeError('Invalid film dimensions');
  const spec = specs[treatment], ratio = height > width * 1.1 ? 'portrait' : width > height * 1.1 ? 'landscape' : 'square';
  const layout = spec[ratio], p = clamp(progress), index = Math.max(0, project.scenes.findIndex(s => s.id === scene.id));
  const reveal = 1 - (1 - clamp(p * scene.duration / .55)) ** 3;
  const rect = (values: number[]): Rect => ({x:values[0]*width,y:values[1]*height,width:values[2]*width,height:values[3]*height});
  const image = rect(layout.image), caption = rect(layout.caption), secondary = rect(layout.secondary), brand = rect(layout.brand);
  if (treatment === 'editorial' && ratio === 'landscape' && index % 2) {
    for (const area of [image,caption,secondary,brand]) area.x = width - area.x - area.width;
  }
  // An entrance within this shot; the selected camera move still controls its photo crop.
  if (treatment === 'editorial') image.y += height * .025 * (1 - reveal);
  if (treatment === 'kinetic') { image.x += (index % 2 ? -1 : 1) * width * .10 * (1 - reveal); caption.x += width * .06 * (1 - reveal); }
  const ivory = '#f4eddf', ink = project.style.theme === 'sage' ? '#102d29' : project.style.theme === 'noir' ? '#121218' : '#271d2c';
  const accent = project.style.theme === 'sage' ? '#c3d5ad' : '#e0c79c';
  const character = treatment==='cinematic'
    ? {x:width*.78,y:height*.39,width:width*.18,height:height*.19}
    : {x:image.x+image.width*.72,y:image.y+image.height*.48,width:image.width*.25,height:Math.min(height*.19,image.height*.47)};
  return { treatment, background:treatment==='editorial'?ivory:ink, foreground:treatment==='editorial'?ink:ivory, accent,
    image,caption,secondary,brand,index,reveal,progress:p,
    captionSize:Math.min(width,height)*spec.font,secondarySize:Math.min(width,height)*spec.secondaryFont,brandSize:Math.min(width,height)*spec.brandFont,
    character };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[]=[]; let line='';
  for (const c of text) { if(c==='\n'){result.push(line);line='';continue;} if(line&&ctx.measureText(line+c).width>maxWidth){result.push(line);line=c;}else line+=c; }
  if(line)result.push(line); return result;
}
function textIn(ctx: CanvasRenderingContext2D, text: string, box: Rect, size: number, color: string, serif=false, weight=500,project?:Project,role:'headline'|'support'|'brand'='headline'): void {
  if(project?.style.typography){drawCreatorText(ctx,text,box,size,color,weight,1,1,project,role);return;}
  let fontSize=Math.max(10,size), rows:string[]=[];
  const family=serif?'"Noto Serif TC", "Microsoft JhengHei", serif':'"Noto Sans TC", "Microsoft JhengHei", Arial, sans-serif';
  do { ctx.font=`${weight} ${fontSize}px ${family}`; rows=wrap(ctx,text,box.width); if(rows.length*fontSize*1.23<=box.height)break; fontSize-=1; }while(fontSize>8);
  ctx.save();ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();ctx.textBaseline='top';ctx.fillStyle=color;
  rows.forEach((row,i)=>ctx.fillText(row,box.x,box.y+i*fontSize*1.23));ctx.restore();
}

/** Real output composition, shared by FilmCanvas, the chooser thumbnails and browser MP4 encoding. */
export function drawTreatment(ctx: CanvasRenderingContext2D, project: Project, scene: Scene, image: HTMLImageElement, width: number, height: number, progress: number): TreatmentPlan {
  const plan=treatmentPlan(project,scene,width,height,progress), {image:box}=plan;
  ctx.fillStyle=plan.background;ctx.fillRect(0,0,width,height);
  if(plan.treatment==='kinetic'){
    ctx.fillStyle=plan.accent;
    if(width>height*1.1)ctx.fillRect(width*.555,height*.20,width*.42,height*.73);
    else ctx.fillRect(width*.045,height*.625,width*.91,height*.325);
    ctx.fillStyle='rgba(224,199,156,.12)';ctx.font=`800 ${Math.min(width,height)*.24}px Arial`;ctx.textBaseline='top';ctx.fillText(String(plan.index+1).padStart(2,'0'),width*.035,height*.12);
  }
  ctx.save();ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();
  const camera=motionFrame(image.naturalWidth,image.naturalHeight,box.width,box.height,progress,scene.motion);
  ctx.drawImage(image,box.x+camera.x,box.y+camera.y,camera.width,camera.height);ctx.restore();
  if(plan.treatment==='cinematic'){
    const shade=ctx.createLinearGradient(0,0,0,height);shade.addColorStop(0,'rgba(8,8,14,.64)');shade.addColorStop(.35,'rgba(8,8,14,.03)');shade.addColorStop(.58,'rgba(8,8,14,.25)');shade.addColorStop(1,'rgba(8,8,14,.96)');ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle='rgba(224,199,156,.55)';ctx.lineWidth=Math.max(1,width*.001);ctx.strokeRect(width*.035,height*.025,width*.93,height*.95);
    ctx.fillStyle=plan.accent;ctx.fillRect(plan.caption.x,plan.caption.y-height*.025,width*.075*plan.reveal,Math.max(2,height*.002));
    // Restrained entrance: the copy settles without changing its actual content.
    plan.caption.y+=height*.018*(1-plan.reveal);
  }else if(plan.treatment==='editorial'){
    ctx.strokeStyle=plan.accent;ctx.lineWidth=Math.max(1,width*.0015);ctx.strokeRect(box.x,box.y,box.width,box.height);
    ctx.fillStyle=plan.foreground;ctx.fillRect(plan.caption.x,plan.caption.y-height*.028,Math.min(width*.1,plan.caption.width),Math.max(2,height*.002));
  }else{
    ctx.fillStyle=plan.foreground;ctx.fillRect(width*.045,height*.967,width*.91*plan.progress,Math.max(2,height*.005));
  }
  const primary=sceneCaption(project,scene);
  textIn(ctx,project.brand,plan.brand,plan.brandSize,plan.foreground,false,600,project,'brand');
  textIn(ctx,primary,plan.caption,plan.captionSize,plan.treatment==='kinetic'?plan.background:plan.foreground,plan.treatment!=='kinetic',plan.treatment==='kinetic'?800:500,project);
  if(project.brief.language==='both')textIn(ctx,scene.lineVi,plan.secondary,plan.secondarySize,plan.treatment==='kinetic'?plan.background:plan.foreground,false,400,project,'support');
  const indicator={x:width*.86,y:height*.035,width:width*.09,height:height*.028};
  textIn(ctx,`${String(plan.index+1).padStart(2,'0')} / ${String(project.scenes.length).padStart(2,'0')}`,indicator,Math.min(width,height)*.016,plan.treatment==='editorial'?plan.foreground:plan.accent);
  return plan;
}
