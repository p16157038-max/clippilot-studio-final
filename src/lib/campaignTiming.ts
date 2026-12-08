import type {Project} from '../types';
import {captionLanguageCode,captionReadingRate,sceneCaption} from './captions';

export const CAMPAIGN_TIMING_FPS=24;
const MIN_SCENE_FRAMES=24,MAX_SCENE_FRAMES=480;
export interface CampaignReadingWarning {
 sceneId:string;
 language:string;
 characters:number;
 minimumSeconds:number;
 actualSeconds:number;
}
export interface CampaignTimingPlan {
 bpm:number;
 fps:24;
 totalFrames:number;
 sceneFrames:number[];
 /** Includes frame zero and the exact ending; the ending need not be a beat. */
 boundaryFrames:number[];
 beatFrames:number[];
 mode:'beat-grid'|'bounded-fallback'|'silent';
 /** Internal cuts that could not land on the score grid while respecting bounds. */
 unsnappedBoundaryFrames:number[];
 minimumSceneFrames:number[];
 readabilityBudget:'available'|'insufficient-total';
 readingWarnings:CampaignReadingWarning[];
}

function timingInput(project:Project):{frames:number[];total:number}{
 if(!Array.isArray(project.scenes)||project.scenes.length<1||project.scenes.length>20)throw new RangeError('Campaign timing requires 1–20 scenes');
 const frames=project.scenes.map(scene=>{
  if(!Number.isFinite(scene.duration)||scene.duration<1||scene.duration>20)throw new RangeError('Campaign scenes must last 1–20 seconds');
  return Math.round(scene.duration*CAMPAIGN_TIMING_FPS);
 });
 const total=frames.reduce((sum,value)=>sum+value,0);
 if(total<5*CAMPAIGN_TIMING_FPS||total>120*CAMPAIGN_TIMING_FPS)throw new RangeError('Campaign duration must be 5–120 seconds');
 if(total<frames.length*MIN_SCENE_FRAMES||total>frames.length*MAX_SCENE_FRAMES)throw new RangeError('Scene bounds cannot fit the campaign duration');
 return {frames,total};
}

function validateBpm(bpm:number):void{
 if(typeof bpm!=='number'||!Number.isFinite(bpm)||(bpm!==0&&(bpm<40||bpm>240)))throw new RangeError('Score tempo must be 40–240 BPM, or zero for silence');
}

function beatGrid(total:number,bpm:number):number[]{
 if(bpm===0)return [];
 const step=CAMPAIGN_TIMING_FPS*60/bpm,frames:number[]=[];
 for(let beat=0;Math.round(beat*step)<=total;beat++){
  const frame=Math.round(beat*step);
  if(frame!==frames.at(-1))frames.push(frame);
 }
 return frames;
}

const boundariesOf=(frames:number[])=>{let cursor=0;return [0,...frames.map(value=>cursor+=value)];};

function readingRequirements(project:Project):{sceneId:string;language:string;characters:number;minimumSeconds:number}[][]{
 const languages=project.brief.language==='both'?['zh','vi']:[project.brief.language==='zh'?'zh':captionLanguageCode(project)];
 return project.scenes.map(scene=>languages.map(language=>{
  const characters=Array.from(language==='vi'?scene.lineVi:language==='zh'?scene.lineZh:sceneCaption(project,scene)).length;
  return {sceneId:scene.id,language,characters,minimumSeconds:Math.max(1,characters/captionReadingRate(language)+.2)};
 }));
}

/** Reading-time heuristic for authored captions, independent of music or AI. */
export function campaignReadingWarnings(project:Project):CampaignReadingWarning[]{
 const {frames}=timingInput(project),requirements=readingRequirements(project);
 return requirements.flatMap((rows,index)=>rows.filter(row=>frames[index]/24+1e-9<row.minimumSeconds).map(row=>({...row,actualSeconds:frames[index]/24})));
}

/**
 * Aligns cuts to a known preset score tempo, not to detected/uploaded audio beats.
 * The whole beat grid is rounded from its absolute clock to 24 fps; rounded beat
 * lengths are never accumulated, so 82/112/132 BPM cannot introduce drift.
 * A dynamic program minimizes squared movement of the original internal cuts.
 * If no complete grid solution exists, bounded fallback prefers the nearest beat
 * still allowing every remaining scene to fit; otherwise it clamps that cut to
 * the nearest feasible frame. The last frame is always the original exact total.
 */
export function campaignTimingPlan(project:Project,bpm:number):CampaignTimingPlan{
 validateBpm(bpm);
 const {frames,total}=timingInput(project),original=boundariesOf(frames),grid=beatGrid(total,bpm),count=frames.length;
 const requirements=readingRequirements(project);
 const readableMinimums=requirements.map(rows=>Math.ceil(Math.max(...rows.map(row=>row.minimumSeconds))*24-1e-9));
 const readableBudget=readableMinimums.every(value=>value<=MAX_SCENE_FRAMES)&&readableMinimums.reduce((sum,value)=>sum+value,0)<=total;
 // A short total is never silently extended. Fall back to the one-second timing
 // contract, and expose every remaining caption-reading deficit in the result.
 const minimums=readableBudget?readableMinimums:frames.map(()=>MIN_SCENE_FRAMES);
 const minimumPrefix=boundariesOf(minimums),minimumTotal=minimumPrefix.at(-1)!;
 const finish=(boundaries:number[],mode:CampaignTimingPlan['mode']):CampaignTimingPlan=>{
  const onBeat=new Set(grid);
  const sceneFrames=boundaries.slice(1).map((value,i)=>value-boundaries[i]);
  const readingWarnings=requirements.flatMap((rows,index)=>rows.filter(row=>sceneFrames[index]/24+1e-9<row.minimumSeconds).map(row=>({...row,actualSeconds:sceneFrames[index]/24})));
  return {bpm,fps:24,totalFrames:total,sceneFrames,boundaryFrames:boundaries,beatFrames:grid,mode,unsnappedBoundaryFrames:bpm===0?[]:boundaries.slice(1,-1).filter(value=>!onBeat.has(value)),minimumSceneFrames:minimums,readabilityBudget:readableBudget?'available':'insufficient-total',readingWarnings};
 };
 if(bpm===0)return finish(original,'silent');
 if(count===1)return finish([0,total],'beat-grid');
 const candidates=grid.filter(frame=>frame>0&&frame<total);
 interface State {cost:number;previous:number}
 let previous=new Map<number,State>([[0,{cost:0,previous:-1}]]);
 const stages:Map<number,State>[]=[];
 for(let cut=1;cut<count;cut++){
  const remaining=count-cut;
  const lower=Math.max(minimumPrefix[cut],total-remaining*MAX_SCENE_FRAMES);
  const upper=Math.min(cut*MAX_SCENE_FRAMES,total-(minimumTotal-minimumPrefix[cut]));
  const next=new Map<number,State>();
  for(const candidate of candidates){
   if(candidate<lower||candidate>upper)continue;
   let best:State|undefined;
   for(const [prior,state]of previous){
    const length=candidate-prior;
    if(length<minimums[cut-1]||length>MAX_SCENE_FRAMES)continue;
    const cost=state.cost+(candidate-original[cut])**2;
    if(!best||cost<best.cost||(cost===best.cost&&prior<best.previous))best={cost,previous:prior};
   }
   if(best)next.set(candidate,best);
  }
  stages.push(next);previous=next;
  if(next.size===0)break;
 }
 if(stages.length===count-1&&previous.size){
  let final=-1,bestCost=Infinity;
  for(const [frame,state]of previous)if(state.cost<bestCost||(state.cost===bestCost&&frame<final)){final=frame;bestCost=state.cost;}
  const boundaries=new Array<number>(count+1);boundaries[0]=0;boundaries[count]=total;
  for(let cut=count-1;cut>=1;cut--){boundaries[cut]=final;final=stages[cut-1].get(final)!.previous;}
  return finish(boundaries,'beat-grid');
 }
 const boundaries=[0];
 for(let cut=1;cut<count;cut++){
  const cursor=boundaries.at(-1)!,remaining=count-cut;
  const lower=Math.max(cursor+minimums[cut-1],total-remaining*MAX_SCENE_FRAMES);
  const upper=Math.min(cursor+MAX_SCENE_FRAMES,total-(minimumTotal-minimumPrefix[cut]));
  let nearest:number|undefined,distance=Infinity;
  for(const candidate of candidates){
   if(candidate<lower||candidate>upper)continue;
   const delta=Math.abs(candidate-original[cut]);
   if(delta<distance){nearest=candidate;distance=delta;}
  }
  boundaries.push(nearest??Math.max(lower,Math.min(upper,original[cut])));
 }
 boundaries.push(total);
 return finish(boundaries,'bounded-fallback');
}

/** Immutable edit: original photos are shared as immutable strings, not decoded or copied. */
export function alignCampaignToScore(project:Project,bpm:number):Project{
 const plan=campaignTimingPlan(project,bpm);
 const clone:Project=structuredClone({...project,assets:[]});
 clone.assets=project.assets.map(asset=>({...asset}));
 if(bpm!==0)clone.scenes.forEach((scene,index)=>{scene.duration=plan.sceneFrames[index]/CAMPAIGN_TIMING_FPS;});
 return clone;
}

/** Real quantized score beats for timeline marks; a non-beat ending is excluded. */
export function campaignBeatMarkers(project:Project,bpm:number):number[]{
 validateBpm(bpm);
 const {total}=timingInput(project);
 return beatGrid(total,bpm).map(frame=>frame/CAMPAIGN_TIMING_FPS);
}
