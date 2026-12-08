"""Video-only type hierarchy using complete bundled OFL fonts, never system font guesses."""
from functools import lru_cache
import json,math,unicodedata
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[1]
FONT_ROOT=ROOT/'public/assets/fonts/video'
SPEC=json.loads((ROOT/'src/lib/video-typography-spec.json').read_text('utf-8'))
COVERAGE=json.loads((ROOT/'src/lib/video-font-coverage.json').read_text('utf-8'))
ROLES=('headline','support','brand')

def unsupported_video_glyphs(project):
    if not project['style'].get('typography'):return []
    from .captions import scene_subtitle_lines
    rows=[(project['brand'],'brand')]
    rows.extend((text,'support' if index else 'headline') for scene in project['scenes'] for index,text in enumerate(scene_subtitle_lines(project,scene)))
    missing=set()
    for text,role in rows:
        face=typography_style(project,text,role);ranges=COVERAGE[face['file']]['ranges']
        for char in unicodedata.normalize('NFC',text):
            if not char.isspace() and not any(a<=ord(char)<=b for a,b in ranges):missing.add(char)
    return sorted(missing)

def _cjk(content):return any(0x2e80<=ord(c)<=0xa4cf or 0xac00<=ord(c)<=0xd7af or 0xf900<=ord(c)<=0xfaff for c in content)

def typography_style(project,content,role='headline'):
    profile=project['style'].get('typography')
    if profile is None:return None
    if profile not in SPEC:raise ValueError('Unknown video typography profile')
    if role not in ROLES:raise ValueError('Unknown typography role')
    cjk=_cjk(content);base=SPEC[profile]['cjk' if cjk else 'latin']
    if role=='brand':return dict(fontFamily='Clip Noto Sans TC' if cjk else 'Clip Manrope',file='NotoSansTC.ttf' if cjk else 'Manrope.ttf',weight=650,lineHeight=1.24,trackingEm=.045 if cjk else .055,sizeScale=.92,uppercase=False)
    if role=='support':return dict(fontFamily='Clip Noto Sans TC' if cjk else 'Clip Be Vietnam Pro',file='NotoSansTC.ttf' if cjk else 'BeVietnamPro-Medium.ttf',weight=500,lineHeight=1.32 if cjk else 1.28,trackingEm=.018 if cjk else 0,sizeScale=1,uppercase=False)
    return dict(fontFamily=base['family'],file=base['file'],weight=base['weight'],lineHeight=base['lineHeight'],trackingEm=base['trackingEm'],sizeScale=base['sizeScale'],uppercase=False)

@lru_cache(maxsize=48)
def typography_font(filename,size,weight):
    path=FONT_ROOT/filename
    if not path.is_file():raise ValueError('The selected bundled video font is missing')
    face=ImageFont.truetype(str(path),size)
    try:
        axes=face.get_variation_axes()
        face.set_variation_by_axes([max(axis['minimum'],min(axis['maximum'],weight)) if axis['name']==b'Weight' else axis['default'] for axis in axes])
    except OSError:pass
    return face

def tracked_width(content,font,tracking):
    chars=list(unicodedata.normalize('NFC',content))
    return font.getlength(''.join(chars))+max(0,len(chars)-1)*tracking

@lru_cache(maxsize=128)
def _layout(content,width,height,size,filename,weight,line_height,tracking_em,size_scale):
    from .creator_frames import wrap_creator_text
    n=max(9,size*size_scale)
    while True:
        font=typography_font(filename,max(1,round(n)),weight);tracking=n*tracking_em
        rows=wrap_creator_text(content,width,lambda text:tracked_width(text,font,tracking))
        if len(rows)*n*line_height<=height or n<=9:return n,tuple(rows)
        n-=1

@lru_cache(maxsize=512)
def _positions(row,filename,size,weight,tracking):
    font=typography_font(filename,size,weight)
    return tuple(font.getlength(row[:index])+index*tracking for index in range(len(row)))

def draw_typographic_text(canvas,content,box,size,color,project,role='headline',opacity=1,fraction=1):
    """Fit by actual selected face metrics; keep accent/Chinese glyphs and source case intact."""
    from .creator_frames import box_bounds
    style=typography_style(project,content,role)
    if style is None:raise ValueError('Typography must be selected before typographic drawing')
    content=unicodedata.normalize('NFC',content)
    n,rows=_layout(content,round(box['width'],5),round(box['height'],5),round(size,5),style['file'],style['weight'],style['lineHeight'],style['trackingEm'],style['sizeScale'])
    font=typography_font(style['file'],max(1,round(n)),style['weight']);tracking=n*style['trackingEm']
    layer=Image.new('RGBA',canvas.size);draw=ImageDraw.Draw(layer);remaining=math.ceil(len(content)*fraction)
    for i,row in enumerate(rows):
        shown=row[:remaining];remaining=max(0,remaining-len(row));pen=box['x'];y=box['y']+i*n*style['lineHeight']
        if tracking==0:draw.text((pen,y),shown,font=font,fill=color,anchor='la')
        else:
            positions=_positions(row,style['file'],max(1,round(n)),style['weight'],tracking)
            for index,char in enumerate(shown):draw.text((pen+positions[index],y),char,font=font,fill=color,anchor='la')
    if opacity<1:layer.putalpha(layer.getchannel('A').point(lambda a:round(a*max(0,min(1,opacity)))))
    bounds=box_bounds(box)
    if bounds[2]>bounds[0] and bounds[3]>bounds[1]:canvas.alpha_composite(layer.crop(bounds),(bounds[0],bounds[1]))
