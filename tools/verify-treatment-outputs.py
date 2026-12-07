"""Reproducible same-input comparison using the actual optional native renderer.

Uses bundled fictional product images only. Does not call a model or a browser.
"""
from pathlib import Path
from copy import deepcopy
import hashlib
import io
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
if (ROOT / 'backend/.vendor').is_dir():
    sys.path.insert(0, str(ROOT / 'backend/.vendor'))
from PIL import Image, ImageChops, ImageDraw
from backend.rendering import render_snapshot, ffmpeg_executable, _latin_font

out = ROOT / 'docs/evidence/film-treatments-v11'
out.mkdir(parents=True, exist_ok=True)
base = json.loads((ROOT / 'examples/qingqing-project.json').read_text('utf-8'))
base['brief'].update({'aspect':'9:16','duration':10})
base['style']['characterInVideo'] = True
for scene in base['scenes']:
    scene['duration'] = 2
    scene['motion'] = {'preset':'push-in','intensity':.3,'fade':False}
executable = ffmpeg_executable()
assert executable
records = []
stills = []
for treatment in ('cinematic','editorial','kinetic'):
    project = deepcopy(base)
    project['style']['treatment'] = treatment
    folder = out / treatment
    manifest = render_snapshot(project, folder)
    assert manifest['video'] == {'width':720,'height':1280,'fps':24,'frames':240,'duration':10.0,'codec':'H.264','audio':'none'}
    for name, expected in manifest['files'].items():
        assert hashlib.sha256((folder / name).read_bytes()).hexdigest() == expected
    saved = json.loads((folder / 'project.json').read_text('utf-8'))
    assert saved == project
    decode = subprocess.run([executable,'-v','error','-i',str(folder/'film.mp4'),'-f','null','-'],capture_output=True,timeout=60)
    assert decode.returncode == 0, decode.stderr.decode()
    hashes = subprocess.check_output([executable,'-v','error','-i',str(folder/'film.mp4'),'-f','framemd5','-'],timeout=60).decode()
    rows = [row for row in hashes.splitlines() if row and not row.startswith('#')]
    assert len(rows) == 240
    unique = len({row.rsplit(',',1)[-1].strip() for row in rows})
    assert unique > 200
    samples = []
    for second in (.6, 2.6, 8.6):
        raw = subprocess.check_output([executable,'-v','error','-ss',str(second),'-i',str(folder/'film.mp4'),'-frames:v','1','-f','image2pipe','-vcodec','png','-'],timeout=30)
        image = Image.open(io.BytesIO(raw)).convert('RGB')
        image.save(folder/f'frame-{second}.jpg',quality=94)
        samples.append(image)
    stills.append(samples[0])
    records.append({'treatment':treatment,'renderer':'pillow-ffmpeg','video':manifest['video'],'fullyDecoded':True,'uniqueDecodedFrames':unique,'snapshotSha256':manifest['snapshotSha256'],'files':manifest['files'],'assetSha256':manifest['assetSha256']})
    print(f'{treatment}: 240 frames decoded, {unique} distinct frames, hashes verified',flush=True)

stripped = []
for mode in ('cinematic','editorial','kinetic'):
    project = json.loads((out/mode/'project.json').read_text('utf-8'))
    del project['style']['treatment']
    stripped.append(project)
assert stripped[0] == stripped[1] == stripped[2]
assert len({(out/mode/'subtitles.srt').read_bytes() for mode in ('cinematic','editorial','kinetic')}) == 1
differences = []
for i,j in ((0,1),(0,2),(1,2)):
    diff = ImageChops.difference(stills[i],stills[j])
    changed = sum(value>15 for value in diff.tobytes()) / (720*1280*3)
    assert changed > .2
    differences.append({'pair':[records[i]['treatment'],records[j]['treatment']],'changedColorSamplesAbove15':round(changed,4)})
poster = Image.new('RGB',(1080,718),'#17131e')
draw = ImageDraw.Draw(poster)
for i,(image,label) in enumerate(zip(stills,('CINEMATIC','EDITORIAL','KINETIC'))):
    draw.text((i*360+20,20),label,font=_latin_font(22),fill='#e0c79c')
    poster.paste(image.resize((360,640),Image.Resampling.LANCZOS),(i*360,62))
poster.save(out/'same-input-comparison.jpg',quality=94)
comparison = [executable,'-y','-v','error']
for mode in ('cinematic','editorial','kinetic'):
    comparison += ['-i',str(out/mode/'film.mp4')]
comparison += ['-filter_complex','[0:v]scale=360:640[a];[1:v]scale=360:640[b];[2:v]scale=360:640[c];[a][b][c]hstack=inputs=3[v]','-map','[v]','-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'same-input-comparison.mp4')]
subprocess.run(comparison,check=True,timeout=90)
verification = {'purpose':'Same photos, captions, facts, scene order and timing; only style.treatment differs','sameAuthoredInputs':True,'identicalSrt':True,'nativeOutputs':records,'frameComparison':differences,'comparisonVideoSha256':hashlib.sha256((out/'same-input-comparison.mp4').read_bytes()).hexdigest(),'browserVerification':{'actualStylePickerSeen':True,'threeDistinctPreviewCompositionsSeen':True,'newBrowserMp4ExportVerified':False,'limitation':'Browser access became unavailable before final interaction and export checks. Native outputs are verified independently; shared geometry tests verify layout boxes, not font rasterization.'}}
(out/'verification.json').write_text(json.dumps(verification,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'sameInputs':True,'identicalSrt':True,'movies':3,'framesPerMovie':240,'comparison':str(out/'same-input-comparison.mp4')},ensure_ascii=False),flush=True)
