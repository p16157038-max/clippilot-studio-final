import type {Project} from '../types';
export const AUDIO_RATE=48000;
export interface SoundtrackProfile {id:NonNullable<Project['style']['soundtrack']>;bpm:number;labelZh:string;labelEn:string;descriptionZh:string;descriptionEn:string}
export const SOUNDTRACK_PROFILES:readonly SoundtrackProfile[]=[
 {id:'none',bpm:0,labelZh:'無配樂',labelEn:'No music',descriptionZh:'保留安靜的影片。',descriptionEn:'Keep the film silent.'},
 {id:'pulse',bpm:108,labelZh:'律動・原版',labelEn:'Pulse · original',descriptionZh:'原版電子節拍與合成器。',descriptionEn:'The original electronic pulse and synth score.'},
 {id:'ambient',bpm:76,labelZh:'氛圍・原版',labelEn:'Ambient · original',descriptionZh:'原版柔和合成器和弦。',descriptionEn:'The original soft synth harmony.'},
 {id:'holiday-bells',bpm:112,labelZh:'節慶鈴聲',labelEn:'Holiday bells',descriptionZh:'明亮鐘琴、溫暖和弦與輕鈴節奏。',descriptionEn:'Bright bells, warm chords and a light sleigh-like rhythm.'},
 {id:'cinematic-rise',bpm:66,labelZh:'電影漸起',labelEn:'Cinematic rise',descriptionZh:'緩慢弦墊、漸強與收束，沒有固定鼓點。',descriptionEn:'Slow pads, swells and a resolved ending, without a drum loop.'},
 {id:'botanical-lofi',bpm:82,labelZh:'植感 Lo-fi',labelEn:'Botanical lo-fi',descriptionZh:'柔和電鋼琴、搖擺碎拍與低音。',descriptionEn:'Soft electric keys, swung drums and a rounded bass.'},
 {id:'playful-plucks',bpm:124,labelZh:'俏皮撥弦',labelEn:'Playful plucks',descriptionZh:'跳躍撥弦、切分低音與沙鈴。',descriptionEn:'Bouncy plucks, syncopated bass and shakers.'},
 {id:'bold-beat',bpm:132,labelZh:'強勁節拍',labelEn:'Bold beat',descriptionZh:'有力大鼓、軍鼓與短促低音節奏。',descriptionEn:'Punchy kick, snare and a short driving bass pattern.'},
];
export function soundtrackProfile(mode:string|undefined):SoundtrackProfile{
 const profile=SOUNDTRACK_PROFILES.find(item=>item.id===(mode??'none'));
 if(!profile)throw new RangeError('Invalid soundtrack mode');return profile;
}
export interface ScoreNote {start:number;duration:number;frequency:number;gain:number;kind:'tone'|'kick'|'tick'|'bell'|'pad'|'keys'|'pluck'|'bass'|'snare'|'shaker'|'swell'}
const filmDuration=(project:Project)=>project.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24)/24,0);
const pitch=(root:number,semitones:number)=>root*Math.pow(2,semitones/12);
/** Preserve the two original scores so existing projects do not change their sound. */
function legacyScore(project:Project,mode:string,duration:number):ScoreNote[]{
 const bpm=mode==='pulse'?108:76,beat=60/bpm,notes:ScoreNote[]=[];
 const roots=[130.8128,110,146.8324,97.9989];
 for(let step=0;step*beat<duration;step++){
  const time=step*beat,root=roots[Math.floor(step/8)%roots.length];
  if(step%4===0)for(const ratio of[1,1.259921,1.498307])notes.push({start:time,duration:Math.min(beat*3.8,duration-time),frequency:root*ratio,gain:mode==='pulse'?.045:.065,kind:'tone'});
  if(mode==='pulse'){
   if(step%2===0)notes.push({start:time,duration:.20,frequency:58,gain:.22,kind:'kick'});
   notes.push({start:time+beat*.5,duration:.045,frequency:5200,gain:.025,kind:'tick'});
  }
  if(step%2===0)notes.push({start:time,duration:Math.min(beat*1.5,duration-time),frequency:root*[4,5.039684,5.993228,5.039684][Math.floor(step/2)%4],gain:.048,kind:'tone'});
 }
 let cursor=0;
 for(const scene of project.scenes){notes.push({start:cursor,duration:.24,frequency:mode==='pulse'?740:523.25,gain:.055,kind:'tone'});cursor+=Math.round(scene.duration*24)/24;}
 return notes.filter(n=>n.start<duration&&n.duration>0);
}
export function scoreNotes(project:Project):ScoreNote[]{
 const mode=String(project.style.soundtrack??'none'),profile=soundtrackProfile(mode);
 if(mode==='none')return [];
 const duration=filmDuration(project);
 if(mode==='pulse'||mode==='ambient')return legacyScore(project,mode,duration);
 const beat=60/profile.bpm,notes:ScoreNote[]=[],ending=Math.max(0,duration-Math.min(1.35,duration*.22));
 const add=(start:number,length:number,frequency:number,gain:number,kind:ScoreNote['kind'])=>{
  if(start>=0&&start<duration&&length>0)notes.push({start,duration:Math.min(length,duration-start),frequency,gain,kind});
 };
 const chord=(time:number,root:number,third:number,length:number,gain:number,kind:ScoreNote['kind'])=>{
  for(const interval of[0,third,7])add(time,length,pitch(root,interval),gain,kind);
 };
 for(let bar=0;bar*beat*4<ending;bar++){
  const time=bar*beat*4;
  if(mode==='holiday-bells'){
   const root=[261.6256,349.2282,220,391.9954][bar%4],third=bar%4===2?3:4;
   chord(time,root/2,third,beat*3.7,.026,'keys');add(time,beat*2.9,root/4,.06,'bass');
   const motif=bar%2===0?[[0,12],[1,16],[2,19],[4,14],[5,17],[6,16]]:[[0,19],[2,16],[3,14],[4,12],[6,7]];
   for(const [slot,note]of motif)if(time+slot*beat/2<ending)add(time+slot*beat/2,beat*1.35,pitch(root,note),.055,'bell');
   for(let eighth=0;eighth<8;eighth++)add(time+eighth*beat/2,.065,7400,eighth%2?.009:.014,'shaker');
  }else if(mode==='cinematic-rise'){
   const root=[110,87.3071,130.8128,97.9989][bar%4],third=bar%4===0?3:4;
   chord(time,root,third,beat*4.65,.046,'pad');add(time,beat*4,root/2,.05,'pad');
   if(bar%2===0)add(time+beat*1.5,beat*2,pitch(root,19),.032,'bell');
   if(bar%2===1)add(time+beat*2.2,beat*1.7,pitch(root,7),.028,'swell');
  }else if(mode==='botanical-lofi'){
   const root=[130.8128,110,174.6141,146.8324][bar%4],third=bar%4===1?3:4;
   for(const offset of[0,1.65,2.5])chord(time+offset*beat,root,third,beat*(offset===0?1.45:1),.043,'keys');
   for(const offset of[0,2.5])add(time+offset*beat,beat*1.3,root/2,.085,'bass');
   for(const offset of[0,2.5])add(time+offset*beat,.17,54,.11,'kick');
   for(const offset of[1,3])add(time+offset*beat,.12,190,.048,'snare');
   for(const offset of[.15,.72,1.15,1.72,2.15,2.72,3.15,3.72])add(time+offset*beat,.035,6200,.01,'shaker');
   if(bar%2===1)for(const [offset,interval]of[[.5,19],[1.75,16],[3.25,14]])add(time+offset*beat,beat*.7,pitch(root,interval),.034,'keys');
  }else if(mode==='playful-plucks'){
   const root=[261.6256,293.6648,195.9977,261.6256][bar%4];
   const motif=bar%2===0?[[0,0],[.5,7],[1.5,12],[2,4],[2.75,7],[3.5,9]]:[[0,12],[.75,7],[1.5,4],[2.5,2],[3.25,7]];
   for(const [offset,interval]of motif)if(time+offset*beat<ending)add(time+offset*beat,beat*.66,pitch(root,interval),.11,'pluck');
   for(const offset of[0,1.5,2.75])add(time+offset*beat,beat*.55,root/4,.095,'bass');
   add(time+beat*1,.10,200,.045,'snare');add(time+beat*3,.09,200,.035,'snare');
   for(let i=0;i<8;i++)add(time+i*beat/2,.04,5700,i%2?.022:.009,'shaker');
  }else if(mode==='bold-beat'){
   const root=[65.4064,65.4064,77.7817,58.2705][bar%4];
   for(const offset of[0,1.5,2,3.5])add(time+offset*beat,.22,47,.29,'kick');
   for(const offset of[1,3])add(time+offset*beat,.16,180,.12,'snare');
   for(let i=0;i<8;i++)add(time+i*beat/2,.045,8100,i%2?.035:.019,'shaker');
   for(const [offset,interval]of[[0,0],[.75,0],[1.5,7],[2.5,0],[3.25,12]])add(time+offset*beat,beat*.46,pitch(root,interval),.18,'bass');
   if(bar%2===1)for(const [offset,interval]of[[.5,24],[2.75,19],[3.5,22]])add(time+offset*beat,.15,pitch(root,interval),.044,'pluck');
  }
 }
 for(const note of notes)note.duration=Math.min(note.duration,ending-note.start);
 // Musical act changes, rather than an identical chime on every photo cut.
 let cursor=0,lastAccent=-10;
 for(const scene of project.scenes){
  const role=scene.design?.role;
  if(cursor>1&&cursor<ending&&cursor-lastAccent>=3.5&&(role==='reveal'||role==='cta')){
   if(mode==='cinematic-rise')add(Math.max(0,cursor-.7),1.2,220,.025,'swell');
   else if(mode==='holiday-bells'){add(cursor,.65,1046.502,.035,'bell');add(cursor+beat/2,.55,1318.51,.025,'bell');}
   else if(mode==='playful-plucks'){add(cursor,.18,783.991,.055,'pluck');add(cursor+beat/4,.18,1046.502,.04,'pluck');}
   else if(mode==='bold-beat')add(Math.max(0,cursor-.3),.5,330,.035,'swell');
   lastAccent=cursor;
  }
  cursor+=Math.round(scene.duration*24)/24;
 }
 // Each arrangement ends on its own tonic; no perpetual loop is cut mid-note.
 if(mode==='holiday-bells'){chord(ending,261.6256,4,1.35,.028,'keys');add(ending,.95,1046.502,.07,'bell');}
 else if(mode==='cinematic-rise')chord(ending,130.8128,4,1.35,.058,'pad');
 else if(mode==='botanical-lofi')chord(ending,130.8128,4,1.35,.048,'keys');
 else if(mode==='playful-plucks'){chord(ending,261.6256,4,.9,.06,'pluck');add(ending,.65,65.4064,.075,'bass');}
 else{add(ending,.28,45,.26,'kick');add(ending,.85,65.4064,.17,'bass');}
 return notes.filter(n=>n.start<duration&&n.duration>0);
}
/** Original deterministic instrumental score. No external samples or model calls. */
export function synthesizeSoundtrack(project:Project,rate=AUDIO_RATE):Float32Array{
 if(!Number.isInteger(rate)||rate<8000||rate>96000)throw new RangeError('Invalid audio rate');
 const duration=filmDuration(project);
 if(!Number.isFinite(duration)||duration<=0||duration>120)throw new RangeError('Invalid audio duration');
 const output=new Float32Array(Math.round(duration*rate));
 for(const note of scoreNotes(project)){
  const start=Math.round(note.start*rate),length=Math.min(output.length-start,Math.round(note.duration*rate));
  let noiseState=(Math.round(note.start*48000)+Math.round(note.frequency*100)+12345)>>>0,lastNoise=0;
  for(let i=0;i<length;i++){
   const t=i/rate,p=i/Math.max(1,length-1),phase=2*Math.PI*note.frequency*t;
   let envelope=Math.min(1,t/.015)*Math.pow(1-p,note.kind==='tone'?1.7:3),wave=0;
   if(note.kind==='kick')wave=Math.sin(2*Math.PI*(note.frequency*t+2.4*(1-Math.exp(-t*26))));
   else if(note.kind==='tick')wave=Math.sin(phase)*Math.sin(2*Math.PI*1777*t);
   else if(note.kind==='tone')wave=Math.sin(2*Math.PI*note.frequency*t)+.18*Math.sin(2*Math.PI*note.frequency*2*t);
   else if(note.kind==='bell'){
    envelope=Math.min(1,t/.003)*Math.pow(1-p,1.1);
    wave=Math.sin(phase)*Math.exp(-t*2.7)+.5*Math.sin(phase*2.01)*Math.exp(-t*5.5)+.22*Math.sin(phase*2.76)*Math.exp(-t*8)+.1*Math.sin(phase*4.02)*Math.exp(-t*10);
   }else if(note.kind==='pad'){
    envelope=Math.min(1,t/.45)*Math.sin(Math.PI*(.12+.88*p))*Math.min(1,(1-p)*5);
    wave=(Math.sin(phase)+.5*Math.sin(phase*1.003)+.35*Math.sin(phase*.5)+.12*Math.sin(phase*2))/1.6;
   }else if(note.kind==='keys'){
    envelope=Math.min(1,t/.006)*Math.exp(-p*3.4)*Math.pow(1-p,.5);
    wave=Math.sin(phase)-.16*Math.sin(phase*3)+.07*Math.sin(phase*5)+.13*Math.sin(phase*2)*Math.exp(-t*8);
   }else if(note.kind==='pluck'){
    envelope=Math.min(1,t/.002)*Math.exp(-p*5.5)*Math.pow(1-p,.4);
    wave=Math.sin(phase)+.42*Math.sin(phase*2)+.22*Math.sin(phase*3)+.1*Math.sin(phase*5);
   }else if(note.kind==='bass'){
    envelope=Math.min(1,t/.008)*Math.exp(-p*1.3)*Math.min(1,(1-p)*8);
    wave=Math.sin(phase)+.32*Math.sin(phase*2)+.13*Math.sin(phase*3);
   }else if(note.kind==='snare'||note.kind==='shaker'){
    noiseState=(Math.imul(noiseState,1664525)+1013904223)>>>0;
    const noise=noiseState/2147483648-1,high=(noise-lastNoise)*.55;lastNoise=noise;
    envelope=Math.min(1,t/.0015)*Math.pow(1-p,note.kind==='snare'?3.5:2.3);
    wave=note.kind==='snare'?.72*high+.28*Math.sin(phase)*Math.exp(-t*35):high;
   }else if(note.kind==='swell'){
    envelope=Math.pow(Math.sin(Math.PI*p),1.8);
    wave=(Math.sin(phase*(1+.015*p))+.3*Math.sin(phase*2.005))*.6;
   }
   output[start+i]+=wave*envelope*note.gain;
  }
 }
 for(let i=0;i<output.length;i++){const fade=Math.min(1,i/(rate*.08),(output.length-1-i)/(rate*.3));output[i]=Math.tanh(output[i]*1.4)*Math.max(0,fade)*.72;}
 return output;
}
export function soundtrackWav(project:Project):Blob{
 const samples=synthesizeSoundtrack(project),buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer);
 const word=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));};
 word(0,'RIFF');view.setUint32(4,36+samples.length*2,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,AUDIO_RATE,true);view.setUint32(28,AUDIO_RATE*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,samples.length*2,true);
 samples.forEach((sample,i)=>view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true));return new Blob([buffer],{type:'audio/wav'});
}
