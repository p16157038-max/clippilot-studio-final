"""Original deterministic instrumental score matching soundtrack.ts; no samples."""
import math,struct,wave

RATE=48000
def score_notes(project):
    mode=project['style'].get('soundtrack')
    if not mode or mode=='none':return []
    duration=sum(math.floor(s['duration']*24+.5)/24 for s in project['scenes'])
    beat=60/(108 if mode=='pulse' else 76);notes=[];roots=[130.8128,110,146.8324,97.9989];step=0
    while step*beat<duration:
        time=step*beat;root=roots[(step//8)%4]
        if step%4==0:
            for ratio in [1,1.259921,1.498307]:notes.append(dict(start=time,duration=min(beat*3.8,duration-time),frequency=root*ratio,gain=.045 if mode=='pulse' else .065,kind='tone'))
        if mode=='pulse':
            if step%2==0:notes.append(dict(start=time,duration=.20,frequency=58,gain=.22,kind='kick'))
            notes.append(dict(start=time+beat*.5,duration=.045,frequency=5200,gain=.025,kind='tick'))
        if step%2==0:notes.append(dict(start=time,duration=min(beat*1.5,duration-time),frequency=root*[4,5.039684,5.993228,5.039684][(step//2)%4],gain=.048,kind='tone'))
        step+=1
    cursor=0
    for scene in project['scenes']:
        notes.append(dict(start=cursor,duration=.24,frequency=740 if mode=='pulse' else 523.25,gain=.055,kind='tone'));cursor+=math.floor(scene['duration']*24+.5)/24
    return [n for n in notes if n['start']<duration and n['duration']>0]

def write_soundtrack(project,path,rate=RATE):
    duration=sum(math.floor(s['duration']*24+.5)/24 for s in project['scenes']);length=math.floor(duration*rate+.5);samples=[0.0]*length
    for note in score_notes(project):
        start=math.floor(note['start']*rate+.5);count=min(length-start,math.floor(note['duration']*rate+.5))
        for i in range(count):
            t=i/rate;p=i/max(1,count-1);envelope=min(1,t/.015)*(1-p)**(1.7 if note['kind']=='tone' else 3)
            if note['kind']=='kick':value=math.sin(2*math.pi*(note['frequency']*t+2.4*(1-math.exp(-t*26))))
            elif note['kind']=='tick':value=math.sin(2*math.pi*note['frequency']*t)*math.sin(2*math.pi*1777*t)
            else:value=math.sin(2*math.pi*note['frequency']*t)+.18*math.sin(2*math.pi*note['frequency']*2*t)
            samples[start+i]+=value*envelope*note['gain']
    pcm=bytearray(length*2)
    for i,value in enumerate(samples):
        fade=max(0,min(1,i/(rate*.08),(length-1-i)/(rate*.3)));sample=math.tanh(value*1.4)*fade*.72
        struct.pack_into('<h',pcm,i*2,math.floor(max(-1,min(1,sample))*32767+.5))
    with wave.open(str(path),'wb') as file:file.setnchannels(1);file.setsampwidth(2);file.setframerate(rate);file.writeframes(pcm)
