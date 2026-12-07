"""Campaign contracts and a real uploaded-audio final MP4, without private photos."""
import base64,hashlib,io,json,math,struct,subprocess,sys,wave
from pathlib import Path
import pytest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT));sys.path.insert(0,str(ROOT/'backend/.vendor'))
from backend.domain import validate_project,ProjectError,snapshot_hash
from backend.rendering import render_snapshot,ffmpeg_executable

def project():
    p=json.loads((ROOT/'examples/qingqing-project.json').read_text('utf-8'))
    p['scenes']=p['scenes'][:1];p['scenes'][0]['duration']=5;p['brief']['duration']=5
    p['style'].update(characterInVideo=False,campaignLook='midnight-cinema',soundtrack='none')
    p['scenes'][0]['design']=dict(layout='poster',animation='rise',transition='cut',role='hook',photoFit='contain')
    p['marketing']=dict(category='food',idea='An authored idea',message='An authored message',audienceTension='A human need',action='A useful next step')
    b=io.BytesIO()
    with wave.open(b,'wb')as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(8000)
        f.writeframes(b''.join(struct.pack('<h',round(math.sin(2*math.pi*330*i/8000)*8000))for i in range(8000)))
    raw=b.getvalue()
    p['audioTrack']=dict(name='original-test.wav',src='data:audio/wav;base64,'+base64.b64encode(raw).decode(),volume=.6,offset=.25,loop=True)
    return p,raw

@pytest.mark.parametrize('field,value',[('campaignLook','unknown'),('soundtrack','unknown')])
def test_unknown_campaign_or_soundtrack_rejected(field,value):
    p,_=project();p['style'][field]=value
    with pytest.raises(ProjectError):validate_project(p)

def test_campaign_brief_and_imported_music_roundtrip_and_encode_into_actual_mp4(tmp_path):
    p,raw=project();assert validate_project(p,render=True)==p
    manifest=render_snapshot(p,tmp_path,size_override=(180,320))
    assert manifest['video']['audio']=='aac'
    assert manifest['soundtrack']['source']=='user-provided audio'
    assert manifest['soundtrack']['originalSha256']==hashlib.sha256(raw).hexdigest()
    assert manifest['snapshotSha256']==snapshot_hash(p)
    assert json.loads((tmp_path/'project.json').read_text('utf-8'))==p
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(tmp_path/'film.mp4'),'-map','0:a:0','-ar','8000','-ac','1','-f','s16le','-'],capture_output=True,check=True,timeout=30)
    assert abs(len(decoded.stdout)/2/8000-5)<.1
    assert len(set(decoded.stdout))>50
    for name,digest in manifest['files'].items():assert hashlib.sha256((tmp_path/name).read_bytes()).hexdigest()==digest

@pytest.mark.parametrize('replace',[{'category':'plants'},{'idea':None},{'extra':'field'}])
def test_malformed_creative_brief_rejected(replace):
    p,_=project();p['marketing'].update(replace)
    with pytest.raises(ProjectError):validate_project(p)
