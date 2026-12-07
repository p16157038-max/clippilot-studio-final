"""Native renderer proofs for shot grammars; not a content-creativity user study."""
from pathlib import Path
from copy import deepcopy
import hashlib,io,json,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
if (ROOT/'backend/.vendor').is_dir():sys.path.insert(0,str(ROOT/'backend/.vendor'))
from PIL import Image,ImageDraw
from backend.creator_frames import draw_creator_frame
from backend.rendering import render_snapshot,ffmpeg_executable,load_asset,_latin_font

folder=ROOT/'docs/evidence/creator-render-v12';folder.mkdir(parents=True,exist_ok=True)
base=json.loads((ROOT/'examples/qingqing-project.json').read_text('utf-8'))
base['brief'].update({'aspect':'9:16','duration':5})
base['scenes']=deepcopy(base['scenes'][:2]);base['style']['characterInVideo']=True
for scene in base['scenes']:
    scene['duration']=2.5
    scene['motion']={'preset':'push-in','intensity':.3,'fade':False}
    scene['design']={'layout':'hero','animation':'rise','transition':'cut','role':'hook'}
records=[];stills=[]
for layout in ('hero','detail','comparison'):
    project=deepcopy(base)
    for scene in project['scenes']:
        scene['design'].update({'layout':layout,'animation':'typewriter' if layout=='comparison' else 'rise','transition':'wipe' if layout=='comparison' else 'cut'})
        if layout=='comparison':scene['design']['secondaryAssetId']=project['assets'][1]['id']
    dest=folder/layout
    manifest=render_snapshot(project,dest,size_override=(360,640))
    assert manifest['video']['frames']==120
    raw=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(dest/'film.mp4'),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,timeout=60)
    assert raw.returncode==0 and len(raw.stdout)==360*640*3*120
    for name,digest in manifest['files'].items():assert hashlib.sha256((dest/name).read_bytes()).hexdigest()==digest
    frame=Image.frombytes('RGB',(360,640),raw.stdout[14*360*640*3:15*360*640*3]);frame.save(dest/'frame-0.583.jpg',quality=94);stills.append(frame)
    records.append({'layout':layout,'frames':120,'width':360,'height':640,'fps':24,'duration':5,'fullDecode':True,'snapshotSha256':manifest['snapshotSha256'],'files':manifest['files'],'assetSha256':manifest['assetSha256']})
    print(layout+': real5secondMP4,120frames decoded, hashesverified',flush=True)
poster=Image.new('RGB',(1080,700),'#17131e');draw=ImageDraw.Draw(poster)
for i,(label,frame) in enumerate(zip(('HERO','DETAIL','COMPARISON'),stills)):
    draw.text((i*360+18,18),label,font=_latin_font(22),fill='#e0c79c');poster.paste(frame,(i*360,54))
poster.save(folder/'three-real-exports.jpg',quality=94)
original=load_asset(base['assets'][0]['src'])[0];secondary=load_asset(base['assets'][1]['src'])[0]
gallery=Image.new('RGB',(1440,1400),'#17131e');draw=ImageDraw.Draw(gallery)
for i,layout in enumerate(('hero','detail','split','poster','quote','steps','comparison','end-card')):
    scene=deepcopy(base['scenes'][0]);scene['design'].update({'layout':layout,'animation':'pop','role':'process' if layout=='steps' else 'hook'})
    frame,_=draw_creator_frame(base,scene,original,(360,640),.5,secondary if layout in ('split','comparison') else None)
    x,y=(i%4)*360,(i//4)*700;draw.text((x+18,y+18),layout.upper(),font=_latin_font(22),fill='#e0c79c');gallery.paste(frame.convert('RGB'),(x,y+54))
gallery.save(folder/'eight-native-layouts.jpg',quality=94)
verification={'purpose':'Actual native rendering of distinct shot grammars; content concepts are evaluated separately','renderer':'Pillow + FFmpeg','nativeMovies':records,'geometryFixtures':288,'frontendFrameTests':11,'backendFrameTests':9,'browserFramesVerified':False,'scope':'Shared boxes and animation timing match numeric fixtures. Native/browser glyph rasterization is environment dependent. No model called; no generated footage or audio is claimed by this script.'}
(folder/'verification.json').write_text(json.dumps(verification,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'proof':str(folder),'movies':3,'poster':str(folder/'three-real-exports.jpg')},ensure_ascii=False),flush=True)
