"""Original deterministic arrangements matching soundtrack.ts; no samples/models."""
import math
import struct
import wave

RATE = 48000
PROFILES = {
    'none': (0, 'No music'),
    'pulse': (108, 'Pulse · original'),
    'ambient': (76, 'Ambient · original'),
    'holiday-bells': (112, 'Holiday bells'),
    'cinematic-rise': (66, 'Cinematic rise'),
    'botanical-lofi': (82, 'Botanical lo-fi'),
    'playful-plucks': (124, 'Playful plucks'),
    'bold-beat': (132, 'Bold beat'),
}


def soundtrack_profile(mode=None):
    mode = 'none' if mode is None else mode
    if mode not in PROFILES:
        raise ValueError('Invalid soundtrack mode')
    bpm, label = PROFILES[mode]
    return dict(id=mode, bpm=bpm, labelEn=label)


def _round(value):
    return math.floor(value + .5)


def _duration(project):
    return sum(_round(scene['duration'] * 24) / 24 for scene in project['scenes'])


def _legacy_score(project, mode, duration):
    """Keep the two original arrangements unchanged for saved projects."""
    beat = 60 / (108 if mode == 'pulse' else 76)
    notes, roots, step = [], [130.8128, 110, 146.8324, 97.9989], 0
    while step * beat < duration:
        time = step * beat
        root = roots[(step // 8) % 4]
        if step % 4 == 0:
            for ratio in [1, 1.259921, 1.498307]:
                notes.append(dict(start=time, duration=min(beat * 3.8, duration - time), frequency=root * ratio, gain=.045 if mode == 'pulse' else .065, kind='tone'))
        if mode == 'pulse':
            if step % 2 == 0:
                notes.append(dict(start=time, duration=.20, frequency=58, gain=.22, kind='kick'))
            notes.append(dict(start=time + beat * .5, duration=.045, frequency=5200, gain=.025, kind='tick'))
        if step % 2 == 0:
            notes.append(dict(start=time, duration=min(beat * 1.5, duration - time), frequency=root * [4, 5.039684, 5.993228, 5.039684][(step // 2) % 4], gain=.048, kind='tone'))
        step += 1
    cursor = 0
    for scene in project['scenes']:
        notes.append(dict(start=cursor, duration=.24, frequency=740 if mode == 'pulse' else 523.25, gain=.055, kind='tone'))
        cursor += _round(scene['duration'] * 24) / 24
    return [note for note in notes if note['start'] < duration and note['duration'] > 0]


def score_notes(project):
    mode = project['style'].get('soundtrack')
    mode = 'none' if mode is None else mode
    profile = soundtrack_profile(mode)
    if mode == 'none':
        return []
    duration = _duration(project)
    if mode in ('pulse', 'ambient'):
        return _legacy_score(project, mode, duration)
    beat = 60 / profile['bpm']
    notes = []
    ending = max(0, duration - min(1.35, duration * .22))

    def pitch(root, semitones):
        return root * 2 ** (semitones / 12)

    def add(start, length, frequency, gain, kind):
        if start >= 0 and start < duration and length > 0:
            notes.append(dict(start=start, duration=min(length, duration - start), frequency=frequency, gain=gain, kind=kind))

    def chord(time, root, third, length, gain, kind):
        for interval in (0, third, 7):
            add(time, length, pitch(root, interval), gain, kind)

    bar = 0
    while bar * beat * 4 < ending:
        time = bar * beat * 4
        if mode == 'holiday-bells':
            root = [261.6256, 349.2282, 220, 391.9954][bar % 4]
            third = 3 if bar % 4 == 2 else 4
            chord(time, root / 2, third, beat * 3.7, .026, 'keys')
            add(time, beat * 2.9, root / 4, .06, 'bass')
            motif = [(0, 12), (1, 16), (2, 19), (4, 14), (5, 17), (6, 16)] if bar % 2 == 0 else [(0, 19), (2, 16), (3, 14), (4, 12), (6, 7)]
            for slot, note in motif:
                if time + slot * beat / 2 < ending:
                    add(time + slot * beat / 2, beat * 1.35, pitch(root, note), .055, 'bell')
            for eighth in range(8):
                add(time + eighth * beat / 2, .065, 7400, .009 if eighth % 2 else .014, 'shaker')
        elif mode == 'cinematic-rise':
            root = [110, 87.3071, 130.8128, 97.9989][bar % 4]
            third = 3 if bar % 4 == 0 else 4
            chord(time, root, third, beat * 4.65, .046, 'pad')
            add(time, beat * 4, root / 2, .05, 'pad')
            if bar % 2 == 0:
                add(time + beat * 1.5, beat * 2, pitch(root, 19), .032, 'bell')
            if bar % 2 == 1:
                add(time + beat * 2.2, beat * 1.7, pitch(root, 7), .028, 'swell')
        elif mode == 'botanical-lofi':
            root = [130.8128, 110, 174.6141, 146.8324][bar % 4]
            third = 3 if bar % 4 == 1 else 4
            for offset in [0, 1.65, 2.5]:
                chord(time + offset * beat, root, third, beat * (1.45 if offset == 0 else 1), .043, 'keys')
            for offset in [0, 2.5]:
                add(time + offset * beat, beat * 1.3, root / 2, .085, 'bass')
            for offset in [0, 2.5]:
                add(time + offset * beat, .17, 54, .11, 'kick')
            for offset in [1, 3]:
                add(time + offset * beat, .12, 190, .048, 'snare')
            for offset in [.15, .72, 1.15, 1.72, 2.15, 2.72, 3.15, 3.72]:
                add(time + offset * beat, .035, 6200, .01, 'shaker')
            if bar % 2 == 1:
                for offset, interval in [(.5, 19), (1.75, 16), (3.25, 14)]:
                    add(time + offset * beat, beat * .7, pitch(root, interval), .034, 'keys')
        elif mode == 'playful-plucks':
            root = [261.6256, 293.6648, 195.9977, 261.6256][bar % 4]
            motif = [(0, 0), (.5, 7), (1.5, 12), (2, 4), (2.75, 7), (3.5, 9)] if bar % 2 == 0 else [(0, 12), (.75, 7), (1.5, 4), (2.5, 2), (3.25, 7)]
            for offset, interval in motif:
                if time + offset * beat < ending:
                    add(time + offset * beat, beat * .66, pitch(root, interval), .11, 'pluck')
            for offset in [0, 1.5, 2.75]:
                add(time + offset * beat, beat * .55, root / 4, .095, 'bass')
            add(time + beat, .10, 200, .045, 'snare')
            add(time + beat * 3, .09, 200, .035, 'snare')
            for i in range(8):
                add(time + i * beat / 2, .04, 5700, .022 if i % 2 else .009, 'shaker')
        elif mode == 'bold-beat':
            root = [65.4064, 65.4064, 77.7817, 58.2705][bar % 4]
            for offset in [0, 1.5, 2, 3.5]:
                add(time + offset * beat, .22, 47, .29, 'kick')
            for offset in [1, 3]:
                add(time + offset * beat, .16, 180, .12, 'snare')
            for i in range(8):
                add(time + i * beat / 2, .045, 8100, .035 if i % 2 else .019, 'shaker')
            for offset, interval in [(0, 0), (.75, 0), (1.5, 7), (2.5, 0), (3.25, 12)]:
                add(time + offset * beat, beat * .46, pitch(root, interval), .18, 'bass')
            if bar % 2 == 1:
                for offset, interval in [(.5, 24), (2.75, 19), (3.5, 22)]:
                    add(time + offset * beat, .15, pitch(root, interval), .044, 'pluck')
        bar += 1
    for note in notes:
        note['duration'] = min(note['duration'], ending - note['start'])
    cursor, last_accent = 0, -10
    for scene in project['scenes']:
        role = scene.get('design', {}).get('role')
        if cursor > 1 and cursor < ending and cursor - last_accent >= 3.5 and role in ('reveal', 'cta'):
            if mode == 'cinematic-rise':
                add(max(0, cursor - .7), 1.2, 220, .025, 'swell')
            elif mode == 'holiday-bells':
                add(cursor, .65, 1046.502, .035, 'bell')
                add(cursor + beat / 2, .55, 1318.51, .025, 'bell')
            elif mode == 'playful-plucks':
                add(cursor, .18, 783.991, .055, 'pluck')
                add(cursor + beat / 4, .18, 1046.502, .04, 'pluck')
            elif mode == 'bold-beat':
                add(max(0, cursor - .3), .5, 330, .035, 'swell')
            last_accent = cursor
        cursor += _round(scene['duration'] * 24) / 24
    if mode == 'holiday-bells':
        chord(ending, 261.6256, 4, 1.35, .028, 'keys')
        add(ending, .95, 1046.502, .07, 'bell')
    elif mode == 'cinematic-rise':
        chord(ending, 130.8128, 4, 1.35, .058, 'pad')
    elif mode == 'botanical-lofi':
        chord(ending, 130.8128, 4, 1.35, .048, 'keys')
    elif mode == 'playful-plucks':
        chord(ending, 261.6256, 4, .9, .06, 'pluck')
        add(ending, .65, 65.4064, .075, 'bass')
    else:
        add(ending, .28, 45, .26, 'kick')
        add(ending, .85, 65.4064, .17, 'bass')
    return [note for note in notes if note['start'] < duration and note['duration'] > 0]


def synthesize_soundtrack(project, rate=RATE):
    if not isinstance(rate, int) or isinstance(rate, bool) or rate < 8000 or rate > 96000:
        raise ValueError('Invalid audio rate')
    raw_durations = [scene['duration'] for scene in project['scenes']]
    if any(not isinstance(d, (int, float)) or not math.isfinite(d) for d in raw_durations):
        raise ValueError('Invalid audio duration')
    duration = _duration(project)
    if not math.isfinite(duration) or duration <= 0 or duration > 120:
        raise ValueError('Invalid audio duration')
    length = _round(duration * rate)
    samples = [0.0] * length
    for note in score_notes(project):
        start = _round(note['start'] * rate)
        count = min(length - start, _round(note['duration'] * rate))
        noise_state = (_round(note['start'] * 48000) + _round(note['frequency'] * 100) + 12345) & 0xffffffff
        last_noise = 0
        kind, frequency = note['kind'], note['frequency']
        for i in range(count):
            t, p = i / rate, i / max(1, count - 1)
            phase = 2 * math.pi * frequency * t
            envelope = min(1, t / .015) * (1 - p) ** (1.7 if kind == 'tone' else 3)
            if kind == 'kick':
                value = math.sin(2 * math.pi * (frequency * t + 2.4 * (1 - math.exp(-t * 26))))
            elif kind == 'tick':
                value = math.sin(phase) * math.sin(2 * math.pi * 1777 * t)
            elif kind == 'tone':
                value = math.sin(2 * math.pi * frequency * t) + .18 * math.sin(2 * math.pi * frequency * 2 * t)
            elif kind == 'bell':
                envelope = min(1, t / .003) * (1 - p) ** 1.1
                value = math.sin(phase) * math.exp(-t * 2.7) + .5 * math.sin(phase * 2.01) * math.exp(-t * 5.5) + .22 * math.sin(phase * 2.76) * math.exp(-t * 8) + .1 * math.sin(phase * 4.02) * math.exp(-t * 10)
            elif kind == 'pad':
                envelope = min(1, t / .45) * math.sin(math.pi * (.12 + .88 * p)) * min(1, (1 - p) * 5)
                value = (math.sin(phase) + .5 * math.sin(phase * 1.003) + .35 * math.sin(phase * .5) + .12 * math.sin(phase * 2)) / 1.6
            elif kind == 'keys':
                envelope = min(1, t / .006) * math.exp(-p * 3.4) * (1 - p) ** .5
                value = math.sin(phase) - .16 * math.sin(phase * 3) + .07 * math.sin(phase * 5) + .13 * math.sin(phase * 2) * math.exp(-t * 8)
            elif kind == 'pluck':
                envelope = min(1, t / .002) * math.exp(-p * 5.5) * (1 - p) ** .4
                value = math.sin(phase) + .42 * math.sin(phase * 2) + .22 * math.sin(phase * 3) + .1 * math.sin(phase * 5)
            elif kind == 'bass':
                envelope = min(1, t / .008) * math.exp(-p * 1.3) * min(1, (1 - p) * 8)
                value = math.sin(phase) + .32 * math.sin(phase * 2) + .13 * math.sin(phase * 3)
            elif kind in ('snare', 'shaker'):
                noise_state = (noise_state * 1664525 + 1013904223) & 0xffffffff
                noise = noise_state / 2147483648 - 1
                high = (noise - last_noise) * .55
                last_noise = noise
                envelope = min(1, t / .0015) * (1 - p) ** (3.5 if kind == 'snare' else 2.3)
                value = .72 * high + .28 * math.sin(phase) * math.exp(-t * 35) if kind == 'snare' else high
            else:
                envelope = math.sin(math.pi * p) ** 1.8
                value = (math.sin(phase * (1 + .015 * p)) + .3 * math.sin(phase * 2.005)) * .6
            samples[start + i] += value * envelope * note['gain']
    for i, value in enumerate(samples):
        fade = max(0, min(1, i / (rate * .08), (length - 1 - i) / (rate * .3)))
        samples[i] = math.tanh(value * 1.4) * fade * .72
    return samples


def write_soundtrack(project, path, rate=RATE):
    samples = synthesize_soundtrack(project, rate)
    pcm = bytearray(len(samples) * 2)
    for i, sample in enumerate(samples):
        struct.pack_into('<h', pcm, i * 2, _round(max(-1, min(1, sample)) * 32767))
    with wave.open(str(path), 'wb') as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(rate)
        file.writeframes(pcm)
