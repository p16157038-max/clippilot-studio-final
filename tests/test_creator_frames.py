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
from PIL import Image,ImageChops
from backend.creator_frames import creator_frame_plan,draw_creator_frame
from backend.rendering import render_snapshot,ffmpeg_executable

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

@pytest.mark.parametrize('layout',['hero','detail','comparison'])
def test_real_creator_mp4_decodes_full_timeline_and_preserves_snapshot(layout,tmp_path):
    project=sample()
    for scene in project['scenes']:
        scene['design']['layout']=layout
        scene['design']['animation']='typewriter' if layout=='comparison' else 'rise'
        scene['design']['transition']='wipe' if layout=='comparison' else 'cut'
        if layout=='comparison':scene['design']['secondaryAssetId']=project['assets'][1]['id']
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
