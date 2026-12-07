"""Distinct shot grammar, deterministic animation and actual native H.264 tests."""
from pathlib import Path
from copy import deepcopy
import hashlib
import json
import subprocess
import sys
import pytest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
if (ROOT/'backend/.vendor').is_dir():sys.path.insert(0,str(ROOT/'backend/.vendor'))
from PIL import Image,ImageChops,ImageDraw
from backend.creator_frames import creator_frame_plan,creator_photo_frame,wrap_creator_text,draw_creator_frame,_photo,_text,CAMPAIGN_LOOKS
from backend.rendering import render_snapshot,ffmpeg_executable
from backend.domain import validate_project,ProjectError

def sample():
    project=json.loads((ROOT/'examples/qingqing-project.json').read_text('utf-8'))
    project['scenes']=deepcopy(project['scenes'][:2])
    project['brief']['duration']=5
    project['brief']['aspect']='9:16'
    project['style']['characterInVideo']=True
    for scene in project['scenes']:
        scene['duration']=2.5
        scene['design']={'layout':'hero','animation':'rise','transition':'cut','role':'hook'}
    return project

def test_browser_native_creator_geometry_matches_all_288_samples():
    source=json.loads((ROOT/'docs/evidence/creator-frame-geometry.json').read_text('utf-8'))
    assert len(source['fixtures'])==288
    for row in source['fixtures']:
        actual=creator_frame_plan(source['project'],row['scene'],row['width'],row['height'],row['progress'])
        for key in ('photo','second','caption','secondary','brand','character'):
            assert actual[key]==pytest.approx(row['plan'][key],abs=1e-7)
        for key in ('captionSize','secondarySize','brandSize','textOpacity','textFraction','opacity','wipe','entry','progress'):
            assert actual[key]==pytest.approx(row['plan'][key],abs=1e-7)


def test_browser_native_photo_fit_matches_all_108_samples():
    fixtures=json.loads((ROOT/'docs/evidence/creator-photo-fit-geometry.json').read_text('utf-8'))['fixtures']
    assert len(fixtures)==108
    for row in fixtures:
        actual=creator_photo_frame(row['iw'],row['ih'],row['width'],row['height'],row['scene'],row['p'],row['extraZoom'])
        assert actual==pytest.approx(row['frame'],abs=1e-7)


def test_browser_native_text_wrap_matches_latin_cjk_newline_and_oversized_samples():
    data=json.loads((ROOT/'docs/evidence/creator-text-wrap.json').read_text('utf-8'))
    assert len(data['fixtures'])==16
    for row in data['fixtures']:
        assert wrap_creator_text(row['content'],row['width'],lambda text:len(text)*data['unitWidth'])==row['rows']


def test_browser_native_campaign_looks_match_all_108_geometry_and_motion_samples():
    source=json.loads((ROOT/'docs/evidence/campaign-look-geometry.json').read_text('utf-8'))
    assert len(source['fixtures'])==108
    def compare(actual,expected):
        if isinstance(expected,dict):
            assert actual.keys()==expected.keys()
            for key,value in expected.items():compare(actual[key],value)
        elif isinstance(expected,list):
            assert len(actual)==len(expected)
            for a,b in zip(actual,expected):compare(a,b)
        elif isinstance(expected,(int,float)) and not isinstance(expected,bool):assert actual==pytest.approx(expected,abs=1e-7)
        else:assert actual==expected
    for row in source['fixtures']:
        project=deepcopy(source['project']);project['style']['campaignLook']=row['look']
        compare(creator_frame_plan(project,row['scene'],row['width'],row['height'],row['progress']),row['plan'])


@pytest.mark.parametrize('look',CAMPAIGN_LOOKS)
def test_campaign_looks_render_distinct_pixels_and_continue_photo_motion_after_entry(look):
    project=sample();project['style']['campaignLook']=look;scene=project['scenes'][0];scene['duration']=5
    scene['design']['photoFit']='contain';scene['motion']={'preset':'still','intensity':0,'fade':False}
    original=Image.new('RGB',(240,320),'#eeeccc');draw=ImageDraw.Draw(original)
    for x in range(0,240,20):draw.rectangle((x,0,x+8,319),fill='#992233' if x%40 else '#23664a')
    a,_=draw_creator_frame(project,scene,original,(270,480),.3);b,_=draw_creator_frame(project,scene,original,(270,480),.7)
    difference=ImageChops.difference(a.crop((0,0,270,440)),b.crop((0,0,270,440))).convert('RGB')
    assert sum(value>12 for value in difference.tobytes())>270*440*.003
    other=deepcopy(project);other['style'].pop('campaignLook');old,_=draw_creator_frame(other,scene,original,(270,480),.3)
    assert hashlib.sha256(a.tobytes()).hexdigest()!=hashlib.sha256(old.tobytes()).hexdigest()


@pytest.mark.parametrize('look',CAMPAIGN_LOOKS)
def test_real_campaign_mp4_decodes_all_frames_and_keeps_look_and_original_hashes(look,tmp_path):
    project=sample();project['style']['campaignLook']=look;project['style']['characterInVideo']=False
    for scene in project['scenes']:scene['design']['photoFit']='contain'
    manifest=render_snapshot(project,tmp_path,size_override=(180,320))
    assert manifest['video']['frames']==120
    snapshot=json.loads((tmp_path/'project.json').read_text('utf-8'));assert snapshot==project
    assert snapshot['style']['campaignLook']==look and all(row['design']['photoFit']=='contain' for row in snapshot['scenes'])
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(tmp_path/'film.mp4'),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,timeout=30)
    assert decoded.returncode==0 and len(decoded.stdout)==180*320*3*120
    assert manifest['assetSha256'] and hashlib.sha256((tmp_path/'film.mp4').read_bytes()).hexdigest()==manifest['files']['film.mp4']


def test_native_draw_uses_whole_vietnamese_words_and_shrinks_to_bounded_box(monkeypatch):
    from backend import rendering
    rows=[]
    def capture(draw,position,text,**kwargs):rows.append((text,position,kwargs['font'].size))
    monkeypatch.setattr(rendering,'_draw_text',capture)
    canvas=Image.new('RGBA',(360,240));box={'x':20,'y':20,'width':135,'height':120}
    content='Mùa Giáng sinh, ngắm từng tầng, kể câu chuyện vươn cao'
    _text(canvas,content,box,30,'#ffffff')
    assert ' '.join(row[0] for row in rows)==content
    assert rows and all(size<=30 and y+size*1.21<=box['y']+box['height']+1 for _,(_,y),size in rows)


@pytest.mark.parametrize('fit',['contain','cover'])
def test_valid_photo_fit_survives_native_contract(fit):
    project=sample();project['scenes'][0]['design']['photoFit']=fit
    assert validate_project(project,render=True)==project


@pytest.mark.parametrize('fit',['fill',None,0,{},[]])
def test_invalid_photo_fit_is_rejected(fit):
    project=sample();project['scenes'][0]['design']['photoFit']=fit
    with pytest.raises(ProjectError,match='photoFit'):validate_project(project)


@pytest.mark.parametrize('image_size,box_size',[((400,100),(200,200)),((100,400),(200,200)),((400,400),(300,200))])
def test_contain_renders_all_four_source_edges_without_black_letterboxes(image_size,box_size):
    project=sample();scene=project['scenes'][0]
    scene['design']['photoFit']='contain';scene['motion']={'preset':'pan-left','intensity':1,'fade':False}
    original=Image.new('RGB',image_size,'#777777');draw=ImageDraw.Draw(original)
    iw,ih=image_size;edge=max(8,min(iw,ih)//4)
    draw.rectangle((0,0,edge-1,ih-1),fill='#ff0000')
    draw.rectangle((iw-edge,0,iw-1,ih-1),fill='#00ff00')
    draw.rectangle((edge,0,iw-edge-1,edge-1),fill='#0000ff')
    draw.rectangle((edge,ih-edge,iw-edge-1,ih-1),fill='#ffff00')
    w,h=box_size;box={'x':10,'y':10,'width':w,'height':h}
    for p in (0,.5,1):
        canvas=Image.new('RGBA',(w+20,h+20),'#edccff');_photo(canvas,original,box,scene,p,1.8)
        frame=creator_photo_frame(iw,ih,w,h,scene,p,1.8)
        x,y,bw,bh=(frame[k] for k in ('x','y','width','height'))
        for tx,ty,color in [(x+bw*.025,y+bh*.5,(255,0,0)),(x+bw*.975,y+bh*.5,(0,255,0)),(x+bw*.5,y+bh*.025,(0,0,255)),(x+bw*.5,y+bh*.975,(255,255,0))]:
            actual=canvas.getpixel((round(10+tx),round(10+ty)))[:3]
            assert actual==color
        assert canvas.getpixel((11,11))[:3]==((237,204,255) if x>1 or y>1 else (255,0,0))

def test_same_photo_and_caption_have_eight_distinct_rendered_compositions():
    project=sample();original=Image.new('RGB',(200,300),'#df6a25');hashes=[]
    for layout in ('hero','detail','split','poster','quote','steps','comparison','end-card'):
        scene=deepcopy(project['scenes'][0]);scene['design']['layout']=layout
        frame,_=draw_creator_frame(project,scene,original,(180,320),.5)
        hashes.append(hashlib.sha256(frame.tobytes()).hexdigest())
    assert len(set(hashes))==8

@pytest.mark.parametrize('layout',['detail','split','comparison'])
def test_secondary_photo_slots_are_real_secondary_pixels(layout):
    project=sample();scene=project['scenes'][0];scene['design']['layout']=layout
    red=Image.new('RGB',(200,300),'#ff0000');blue=Image.new('RGB',(200,300),'#0000ff')
    frame,_=draw_creator_frame(project,scene,red,(360,640),.5,blue)
    plan=creator_frame_plan(project,scene,360,640,.5)
    box=plan['second'];pixel=frame.getpixel((round(box['x']+box['width']*.5),round(box['y']+box['height']*.5)))
    assert pixel[:3]==(0,0,255)

def test_native_text_animation_and_transitions_change_actual_pixels():
    project=sample();scene=project['scenes'][0];image=Image.new('RGB',(200,300),'#777755')
    frames=[]
    for animation in ('fade','rise','typewriter','pop'):
        scene['design']['animation']=animation
        frame,_=draw_creator_frame(project,scene,image,(180,320),.06)
        frames.append(frame)
    assert len({hashlib.sha256(frame.tobytes()).hexdigest() for frame in frames})==4
    scene['design']['transition']='wipe'
    frame,_=draw_creator_frame(project,scene,image,(180,320),0)
    assert len(set(frame.getdata()))==1
    scene['design']['transition']='fade'
    _,opacity=draw_creator_frame(project,scene,image,(180,320),0)
    assert opacity==0

@pytest.mark.parametrize('layout',['hero','detail','comparison','poster'])
def test_real_creator_mp4_decodes_full_timeline_and_preserves_snapshot(layout,tmp_path):
    project=sample()
    for scene in project['scenes']:
        scene['design']['layout']=layout
        scene['design']['animation']='typewriter' if layout=='comparison' else 'rise'
        scene['design']['transition']='wipe' if layout=='comparison' else 'cut'
        if layout=='comparison':scene['design']['secondaryAssetId']=project['assets'][1]['id']
        if layout=='poster':scene['design']['photoFit']='contain'
    output=tmp_path/layout
    manifest=render_snapshot(project,output,size_override=(180,320))
    assert manifest['video']['frames']==120
    assert json.loads((output/'project.json').read_text('utf-8'))==project
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(output/'film.mp4'),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,timeout=30)
    assert decoded.returncode==0 and len(decoded.stdout)==180*320*3*120
    assert hashlib.sha256((output/'film.mp4').read_bytes()).hexdigest()==manifest['files']['film.mp4']
    hashes={hashlib.sha256(decoded.stdout[i*180*320*3:(i+1)*180*320*3]).hexdigest() for i in range(120)}
    assert len(hashes)>100
    if layout=='comparison':assert project['assets'][1]['id'] in manifest['assetSha256']
