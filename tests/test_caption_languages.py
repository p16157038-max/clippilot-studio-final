"""Selected authored languages are identical in helpers, SRT and real native movies."""
from pathlib import Path
import copy,hashlib,json,subprocess,sys
import pytest
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT));sys.path.insert(0,str(ROOT/'backend/.vendor'))
from PIL import Image
from backend.captions import canonical_language_tag,caption_language_code,is_caption_language,is_caption_map,is_custom_language,scene_caption,scene_subtitle_lines
from backend.domain import validate_project,ProjectError,srt_text
from backend.rendering import render_snapshot,ffmpeg_executable

def rows():return json.loads((ROOT/'docs/evidence/caption-language-fixtures.json').read_text('utf-8'))['selected']

def test_caption_selection_and_srt_match_every_frontend_language_fixture():
    for row in rows():
        p=row['project'];s=p['scenes'][0]
        assert caption_language_code(p)==row['code']
        assert scene_caption(p,s)==row['caption']
        assert scene_subtitle_lines(p,s)==row['lines']
        assert srt_text(p).rstrip('\n')==row['srt'].rstrip('\n')
        assert validate_project(p,render=True)==p

@pytest.mark.parametrize('language',['en','fr','custom'])
def test_missing_selected_copy_blocks_native_export_instead_of_using_legacy_language(language):
    p=copy.deepcopy(rows()[0]['project']);p['brief']['language']=language
    if language=='custom':p['brief']['customLanguage']='en-GB'
    del p['scenes'][0]['captions'][caption_language_code(p)]
    assert scene_caption(p,p['scenes'][0])==''
    assert p['scenes'][0]['lineZh'] not in srt_text(p)
    with pytest.raises(ProjectError,match='selected'):validate_project(p,render=True)

@pytest.mark.parametrize('code',['en','zh-TW','en-GB','fr-CA','pt-BR','zh-Hant-TW'])
def test_canonical_language_tags_are_accepted(code):assert is_custom_language(code) and canonical_language_tag(code)==code

@pytest.mark.parametrize('code',['','en-us','EN','../en','en_US','x','<script>','constructor',None,{}])
def test_malformed_or_noncanonical_tags_are_rejected(code):assert not is_custom_language(code)

def test_caption_map_bounds_and_invalid_language_cannot_pass_validation():
    for value in [[],None,{'EN':'bad'},{'en':3},{'en':'a'*501},{'../x':'bad'}]:assert not is_caption_map(value)
    assert is_caption_map({'en':'','fr':'Une phrase.'})
    p=copy.deepcopy(rows()[0]['project']);p['brief']['language']='imagined'
    with pytest.raises(ProjectError,match='language'):validate_project(p)

def test_claim_in_new_language_track_is_checked_against_approved_source():
    p=copy.deepcopy(rows()[0]['project']);p['scenes'][0]['captions']['en']='Buy 1 get 1'
    with pytest.raises(ProjectError,match='unsupported promotion'):validate_project(p,render=True)

@pytest.mark.parametrize('language',['en','zh','vi','fr'])
def test_actual_creator_pixels_and_mp4_use_the_selected_caption(language,tmp_path,monkeypatch):
    from backend import creator_frames
    p=copy.deepcopy(next(row['project']for row in rows()if row['project']['brief']['language']==language))
    p['style']['characterInVideo']=False
    captured=[];original=creator_frames._text
    def capture(canvas,content,*args,**kwargs):
        captured.append(content);return original(canvas,content,*args,**kwargs)
    monkeypatch.setattr(creator_frames,'_text',capture)
    manifest=render_snapshot(p,tmp_path,size_override=(180,320))
    expected=scene_caption(p,p['scenes'][0]);assert expected in captured
    for foreign in [p['scenes'][0]['lineZh'],p['scenes'][0]['lineVi'],*p['scenes'][0]['captions'].values()]:
        if foreign!=expected:assert foreign not in captured
    assert expected in (tmp_path/'subtitles.srt').read_text('utf-8')
    assert manifest['video']['frames']==120
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(tmp_path/'film.mp4'),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True,timeout=40)
    assert len(decoded.stdout)==180*320*3*120
    assert hashlib.sha256((tmp_path/'film.mp4').read_bytes()).hexdigest()==manifest['files']['film.mp4']

@pytest.mark.parametrize('treatment',[None,'cinematic','editorial','kinetic'])
def test_legacy_and_treatments_draw_selected_caption_with_actual_profile_faces(treatment,monkeypatch):
    from backend import video_typography
    from backend.rendering import _overlay
    from backend.treatments import draw_treatment
    p=copy.deepcopy(rows()[0]['project']);s=p['scenes'][0];del s['design']
    if treatment:p['style']['treatment']=treatment
    original=Image.new('RGB',(240,320),'#6b8c74');seen=[];real=video_typography.draw_typographic_text
    def capture(canvas,content,*args,**kwargs):
        seen.append(content);return real(canvas,content,*args,**kwargs)
    monkeypatch.setattr(video_typography,'draw_typographic_text',capture)
    images=[]
    for typography in ['brand-serif','modern-grotesk']:
        p['style']['typography']=typography
        image=draw_treatment(p,s,original,(360,640),.5)[0] if treatment else _overlay(p,s,(360,640),0)
        images.append(hashlib.sha256(image.tobytes()).hexdigest())
    assert len(set(images))==2
    assert seen.count(scene_caption(p,s))>=2
    assert p['scenes'][0]['lineZh'] not in seen and p['scenes'][0]['lineVi'] not in seen
