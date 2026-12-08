"""Photo-based creator shot grammars: shared boxes, explicit animation, authored copy."""
from __future__ import annotations
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from .captions import scene_caption

SPEC=json.loads((Path(__file__).resolve().parents[1]/'src/lib/creator-frame-spec.json').read_text('utf-8'))
CAMPAIGN_LOOKS=('festive-pop','midnight-cinema','botanical-editorial','playful-stickers','graphic-punch','catalog-focus')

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
    plan={'layout':design['layout'],'photo':photo,'second':second,'caption':caption,'secondary':secondary,
        'brand':{'x':width*.065,'y':height*.057,'width':width*.66,'height':height*.045},'character':{'x':width*.80,'y':height*.03,'width':width*.13,'height':height*.10},
        'background':ivory if spec['light'] else ink,'foreground':ink if spec['light'] else ivory,'accent':accent,'index':index,
        'captionSize':min(width,height)*spec['font'],'secondarySize':min(width,height)*.026,'brandSize':min(width,height)*.027,
        'textOpacity':entry if animation in ('fade','rise') else 1,'textFraction':clamp(seconds/.9) if animation=='typewriter' else 1,
        'opacity':opacity,'wipe':clamp(seconds/.4) if design['transition']=='wipe' else 1,'entry':entry,'progress':p,'light':spec['light']}
    look=project['style'].get('campaignLook')
    return campaign_frame_plan(plan,scene,look,width,height,seconds) if look in CAMPAIGN_LOOKS else plan


def campaign_frame_plan(plan,scene,look,w,h,seconds):
    """Six composition grammars; moving cards and graphics never manufacture source footage."""
    ratio=0 if h>w*1.1 else 2 if w>h*1.1 else 1;s=min(w,h);i=plan['index']
    palettes={
        'festive-pop':('#b80820','#fff6df','#ffd43b','#fff6df','#6b0615',.092,800),
        'midnight-cinema':('#071323','#f4eee2','#d6b46f','#142238','#000711',.064,500),
        'botanical-editorial':('#e9eadf','#193a2b','#78936d','#fafaf1','#bcc5b5',.065,500),
        'playful-stickers':('#d8eee2','#183b34','#f2bc55','#fffdf2','#85b5a6',.082,800),
        'graphic-punch':('#ffdb38','#191918','#d82534','#fff9df','#c39e12',.108,800),
        'catalog-focus':('#f4f6f2','#19312a','#b0bca8','#ffffff','#d1d9d0',.057,500)}
    geometry={
        'festive-pop':[[[.07,.17,.86,.43],[.07,.67,.86,.16],[.07,.855,.86,.07]],[[.06,.17,.88,.44],[.07,.68,.86,.13],[.07,.85,.86,.07]],[[.045,.16,.60,.73],[.69,.25,.26,.35],[.69,.68,.26,.18]]],
        'midnight-cinema':[[[.045,.16,.91,.45],[.08,.70,.84,.14],[.08,.86,.84,.065]],[[.045,.16,.91,.49],[.075,.74,.85,.11],[.075,.87,.85,.055]],[[.055,.14,.89,.57],[.075,.77,.85,.09],[.075,.88,.85,.055]]],
        'botanical-editorial':[[[.10,.16,.80,.45],[.10,.71,.80,.13],[.10,.86,.80,.07]],[[.08,.15,.50,.69],[.64,.28,.29,.34],[.64,.69,.29,.17]],[[.08,.16,.50,.70],[.64,.27,.29,.38],[.64,.72,.29,.13]]],
        'playful-stickers':[[[.10,.17,.80,.43],[.09,.68,.82,.16],[.09,.86,.82,.07]],[[.13,.22,.74,.43],[.10,.72,.80,.12],[.10,.87,.80,.06]],[[.46,.16,.48,.72],[.055,.29,.35,.35],[.055,.72,.35,.13]]],
        'graphic-punch':[[[.07,.40,.86,.37],[.07,.17,.86,.15],[.07,.835,.86,.10]],[[.06,.41,.88,.35],[.06,.17,.88,.17],[.06,.835,.88,.10]],[[.055,.39,.89,.39],[.055,.16,.89,.16],[.055,.84,.89,.09]]],
        'catalog-focus':[[[.065,.18,.87,.42],[.08,.70,.84,.13],[.08,.86,.84,.07]],[[.055,.16,.53,.68],[.65,.31,.29,.25],[.65,.68,.29,.15]],[[.055,.16,.47,.71],[.60,.33,.34,.29],[.60,.70,.34,.16]]]}
    def rect(v):return {'x':v[0]*w,'y':v[1]*h,'width':v[2]*w,'height':v[3]*h}
    bg,fg,accent,paper,shadow,font,weight=palettes[look];g=geometry[look][ratio]
    photo=rect(g[0]);second={'x':0,'y':0,'width':0,'height':0};caption=rect(g[1]);secondary=rect(g[2])
    if scene.get('design',{}).get('layout') in ('poster','quote') and look!='graphic-punch':
        if ratio==2:photo=rect([.44,.16,.51,.71]);caption=rect([.055,.29,.32,.34]);secondary=rect([.055,.72,.32,.14])
        else:photo=rect([.08,.405,.84,.36]);caption=rect([.08,.17,.84,.16]);secondary=rect([.08,.84,.84,.09])
    if scene.get('design',{}).get('layout')=='end-card':
        if ratio==2:photo=rect([.08,.17,.42,.68]);caption=rect([.59,.32,.34,.26]);secondary=rect([.59,.70,.34,.15])
        elif ratio==0:photo=rect([.18,.16,.64,.39]);caption=rect([.10,.67,.80,.16]);secondary=rect([.10,.85,.80,.07])
        else:photo=rect([.29,.15,.42,.45]);caption=rect([.10,.71,.80,.12]);secondary=rect([.10,.86,.80,.06])
    if scene.get('design',{}).get('secondaryAssetId'):
        gap=photo['width']*.055;half=(photo['width']-gap)/2;second={**photo,'x':photo['x']+half+gap,'width':half};photo['width']=half
        if look=='playful-stickers':second['y']+=h*.035
        if look=='botanical-editorial':second['y']-=h*.025
    drift=.012 if look in ('festive-pop','playful-stickers') else .004 if look=='midnight-cinema' else .006
    for n,box in enumerate((photo,second)):
        if box['width']<=0:continue
        settle=.90+.10*plan['entry'];pulse=.962+.008*math.sin(seconds*1.25+i+n);scale=settle*pulse
        bw,bh=box['width'],box['height'];box['x']+=bw*(1-scale)/2+bw*drift*math.sin(seconds*.95+i+n);box['y']+=bh*(1-scale)/2+bh*drift*math.cos(seconds*1.1+i+n);box['width']*=scale;box['height']*=scale
    reveal=1-(1-clamp((seconds-.08)/.62))**3
    if scene.get('design',{}).get('animation')=='rise':caption['y']+=h*.035*(1-reveal);secondary['y']+=h*.02*(1-reveal)
    if scene.get('design',{}).get('animation')=='pop':
        for box in (caption,secondary):
            scale=.86+.14*reveal;box['x']+=box['width']*(1-scale)/2;box['y']+=box['height']*(1-scale)/2;box['width']*=scale;box['height']*=scale
    graphics=[]
    def graphic(kind,x,y,width,height,color,opacity=1):graphics.append({'kind':kind,'x':x*w,'y':y*h,'width':width*w,'height':height*h,'color':color,'opacity':opacity})
    if look=='festive-pop':
        graphic('rect',0,0,.025,1,accent);graphic('rect',.975,0,.025,1,accent)
        for n in range(14):
            y=.13+((n/14+seconds*.025)%1)*.78;x=.952 if n%2 else .036;graphic('rect' if n%3 else 'ellipse',x,y,.009,.012+(n%3)*.006,accent if n%2 else paper,.65)
        graphic('rect',.07,.11,.22+.055*math.sin(seconds*1.3),.006,accent)
    elif look=='midnight-cinema':
        graphic('rect',.055,.115,.89,.002,accent,.5);graphic('rect',.055,.728,.89,.002,accent,.5)
        graphic('rect',.055+((seconds*.045)%.65),.113,.15,.006,accent,.9)
        for n in range(10):
            for x in (.015,.975):graphic('rect',x,.14+n*.074,.010,.025,paper,.7)
    elif look=='botanical-editorial':
        graphic('rect',.035,.13,.001,.79,accent,.6);graphic('rect',.965,.13,.001,.79,accent,.6)
        for n in range(5):graphic('ellipse',.91+math.sin(seconds*.5+n)*.003,.17+n*.045,.025,.012,accent,.26);graphic('rect',.924,.17+n*.045,.001,.04,accent,.35)
        graphic('rect',.08,.935,.18+.025*math.sin(seconds*.6),.002,fg,.5)
    elif look=='playful-stickers':
        graphic('ellipse',.025,.125,.14,.07,accent,.8);graphic('rect',.82,.915,.13,.018,fg,.9)
        for n in range(5):graphic('ellipse',.04+n*.025,.92+math.sin(seconds*1.8+n)*.007,.012,.012,accent if n%2 else fg,.65)
        graphic('rect',.83,.135+math.sin(seconds*.9)*.008,.09,.025,'#ee8d79',.9)
    elif look=='graphic-punch':
        graphic('rect',0,.115,.025,.25,fg);graphic('rect',.975,.115,.025,.25,fg);graphic('rect',.055,.355,.89,.009,fg)
        for n in range(6):graphic('rect',.055+n*.036,.96-(.012+.012*(1+math.sin(seconds*4+n)))/2,.022,.012+.012*(1+math.sin(seconds*4+n)),fg if n%2 else accent)
    else:
        for n in range(7):graphic('rect',.04+n*.153,.13,.0008,.79,accent,.15);graphic('rect',.04,.13+n*.13,.92,.0008,accent,.15)
        graphic('rect',.06,.935,.88,.002,accent,.7);graphic('rect',.06,.932,.08+.04*(1+math.sin(seconds*.7)),.006,fg,.65)
    return {**plan,'photo':photo,'second':second,'caption':caption,'secondary':secondary,'background':bg,'foreground':fg,'accent':accent,'light':look not in ('festive-pop','midnight-cinema'),'captionSize':s*font,'secondarySize':s*(.024 if look=='catalog-focus' else .028),
        'textOpacity':min(plan['textOpacity'],reveal),'textFraction':min(plan['textFraction'],clamp((seconds-.08)/.75)) if look=='graphic-punch' else plan['textFraction'],
        'campaign':{'look':look,'paper':paper,'shadow':shadow,'weight':weight,'mat':s*(.008 if look=='catalog-focus' else .018 if look=='playful-stickers' else .006),'graphics':graphics}}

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


def _text(canvas,content,box,size,color,weight=500,opacity=1,fraction=1,project=None,role='headline'):
    if project is not None and project['style'].get('typography'):
        from .video_typography import draw_typographic_text
        return draw_typographic_text(canvas,content,box,size,color,project,role,opacity,fraction)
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


_backdrop_cache={}
def _campaign_backdrop(original,size):
    key=(id(original),size)
    cached=_backdrop_cache.get(key)
    if cached is not None and cached[0] is original:return cached[1]
    from PIL import ImageOps
    small=(max(1,size[0]//3),max(1,size[1]//3))
    background=ImageOps.fit(original,small).filter(ImageFilter.GaussianBlur(min(small)*.035)).resize(size,Image.Resampling.BILINEAR).convert('RGBA')
    background=Image.blend(Image.new('RGBA',size,'#071323'),background,.55)
    if len(_backdrop_cache)>=12:_backdrop_cache.pop(next(iter(_backdrop_cache)))
    _backdrop_cache[key]=(original,background)
    return background

def draw_campaign_frame(project,scene,original,size,progress,plan,secondary_image=None):
    from .treatments import _rectangle
    w,h=size;s=min(size);campaign=plan['campaign'];canvas=Image.new('RGBA',size,plan['background'])
    if campaign['look']=='midnight-cinema':
        canvas=_campaign_backdrop(original,size).copy()
        gradient=Image.new('RGBA',(1,h));pixels=[]
        for y in range(h):
            t=y/max(1,h-1);a=.72+(.40-.72)*t/.45 if t<.45 else .40+(.96-.40)*(t-.45)/.55
            pixels.append((7,19,35,round(a*255)))
        gradient.putdata(pixels);canvas.alpha_composite(gradient.resize(size))
    layer=Image.new('RGBA',size);draw=ImageDraw.Draw(layer)
    for g in campaign['graphics']:
        color=g['color'].lstrip('#');rgba=tuple(int(color[n:n+2],16) for n in (0,2,4))+(round(255*g['opacity']),)
        if g['kind']=='ellipse':draw.ellipse(box_bounds(g),fill=rgba)
        else:draw.rectangle(box_bounds(g),fill=rgba)
    canvas.alpha_composite(layer);photo_opacity=1
    for box,image in ((plan['photo'],original),(plan['second'],secondary_image or original)):
        if box['width']<=0:continue
        m=campaign['mat'];x,y,bw,bh=(box[key] for key in ('x','y','width','height'))
        if campaign['look'] in ('playful-stickers','catalog-focus'):
            _rectangle(canvas,(x-m+s*.009,y-m+s*.012,x+bw+m+s*.009,y+bh+m+s*.012),campaign['shadow'])
            _rectangle(canvas,(x-m,y-m,x+bw+m,y+bh+m),campaign['paper'])
        opacity=_photo(canvas,image,box,scene,progress);photo_opacity=min(photo_opacity,opacity)
    _text(canvas,project['brand'],plan['brand'],plan['brandSize'],plan['foreground'],600,project=project,role='brand')
    primary=scene_caption(project,scene)
    _text(canvas,primary,plan['caption'],plan['captionSize'],plan['foreground'],campaign['weight'],plan['textOpacity'],plan['textFraction'],project)
    if project['brief']['language']=='both':_text(canvas,scene['lineVi'],plan['secondary'],plan['secondarySize'],plan['foreground'],400,plan['textOpacity'],plan['textFraction'],project,'support')
    if plan['wipe']<1:
        covered=Image.new('RGBA',size,plan['background']);visible=round(w*plan['wipe']);covered.alpha_composite(canvas.crop((0,0,visible,h)),(0,0));canvas=covered
    return canvas,min(plan['opacity'],photo_opacity)

def draw_creator_frame(project,scene,original,size,progress,secondary_image=None):
    from .treatments import _rectangle
    w,h=size;s=min(size);plan=creator_frame_plan(project,scene,w,h,progress)
    if plan.get('campaign'):return draw_campaign_frame(project,scene,original,size,progress,plan,secondary_image)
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
    fg='#f4eddf' if layout=='hero' else plan['foreground'];primary=scene_caption(project,scene)
    _text(canvas,project['brand'],plan['brand'],plan['brandSize'],fg,600,project=project,role='brand')
    _text(canvas,primary,plan['caption'],plan['captionSize'],fg,800 if layout in ('poster','quote','steps') else 500,plan['textOpacity'],plan['textFraction'],project)
    if project['brief']['language']=='both':_text(canvas,scene['lineVi'],plan['secondary'],plan['secondarySize'],fg,400,plan['textOpacity'],plan['textFraction'],project,'support')
    _rectangle(canvas,(w*.065,h*.965,w*(.065+.87*plan['progress']),h*.965+max(2,h*.003)),plan['accent'])
    if plan['wipe']<1:
        covered=Image.new('RGBA',size,plan['background']);visible=round(w*plan['wipe']);covered.alpha_composite(canvas.crop((0,0,visible,h)),(0,0));canvas=covered
    return canvas,min(plan['opacity'],photo_opacity)
