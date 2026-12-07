import type { Project, Scene } from '../types';
import { motionFrame } from './motion';
import specs from './creator-frame-spec.json';

export const CREATOR_LAYOUTS=['hero','detail','split','poster','quote','steps','comparison','end-card'] as const;
export const CREATOR_ANIMATIONS=['fade','rise','typewriter','pop'] as const;
export const CREATOR_TRANSITIONS=['cut','fade','wipe'] as const;
export const CREATOR_ROLES=['hook','problem','reveal','proof','process','choice','cta'] as const;
export interface FrameRect { x:number;y:number;width:number;height:number }
export interface CreatorFramePlan {
  layout:typeof CREATOR_LAYOUTS[number];photo:FrameRect;second:FrameRect;caption:FrameRect;secondary:FrameRect;brand:FrameRect;character:FrameRect;
  background:string;foreground:string;accent:string;index:number;captionSize:number;secondarySize:number;brandSize:number;
  textOpacity:number;textFraction:number;opacity:number;wipe:number;entry:number;progress:number;light:boolean;
}
const clamp=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
export function isSceneDesign(value:unknown):value is NonNullable<Scene['design']>{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const v=value as Record<string,unknown>;
  return Object.keys(v).every(k=>['layout','animation','transition','role','secondaryAssetId','photoFit'].includes(k))
    && CREATOR_LAYOUTS.includes(v.layout as never)&&CREATOR_ANIMATIONS.includes(v.animation as never)&&CREATOR_TRANSITIONS.includes(v.transition as never)&&CREATOR_ROLES.includes(v.role as never)
    && (!('secondaryAssetId'in v)||(typeof v.secondaryAssetId==='string'&&v.secondaryAssetId.length>0&&v.secondaryAssetId.length<=100))
    && (!('photoFit'in v)||v.photoFit==='cover'||v.photoFit==='contain');
}

/** Photo/caption geometry and animation timing are independently reproducible by the native renderer. */
export function creatorFramePlan(project:Project,scene:Scene,width:number,height:number,progress:number):CreatorFramePlan{
  if(!isSceneDesign(scene.design))throw new RangeError('Invalid creator scene design');
  if(![width,height].every(v=>Number.isFinite(v)&&v>0))throw new RangeError('Invalid film dimensions');
  const p=clamp(progress),seconds=p*scene.duration,entry=1-(1-clamp(seconds/.6))**3;
  const ratio=height>width*1.1?'portrait':width>height*1.1?'landscape':'square';
  const spec=specs[scene.design.layout],layout=spec[ratio];
  const rect=(v:number[]):FrameRect=>({x:v[0]*width,y:v[1]*height,width:v[2]*width,height:v[3]*height});
  const photo=rect(layout.photo),second=rect(layout.second),caption=rect(layout.caption),secondary=rect(layout.secondary);
  const index=Math.max(0,project.scenes.findIndex(row=>row.id===scene.id));
  const ink=project.style.theme==='sage'?'#102d29':project.style.theme==='noir'?'#14131b':'#271d2c',ivory='#f4eddf',accent=project.style.theme==='sage'?'#c3d5ad':'#e0c79c';
  if(scene.design.layout==='poster')photo.x+=(index%2?-1:1)*width*.08*(1-entry);
  if(scene.design.layout==='split'){photo.y+=height*.05*(1-entry);second.y-=height*.05*(1-entry);}
  if(scene.design.layout==='end-card'){const shrink=.82+.18*entry;photo.x+=photo.width*(1-shrink)/2;photo.y+=photo.height*(1-shrink)/2;photo.width*=shrink;photo.height*=shrink;}
  const animation=scene.design.animation;
  if(animation==='rise'){caption.y+=height*.055*(1-entry);secondary.y+=height*.035*(1-entry);}
  if(animation==='pop'){
    const t=clamp(seconds/.55),scale=t===1?1:.75+.25*entry+.08*Math.sin(t*Math.PI);
    for(const box of[caption,secondary]){const cx=box.x+box.width/2,cy=box.y+box.height/2;box.width*=scale;box.height*=scale;box.x=cx-box.width/2;box.y=cy-box.height/2;}
  }
  const opacity=scene.design.transition==='fade'?Math.min(clamp(seconds/.22),clamp((scene.duration-seconds)/.22)):1;
  const character={x:width*.80,y:height*.03,width:width*.13,height:height*.10};
  return {layout:scene.design.layout,photo,second,caption,secondary,brand:{x:width*.065,y:height*.057,width:width*.66,height:height*.045},character,
    background:spec.light?ivory:ink,foreground:spec.light?ink:ivory,accent,index,captionSize:Math.min(width,height)*spec.font,secondarySize:Math.min(width,height)*.026,brandSize:Math.min(width,height)*.027,
    textOpacity:animation==='fade'||animation==='rise'?entry:1,textFraction:animation==='typewriter'?clamp(seconds/.9):1,opacity,wipe:scene.design.transition==='wipe'?clamp(seconds/.4):1,entry,progress:p,light:spec.light};
}

/** Latin words stay intact; CJK can break between characters and oversized words can still fit. */
export function wrapCreatorText(content:string,width:number,measure:(text:string)=>number):string[]{
  const tokens:string[]=[];let token='';
  const flush=()=>{if(token){tokens.push(token);token='';}};
  for(const char of content){
    if(char==='\n'||/\s/u.test(char)||/[\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufe30-\ufeef]/u.test(char)){flush();tokens.push(char);}else token+=char;
  }
  flush();const rows:string[]=[];let line='';
  for(const part of tokens){
    if(part==='\n'){rows.push(line.trimEnd());line='';continue;}
    if(!line&&/^\s+$/u.test(part))continue;
    if(line&&measure(line+part)>width){rows.push(line.trimEnd());line='';if(/^\s+$/u.test(part))continue;}
    if(measure(part)>width){
      for(const char of part){if(line&&measure(line+char)>width){rows.push(line.trimEnd());line='';}line+=char;}
    }else line+=part;
  }
  if(line)rows.push(line.trimEnd());return rows;
}
function text(ctx:CanvasRenderingContext2D,content:string,box:FrameRect,size:number,color:string,weight=500,opacity=1,fraction=1){
  let n=Math.max(10,size),rows:string[]=[];do{ctx.font=`${weight} ${n}px "Noto Sans TC","Microsoft JhengHei",Arial,sans-serif`;rows=wrapCreatorText(content,box.width,value=>ctx.measureText(value).width);if(rows.length*n*1.21<=box.height)break;n-=1;}while(n>8);
  let remaining=Math.ceil(Array.from(content).length*fraction);
  ctx.save();ctx.globalAlpha*=opacity;ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();ctx.fillStyle=color;ctx.textBaseline='top';
  for(const[rowIndex,row]of rows.entries()){const chars=Array.from(row),shown=chars.slice(0,remaining).join('');remaining=Math.max(0,remaining-chars.length);ctx.fillText(shown,box.x,box.y+rowIndex*n*1.21);}ctx.restore();
}
/** Contain keeps source posters intact; camera fades still affect the entire shot. */
export function creatorPhotoFrame(imageWidth:number,imageHeight:number,width:number,height:number,scene:Scene,p:number,extraZoom=1){
  const camera=motionFrame(imageWidth,imageHeight,width,height,p,scene.motion);
  if(scene.design?.photoFit==='contain'){
    const scale=Math.min(width/imageWidth,height/imageHeight),w=imageWidth*scale,h=imageHeight*scale;
    return {x:(width-w)/2,y:(height-h)/2,width:w,height:h,opacity:camera.opacity};
  }
  const w=camera.width*extraZoom,h=camera.height*extraZoom;
  return {...camera,x:camera.x-(w-camera.width)/2,y:camera.y-(h-camera.height)/2,width:w,height:h};
}
function photograph(ctx:CanvasRenderingContext2D,image:HTMLImageElement,box:FrameRect,scene:Scene,p:number,extraZoom=1){
  if(box.width<=0||box.height<=0)return;
  const f=creatorPhotoFrame(image.naturalWidth,image.naturalHeight,box.width,box.height,scene,p,extraZoom);
  ctx.save();ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();ctx.drawImage(image,box.x+f.x,box.y+f.y,f.width,f.height);ctx.restore();
}

/** Actual creator frame. Graphic text is authored content; no inferred testimonial or efficacy claims. */
export function drawCreatorFrame(ctx:CanvasRenderingContext2D,project:Project,scene:Scene,image:HTMLImageElement,width:number,height:number,progress:number,secondaryImage?:HTMLImageElement):{character:FrameRect;opacity:number}{
  const plan=creatorFramePlan(project,scene,width,height,progress),s=Math.min(width,height),primary=project.brief.language==='vi'?scene.lineVi:scene.lineZh;
  ctx.fillStyle=plan.background;ctx.fillRect(0,0,width,height);ctx.save();ctx.beginPath();ctx.rect(0,0,width*plan.wipe,height);ctx.clip();
  if(['poster','steps','end-card'].includes(plan.layout)){ctx.fillStyle=plan.accent;ctx.fillRect(0,height*.12,width*.025,height*.76);}
  if(plan.layout==='quote'){
    ctx.fillStyle=plan.accent;ctx.fillRect(width*.065,height*.145,width*.12,height*.009);
    ctx.globalAlpha=.09;ctx.font=`800 ${s*.44}px Arial`;ctx.textBaseline='top';ctx.fillText('?',width*.035,height*.13);ctx.globalAlpha=1;
  }
  photograph(ctx,image,plan.photo,scene,progress);
  if(plan.second.width>0){
    ctx.fillStyle=plan.background;ctx.fillRect(plan.second.x-s*.008,plan.second.y-s*.008,plan.second.width+s*.016,plan.second.height+s*.016);
    photograph(ctx,secondaryImage||image,plan.second,scene,progress,plan.layout==='detail'&&!secondaryImage?1.8:1);
  }
  if(plan.layout==='hero'){
    const shade=ctx.createLinearGradient(0,0,0,height);shade.addColorStop(0,'rgba(12,9,18,.5)');shade.addColorStop(.35,'rgba(12,9,18,.03)');shade.addColorStop(.60,'rgba(12,9,18,.35)');shade.addColorStop(1,'rgba(12,9,18,.96)');ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
  }
  if(plan.layout==='detail'){
    ctx.strokeStyle=plan.accent;ctx.lineWidth=s*.006;ctx.strokeRect(plan.second.x,plan.second.y,plan.second.width,plan.second.height);
    ctx.fillStyle=plan.foreground;for(let i=0;i<7;i++)ctx.fillRect(plan.photo.x+i*plan.photo.width/7,plan.photo.y-s*.015,s*.026,s*.006);
  }
  if(plan.layout==='comparison'){
    ctx.fillStyle=plan.accent;ctx.fillRect(width*.496,height*.17,width*.008,height*.43);
    const labelY=Math.max(plan.photo.y+plan.photo.height,plan.second.y+plan.second.height)+height*.025;
    text(ctx,'A',{x:plan.photo.x,y:labelY,width:plan.photo.width,height:height*.04},s*.025,plan.foreground,700);
    text(ctx,'B',{x:plan.second.x,y:labelY,width:plan.second.width,height:height*.04},s*.025,plan.foreground,700);
  }
  if(plan.layout==='steps'){
    const count=project.scenes.filter(row=>row.design?.role==='process').length,processIndex=project.scenes.slice(0,plan.index+1).filter(row=>row.design?.role==='process').length;
    const label=scene.design?.role==='process'?`${String(Math.max(1,processIndex)).padStart(2,'0')} / ${String(Math.max(1,count)).padStart(2,'0')}`:String(plan.index+1).padStart(2,'0');
    text(ctx,label,{x:plan.caption.x,y:plan.caption.y-height*.075,width:plan.caption.width,height:height*.06},s*.052,plan.foreground,800);
  }
  if(plan.layout==='poster'){ctx.strokeStyle=plan.foreground;ctx.lineWidth=Math.max(1,s*.002);ctx.strokeRect(plan.photo.x-s*.015,plan.photo.y+s*.015,plan.photo.width,plan.photo.height);}
  if(plan.layout==='end-card'){
    const by=height>width*1.1?height*.57:height===width?height*.615:height*.20;
    text(ctx,project.product,{x:height>width*1.1?width*.10:height===width?width*.10:width*.51,y:by,width:height>=width?width*.8:width*.42,height:height*.07},s*.034,plan.foreground,600);
  }
  const fg=plan.layout==='hero'?'#f4eddf':plan.foreground;
  text(ctx,project.brand,plan.brand,plan.brandSize,fg,600);
  text(ctx,primary,plan.caption,plan.captionSize,fg,['poster','quote','steps'].includes(plan.layout)?800:500,plan.textOpacity,plan.textFraction);
  if(project.brief.language==='both')text(ctx,scene.lineVi,plan.secondary,plan.secondarySize,fg,400,plan.textOpacity,plan.textFraction);
  ctx.fillStyle=plan.accent;ctx.fillRect(width*.065,height*.965,width*.87*plan.progress,Math.max(2,height*.003));
  ctx.restore();const camera=motionFrame(image.naturalWidth,image.naturalHeight,plan.photo.width,plan.photo.height,progress,scene.motion);return {character:plan.character,opacity:Math.min(plan.opacity,camera.opacity)};
}
