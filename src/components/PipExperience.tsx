import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Aperture, ArrowLeft, ArrowRight, Camera, Check, Clapperboard, Download, Hand, Layers3, LoaderCircle, Pause, Play, RotateCcw, Sparkles, Square, VolumeX } from 'lucide-react';
import type { Project } from '../types';
import { useI18n } from '../lib/i18n';
import { AVATAR_ACTION_CLIPS, type AvatarActionClip } from '../lib/avatar-performance';
import { clearDirectorActions, emitDirectorAction } from '../lib/avatar-events';
import AnimatedDirector from './AnimatedDirector';
import {downloadBlob} from '../lib/video';
import './PipExperience.css';
const scope='pip-experience';
const scenes:{id:string;zh:string;en:string;clips:AvatarActionClip[]}[]=[
  {id:'meet',zh:'一場認真的初次見面',en:'A proper introduction',clips:['wave-both','ready-listen','offer-hand','hand-heart']},
  {id:'move',zh:'走位、探身與輕躍',en:'Steps, curiosity and a little leap',clips:['walk-left','peek','walk-right','dodge','recover','jump']},
  {id:'direct',zh:'陪你找到創作方向',en:'Find the creative direction together',clips:['listen','take-note','idea','spotlight','proud']}
];
export default function PipExperience({project,active=true,onOpenLibrary,onNavigate}:{project:Project;active?:boolean;onOpenLibrary:()=>void;onNavigate:(destination:'production'|'studio'|'director'|'shotcoach')=>void}){
  const {t}=useI18n();
  const [mode,setMode]=useState<'follow'|'look'>('follow'),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false);
  const [renderer,setRenderer]=useState('loading'),[target,setTarget]=useState({x:0,y:0}),[sceneId,setSceneId]=useState(''),[step,setStep]=useState(0);
  const [response,setResponse]=useState<'welcome'|'follow'|'tap'|'high-five'|'pose'|'paused'|'reset'>('welcome');
  const [exporting,setExporting]=useState(false),[exportProgress,setExportProgress]=useState(0),[exportFailed,setExportFailed]=useState(false);
  const [reel,setReel]=useState<Awaited<ReturnType<typeof import('../lib/pipShowreel').exportPipShowreel>>|null>(null);
  const exportAbort=useRef<AbortController|null>(null);
  const timers=useRef<number[]>([]),stage=useRef<HTMLDivElement>(null),pointFrame=useRef(0),latestPoint=useRef({x:0,y:0});
  const live=active&&!paused&&!reduced&&renderer==='webgl';
  const missing=project.scenes.filter(s=>!project.assets.some(a=>a.id===s.assetId&&a.src)).length;
  function signal(kind:'seek'|'nudge'|'reset'|'pause'|'resume',x=0,y=0){window.dispatchEvent(new CustomEvent('clippilot:pip-interaction',{detail:{target:scope,kind,x,y}}));}
  function stop(){timers.current.forEach(clearTimeout);timers.current=[];setSceneId('');setStep(0);clearDirectorActions(scope);}
  function reset(){stop();setPaused(false);setTarget({x:0,y:0});signal('reset');setResponse('reset');}
  useEffect(()=>{
    const status=(event:Event)=>{const data=(event as CustomEvent<{target:string;renderer:string;paused:boolean}>).detail;if(data?.target===scope){setRenderer(data.renderer);setPaused(data.paused);}};
    const hidden=()=>{if(document.hidden){stop();signal('reset');}};
    const media=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>{setReduced(media.matches);if(media.matches)stop();};update();
    window.addEventListener('clippilot:pip-status',status);document.addEventListener('visibilitychange',hidden);media.addEventListener('change',update);
    return()=>{timers.current.forEach(clearTimeout);cancelAnimationFrame(pointFrame.current);exportAbort.current?.abort();clearDirectorActions(scope);signal('reset');window.removeEventListener('clippilot:pip-status',status);document.removeEventListener('visibilitychange',hidden);media.removeEventListener('change',update);};
  },[]);
  useEffect(()=>{if(!active){stop();signal('reset');}},[active]);
  function seek(x:number,y=0){
    if(!live)return;stop();const next={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y))};setTarget(next);signal('seek',next.x,next.y);setResponse('follow');
  }
  function track(event:PointerEvent<HTMLDivElement>){
    if(!live||mode!=='follow'||event.pointerType==='touch'&&event.buttons===0)return;
    const box=event.currentTarget.getBoundingClientRect();latestPoint.current={x:(event.clientX-box.left-box.width/2)/(box.width*.35),y:(event.clientY-box.top-box.height/2)/(box.height*.45)};
    if(!pointFrame.current)pointFrame.current=requestAnimationFrame(()=>{pointFrame.current=0;seek(latestPoint.current.x,latestPoint.current.y);});
  }
  function tap(){if(!live)return;stop();signal('nudge',target.x*.4,.7);setResponse('tap');}
  function perform(clip:AvatarActionClip){if(!live)return;stop();signal('seek',0,0);emitDirectorAction({clip,source:'pip-live-direct',target:scope});setResponse(clip==='high-five'?'high-five':'pose');}
  function rehearse(id:string){
    if(!live)return;reset();const sequence=scenes.find(s=>s.id===id)!;setSceneId(id);let delay=260;
    sequence.clips.forEach((clip,index)=>{timers.current.push(window.setTimeout(()=>{setStep(index+1);emitDirectorAction({clip,source:'pip-live-scene',target:scope});},delay));delay+=AVATAR_ACTION_CLIPS[clip].duration*1000+240;});
    timers.current.push(window.setTimeout(()=>{setSceneId('');setStep(0);timers.current=[];},delay));
  }
  async function makeReel(){
    if(exporting)return;stop();signal('pause');setPaused(true);setExporting(true);setExportFailed(false);setReel(null);const controller=new AbortController();exportAbort.current=controller;
    try{const {exportPipShowreel}=await import('../lib/pipShowreel');setReel(await exportPipShowreel(setExportProgress,controller.signal));}
    catch{if(!controller.signal.aborted)setExportFailed(true);}finally{setExporting(false);exportAbort.current=null;signal('resume');setPaused(false);}
  }
  const responses={welcome:t('把游標帶進光圈，或指向左右位置，和 PIP 打個照面。','Bring your pointer into the light, or choose a position to meet PIP.'),follow:t('我看到你指的位置，正在走過去。','I’m following the place you pointed to.'),tap:t('接住了。給身體一點時間，把重心找回來。','Got it. A little follow-through, then back to balance.'),'high-five':t('擊掌。這一幕，我們一起完成。','High five. This is a scene we made together.'),pose:t('先準備、再演出，最後自然收回。','Prepare, perform, then settle naturally.'),paused:t('先停在這一刻。準備好了，再一起繼續。','Let’s hold this moment. Continue when you’re ready.'),reset:t('回到中間，重新開始。','Back to centre. A fresh start.')};
  return <section className="pip-live" aria-label={t('PIP 互動演出室','PIP live atelier')}>
    <header className="pl-heading"><div><span className="pl-eyebrow">PIP / THE LIVING ATELIER</span><h1>{t('不只出場，','More than a presence.')}<em>{t('和你一起入戲。','A partner in the scene.')}</em></h1><p>{t('你的指向，變成他的目光與腳步。每一次靠近、停頓與回應，都和這一刻的操作相連。','Your direction becomes his attention and his next step. Each approach, pause and response connects to what you do now.')}</p></div><button className="btn btn-outline" onClick={onOpenLibrary}><Layers3 size={17}/>{t('探索 42 段演出','Explore 42 performances')}</button></header>
    <div className="pl-layout"><div className="pl-theatre">
      <div className="pl-stage-top"><span><Aperture size={14}/>{t('小映 PIP · 原創相機導演','XIAOYING PIP · ORIGINAL CAMERA DIRECTOR')}</span><div><button className={mode==='follow'?'selected':''} aria-pressed={mode==='follow'} onClick={()=>{reset();setMode('follow');}}>{t('跟隨你的指向','Follow your lead')}</button><button className={mode==='look'?'selected':''} aria-pressed={mode==='look'} onClick={()=>{reset();setMode('look');}}>{t('安靜注視','Stay and look')}</button></div></div>
      <div ref={stage} className="pl-stage" role="group" tabIndex={0} aria-label={t('PIP 互動舞台。左右鍵移動、空白鍵輕碰、Home 復位。','PIP interaction stage. Arrow keys move, Space gives a gentle tap, Home resets.')} onPointerMove={track} onPointerDown={event=>{if(event.pointerType==='touch')event.currentTarget.setPointerCapture(event.pointerId);track(event);}} onPointerLeave={()=>{if(!sceneId&&live)signal('seek',0,0);}} onClickCapture={event=>{event.preventDefault();event.stopPropagation();if(mode==='look')tap();}} onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='ArrowLeft'){event.preventDefault();seek(target.x-.35,target.y);}if(event.key==='ArrowRight'){event.preventDefault();seek(target.x+.35,target.y);}if(event.key===' '){event.preventDefault();tap();}if(event.key==='Home'){event.preventDefault();reset();}}}>
        <div className="pl-spotlight"/><div className="pl-orbit"/><div className="pl-floor"/><div className="pl-target" aria-hidden="true" style={{left:`${50+target.x*17}%`}}><span/><i/></div>
        <AnimatedDirector scope={scope} welcome={false} active={active} intent="attentive" className="pl-actor"/>
        <span className="pl-stage-corner">{paused?t('暫停中','PAUSED'):reduced?t('減少動態','REDUCED MOTION'):renderer==='webgl'?t('即時互動','LIVE INTERACTION'):renderer==='fallback'?t('靜態備援','STILL PREVIEW'):t('準備演出中','PREPARING THE STAGE')}</span>
        <span className="pl-stage-hint">{t('移動游標／觸控拖曳，或使用下方位置按鈕','Move your pointer / drag with touch, or choose a position below')}</span>
      </div>
      <div className="pl-position-controls"><button disabled={!live} onClick={()=>seek(-1)}><ArrowLeft size={15}/>{t('到左側','Left mark')}</button><button disabled={!live} onClick={()=>seek(0)}>{t('回中間','Centre')}</button><button disabled={!live} onClick={()=>seek(1)}>{t('到右側','Right mark')}<ArrowRight size={15}/></button></div>
      <div className="pl-response" role="status"><span>PIP</span><p>{reduced?t('已依照減少動態偏好保留靜止姿態；仍可閱讀工作提示。','Reduced-motion preferences keep a still pose. The workspace guidance remains available.'):renderer==='fallback'?t('這個裝置暫時使用靜態角色。可換支援 WebGL 的瀏覽器體驗動作。','This device is using a still preview. Try a WebGL-capable browser for motion.'):responses[response]}</p></div>
      <div className="pl-controls"><button disabled={renderer!=='webgl'||reduced} onClick={()=>{stop();const next=!paused;setPaused(next);signal(next?'pause':'resume');setResponse(next?'paused':'welcome');}}>{paused?<Play size={16}/>:<Pause size={16}/ >}{paused?t('繼續互動','Resume'):t('停在這一刻','Hold this moment')}</button><button onClick={reset}><RotateCcw size={15}/>{t('重新開始','Reset stage')}</button><button onClick={stop}><Square size={14}/>{t('停止演出','Stop performance')}</button></div>
    </div><aside className="pl-direction">
      <span className="pl-eyebrow">A RESPONSE YOU CAN FEEL</span><h2>{t('給 PIP 一個訊號。','Give PIP a cue.')}</h2><p>{t('試試不同回應，或選一場完整演出。隨時移動指向，即可接回主導權。','Try a response or a complete scene. Move your pointer to take the lead again.')}</p>
      <div className="pl-cues"><button disabled={!live} onClick={()=>perform('high-five')}><Hand/><span>{t('和我擊掌','High five')}<small>{t('伸手、碰一下、自然回彈','Reach, connect and follow through')}</small></span></button><button disabled={!live} onClick={tap}><Sparkles/><span>{t('輕碰一下','A gentle tap')}<small>{t('看重心和領巾如何回應','Watch the balance and scarf respond')}</small></span></button><button disabled={!live} onClick={()=>perform('catch-spark')}><Aperture/><span>{t('接住靈感','Catch a spark')}<small>{t('目光、雙手與身體一起完成','Attention, hands and body act together')}</small></span></button><button disabled={!live} onClick={()=>perform('frame-shot')}><Camera/><span>{t('陪我找構圖','Find the frame')}<small>{t('把注意力帶到下一個畫面','Bring attention to the next shot')}</small></span></button></div>
      <div className="pl-scenes"><span className="pl-eyebrow">A COMPLETE LITTLE SCENE</span>{scenes.map(item=><button disabled={!live} key={item.id} className={sceneId===item.id?'selected':''} onClick={()=>rehearse(item.id)}><Play size={15}/><span>{t(item.zh,item.en)}</span><small>{item.clips.length} {t('幕','beats')}</small></button>)}{sceneId&&<p role="status">{t(scenes.find(s=>s.id===sceneId)!.zh,scenes.find(s=>s.id===sceneId)!.en)} · {step}/{scenes.find(s=>s.id===sceneId)!.clips.length}</p>}</div>
    </aside></div>
    <section className="pl-purpose"><div><span className="pl-eyebrow">BACK TO YOUR STORY</span><h2>{t('他的動作，也要幫上你的忙。','The performance should help your work.')}</h2><p>{project.product} · {missing?t(`還有 ${missing} 幕等待你的照片。`,`Your photographs are still needed in ${missing} scenes.`):t('畫面已備齊，接著比較故事與檢查交付。','Images are assigned. Compare the story and review the delivery next.')}</p></div><div><button onClick={()=>onNavigate(missing?'shotcoach':'director')}><Clapperboard size={17}/>{missing?t('一起準備畫面','Prepare the missing shots'):t('一起比較故事','Compare the story together')}</button><button onClick={()=>onNavigate('production')}><Check size={16}/>{t('回製作工作台','Return to production')}</button></div></section>
    <div className="pl-reel"><div><span className="pl-eyebrow">TAKE THE PERFORMANCE WITH YOU</span><h2>{t('把這份角色設計，留下來。','Keep a piece of the performance.')}</h2><p>{t('從同一個模型製作方形 720p 演出短片，展示跟隨、聆聽、輕躍與接住靈感。這是編排好的示範，並非錄製你的操作。','Render a square 720p reel from the same model: following, listening, a leap and catching a spark. This is a scripted demonstration, not a recording of your input.')}</p></div><div><button className="btn btn-outline" disabled={exporting} onClick={()=>void makeReel()}>{exporting?<LoaderCircle size={16} className="spin"/>:<Clapperboard size={16}/ >}{exporting?t(`製作中 ${Math.round(exportProgress*100)}%`,`Rendering ${Math.round(exportProgress*100)}%`):t('製作角色演出短片','Render PIP showreel')}</button>{exporting&&<button className="text-button" onClick={()=>exportAbort.current?.abort()}>{t('取消製作','Cancel render')}</button>}{reel&&<><button className="btn btn-champagne" onClick={()=>downloadBlob(reel.video,'PIP-Living-Atelier.mp4')}><Download size={16}/>{t('下載演出 MP4','Download showreel MP4')}</button><button className="text-button" onClick={()=>downloadBlob(new Blob([JSON.stringify(reel.metadata,null,2)],{type:'application/json'}),'PIP-Living-Atelier.json')}>{t('下載演出規格','Download reel specification')}</button></>}{exportFailed&&<p role="alert">{t('目前無法完成 H.264 演出短片。可換用支援 WebCodecs 的 Chrome 或 Edge；互動與專案仍保留。','H.264 rendering could not finish. Try Chrome or Edge with WebCodecs support. The interactive stage and project are preserved.')}</p>}</div></div>
    <p className="pl-note"><VolumeX size={14}/>{t('這是原創 3D 角色的即時動作與操作回饋。演出不辨識你的臉或情緒，也不自動修改作品。','Original 3D motion responds to your input. Performances do not identify your face or emotions, or change your project automatically.')}</p>
  </section>;
}
