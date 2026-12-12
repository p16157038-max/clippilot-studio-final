import {useEffect,useMemo,useRef,useState} from 'react';
import {AudioLines,Check,Download,Film,ImagePlus,LoaderCircle,Pause,Play,RotateCcw,Settings2,ShieldCheck,Sparkles} from 'lucide-react';
import type {AssetRole,CampaignLook,ImportedAudioTrack,MarketingBrief,Project,Scene,SoundtrackMode,VideoTypography} from '../types';
import {useI18n} from '../lib/i18n';
import {VideoLanguagePicker,VideoCaptionField,VideoTypographyPicker} from './VideoTextControls';
import {MARKETING_CATEGORIES,MARKETING_INTENTS,marketingCategory,marketingIntent,marketingStarter} from '../lib/marketingCatalog';
import {sceneCaption} from '../lib/captions';
import {retimeScenes} from '../lib/campaign';
import {buildCampaignDirections} from '../lib/campaignPlanner';
import {alignCampaignToScore,campaignTimingPlan,campaignReadingWarnings} from '../lib/campaignTiming';
import {AUDIO_RATE,synthesizeSoundtrack,SOUNDTRACK_PROFILES,soundtrackProfile} from '../lib/soundtrack';
import {isImportedAudio,importedAudioSamples,MAX_IMPORTED_AUDIO_BYTES} from '../lib/importedAudio';
import {editorDuration,editorPosition} from '../lib/editorTransport';
import {downloadBlob,exportVideo,validateProject} from '../lib/video';
import {publicAssetUrl} from '../lib/assetUrl';
import CreatorStudio from './CreatorStudio';
import FilmCanvas from './FilmCanvas';
import './CampaignWorkshop.css';

interface Props {project:Project;onApply:(next:Project,baseline:Project)=>Promise<void>;onSetAssetRole:(id:string,role:AssetRole|undefined)=>void;onUpload:()=>void;onOpenKnowledge:()=>void;onOpenEditor:()=>void}
const looks:{id:CampaignLook;zh:string;en:string;descriptionZh:string;descriptionEn:string}[]=[
 {id:'festive-pop',zh:'節慶主場',en:'Festive pop',descriptionZh:'紅金色、活潑幾何與節慶節奏',descriptionEn:'Red and gold, lively geometry, a festive pulse'},
 {id:'midnight-cinema',zh:'午夜電影',en:'Midnight cinema',descriptionZh:'寬幅留白、慢進場與光影',descriptionEn:'Wide framing, deliberate entrances and light'},
 {id:'botanical-editorial',zh:'植感編輯',en:'Botanical editorial',descriptionZh:'不對稱編排與有呼吸的畫面',descriptionEn:'Asymmetric composition with breathing room'},
 {id:'playful-stickers',zh:'童趣拼貼',en:'Playful collage',descriptionZh:'錯落相卡與彈跳字句',descriptionEn:'Offset photo cards and playful typography'},
 {id:'graphic-punch',zh:'視覺重拍',en:'Graphic punch',descriptionZh:'強烈字句、圖形節奏與俐落切換',descriptionEn:'Bold statements, graphic rhythm and sharp cuts'},
 {id:'catalog-focus',zh:'選物聚焦',en:'Catalog focus',descriptionZh:'清楚分區、資訊與商品並重',descriptionEn:'Clear divisions for the product and its information'}
];
function campaignIndex(p:Project){const id=p.creator?.formatId?.replace(/^campaign:/,'')||'';return /(?:-remember|make-the-season-yours|a-small-way-to-say-i-thought-of-you)$/.test(id)?1:/(?:-choose|send-a-real-invitation|choose-for-the-way-you-live)$/.test(id)?2:0}
function savedSceneEdits(p:Project):Record<string,Record<string,Partial<Scene>>>{const id=p.creator?.formatId;if(!id?.startsWith('campaign:'))return {};return {[id.slice(9)]:Object.fromEntries(p.scenes.map(s=>[s.id,structuredClone(s)]))}}
const jsonBlob=(p:Project)=>new Blob([JSON.stringify(p,null,2)],{type:'application/json;charset=utf-8'});

/** A creative brief stages proposals; applying is the only action that replaces the current film. */
export default function CampaignWorkshop(props:Props){
 const {project,onApply,onOpenKnowledge,onOpenEditor,onUpload}=props;
 const {t,locale}=useI18n();
 const [library,setLibrary]=useState(false);
 const [brief,setBrief]=useState<MarketingBrief>(()=>project.marketing||{category:'general',idea:'',message:'',audienceTension:'',action:''});
 const [format,setFormat]=useState(project.brief);
 const [typeface,setTypeface]=useState<VideoTypography|undefined>(project.style.typography);
 const [categoryQuery,setCategoryQuery]=useState('');
 const [sceneEdits,setSceneEdits]=useState<Record<string,Record<string,Partial<Scene>>>>(()=>savedSceneEdits(project));
 const [track,setTrack]=useState<ImportedAudioTrack|undefined>(project.audioTrack);
 const [active,setActive]=useState(()=>campaignIndex(project)),[overrides,setOverrides]=useState<Record<string,{look?:CampaignLook;sound?:SoundtrackMode}>>({});
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[notice,setNotice]=useState('');
 const audio=useRef<{ctx:AudioContext;source:AudioBufferSourceNode}|null>(null),abort=useRef<AbortController|null>(null),generation=useRef(0);
 function stopAudio(){generation.current++;const a=audio.current;audio.current=null;if(a){try{a.source.stop()}catch{/* already ended */}a.source.disconnect();void a.ctx.close().catch(()=>{});}}
 useEffect(()=>{setBrief(project.marketing||{category:'general',idea:'',message:'',audienceTension:'',action:''});setFormat(project.brief);setTypeface(project.style.typography);setSceneEdits(savedSceneEdits(project));setTrack(project.audioTrack);setActive(campaignIndex(project));setOverrides({});setPlaying(false);setTime(0);stopAudio();},[project.id]);
 useEffect(()=>()=>{stopAudio();abort.current?.abort()},[]);
 const prepared=useMemo(()=>{try{const source={...project,marketing:brief,brief:{...project.brief,...format}};if(track)source.audioTrack=track;else delete source.audioTrack;return {directions:buildCampaignDirections(source),error:''}}catch(e){return {directions:[],error:e instanceof Error?e.message:'Could not prepare campaign directions.'}}},[project,brief,format,track]);
 const direction=prepared.directions[active]||prepared.directions[0];
 const draft=useMemo(()=>{if(!direction)return undefined;const v=overrides[direction.id];const staged:Project={...direction.project,scenes:direction.project.scenes.map(s=>({...s,...sceneEdits[direction.id]?.[s.id],captions:{...s.captions,...sceneEdits[direction.id]?.[s.id]?.captions}})),style:{...direction.project.style,typography:typeface||marketingCategory(brief.category).defaultTypography,...(v?.look?{campaignLook:v.look}:{}),...(v?.sound?{soundtrack:v.sound}:{})}};if(staged.scenes.reduce((sum,s)=>sum+Math.round(s.duration*24),0)!==Math.round(format.duration*24))staged.scenes=retimeScenes(staged.scenes,format.duration);return alignCampaignToScore(staged,staged.audioTrack?0:soundtrackProfile(staged.style.soundtrack||'none').bpm)},[direction,overrides,typeface,brief.category,sceneEdits,format.duration]);
 const directionReady=!!direction&&!!draft&&(direction.ready||direction.missing.every(m=>m.code==='manual-translation'))&&draft.scenes.every(s=>sceneCaption(draft,s).trim());
 const currentMissing=direction?.missing.filter(m=>m.code!=='manual-translation'||!draft?.scenes.every(s=>sceneCaption(draft,s).trim()))||[];
 const duration=draft?editorDuration(draft.scenes):0;
 const position=draft?editorPosition(draft.scenes,time):undefined;
 const scene=draft&&position?draft.scenes[position.index]:undefined;
 const validation=useMemo(()=>draft?validateProject(draft,locale):{errors:[],warnings:[]},[draft,locale]);
 const score=draft?soundtrackProfile(draft.style.soundtrack||'none'):undefined;
 const timing=useMemo(()=>draft?campaignTimingPlan(draft,draft.audioTrack?0:soundtrackProfile(draft.style.soundtrack||'none').bpm):undefined,[draft]);
 const reading=useMemo(()=>draft?campaignReadingWarnings(draft):[],[draft]);
 const approved=project.facts.filter(f=>f.approved&&f.source.trim()).length;
 useEffect(()=>{setPlaying(false);setTime(0);stopAudio();},[draft]);
 useEffect(()=>{if(!playing)return;const began=performance.now()-time*1000;let frame=0;const tick=()=>{const next=(performance.now()-began)/1000;if(next>=duration){setTime(duration);setPlaying(false);stopAudio();return}setTime(next);frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[playing,duration]);
 async function toggle(){
  if(playing){setPlaying(false);stopAudio();return}
  if(!draft)return;const start=time>=duration?0:time;setTime(start);stopAudio();const token=generation.current;
  if(draft.audioTrack||(draft.style.soundtrack&&draft.style.soundtrack!=='none'))try{
   const ctx=new AudioContext();const source=ctx.createBufferSource();audio.current={ctx,source};await ctx.resume();
   const samples=draft.audioTrack?await importedAudioSamples(draft):synthesizeSoundtrack(draft);if(token!==generation.current){void ctx.close().catch(()=>{});return}
   const buffer=ctx.createBuffer(1,samples.length,AUDIO_RATE);buffer.copyToChannel(new Float32Array(samples),0);source.buffer=buffer;source.connect(ctx.destination);source.start(0,start);
  }catch(e){stopAudio();setNotice(e instanceof Error?e.message:t('無法試聽音樂。','Music preview is unavailable.'));}
  if(token===generation.current)setPlaying(true);
 }
 function choose(index:number){stopAudio();setPlaying(false);setTime(0);setNotice('');setActive(index)}
 function update(key:keyof MarketingBrief,value:string){setBrief(b=>({...b,[key]:value}));setSceneEdits({});setNotice('')}
 function editScene(scene:Scene,patch:Partial<Scene>){if(!direction)return;setSceneEdits(all=>({...all,[direction.id]:{...all[direction.id],[scene.id]:{...all[direction.id]?.[scene.id],...patch,captions:{...all[direction.id]?.[scene.id]?.captions,...patch.captions}}}}))}
 async function importMusic(file?:File){
  if(!file)return;setNotice('');
  try{
   if(file.size>MAX_IMPORTED_AUDIO_BYTES)throw new Error(t('音樂檔上限為 12 MiB。','The audio limit is 12 MiB.'));
   const ext=file.name.split('.').pop()?.toLowerCase(),mime=ext==='mp3'?'mpeg':ext==='m4a'||ext==='mp4'?'mp4':ext==='wav'?'wav':ext==='ogg'?'ogg':undefined;
   if(!mime)throw new Error(t('請選擇 MP3、WAV、OGG 或 M4A。','Choose MP3, WAV, OGG or M4A.'));
   const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new Error('Audio read failed'));reader.onerror=()=>reject(new Error('Audio read failed'));reader.readAsDataURL(file)});
   const next:ImportedAudioTrack={name:file.name.slice(0,180),src:'data:audio/'+mime+';base64,'+data.split(',')[1],volume:.8,offset:0,loop:true};
   if(!isImportedAudio(next))throw new Error(t('無法讀取此音樂檔。','The music file could not be read.'));setTrack(next);
  }catch(e){setNotice(e instanceof Error?e.message:t('音樂尚未加入。','Music has not been added.'))}
 }
 async function apply(){if(!draft||!directionReady||validation.errors.length)return;setBusy(true);setNotice('');try{stopAudio();setPlaying(false);await onApply(draft,project)}catch(e){setNotice(e instanceof Error?e.message:t('尚未套用。','The film has not been applied.'))}finally{setBusy(false)}}
 async function render(){
  if(!draft||!directionReady||validation.errors.length)return;
  setBusy(true);setProgress(0);setNotice('');setPlaying(false);stopAudio();
  const controller=new AbortController();
  abort.current=controller;
  try{
   const bundle=await exportVideo(draft,setProgress,controller.signal,locale);
   downloadBlob(bundle.mp4,`${bundle.filename}.mp4`);
   downloadBlob(bundle.json,direction.id+'-project.json');
   downloadBlob(bundle.srt,direction.id+'-subtitles.srt');
   downloadBlob(bundle.manifest,direction.id+'-manifest.json');
   setNotice(t('已輸出影片與同版專案、字幕、檢查檔。','Film, project, subtitles and manifest exported from the same snapshot.'));
  }catch(error){
   setNotice(error instanceof Error?error.message:t('輸出未完成。','Export was not completed.'));
  }finally{
   setBusy(false);
   abort.current=null;
  }
 }
 if(library)return <><div className="cw-mode"><button onClick={()=>setLibrary(false)}>{t('回到傳播企劃','Campaign workshop')}</button><span>{t('分鏡格式庫','Shot format library')}</span></div><CreatorStudio {...props}/></>;
 return <div className="cw-workshop">
  <header className="cw-heading"><div><p className="cw-eyebrow">CLIPPILOT / CAMPAIGN WORKSHOP</p><h1>{t('先有一個想法，','Start with an idea.')}<em>{t('再讓每一拍有意義。','Make every beat count.')}</em></h1><p>{t('從觀眾的心情、想留下的訊息與下一步，規劃三種內容方向。每一種有自己的敘事、畫面與配樂。','Build three directions from an audience tension, a message and a next step. Each pairs a narrative with its own visual and musical direction.')}</p></div><button className="cw-secondary" onClick={()=>setLibrary(true)}><Settings2 size={16}/>{t('開啟分鏡格式庫','Shot format library')}</button></header>
  <div className="cw-grid"><aside className="cw-brief"><div className="cw-panel-title"><Sparkles size={18}/><h2>{t('這次，為什麼而拍？','What should this film do?')}</h2></div>
   <label>{t('商品領域（自行選擇）','Product category — your choice')}<input className="cw-category-search" type="search" disabled={busy} value={categoryQuery} onChange={e=>setCategoryQuery(e.target.value)} placeholder={t('搜尋 24 種領域','Search 24 product categories')}/><select disabled={busy} value={brief.category} onChange={e=>update('category',e.target.value)}>{MARKETING_CATEGORIES.filter(c=>c.id===brief.category||!categoryQuery||`${c.zh} ${c.en}`.toLowerCase().includes(categoryQuery.toLowerCase())).map(c=><option key={c.id} value={c.id}>{t(c.zh,c.en)}</option>)}</select></label><p className="cw-count-note">{t(marketingCategory(brief.category).descriptionZh,marketingCategory(brief.category).descriptionEn)}</p>
   <label>{t('這支影片要完成什麼任務？','What is the marketing job?')}<select disabled={busy} value={brief.intent||''} onChange={e=>{setBrief(b=>{const next={...b};if(e.target.value)next.intent=e.target.value;else delete next.intent;return next});setSceneEdits({})}}><option value="">{t('依目前簡報發展三種方向','Develop three directions from this brief')}</option>{MARKETING_INTENTS.map(g=><option key={g.id} value={g.id}>{t(g.zh,g.en)}</option>)}</select></label>{brief.intent&&<div className="cw-intent-description"><strong>{t(marketingIntent(brief.intent).zh,marketingIntent(brief.intent).en)}</strong>{t(marketingIntent(brief.intent).descriptionZh,marketingIntent(brief.intent).descriptionEn)}</div>}
   {brief.intent==='seasonal'&&<label>{t('本次節日或季節','Occasion or season')}<input disabled={busy} maxLength={500} value={brief.occasion||''} onChange={e=>update('occasion',e.target.value)} placeholder={t('例如：聖誕節、夏季出遊','For example: Christmas or summer trips')}/></label>}{brief.intent==='custom'&&<label>{t('你要放進影片的自訂主張','Your authored creative statement')}<textarea disabled={busy} maxLength={500} rows={2} value={brief.customDirection||''} onChange={e=>update('customDirection',e.target.value)} placeholder={t('寫下要在影片中出現的一句主張','Write one statement to appear in the film')}/><small>{t('這句話會加入自訂方向，不會由本機規則解讀成任意攝影或剪輯指令。','This statement becomes copy in the custom direction. Local rules do not interpret arbitrary camera or editing instructions.')}</small></label>}
   <VideoLanguagePicker project={{...project,brief:format}} onChange={patch=>setFormat(f=>({...f,...patch}))} disabled={busy}/>

   <button className="cw-secondary cw-starter" disabled={busy} onClick={()=>{setBrief(b=>({...marketingStarter(project,b.category,b.intent||'brand-story',format.language),...(b.occasion?{occasion:b.occasion}:{}),...(b.customDirection?{customDirection:b.customDirection}:{})}));setSceneEdits({});setNotice(t('已放入可修改的起點；商品數據仍需在 Wiki 核准。','An editable starting brief is ready. Verify product facts in Wiki.'))}}><Sparkles size={15}/>{t('依選擇填入簡報起點','Use a starting brief for this selection')}</button>
   <div className="cw-format"><label>{t('影片長度','Film length')}<select disabled={busy} value={format.duration} onChange={e=>setFormat(f=>({...f,duration:Number(e.target.value)}))}>{[...new Set([12,18,24,30,project.brief.duration])].sort((a,b)=>a-b).map(d=><option key={d} value={d}>{d}s</option>)}</select></label><label>{t('版位比例','Aspect ratio')}<select disabled={busy} value={format.aspect} onChange={e=>setFormat(f=>({...f,aspect:e.target.value as Project['brief']['aspect']}))}><option value="9:16">9:16</option><option value="1:1">1:1</option><option value="16:9">16:9</option></select></label></div>
   {([{key:'audienceTension',zh:'觀眾現在的心情或難題',en:'Audience feeling or tension',pzh:'例如：想送一份有心意、又不浮誇的禮物',pen:'For example: a thoughtful gift that does not feel excessive'},{key:'idea',zh:'一個貫穿整片的想法',en:'One campaign idea',pzh:'例如：把喜歡，留在每天看得見的地方',pen:'For example: keep what you love where you see it every day'},{key:'message',zh:'想讓觀眾記住的一句話',en:'The message to remember',pzh:'寫下你的主張；規格與優惠請另外提供來源',pen:'Your message; provide sources separately for specifications or offers'},{key:'action',zh:'看完後，希望他做什麼？',en:'What should the viewer do next?',pzh:'例如：儲存喜歡的風格，再詢問尺寸',pen:'For example: save a favourite style, then ask about dimensions'}] as const).map(f=><label key={f.key}>{t(f.zh,f.en)}<textarea rows={2} maxLength={500} disabled={busy} value={brief[f.key]} onChange={e=>update(f.key,e.target.value)} placeholder={t(f.pzh,f.pen)}/></label>)}
   <p className="cw-brief-note">{t('這些是你撰寫的創意方向；數據、售價與效果宣稱仍須有核准來源。本機規則不會辨識照片或自動翻譯你的文案。','These are authored creative directions. Specifications, prices and performance claims still need approved sources. Local rules do not recognise photos or automatically translate your copy.')}</p>
   <div className="cw-source-row"><ShieldCheck size={16}/><span>{approved} {t('筆核准資料','approved facts')} · {project.assets.length} {t('張圖片','images')}</span></div><div className="cw-brief-actions"><button onClick={onUpload}><ImagePlus size={15}/>{t('加入照片','Add photos')}</button><button onClick={onOpenKnowledge}>{t('整理品牌 Wiki','Review Brand Wiki')}</button></div>
  </aside><section className="cw-main">
   <div className="cw-directions" aria-label={t('三種傳播方向','Three campaign directions')}>{prepared.directions.map((d,i)=><button disabled={busy} key={d.id} className={'cw-direction '+(i===active?'cw-active':'')} onClick={()=>choose(i)}><span className={'cw-swatch cw-'+d.project.style.campaignLook}/><span><strong>{t(d.titleZh,d.titleEn)}</strong><small>{t(d.premiseZh,d.premiseEn)}</small></span>{i===active&&<Check size={16}/>}</button>)}</div>
   {prepared.error&&<p role="alert">{prepared.error}</p>}
   {direction&&draft&&<><div className="cw-preview-heading"><div><h2>{t(direction.titleZh,direction.titleEn)}</h2><p>{t(direction.whyZh,direction.whyEn)}</p></div><span>{duration.toFixed(1)}s · {draft.brief.aspect}</span></div>
    <div className="cw-preview-area"><div className={'cw-film cw-ratio-'+draft.brief.aspect.replace(':','-')}>{scene&&<FilmCanvas project={draft} scene={scene} time={position?.time||0}/>}</div></div>
    <div className="cw-transport"><button aria-label={t('重新播放','Restart preview')} disabled={busy} onClick={()=>{setPlaying(false);stopAudio();setTime(0)}}><RotateCcw size={17}/></button><button className="cw-play" disabled={busy||!scene} aria-label={playing?t('暫停','Pause'):t('播放並試聽','Play with soundtrack')} onClick={()=>void toggle()}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><span>{time.toFixed(1)} / {duration.toFixed(1)}</span><input aria-label={t('預覽時間','Preview time')} type="range" min={0} max={duration||1} step={1/24} value={Math.min(time,duration)} onChange={e=>{setPlaying(false);stopAudio();setTime(Number(e.target.value))}}/><AudioLines size={17}/></div>
    <div className="cw-craft-controls"><label>{t('畫面方向','Visual direction')}<select disabled={busy} value={draft.style.campaignLook} onChange={e=>setOverrides(o=>({...o,[direction.id]:{...o[direction.id],look:e.target.value as CampaignLook}}))}>{looks.map(l=><option value={l.id} key={l.id}>{t(l.zh,l.en)}</option>)}</select><small>{(()=>{const l=looks.find(l=>l.id===draft.style.campaignLook);return l?t(l.descriptionZh,l.descriptionEn):''})()}</small></label><label>{t('配樂與節奏','Music & rhythm')}<select disabled={busy} value={track?'uploaded':draft.style.soundtrack||'none'} onChange={e=>{if(e.target.value==='uploaded')return;setTrack(undefined);setOverrides(o=>({...o,[direction.id]:{...o[direction.id],sound:e.target.value as SoundtrackMode}}))}}>{track&&<option value="uploaded">{t('使用已加入的音樂','Use uploaded music')}</option>}{SOUNDTRACK_PROFILES.map(s=><option key={s.id} value={s.id}>{t(s.labelZh,s.labelEn)}{s.bpm?' · '+s.bpm+' BPM':''}</option>)}</select><small>{track?t('使用你的音軌；不會自動偵測上傳音樂的節拍。','Your audio track is used; uploaded music is not automatically beat-detected.'):score?t(score.descriptionZh,score.descriptionEn):''}</small></label></div>
    <VideoTypographyPicker project={draft} disabled={busy} onChange={setTypeface}/>
    <section className="cw-own-audio"><label className="cw-audio-file">{t('加入自己的音樂','Use your own music')}<input type="file" accept=".mp3,.wav,.ogg,.m4a,.mp4,audio/mpeg,audio/wav,audio/ogg,audio/mp4" disabled={busy} onChange={e=>{void importMusic(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label>{track&&<div><strong>{track.name}</strong><div className="cw-audio-settings"><label>{t('音量','Volume')}<input aria-label={t('上傳音樂音量','Uploaded music volume')} type="range" min="0" max="1" step=".05" value={track.volume} onChange={e=>setTrack({...track,volume:Number(e.target.value)})}/></label><label>{t('從第幾秒開始','Start at second')}<input type="number" min="0" max="120" step=".1" value={track.offset} onChange={e=>setTrack({...track,offset:Math.max(0,Math.min(120,Number(e.target.value)))})}/></label><label><input type="checkbox" checked={track.loop} onChange={e=>setTrack({...track,loop:e.target.checked})}/>{t('較短時重複播放','Loop if shorter')}</label></div><button className="cw-text" onClick={()=>setTrack(undefined)}>{t('移除音樂，改用配樂','Remove uploaded music')}</button></div>}<p>{t('音樂會隨專案保存並實際編入 MP4，取代產生的配樂。支援 MP3、WAV、OGG、M4A，上限 12 MiB。','Music is saved in the project and actually encoded into the MP4, replacing the generated score. MP3, WAV, OGG and M4A; up to 12 MiB.')}</p></section>
    {timing&&!track&&<p className="cw-timing-note">{timing.mode==='beat-grid'?t('剪接點已對齊這支配樂的已知節拍，總片長維持不變。','Cuts align to the selected score’s known tempo; total duration is unchanged.'):t('已保留片長與可讀時間，部分剪接點未對齊節拍。','Duration and reading time are preserved; some cuts could not align to the score.')}</p>}
    {!!reading.length&&<div className="cw-missing" role="status"><strong>{t('文案需要更多閱讀時間','The copy needs more reading time')}</strong><p>{t('部分字幕在目前片長下太快，請增加影片長度或套用後精簡文字。','Some captions are too fast at this duration. Increase the film length or shorten the copy in the editor.')}</p></div>}
    {!directionReady&&<div className="cw-missing" role="status"><strong>{t('先補齊，才有依據','Complete the brief and evidence')}</strong>{currentMissing.map(m=><p key={m.code}>{t(m.messageZh,m.messageEn)}</p>)}</div>}
    {validation.errors.length>0&&<div className="cw-missing" role="alert">{validation.errors.map((s,i)=><p key={i}>{s}</p>)}</div>}
    <div className="cw-delivery"><button className="cw-primary" disabled={busy||!directionReady||!!validation.errors.length} onClick={()=>void apply()}>{busy?<LoaderCircle size={17} className="spin"/>:<Film size={17}/>} {t('套用並精修','Apply & refine')}</button><button className="cw-secondary" disabled={busy||!directionReady||!!validation.errors.length} onClick={()=>void render()}><Download size={17}/>{busy?t('輸出中','Exporting')+' '+progress+'%':t('輸出這支影片','Export this film')}</button><button className="cw-text" disabled={busy} onClick={()=>downloadBlob(jsonBlob(draft),direction.id+'-project.json')}>{t('下載可編輯草稿','Download editable draft')}</button>{busy&&<button className="cw-text" onClick={()=>abort.current?.abort()}>{t('取消輸出','Cancel export')}</button>}</div>
    {notice&&<p className="cw-notice" role="status">{notice}</p>}
    <details className="cw-evidence"><summary>{t('這支影片根據哪些資料？','What supports this film?')}</summary><p>{t(direction.methodZh,direction.methodEn)}</p>{direction.sourceCards.filter(s=>s.usedAsEvidence).map(s=><div key={s.id}><strong>{s.text}</strong><small>{s.source}</small></div>)}</details>
    <div className="cw-storyboard"><div className="cw-story-heading"><h3>{t('逐幕調整影片文字','Refine each scene’s copy')}</h3><button onClick={onOpenEditor}>{t('查看目前剪輯','Open current editor')}</button></div><p className="cw-stage-copy-note">{t('可以直接修改目前影片語言的文字，其他文字軌會保留。套用前會保存原稿。','Edit the selected video language here; other text tracks are retained. Applying a direction backs up the original film.')}</p>{draft.scenes.map((s,i)=><div key={s.id} className="cw-shot-edit"><button className="cw-shot-seek" disabled={busy} onClick={()=>{setPlaying(false);stopAudio();setTime(draft.scenes.slice(0,i).reduce((a,b)=>a+Math.round(b.duration*24)/24,0))}}><img src={publicAssetUrl(draft.assets.find(a=>a.id===s.assetId)?.src||'')} alt=""/>{t('第','Scene ')} {i+1} · {s.duration.toFixed(2)}s</button><VideoCaptionField project={draft} scene={s} onChange={patch=>editScene(s,patch)} disabled={busy} reference={!['en','zh','vi','both'].includes(draft.brief.language)?s.captions?.en:undefined}/></div>)}</div>
   </>}
  </section></div>
 </div>;
}
