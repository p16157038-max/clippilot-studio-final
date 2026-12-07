"""Bounded user audio, decoded locally; no external URLs or media fetches."""
import array
import base64
import hashlib
import math
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import wave

RATE = 48000
MAX_IMPORTED_AUDIO_BYTES = 12 * 1024 * 1024
_DATA = re.compile(r'^data:audio/(mpeg|wav|ogg|mp4);base64,([A-Za-z0-9+/]*={0,2})$')


def _parsed(value):
    if not isinstance(value, dict) or set(value) != {'name', 'src', 'volume', 'offset', 'loop'}:
        raise ValueError('Invalid imported audio settings')
    if not isinstance(value['name'], str) or not value['name'].strip() or len(value['name'].encode('utf-16-le', errors='surrogatepass')) // 2 > 180:
        raise ValueError('Invalid imported audio name')
    for name, maximum in [('volume', 1), ('offset', 120)]:
        number = value[name]
        if isinstance(number, bool) or not isinstance(number, (int, float)) or not math.isfinite(number) or not 0 <= number <= maximum:
            raise ValueError('Invalid imported audio ' + name)
    if not isinstance(value['loop'], bool) or not isinstance(value['src'], str):
        raise ValueError('Invalid imported audio settings')
    if len(value['src']) > math.ceil(MAX_IMPORTED_AUDIO_BYTES / 3) * 4 + 32:
        raise ValueError('Imported audio exceeds 12 MiB')
    match = _DATA.fullmatch(value['src'])
    if not match or not match[2] or len(match[2]) % 4:
        raise ValueError('Imported audio must be a bounded WAV, MP3, OGG or M4A data payload')
    body = match[2]
    expected = len(body) // 4 * 3 - (2 if body.endswith('==') else 1 if body.endswith('=') else 0)
    if not 0 < expected <= MAX_IMPORTED_AUDIO_BYTES:
        raise ValueError('Imported audio exceeds 12 MiB')
    try:
        raw = base64.b64decode(body, validate=True)
    except (ValueError, base64.binascii.Error) as error:
        raise ValueError('Invalid imported audio base64') from error
    if base64.b64encode(raw).decode('ascii') != body or len(raw) != expected:
        raise ValueError('Invalid imported audio base64 padding')
    return match[1], raw


def is_imported_audio(value):
    try:
        _parsed(value)
        return True
    except (ValueError, TypeError, OverflowError):
        return False


def imported_audio_bytes(value):
    return _parsed(value)[1]


def _round(value):
    return math.floor(value + .5)


def imported_audio_duration(project):
    scenes = project.get('scenes')
    if not isinstance(scenes, list) or not scenes:
        raise ValueError('Invalid imported-audio film duration')
    durations = [scene.get('duration') for scene in scenes]
    if any(isinstance(d, bool) or not isinstance(d, (int, float)) or not math.isfinite(d) or d <= 0 for d in durations):
        raise ValueError('Invalid imported-audio film duration')
    duration = sum(_round(d * 24) / 24 for d in durations)
    if not 0 < duration <= 120:
        raise ValueError('Imported audio requires a film duration up to 120 seconds')
    return duration


def shape_imported_audio(channels, source_rate, duration, track, rate=RATE):
    """Same mono/linear-resample/offset/loop/volume/fade contract as the browser."""
    if isinstance(rate, bool) or not isinstance(rate, int) or not 8000 <= rate <= 96000:
        raise ValueError('Invalid imported audio rate')
    if not is_imported_audio(track) or isinstance(duration, bool) or not isinstance(duration, (int, float)) or not math.isfinite(duration) or not 0 < duration <= 120:
        raise ValueError('Invalid imported audio settings or duration')
    if isinstance(source_rate, bool) or not isinstance(source_rate, (int, float)) or not math.isfinite(source_rate) or not 1 <= source_rate <= 384000 or not channels or len(channels) > 32 or not len(channels[0]):
        raise ValueError('The file has no usable audio channel')
    size = len(channels[0])
    if any(len(channel) != size for channel in channels):
        raise ValueError('Decoded audio channels have inconsistent lengths')
    first = track['offset'] * source_rate
    segment = size - first
    if not segment > 0:
        raise ValueError('The audio start offset is outside the decoded track')
    needed = min(size, math.ceil(first + duration * source_rate) + 1)
    mono = array.array('f', [0.0]) * needed
    for i in range(needed):
        total = 0.0
        for channel in channels:
            sample = channel[i]
            if not math.isfinite(sample):
                raise ValueError('Decoded audio contains invalid samples')
            total += sample
        mono[i] = total / len(channels)
    length = _round(duration * rate)
    played = length if track['loop'] else min(length, math.ceil(segment / source_rate * rate))
    output = array.array('f', [0.0]) * length
    for i in range(played):
        relative = i * source_rate / rate
        position = first + (relative % segment if track['loop'] else relative)
        if position >= size:
            break
        a = math.floor(position)
        fraction = position - a
        b = a + 1 if a + 1 < size else math.floor(first) if track['loop'] else a
        value = mono[a] + (mono[b] - mono[a]) * fraction
        fade = max(0, min(1, i / (rate * .08), (played - 1 - i) / (rate * .3)))
        output[i] = max(-1, min(1, value * track['volume'])) * fade
    return output


def render_imported_audio(project, path, ffmpeg):
    """Write exact-film-duration mono PCM WAV and return honest source metadata."""
    track = project.get('audioTrack')
    mime, raw = _parsed(track)
    duration = imported_audio_duration(project)
    output_path = Path(path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    demuxer = {'mpeg': 'mp3', 'wav': 'wav', 'ogg': 'ogg', 'mp4': 'mov'}[mime]
    with tempfile.TemporaryDirectory(prefix='clippilot-audio-') as temporary:
        source = Path(temporary) / ('input.' + {'mpeg': 'mp3', 'wav': 'wav', 'ogg': 'ogg', 'mp4': 'm4a'}[mime])
        source.write_bytes(raw)
        # Force the declared audio demuxer. A text playlist disguised as audio
        # therefore cannot turn into a local-file or network request.
        command = [str(ffmpeg), '-hide_banner', '-loglevel', 'error', '-nostdin', '-threads', '1', '-protocol_whitelist', 'file,pipe', '-f', demuxer]
        if mime == 'mp4':
            command += ['-enable_drefs', '0', '-use_absolute_path', '0']
        command += ['-i', str(source), '-map', '0:a:0', '-vn', '-sn', '-dn', '-t', str(track['offset'] + duration + .05), '-ac', '1', '-ar', str(RATE), '-c:a', 'pcm_f32le', '-f', 'f32le', 'pipe:1']
        try:
            result = subprocess.run(command, capture_output=True, timeout=45, check=False)
        except (OSError, subprocess.TimeoutExpired) as error:
            raise ValueError('The selected audio could not be decoded locally') from error
        if result.returncode or not result.stdout or len(result.stdout) % 4:
            raise ValueError('The selected file could not be decoded as audio')
        samples = array.array('f')
        samples.frombytes(result.stdout)
        import sys
        if sys.byteorder != 'little':
            samples.byteswap()
    shaped = shape_imported_audio([samples], RATE, duration, track)
    with wave.open(str(output_path), 'wb') as target:
        target.setnchannels(1)
        target.setsampwidth(2)
        target.setframerate(RATE)
        for start in range(0, len(shaped), 8192):
            chunk = shaped[start:start + 8192]
            target.writeframesraw(struct.pack('<' + 'h' * len(chunk), *(int(round(sample * 32767)) for sample in chunk)))
    return dict(name=track['name'], source='user-imported audio', sourceSha256=hashlib.sha256(raw).hexdigest(), sampleRate=RATE, channels=1, samples=len(shaped), duration=len(shaped) / RATE, volume=track['volume'], offset=track['offset'], loop=track['loop'])
