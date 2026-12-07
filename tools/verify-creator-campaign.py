"""Actual three content plans, full native H.264/AAC and same-version campaign pack."""
from pathlib import Path
from copy import deepcopy
import json,sys,subprocess,hashlib,io,array,math,zipfile
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT));sys.path.insert(0,str(ROOT/'backend/.vendor'))
from PIL import Image,ImageDraw
from backend.rendering import render_snapshot,ffmpeg_executable,_latin_font
from backend.domain import validate_project
data=json.loads((ROOT/'.qa/creator-proof-input.json').read_text('utf-8'))
out=ROOT/'docs/evidence/creator-campaign-v12';out.mkdir(parents=True,exist_ok=True)
ffmpeg=ffmpeg_executable();assert ffmpeg
records=[];stills=[]
for concept in data['selected']:
    project=concept['project'];assert concept['ready'];validate_project(project,render=True)
    folder=out/concept['id'];manifest=render_snapshot(project,folder)
    assert manifest['video']['frames']==288 and manifest['video']['audio']=='aac'
    for name,sha in manifest['files'].items():assert hashlib.sha256((folder/name).read_bytes()).hexdigest()==sha
    assert json.loads((folder/'project.json').read_text('utf-8'))==project
    decode=subprocess.run([ffmpeg,'-v','error','-i',str(folder/'film.mp4'),'-f','null','-'],capture_output=True,timeout=60);assert decode.returncode==0
    raw=subprocess.check_output([ffmpeg,'-v','error','-i',str(folder/'film.mp4'),'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','-'],timeout=30)
    samples=array.array('f');samples.frombytes(raw);rms=math.sqrt(sum(x*x for x in samples)/len(samples));assert .01<rms<.4 and abs(len(samples)/48000-12)<.05
    frames=[]
    for sec in [.8,4.6,9.2]:
        raw=subprocess.check_output([ffmpeg,'-v','error','-ss',str(sec),'-i',str(folder/'film.mp4'),'-frames:v','1','-f','image2pipe','-vcodec','png','-'],timeout=30)
        frame=Image.open(io.BytesIO(raw)).convert('RGB');frame.save(folder/f'frame-{sec}.jpg',quality=94);frames.append(frame)
    stills.append(frames)
    (folder/'shot-plan.json').write_text(json.dumps({'storyboard':concept['storyboard'],'scenes':project['scenes']},ensure_ascii=False,indent=2),encoding='utf-8')
    (folder/'post-copy.txt').write_text(concept['postCopy'],encoding='utf-8')
    records.append({'id':concept['id'],'title':concept['titleEn'],'hook':project['scenes'][0]['lineZh'],'closing':project['scenes'][-1]['lineZh'],'roles':[s['design']['role'] for s in project['scenes']],'layouts':[s['design']['layout'] for s in project['scenes']],'animations':[s['design']['animation'] for s in project['scenes']],'durations':[s['duration'] for s in project['scenes']],'video':manifest['video'],'audioRms':rms,'audioDecodedSamples':len(samples),'fullyDecoded':True,'hashes':manifest['files'],'snapshotSha256':manifest['snapshotSha256']})
    print(f"{concept['id']}: 288 frames + audible AAC decoded; {len(project['scenes'])} scenes",flush=True)
assert len({r['hook'] for r in records})==len({r['closing'] for r in records})==3
assert len({json.dumps(r['roles']) for r in records})==len({json.dumps(r['layouts']) for r in records})==len({json.dumps(r['durations']) for r in records})==3
for c in data['selected']:
    for key in ['assets','facts','wiki']:assert c['project'][key]==data['source'][key]
poster=Image.new('RGB',(1080,718),'#17131e');draw=ImageDraw.Draw(poster)
for i,(frames,row)in enumerate(zip(stills,records)):
    draw.text((i*360+16,15),row['title'].upper(),font=_latin_font(19),fill='#e0c79c')
    draw.text((i*360+16,40),f"{len(row['roles'])} scenes · same product sources",font=_latin_font(13),fill='#d4c8d8')
    poster.paste(frames[0].resize((360,640),Image.Resampling.LANCZOS),(i*360,68))
poster.save(out/'different-content-cuts.jpg',quality=94)
cmd=[ffmpeg,'-y','-v','error']
for row in records:cmd+=['-i',str(out/row['id']/'film.mp4')]
cmd+=['-filter_complex','[0:v]scale=360:640[a];[1:v]scale=360:640[b];[2:v]scale=360:640[c];[a][b][c]hstack=inputs=3[v]','-map','[v]','-map','0:a:0','-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-b:a','96k','-t','12','-movflags','+faststart',str(out/'different-content-cuts.mp4')]
subprocess.run(cmd,check=True,timeout=90)
report={'sourcePreserved':True,'differentHooks':True,'differentClosings':True,'differentSceneRoles':True,'differentSceneLayouts':True,'differentRhythms':True,'allIdeas':data['all'],'selected':records,'browserFinalVerification':False,'scope':'Native full creator campaign output with actual AAC. Browser preview/multi-export interaction and target-user evaluation not completed. Original procedural instrumental, no voiceover or text-to-footage model.'}
(out/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with zipfile.ZipFile(out/'creator-campaign-3-cuts.zip','w',zipfile.ZIP_DEFLATED,compresslevel=3)as archive:
    for record in records:
        for name in ['film.mp4','subtitles.srt','project.json','manifest.json','shot-plan.json','post-copy.txt']:
            archive.write(out/record['id']/name,record['id']+'/'+name)
    archive.writestr('campaign-verification.json',json.dumps(report,ensure_ascii=False,indent=2))
with zipfile.ZipFile(out/'creator-campaign-3-cuts.zip')as archive:assert archive.testzip()is None
print(json.dumps({'campaignPackVerified':True,'cuts':3,'realAudioTracks':3,'differentHooksRolesLayoutsRhythms':True},ensure_ascii=False),flush=True)
