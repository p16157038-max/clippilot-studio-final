import type { Project, Scene } from '../types';
import { motionFrame } from './motion';
import specs from './creator-frame-spec.json';
import {sceneCaption} from './captions';
import {typographyStyle} from './videoTypography';

export const CREATOR_LAYOUTS=['hero','detail','split','poster','quote','steps','comparison','end-card'] as const;
export const CREATOR_ANIMATIONS=['fade','rise','typewriter','pop'] as const;
export const CREATOR_TRANSITIONS=['cut','fade','wipe'] as const;
export const CREATOR_ROLES=['hook','problem','reveal','proof','process','choice','cta'] as const;
export interface FrameRect { x:number;y:number;width:number;height:number }
export const CAMPAIGN_LOOKS=['festive-pop','midnight-cinema','botanical-editorial','playful-stickers','graphic-punch','catalog-focus'] as const;
type CampaignLook=typeof CAMPAIGN_LOOKS[number];
interface CampaignGraphic extends FrameRect {kind:'rect'|'ellipse';color:string;opacity:number}
export interface CreatorFramePlan {
  layout:typeof CREATOR_LAYOUTS[number];photo:FrameRect;second:FrameRect;caption:FrameRect;secondary:FrameRect;brand:FrameRect;character:FrameRect;
  background:string;foreground:string;accent:string;index:number;captionSize:number;secondarySize:number;brandSize:number;
  textOpacity:number;textFraction:number;opacity:number;wipe:number;entry:number;progress:number;light:boolean;
  campaign?:{look:CampaignLook;paper:string;shadow:string;weight:number;mat:number;graphics:CampaignGraphic[]};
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
  const plan:CreatorFramePlan={layout:scene.design.layout,photo,second,caption,secondary,brand:{x:width*.065,y:height*.057,width:width*.66,height:height*.045},character,
    background:spec.light?ivory:ink,foreground:spec.light?ink:ivory,accent,index,captionSize:Math.min(width,height)*spec.font,secondarySize:Math.min(width,height)*.026,brandSize:Math.min(width,height)*.027,
    textOpacity:animation==='fade'||animation==='rise'?entry:1,textFraction:animation==='typewriter'?clamp(seconds/.9):1,opacity,wipe:scene.design.transition==='wipe'?clamp(seconds/.4):1,entry,progress:p,light:spec.light};
  const look=(project.style as Project['style']&{campaignLook?:CampaignLook}).campaignLook;
  return look&&CAMPAIGN_LOOKS.includes(look)?campaignFramePlan(plan,scene,look,width,height,seconds):plan;
}

/** Six campaign grammars change staging and graphic motion, while source photos remain original. */
function campaignFramePlan(plan:CreatorFramePlan,scene:Scene,look:CampaignLook,w:number,h:number,seconds:number):CreatorFramePlan{
  const portrait=h>w*1.1,landscape=w>h*1.1,ratio=portrait?0:landscape?2:1,s=Math.min(w,h),i=plan.index;
  const palettes:Record<CampaignLook,[string,string,string,string,string,number,number]>={
    'festive-pop':['#b80820','#fff6df','#ffd43b','#fff6df','#6b0615',.092,800],
    'midnight-cinema':['#071323','#f4eee2','#d6b46f','#142238','#000711',.064,500],
    'botanical-editorial':['#e9eadf','#193a2b','#78936d','#fafaf1','#bcc5b5',.065,500],
    'playful-stickers':['#d8eee2','#183b34','#f2bc55','#fffdf2','#85b5a6',.082,800],
    'graphic-punch':['#ffdb38','#191918','#d82534','#fff9df','#c39e12',.108,800],
    'catalog-focus':['#f4f6f2','#19312a','#b0bca8','#ffffff','#d1d9d0',.057,500]
  };
  // Each row is [photo, caption, bilingual secondary] in portrait, square and landscape.
  const geometry:Record<CampaignLook,number[][][]>={
    'festive-pop':[[[.07,.17,.86,.43],[.07,.67,.86,.16],[.07,.855,.86,.07]],[[.06,.17,.88,.44],[.07,.68,.86,.13],[.07,.85,.86,.07]],[[.045,.16,.60,.73],[.69,.25,.26,.35],[.69,.68,.26,.18]]],
    'midnight-cinema':[[[.045,.16,.91,.45],[.08,.70,.84,.14],[.08,.86,.84,.065]],[[.045,.16,.91,.49],[.075,.74,.85,.11],[.075,.87,.85,.055]],[[.055,.14,.89,.57],[.075,.77,.85,.09],[.075,.88,.85,.055]]],
    'botanical-editorial':[[[.10,.16,.80,.45],[.10,.71,.80,.13],[.10,.86,.80,.07]],[[.08,.15,.50,.69],[.64,.28,.29,.34],[.64,.69,.29,.17]],[[.08,.16,.50,.70],[.64,.27,.29,.38],[.64,.72,.29,.13]]],
    'playful-stickers':[[[.10,.17,.80,.43],[.09,.68,.82,.16],[.09,.86,.82,.07]],[[.13,.22,.74,.43],[.10,.72,.80,.12],[.10,.87,.80,.06]],[[.46,.16,.48,.72],[.055,.29,.35,.35],[.055,.72,.35,.13]]],
    'graphic-punch':[[[.07,.40,.86,.37],[.07,.17,.86,.15],[.07,.835,.86,.10]],[[.06,.41,.88,.35],[.06,.17,.88,.17],[.06,.835,.88,.10]],[[.055,.39,.89,.39],[.055,.16,.89,.16],[.055,.84,.89,.09]]],
    'catalog-focus':[[[.065,.18,.87,.42],[.08,.70,.84,.13],[.08,.86,.84,.07]],[[.055,.16,.53,.68],[.65,.31,.29,.25],[.65,.68,.29,.15]],[[.055,.16,.47,.71],[.60,.33,.34,.29],[.60,.70,.34,.16]]]
  };
  const rect=(r:number[]):FrameRect=>({x:r[0]*w,y:r[1]*h,width:r[2]*w,height:r[3]*h});
  const [bg,fg,accent,paper,shadow,font,weight]=palettes[look],g=geometry[look][ratio];
  let photo=rect(g[0]),second:FrameRect={x:0,y:0,width:0,height:0};
  let caption=rect(g[1]),secondary=rect(g[2]);
  if(['poster','quote'].includes(scene.design?.layout||'')&&look!=='graphic-punch'){
    if(landscape){photo=rect([.44,.16,.51,.71]);caption=rect([.055,.29,.32,.34]);secondary=rect([.055,.72,.32,.14]);}
    else{photo=rect([.08,.405,.84,.36]);caption=rect([.08,.17,.84,.16]);secondary=rect([.08,.84,.84,.09]);}
  }
  if(scene.design?.layout==='end-card'){
    if(landscape){photo=rect([.08,.17,.42,.68]);caption=rect([.59,.32,.34,.26]);secondary=rect([.59,.70,.34,.15]);}
    else if(portrait){photo=rect([.18,.16,.64,.39]);caption=rect([.10,.67,.80,.16]);secondary=rect([.10,.85,.80,.07]);}
    else{photo=rect([.29,.15,.42,.45]);caption=rect([.10,.71,.80,.12]);secondary=rect([.10,.86,.80,.06]);}
  }
  if(scene.design?.secondaryAssetId){
    const gap=photo.width*.055,half=(photo.width-gap)/2;second={...photo,x:photo.x+half+gap,width:half};photo.width=half;
    if(look==='playful-stickers')second.y+=h*.035;
    if(look==='botanical-editorial')second.y-=h*.025;
  }
  const drift=look==='festive-pop'||look==='playful-stickers'?.012:look==='midnight-cinema'?.004:.006;
  for(const [n,box]of[photo,second].entries())if(box.width>0){
    const settle=.90+.10*plan.entry,pulse=.962+.008*Math.sin(seconds*1.25+i+n),scale=settle*pulse;
    const bw=box.width,bh=box.height;box.x+=bw*(1-scale)/2+bw*drift*Math.sin(seconds*.95+i+n);box.y+=bh*(1-scale)/2+bh*drift*Math.cos(seconds*1.1+i+n);box.width*=scale;box.height*=scale;
  }
  const reveal=1-(1-clamp((seconds-.08)/.62))**3;
  if(scene.design?.animation==='rise'){caption.y+=h*.035*(1-reveal);secondary.y+=h*.02*(1-reveal);}
  if(scene.design?.animation==='pop')for(const box of[caption,secondary]){const scale=.86+.14*reveal;box.x+=box.width*(1-scale)/2;box.y+=box.height*(1-scale)/2;box.width*=scale;box.height*=scale;}
  const graphics:CampaignGraphic[]=[];
  const graphic=(kind:'rect'|'ellipse',x:number,y:number,width:number,height:number,color:string,opacity=1)=>graphics.push({kind,x:x*w,y:y*h,width:width*w,height:height*h,color,opacity});
  if(look==='festive-pop'){
    graphic('rect',0,0,.025,1,accent);graphic('rect',.975,0,.025,1,accent);
    for(let n=0;n<14;n++){const y=.13+((n/14+seconds*.025)%1)*.78,x=n%2?.952:.036;graphic(n%3?'rect':'ellipse',x,y,.009,.012+(n%3)*.006,n%2?accent:paper,.65);}
    graphic('rect',.07,.11,.22+.055*Math.sin(seconds*1.3),.006,accent);
  }else if(look==='midnight-cinema'){
    graphic('rect',.055,.115,.89,.002,accent,.5);graphic('rect',.055,.728,.89,.002,accent,.5);
    graphic('rect',.055+((seconds*.045)% .65),.113,.15,.006,accent,.9);
    for(let n=0;n<10;n++)for(const x of[.015,.975])graphic('rect',x,.14+n*.074,.010,.025,paper,.7);
  }else if(look==='botanical-editorial'){
    graphic('rect',.035,.13,.001,.79,accent,.6);graphic('rect',.965,.13,.001,.79,accent,.6);
    for(let n=0;n<5;n++){graphic('ellipse',.91+Math.sin(seconds*.5+n)*.003,.17+n*.045,.025,.012,accent,.26);graphic('rect',.924,.17+n*.045,.001,.04,accent,.35);}
    graphic('rect',.08,.935,.18+.025*Math.sin(seconds*.6),.002,fg,.5);
  }else if(look==='playful-stickers'){
    graphic('ellipse',.025,.125,.14,.07,accent,.8);graphic('rect',.82,.915,.13,.018,fg,.9);
    for(let n=0;n<5;n++)graphic('ellipse',.04+n*.025,.92+Math.sin(seconds*1.8+n)*.007,.012,.012,n%2?accent:fg,.65);
    graphic('rect',.83,.135+Math.sin(seconds*.9)*.008,.09,.025,'#ee8d79',.9);
  }else if(look==='graphic-punch'){
    graphic('rect',0,.115,.025,.25,fg);graphic('rect',.975,.115,.025,.25,fg);
    graphic('rect',.055,.355,.89,.009,fg);
    for(let n=0;n<6;n++)graphic('rect',.055+n*.036,.96-(.012+.012*(1+Math.sin(seconds*4+n)))/2,.022,.012+.012*(1+Math.sin(seconds*4+n)),n%2?fg:accent);
  }else{
    for(let n=0;n<7;n++){graphic('rect',.04+n*.153,.13,.0008,.79,accent,.15);graphic('rect',.04,.13+n*.13,.92,.0008,accent,.15);}
    graphic('rect',.06,.935,.88,.002,accent,.7);graphic('rect',.06,.932,.08+.04*(1+Math.sin(seconds*.7)),.006,fg,.65);
  }
  return {...plan,photo,second,caption,secondary,background:bg,foreground:fg,accent,light:look!=='festive-pop'&&look!=='midnight-cinema',captionSize:s*font,secondarySize:s*(look==='catalog-focus'?.024:.028),
    textOpacity:Math.min(plan.textOpacity,reveal),textFraction:look==='graphic-punch'?Math.min(plan.textFraction,clamp((seconds-.08)/.75)):plan.textFraction,
    campaign:{look,paper,shadow,weight,mat:s*(look==='catalog-focus'?.008:look==='playful-stickers'?.018:.006),graphics}};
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
export function drawCreatorText(ctx:CanvasRenderingContext2D,content:string,box:FrameRect,size:number,color:string,weight=500,opacity=1,fraction=1,project?:Project,role:'headline'|'support'|'brand'='headline'){
  const face=project?typographyStyle(project,content,role):undefined;
  if(face){
    content=content.normalize('NFC');let n=Math.max(9,size*face.sizeScale),rows:string[]=[];
    const measure=(value:string)=>ctx.measureText(value).width+Math.max(0,Array.from(value).length-1)*n*face.trackingEm;
    do{ctx.font=`${face.weight} ${n}px "${face.fontFamily}"`;rows=wrapCreatorText(content,box.width,measure);if(rows.length*n*face.lineHeight<=box.height)break;n-=1;}while(n>8);
    let remaining=Math.ceil(Array.from(content).length*fraction);ctx.save();ctx.globalAlpha*=opacity;ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();ctx.fillStyle=color;ctx.textBaseline='top';
    for(const[rowIndex,row]of rows.entries()){
      const chars=Array.from(row).slice(0,remaining);remaining=Math.max(0,remaining-Array.from(row).length);const y=box.y+rowIndex*n*face.lineHeight;
      if(face.trackingEm===0)ctx.fillText(chars.join(''),box.x,y);
      else{let prefix='';for(const[i,char]of chars.entries()){ctx.fillText(char,box.x+ctx.measureText(prefix).width+i*n*face.trackingEm,y);prefix+=char;}}
    }ctx.restore();return;
  }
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

function drawCampaignFrame(ctx:CanvasRenderingContext2D,project:Project,scene:Scene,image:HTMLImageElement,w:number,h:number,p:number,plan:CreatorFramePlan,secondImage?:HTMLImageElement){
  const campaign=plan.campaign!,s=Math.min(w,h);
  ctx.fillStyle=plan.background;ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(0,0,w*plan.wipe,h);ctx.clip();
  if(campaign.look==='midnight-cinema'){
    const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)*1.15,dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;
    ctx.save();ctx.filter=`blur(${Math.min(w,h)*.035}px)`;ctx.globalAlpha=.55;ctx.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh);ctx.restore();
    const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'rgba(7,19,35,.72)');shade.addColorStop(.45,'rgba(7,19,35,.40)');shade.addColorStop(1,'rgba(3,8,16,.96)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  }
  for(const g of campaign.graphics){
    ctx.save();ctx.globalAlpha*=g.opacity;ctx.fillStyle=g.color;
    if(g.kind==='ellipse'){ctx.beginPath();ctx.ellipse(g.x+g.width/2,g.y+g.height/2,g.width/2,g.height/2,0,0,Math.PI*2);ctx.fill();}
    else ctx.fillRect(g.x,g.y,g.width,g.height);ctx.restore();
  }
  for(const[box,original]of[[plan.photo,image],[plan.second,secondImage||image]] as [FrameRect,HTMLImageElement][]){
    if(!box.width)continue;const m=campaign.mat;
    if(campaign.look==='playful-stickers'||campaign.look==='catalog-focus'){
      ctx.fillStyle=campaign.shadow;ctx.fillRect(box.x-m+s*.009,box.y-m+s*.012,box.width+m*2,box.height+m*2);
      ctx.fillStyle=campaign.paper;ctx.fillRect(box.x-m,box.y-m,box.width+m*2,box.height+m*2);
    }
    photograph(ctx,original,box,scene,p);
  }
  drawCreatorText(ctx,project.brand,plan.brand,plan.brandSize,plan.foreground,600,1,1,project,'brand');
  const primary=sceneCaption(project,scene);
  drawCreatorText(ctx,primary,plan.caption,plan.captionSize,plan.foreground,campaign.weight,plan.textOpacity,plan.textFraction,project);
  if(project.brief.language==='both')drawCreatorText(ctx,scene.lineVi,plan.secondary,plan.secondarySize,plan.foreground,400,plan.textOpacity,plan.textFraction,project,'support');
  ctx.restore();
  const camera=creatorPhotoFrame(image.naturalWidth,image.naturalHeight,plan.photo.width,plan.photo.height,scene,p);
  return {character:plan.character,opacity:Math.min(plan.opacity,camera.opacity)};
}

/** Actual creator frame. Graphic text is authored content; no inferred testimonial or efficacy claims. */
export function drawCreatorFrame(ctx:CanvasRenderingContext2D,project:Project,scene:Scene,image:HTMLImageElement,width:number,height:number,progress:number,secondaryImage?:HTMLImageElement):{character:FrameRect;opacity:number}{
  const plan=creatorFramePlan(project,scene,width,height,progress),s=Math.min(width,height),primary=sceneCaption(project,scene);
  if(plan.campaign)return drawCampaignFrame(ctx,project,scene,image,width,height,progress,plan,secondaryImage);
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
    drawCreatorText(ctx,'A',{x:plan.photo.x,y:labelY,width:plan.photo.width,height:height*.04},s*.025,plan.foreground,700);
    drawCreatorText(ctx,'B',{x:plan.second.x,y:labelY,width:plan.second.width,height:height*.04},s*.025,plan.foreground,700);
  }
  if(plan.layout==='steps'){
    const count=project.scenes.filter(row=>row.design?.role==='process').length,processIndex=project.scenes.slice(0,plan.index+1).filter(row=>row.design?.role==='process').length;
    const label=scene.design?.role==='process'?`${String(Math.max(1,processIndex)).padStart(2,'0')} / ${String(Math.max(1,count)).padStart(2,'0')}`:String(plan.index+1).padStart(2,'0');
    drawCreatorText(ctx,label,{x:plan.caption.x,y:plan.caption.y-height*.075,width:plan.caption.width,height:height*.06},s*.052,plan.foreground,800);
  }
  if(plan.layout==='poster'){ctx.strokeStyle=plan.foreground;ctx.lineWidth=Math.max(1,s*.002);ctx.strokeRect(plan.photo.x-s*.015,plan.photo.y+s*.015,plan.photo.width,plan.photo.height);}
  if(plan.layout==='end-card'){
    const by=height>width*1.1?height*.57:height===width?height*.615:height*.20;
    drawCreatorText(ctx,project.product,{x:height>width*1.1?width*.10:height===width?width*.10:width*.51,y:by,width:height>=width?width*.8:width*.42,height:height*.07},s*.034,plan.foreground,600);
  }
  const fg=plan.layout==='hero'?'#f4eddf':plan.foreground;
  drawCreatorText(ctx,project.brand,plan.brand,plan.brandSize,fg,600,1,1,project,'brand');
  drawCreatorText(ctx,primary,plan.caption,plan.captionSize,fg,['poster','quote','steps'].includes(plan.layout)?800:500,plan.textOpacity,plan.textFraction,project);
  if(project.brief.language==='both')drawCreatorText(ctx,scene.lineVi,plan.secondary,plan.secondarySize,fg,400,plan.textOpacity,plan.textFraction,project,'support');
  ctx.fillStyle=plan.accent;ctx.fillRect(width*.065,height*.965,width*.87*plan.progress,Math.max(2,height*.003));
  ctx.restore();const camera=motionFrame(image.naturalWidth,image.naturalHeight,plan.photo.width,plan.photo.height,progress,scene.motion);return {character:plan.character,opacity:Math.min(plan.opacity,camera.opacity)};
}
