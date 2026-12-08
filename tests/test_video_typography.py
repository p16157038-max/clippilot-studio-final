"""Real bundled fonts, glyph coverage, type hierarchy and actual chosen-font MP4s."""
from pathlib import Path
import sys,json,hashlib,subprocess
import pytest
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT));sys.path.insert(0,str(ROOT/'backend/.vendor'))
from PIL import Image
from backend.video_typography import SPEC,COVERAGE,FONT_ROOT,typography_style,typography_font,unsupported_video_glyphs,draw_typographic_text
from backend.rendering import render_snapshot,ffmpeg_executable
from backend.creator_frames import draw_creator_frame

def project(profile='brand-serif',language='en'):
    p=json.loads((ROOT/'examples/qingqing-project.json').read_text('utf-8'));p['scenes']=p['scenes'][:1];p['brief'].update(language=language,duration=5)
    p['brand']='Studio';p['style'].update(typography=profile,campaignLook='midnight-cinema',characterInVideo=False,soundtrack='none')
    p['scenes'][0].update(duration=5,lineZh='讓靈感成為故事。',lineVi='Một dấu ấn riêng. Một câu chuyện đáng nhớ.',captions={'en':'A story worth remembering.'})
    p['scenes'][0]['design']=dict(layout='poster',animation='rise',transition='cut',role='hook',photoFit='contain')
    return p

def test_font_files_match_actual_recorded_character_maps_and_licenses():
    assert len(COVERAGE)==7
    for name,metadata in COVERAGE.items():assert hashlib.sha256((FONT_ROOT/name).read_bytes()).hexdigest()==metadata['sha256']
    assert len(list(FONT_ROOT.glob('OFL-*.txt')))==6

@pytest.mark.parametrize('profile',list(SPEC))
@pytest.mark.parametrize('language',['en','vi','zh'])
def test_all_profiles_use_real_supported_primary_language_faces(profile,language):
    p=project(profile,language);assert unsupported_video_glyphs(p)==[]
    text=p['scenes'][0]['lineZh']if language=='zh'else p['scenes'][0]['lineVi']if language=='vi'else p['scenes'][0]['captions']['en']
    style=typography_style(p,text);font=typography_font(style['file'],40,style['weight']);assert font.getlength(text)>0
    canvas=Image.new('RGBA',(600,230),'#111111');draw_typographic_text(canvas,text,dict(x=20,y=20,width=560,height=190),55,'#ffffff',p)
    assert len(set(canvas.getdata()))>30

def test_styles_match_the_browser_pure_contract_when_fixture_is_available():
    fixture=ROOT/'.qa/typography-style-fixtures.json'
    if not fixture.exists():pytest.skip('Run the font contract generator first')
    for row in json.loads(fixture.read_text('utf-8'))['fixtures']:assert typography_style(project(row['profile']),row['content'],row['role'])==row['result']

def test_actual_rendered_headlines_have_five_distinct_type_treatments():
    hashes=[]
    for profile in SPEC:
        p=project(profile);canvas=Image.new('RGBA',(600,230),'#111111');draw_typographic_text(canvas,'A story worth remembering.',dict(x=20,y=20,width=560,height=190),65,'#ffffff',p)
        hashes.append(hashlib.sha256(canvas.tobytes()).hexdigest())
    assert len(set(hashes))==5

@pytest.mark.parametrize('profile,language',[('brand-serif','en'),('modern-grotesk','vi'),('editorial-contrast','zh'),('bold-condensed','en'),('soft-humanist','vi')])
def test_real_selected_font_video_decodes_and_srt_matches_language(profile,language,tmp_path):
    p=project(profile,language);m=render_snapshot(p,tmp_path,size_override=(180,320));assert m['video']['frames']==120
    srt=(tmp_path/'subtitles.srt').read_text('utf-8');expected=p['scenes'][0]['captions']['en']if language=='en'else p['scenes'][0]['lineVi']if language=='vi'else p['scenes'][0]['lineZh']
    assert expected in srt;assert json.loads((tmp_path/'project.json').read_text('utf-8'))==p
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(tmp_path/'film.mp4'),'-f','null','-'],capture_output=True,timeout=30);assert decoded.returncode==0
