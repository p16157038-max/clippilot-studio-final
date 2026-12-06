import {ArrayBufferTarget,Muxer} from 'mp4-muxer';
import {createHW12AvatarStage} from './avatar-rig';
import {createAvatarDynamics} from './avatar-dynamics';
import {AVATAR_ACTION_CLIPS,type AvatarActionClip} from './avatar-performance';
const segments:{clip?:AvatarActionClip;duration:number;title:string}[]=[
  {duration:4,title:'FOLLOW A CUE'},
  {clip:'ready-listen',duration:3.6,title:'ATTENTION BEFORE ACTION'},
  {clip:'jump',duration:2.8,title:'ANTICIPATION & LANDING'},
  {clip:'catch-spark',duration:3.6,title:'CATCH A LITTLE INSPIRATION'},
  {clip:'hand-heart',duration:3.4,title:'A MOMENT MADE WITH CARE'}
];
/** A rendered demonstration of the real rig, not a recording of user input. */
export async function exportPipShowreel(onProgress?:(p:number)=>void,signal?:AbortSignal){
  if(!('VideoEncoder' in window))throw new Error('WebCodecs unavailable');
  const width=720,height=720,fps=24;
  const config:VideoEncoderConfig={codec:'avc1.420028',width,height,bitrate:3000000,framerate:fps,latencyMode:'quality',avc:{format:'avc'}};
  if(!(await VideoEncoder.isConfigSupported(config)).supported)throw new Error('H.264 unavailable');
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');
  const surface=document.createElement('canvas'),stage=createHW12AvatarStage(surface,width,height,1.34),dynamics=createAvatarDynamics();
  const target=new ArrayBufferTarget(),muxer=new Muxer({target,video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'});
  let error:DOMException|undefined;const encoder=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{error=e;}});
  const plan=segments.map(s=>({...s,frames:Math.ceil(s.duration*fps)})),total=plan.reduce((n,s)=>n+s.frames,0);let index=0;
  try{
    encoder.configure(config);
    for(const part of plan){dynamics.reset();for(let f=0;f<part.frames;f++,index++){
      signal?.throwIfAborted();if(error)throw error;const time=f/fps;
      if(!part.clip)dynamics.setTarget(time<1.2?-.85:time<2.5?.85:0);
      stage.render(index/fps,'attentive',{x:!part.clip?Math.sin(time*1.5)*.4:0,y:0},undefined,part.clip?{clip:part.clip,elapsed:Math.min(time,AVATAR_ACTION_CLIPS[part.clip].duration)}:undefined,!part.clip?dynamics.tick(1/fps):undefined);
      const gradient=ctx.createRadialGradient(360,310,20,360,360,530);gradient.addColorStop(0,'#4b3458');gradient.addColorStop(1,'#191320');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
      ctx.strokeStyle='#dcc49b35';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(360,350,260,275,0,0,Math.PI*2);ctx.stroke();ctx.drawImage(surface,0,0);
      ctx.textAlign='center';ctx.fillStyle='#e6caa2';ctx.font='500 17px sans-serif';ctx.fillText('PIP / THE LIVING ATELIER',360,48);ctx.font='13px sans-serif';ctx.fillStyle='#baa7c4';ctx.fillText(part.title,360,665);ctx.font='11px sans-serif';ctx.fillText('Original HW12 camera identity · ClipPilot Studio',360,690);
      const frame=new VideoFrame(canvas,{timestamp:Math.round(index*1000000/fps),duration:Math.round(1000000/fps)});try{encoder.encode(frame,{keyFrame:index%48===0});}finally{frame.close();}
      if(encoder.encodeQueueSize>12)await encoder.flush();onProgress?.((index+1)/total);if(index%4===3)await new Promise<void>(resolve=>setTimeout(resolve,0));
    }}
    await encoder.flush();if(error)throw error;muxer.finalize();
    return {video:new Blob([target.buffer],{type:'video/mp4'}),metadata:{characterId:'xiaoying-hw12',width,height,fps,frames:total,duration:total/fps,method:'Deterministically rendered from the actual 3D rig and live dynamics controller; scripted cue sequence, not a user-session recording.',segments:plan,generatedAt:new Date().toISOString()}};
  }finally{encoder.close();stage.dispose();canvas.width=canvas.height=surface.width=surface.height=0;}
}
