"""Real WAV/MP3/OGG/M4A decoding, strict input bounds, and mono timing checks."""
import array
import base64
import io
import math
from pathlib import Path
import struct
import subprocess
import sys
import wave
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'backend/.vendor'))
from backend.imported_audio import MAX_IMPORTED_AUDIO_BYTES, imported_audio_bytes, imported_audio_duration, is_imported_audio, render_imported_audio, shape_imported_audio
from backend.rendering import ffmpeg_executable


def wav_bytes(rate=16000, duration=1):
    output = io.BytesIO()
    with wave.open(output, 'wb') as target:
        target.setnchannels(2)
        target.setsampwidth(2)
        target.setframerate(rate)
        frames = bytearray()
        for i in range(round(rate * duration)):
            frames.extend(struct.pack('<hh', round(math.sin(i / rate * math.pi * 2 * 330) * 12000), round(math.sin(i / rate * math.pi * 2 * 550) * 8000)))
        target.writeframes(frames)
    return output.getvalue()


def track(raw=None, mime='wav', **changes):
    value = dict(name='My actual song.wav', src='data:audio/' + mime + ';base64,' + base64.b64encode(wav_bytes() if raw is None else raw).decode(), volume=.7, offset=.1, loop=True)
    value.update(changes)
    return value


def film(value):
    return dict(scenes=[dict(duration=1), dict(duration=1)], audioTrack=value)


def test_data_contract_preserves_actual_bytes_and_all_declared_audio_mimes():
    raw = wav_bytes()
    assert imported_audio_bytes(track(raw)) == raw
    for mime in ['mpeg', 'wav', 'ogg', 'mp4']:
        assert is_imported_audio(track(b'\0', mime))


@pytest.mark.parametrize('change', [
    dict(src='https://example.com/song.mp3'), dict(src='file:///C:/private.wav'),
    dict(src='data:audio/flac;base64,AA=='), dict(src='data:audio/wav;base64,AB=='),
    dict(src='data:audio/wav;base64,AA='), dict(src='data:audio/wav;base64,AA==\n'),
    dict(volume=float('nan')), dict(volume=1.01), dict(volume=True), dict(offset=121),
    dict(offset=-1), dict(loop=1), dict(name=''), dict(name='a' * 181), dict(name='🎵' * 91), dict(extra=True)
])
def test_strict_contract_rejects_urls_padding_extra_fields_and_invalid_metadata(change):
    value = track(**change)
    assert not is_imported_audio(value)
    with pytest.raises(ValueError):
        imported_audio_bytes(value)


def test_size_boundary_is_enforced_before_media_decode():
    assert is_imported_audio(track(b'\0' * MAX_IMPORTED_AUDIO_BYTES))
    assert not is_imported_audio(track(b'\0' * (MAX_IMPORTED_AUDIO_BYTES + 1)))


def test_shape_downmix_resample_volume_fades_and_exact_samples():
    value = track(offset=0, volume=.5, loop=False)
    samples = shape_imported_audio([array.array('f', [.6]) * 16000, array.array('f', [-.2]) * 16000], 16000, 1, value)
    assert len(samples) == 48000
    assert samples[0] == samples[-1] == 0
    assert samples[16000] == pytest.approx(.1, abs=1e-6)
    assert samples[1920] == pytest.approx(.05, abs=1e-6)


def test_loop_repeats_selected_offset_to_end_segment():
    source = array.array('f', [.2]) * 4000 + array.array('f', [.8]) * 4000
    samples = shape_imported_audio([source], 8000, 2, track(offset=.5, volume=1, loop=True), 8000)
    assert samples[9600] == pytest.approx(.8, abs=1e-6)
    assert samples[12000] == pytest.approx(.8, abs=1e-6)


def test_nonlooping_audio_fades_at_natural_end_and_pads_with_silence():
    source = array.array('f', [.8]) * 8000
    samples = shape_imported_audio([source], 8000, 2, track(offset=.5, volume=1, loop=False), 8000)
    assert len(samples) == 16000 and samples[3999] == 0
    assert all(sample == 0 for sample in samples[4000:])
    assert all(sample == 0 for sample in shape_imported_audio([source], 8000, 2, track(offset=0, volume=0), 8000))


@pytest.mark.parametrize('bad_rate', [7999, 96001, True, float('nan'), 44100.5])
def test_bad_target_rates_are_rejected(bad_rate):
    with pytest.raises(ValueError):
        shape_imported_audio([array.array('f', [.1]) * 8000], 8000, 1, track(offset=0), bad_rate)


def test_no_channel_nonfinite_samples_offset_and_invalid_duration_are_rejected():
    for channels in [[], [array.array('f')], [array.array('f', [1]), array.array('f', [1, 2])], [array.array('f', [float('nan'), 0])]]:
        with pytest.raises(ValueError):
            shape_imported_audio(channels, 8000, 1, track(offset=0), 8000)
    with pytest.raises(ValueError, match='offset'):
        shape_imported_audio([array.array('f', [0]) * 8000], 8000, 1, track(offset=1), 8000)
    for scenes in [[], [dict(duration=0)], [dict(duration=float('nan'))], [dict(duration=121)], [dict(duration=True)]]:
        with pytest.raises(ValueError):
            imported_audio_duration(dict(scenes=scenes))
    assert imported_audio_duration(dict(scenes=[dict(duration=2.51), dict(duration=2.86)])) == 129 / 24


@pytest.mark.parametrize('mime,extension,codec', [('wav', 'wav', 'pcm_s16le'), ('mpeg', 'mp3', 'libmp3lame'), ('ogg', 'ogg', 'libvorbis'), ('mp4', 'm4a', 'aac')])
def test_actual_media_decode_writes_exact_mono_wav_for_all_supported_formats(mime, extension, codec, tmp_path):
    ffmpeg = ffmpeg_executable()
    original = tmp_path / 'original.wav'
    original.write_bytes(wav_bytes())
    encoded = tmp_path / ('input.' + extension)
    subprocess.run([str(ffmpeg), '-v', 'error', '-y', '-i', str(original), '-c:a', codec, str(encoded)], check=True, capture_output=True, timeout=30)
    output = tmp_path / 'selected.wav'
    metadata = render_imported_audio(film(track(encoded.read_bytes(), mime, offset=.25)), output, ffmpeg)
    with wave.open(str(output), 'rb') as rendered:
        assert rendered.getnchannels() == 1
        assert rendered.getframerate() == 48000
        assert rendered.getnframes() == 96000
        data = array.array('h')
        data.frombytes(rendered.readframes(rendered.getnframes()))
    rms = math.sqrt(sum((n / 32768) ** 2 for n in data) / len(data))
    assert .03 < rms < .4
    assert data[0] == data[-1] == 0
    assert metadata['duration'] == 2 and metadata['samples'] == 96000 and metadata['source'] == 'user-imported audio'


def test_actual_native_nonloop_output_keeps_silence_tail_and_bad_offsets_fail(tmp_path):
    ffmpeg = ffmpeg_executable()
    output = tmp_path / 'selected.wav'
    render_imported_audio(film(track(offset=.5, loop=False)), output, ffmpeg)
    with wave.open(str(output), 'rb') as rendered:
        data = array.array('h');data.frombytes(rendered.readframes(rendered.getnframes()))
    assert all(n == 0 for n in data[24000:])
    with pytest.raises(ValueError, match='offset'):
        render_imported_audio(film(track(offset=1)), output, ffmpeg)


def test_playlist_disguised_as_audio_is_rejected_by_forced_demuxer(tmp_path):
    playlist = b'#EXTM3U\n#EXTINF:10,\nhttps://example.com/private.wav\n'
    with pytest.raises(ValueError, match='decoded'):
        render_imported_audio(film(track(playlist)), tmp_path / 'never.wav', ffmpeg_executable())
