"""Photo-based creator shot grammars: shared boxes, explicit animation, authored copy."""
from __future__ import annotations
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw

SPEC=json.loads((Path(__file__).resolve().parents[1]/'src/lib/creator-frame-spec.json').read_text('utf-8'))

def clamp(value):
    return max(0.0,min(1.0,value if math.isfinite(value) else 0.0))

def creator_frame_plan(project,scene,width,height,progress):
    design=scene.get('design')
    if not isinstance(design,dict) or design.get('layout') not in SPEC:
        raise ValueError('Invalid creator scene design')
    if not all(math.isfinite(v) and v>0 for v in (width,height)):
        raise ValueError('Invalid film dimensions')
    p=clamp(progress);seconds=p*scene['duration'];entry=1-(1-clamp(seconds/.6))**3
    ratio='portrait' if height>width*1.1 else 'landscape' if width>height*1.1 else 'square'
    spec=SPEC[design['layout']];layout=spec[ratio]
    def rect(v):return {'x':v[0]*width,'y':v[1]*height,'width':v[2]*width,'height':v[3]*height}
    photo,second,caption,secondary=(rect(layout[key]) for key in ('photo','second','caption','secondary'))
    index=next((i for i,row in enumerate(project['scenes']) if row['id']==scene['id']),0)
    ink='#102d29' if project['style']['theme']=='sage' else '#14131b' if project['style']['theme']=='noir' else '#271d2c'
    ivory='#f4eddf';accent='#c3d5ad' if project['style']['theme']=='sage' else '#e0c79c'
    if design['layout']=='poster':photo['x']+=(-1 if index%2 else 1)*width*.08*(1-entry)
    if design['layout']=='split':photo['y']+=height*.05*(1-entry);second['y']-=height*.05*(1-entry)
    if design['layout']=='end-card':
        shrink=.82+.18*entry;photo['x']+=photo['width']*(1-shrink)/2;photo['y']+=photo['height']*(1-shrink)/2;photo['width']*=shrink;photo['height']*=shrink
    animation=design['animation']
    if animation=='rise':caption['y']+=height*.055*(1-entry);secondary['y']+=height*.035*(1-entry)
    if animation=='pop':
        t=clamp(seconds/.55);scale=1 if t==1 else .75+.25*entry+.08*math.sin(t*math.pi)
        for box in (caption,secondary):
            cx=box['x']+box['width']/2;cy=box['y']+box['height']/2;box['width']*=scale;box['height']*=scale;box['x']=cx-box['width']/2;box['y']=cy-box['height']/2
    opacity=min(clamp(seconds/.22),clamp((scene['duration']-seconds)/.22)) if design['transition']=='fade' else 1
    return {'layout':design['layout'],'photo':photo,'second':second,'caption':caption,'secondary':secondary,
        'brand':{'x':width*.065,'y':height*.057,'width':width*.66,'height':height*.045},'character':{'x':width*.80,'y':height*.03,'width':width*.13,'height':height*.10},
        'background':ivory if spec['light'] else ink,'foreground':ink if spec['light'] else ivory,'accent':accent,'index':index,
        'captionSize':min(width,height)*spec['font'],'secondarySize':min(width,height)*.026,'brandSize':min(width,height)*.027,
        'textOpacity':entry if animation in ('fade','rise') else 1,'textFraction':clamp(seconds/.9) if animation=='typewriter' else 1,
        'opacity':opacity,'wipe':clamp(seconds/.4) if design['transition']=='wipe' else 1,'entry':entry,'progress':p,'light':spec['light']}

def box_bounds(box):return tuple(round(v) for v in (box['x'],box['y'],box['x']+box['width'],box['y']+box['height']))

def wrap_creator_text(content,width,measure):
    """Preserve Latin/Vietnamese words while retaining CJK and oversized-word breaks."""
    tokens=[];token=''
    for char in content:
        code=ord(char);cjk=0x2E80<=code<=0xA4CF or 0xAC00<=code<=0xD7AF or 0xF900<=code<=0xFAFF or 0xFE30<=code<=0xFEEF
        if char=='\n' or char.isspace() or cjk:
            if token:tokens.append(token);token=''
            tokens.append(char)
        else:token+=char
    if token:tokens.append(token)
    rows=[];line=''
    for part in tokens:
        if part=='\n':rows.append(line.rstrip());line='';continue
        if not line and part.isspace():continue
        if line and measure(line+part)>width:
            rows.append(line.rstrip());line=''
            if part.isspace():continue
        if measure(part)>width:
            for char in part:
                if line and measure(line+char)>width:rows.append(line.rstrip());line=''
                line+=char
        else:line+=part
    if line:rows.append(line.rstrip())
    return rows


def _text(canvas,content,box,size,color,weight=500,opacity=1,fraction=1):
    from .rendering import _font,_draw_text,_measure
    n=max(10,size)
    while True:
        font=_font(max(1,round(n)));rows=wrap_creator_text(content,box['width'],lambda text:_measure(text,font))
        if len(rows)*n*1.21<=box['height'] or n<=9:break
        n-=1
    layer=Image.new('RGBA',canvas.size);draw=ImageDraw.Draw(layer)
    remaining=math.ceil(len(content)*fraction)
    for i,row in enumerate(rows):
        shown=row[:remaining];remaining=max(0,remaining-len(row))
        _draw_text(draw,(box['x'],box['y']+i*n*1.21),shown,font=font,fill=color)
    if opacity<1:layer.putalpha(layer.getchannel('A').point(lambda value:round(value*opacity)))
    bounds=box_bounds(box)
    if bounds[2]>bounds[0] and bounds[3]>bounds[1]:canvas.alpha_composite(layer.crop(bounds),(bounds[0],bounds[1]))

def creator_photo_frame(image_width,image_height,width,height,scene,progress,extra_zoom=1):
    """A contained source never loses an edge, including during camera movement."""
    from .rendering import motion_frame
    if scene.get('motion') is None:
        cover=max(width/image_width,height/image_height);scale=cover*(1.035+clamp(progress)*.04)
        fw,fh=image_width*scale,image_height*scale
        frame={'x':(width-fw)/2,'y':(height-fh)/2-clamp(progress)*height*.012,'width':fw,'height':fh,'opacity':1}
    else:frame=motion_frame(image_width,image_height,width,height,progress,scene['motion'])
    if scene.get('design',{}).get('photoFit')=='contain':
        scale=min(width/image_width,height/image_height);fw,fh=image_width*scale,image_height*scale
        return {'x':(width-fw)/2,'y':(height-fh)/2,'width':fw,'height':fh,'opacity':frame['opacity']}
    fw,fh=frame['width']*extra_zoom,frame['height']*extra_zoom
    fx,fy=frame['x']-(fw-frame['width'])/2,frame['y']-(fh-frame['height'])/2
    return {'x':fx,'y':fy,'width':fw,'height':fh,'opacity':frame['opacity']}


def _photo(canvas,original,box,scene,progress,extra_zoom=1):
    if box['width']<=0 or box['height']<=0:return 1
    frame=creator_photo_frame(original.width,original.height,box['width'],box['height'],scene,progress,extra_zoom)
    fw,fh,fx,fy=(frame[key] for key in ('width','height','x','y'))
    sx,sy=original.width/fw,original.height/fh
    layer=original.transform(canvas.size,Image.Transform.AFFINE,(sx,0,-(box['x']+fx)*sx,0,sy,-(box['y']+fy)*sy),resample=Image.Resampling.BICUBIC).convert('RGBA')
    bounds=box_bounds(box)
    if scene.get('design',{}).get('photoFit')=='contain':
        # RGB sources transform beyond their extent to black; never paste that letterbox over the layout.
        bounds=(max(bounds[0],round(box['x']+fx)),max(bounds[1],round(box['y']+fy)),min(bounds[2],round(box['x']+fx+fw)),min(bounds[3],round(box['y']+fy+fh)))
    if bounds[2]>bounds[0] and bounds[3]>bounds[1]:canvas.alpha_composite(layer.crop(bounds),(bounds[0],bounds[1]))
    return frame['opacity']

def draw_creator_frame(project,scene,original,size,progress,secondary_image=None):
    from .treatments import _rectangle
    w,h=size;s=min(size);plan=creator_frame_plan(project,scene,w,h,progress)
    canvas=Image.new('RGBA',size,plan['background'])
    layout=plan['layout']
    if layout in ('poster','steps','end-card'):_rectangle(canvas,(0,h*.12,w*.025,h*.88),plan['accent'])
    if layout=='quote':
        _rectangle(canvas,(w*.065,h*.145,w*.185,h*.154),plan['accent'])
        _text(canvas,'?',{'x':w*.035,'y':h*.13,'width':w*.5,'height':h*.5},s*.44,plan['accent'],800,.09)
    photo_opacity=_photo(canvas,original,plan['photo'],scene,progress)
    if plan['second']['width']>0:
        box=plan['second'];_rectangle(canvas,(box['x']-s*.008,box['y']-s*.008,box['x']+box['width']+s*.008,box['y']+box['height']+s*.008),plan['background'])
        _photo(canvas,secondary_image or original,box,scene,progress,1.8 if layout=='detail' and secondary_image is None else 1)
    if layout=='hero':
        stops=((0,.5),(.35,.03),(.60,.35),(1,.96));pixels=[]
        for y in range(h):
            t=y/max(1,h-1);lower,upper=next((a,b) for a,b in zip(stops,stops[1:]) if a[0]<=t<=b[0]);alpha=lower[1]+(upper[1]-lower[1])*(t-lower[0])/(upper[0]-lower[0]);pixels.append((12,9,18,round(alpha*255)))
        gradient=Image.new('RGBA',(1,h));gradient.putdata(pixels);canvas.alpha_composite(gradient.resize(size))
    if layout=='detail':
        box=plan['second'];_rectangle(canvas,box_bounds(box),plan['accent'],outline=True,width=s*.006)
        for i in range(7):_rectangle(canvas,(plan['photo']['x']+i*plan['photo']['width']/7,plan['photo']['y']-s*.015,plan['photo']['x']+i*plan['photo']['width']/7+s*.026,plan['photo']['y']-s*.009),plan['foreground'])
    if layout=='comparison':
        _rectangle(canvas,(w*.496,h*.17,w*.504,h*.60),plan['accent']);label_y=max(plan['photo']['y']+plan['photo']['height'],plan['second']['y']+plan['second']['height'])+h*.025
        for label,key in (('A','photo'),('B','second')):_text(canvas,label,{'x':plan[key]['x'],'y':label_y,'width':plan[key]['width'],'height':h*.04},s*.025,plan['foreground'],700)
    if layout=='steps':
        count=sum(row.get('design',{}).get('role')=='process' for row in project['scenes']);position=sum(row.get('design',{}).get('role')=='process' for row in project['scenes'][:plan['index']+1])
        label=f'{max(1,position):02} / {max(1,count):02}' if scene['design']['role']=='process' else f"{plan['index']+1:02}"
        _text(canvas,label,{'x':plan['caption']['x'],'y':plan['caption']['y']-h*.075,'width':plan['caption']['width'],'height':h*.06},s*.052,plan['foreground'],800)
    if layout=='poster':
        box=plan['photo'];_rectangle(canvas,(box['x']-s*.015,box['y']+s*.015,box['x']+box['width']-s*.015,box['y']+box['height']+s*.015),plan['foreground'],outline=True,width=max(1,s*.002))
    if layout=='end-card':
        by=h*.57 if h>w*1.1 else h*.615 if h==w else h*.20
        _text(canvas,project['product'],{'x':w*.10 if h>=w else w*.51,'y':by,'width':w*.8 if h>=w else w*.42,'height':h*.07},s*.034,plan['foreground'],600)
    fg='#f4eddf' if layout=='hero' else plan['foreground'];primary=scene['lineVi'] if project['brief']['language']=='vi' else scene['lineZh']
    _text(canvas,project['brand'],plan['brand'],plan['brandSize'],fg,600)
    _text(canvas,primary,plan['caption'],plan['captionSize'],fg,800 if layout in ('poster','quote','steps') else 500,plan['textOpacity'],plan['textFraction'])
    if project['brief']['language']=='both':_text(canvas,scene['lineVi'],plan['secondary'],plan['secondarySize'],fg,400,plan['textOpacity'],plan['textFraction'])
    _rectangle(canvas,(w*.065,h*.965,w*(.065+.87*plan['progress']),h*.965+max(2,h*.003)),plan['accent'])
    if plan['wipe']<1:
        covered=Image.new('RGBA',size,plan['background']);visible=round(w*plan['wipe']);covered.alpha_composite(canvas.crop((0,0,visible,h)),(0,0));canvas=covered
    return canvas,min(plan['opacity'],photo_opacity)
