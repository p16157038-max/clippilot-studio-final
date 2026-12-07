"""Real score/PCM parity and audio properties for the original music library."""
from __future__ import annotations

import array
import base64
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import wave

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.soundtrack import PROFILES, score_notes, soundtrack_profile, synthesize_soundtrack, write_soundtrack

NEW_MODES = ('holiday-bells', 'cinematic-rise', 'botanical-lofi', 'playful-plucks', 'bold-beat')


@pytest.fixture(scope='module')
def js_contract():
    """Bundle the actual browser synthesizer, with no browser or private assets."""
    code = r"""
import {build} from 'esbuild';import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});await build({entryPoints:['src/lib/soundtrack.ts'],outfile:'.qa/native-sound-parity.mjs',bundle:true,format:'esm',platform:'node'});
const {SOUNDTRACK_PROFILES,scoreNotes,synthesizeSoundtrack}=await import(pathToFileURL(path.resolve('.qa/native-sound-parity.mjs')));
const project={style:{soundtrack:'none'},scenes:[{duration:1.125,design:{role:'hook'}},{duration:1.875,design:{role:'reveal'}},{duration:2,design:{role:'cta'}}]};
const profiles=SOUNDTRACK_PROFILES.map(profile=>{const p=structuredClone(project);p.style.soundtrack=profile.id;const data=synthesizeSoundtrack(p,8000);return {mode:profile.id,bpm:profile.bpm,notes:scoreNotes(p),pcmFloat32Base64:Buffer.from(data.buffer).toString('base64')};});
process.stdout.write(JSON.stringify({project,rate:8000,profiles}));
"""
    result = subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, capture_output=True, check=True, timeout=60)
    return json.loads(result.stdout)


@pytest.mark.parametrize('mode', tuple(PROFILES))
def test_native_notes_match_actual_browser_score(js_contract, mode):
    fixture = next(item for item in js_contract['profiles'] if item['mode'] == mode)
    project = dict(js_contract['project'], style={'soundtrack': mode})
    actual = score_notes(project)
    assert soundtrack_profile(mode)['bpm'] == fixture['bpm']
    assert len(actual) == len(fixture['notes'])
    for native, browser in zip(actual, fixture['notes']):
        assert native['kind'] == browser['kind']
        for key in ('start', 'duration', 'frequency', 'gain'):
            assert native[key] == pytest.approx(browser[key], abs=1e-10)


@pytest.mark.parametrize('mode', tuple(PROFILES))
def test_native_pcm_matches_browser_synthesis(js_contract, mode):
    fixture = next(item for item in js_contract['profiles'] if item['mode'] == mode)
    reference = array.array('f')
    reference.frombytes(base64.b64decode(fixture['pcmFloat32Base64']))
    if sys.byteorder != 'little':
        reference.byteswap()
    project = dict(js_contract['project'], style={'soundtrack': mode})
    actual = synthesize_soundtrack(project, js_contract['rate'])
    assert len(actual) == len(reference) == 5 * js_contract['rate']
    # Browser accumulation is Float32; Python retains double precision until PCM.
    assert max(abs(a - b) for a, b in zip(actual, reference)) < 2e-7
    assert actual[0] == actual[-1] == 0
    if mode == 'none':
        assert all(value == 0 for value in actual)
    else:
        rms = math.sqrt(sum(value * value for value in actual) / len(actual))
        assert .008 < rms < .35
        assert all(math.isfinite(value) and abs(value) < 1 for value in actual)


@pytest.mark.parametrize('mode', NEW_MODES)
def test_new_profiles_write_real_mono_pcm_wav(tmp_path, js_contract, mode):
    project = dict(js_contract['project'], style={'soundtrack': mode})
    target = tmp_path / (mode + '.wav')
    write_soundtrack(project, target, rate=16000)
    with wave.open(str(target), 'rb') as sound:
        assert sound.getnchannels() == 1
        assert sound.getsampwidth() == 2
        assert sound.getframerate() == 16000
        assert sound.getnframes() == 80000
        pcm = array.array('h')
        pcm.frombytes(sound.readframes(sound.getnframes()))
        assert max(abs(value) for value in pcm) > 500
        assert pcm[0] == pcm[-1] == 0


def test_five_arrangements_are_different_in_tempo_waveform_and_instruments(js_contract):
    hashes, tempos, families = set(), set(), {}
    for mode in NEW_MODES:
        project = dict(js_contract['project'], style={'soundtrack': mode})
        sound = array.array('f', synthesize_soundtrack(project, 8000))
        hashes.add(hashlib.sha256(sound.tobytes()).hexdigest())
        tempos.add(soundtrack_profile(mode)['bpm'])
        families[mode] = {note['kind'] for note in score_notes(project)}
    assert len(hashes) == len(tempos) == 5
    assert {'bell', 'keys', 'shaker'} <= families['holiday-bells']
    assert 'pad' in families['cinematic-rise']
    assert not {'kick', 'snare', 'shaker'} & families['cinematic-rise']
    assert {'keys', 'kick', 'snare'} <= families['botanical-lofi']
    assert {'pluck', 'shaker'} <= families['playful-plucks']
    assert {'kick', 'bass', 'snare'} <= families['bold-beat']


@pytest.mark.parametrize('mode', NEW_MODES)
def test_resegmentation_does_not_insert_a_chime_on_every_cut(mode):
    scene = {'duration': 10, 'design': {'role': 'proof'}}
    project = {'style': {'soundtrack': mode}, 'scenes': [scene]}
    whole = score_notes(project)
    project['scenes'] = [dict(scene, duration=2) for _ in range(5)]
    assert score_notes(project) == whole


@pytest.mark.parametrize('rate', (0, 7999, 96001, math.inf, True))
def test_invalid_rate_is_rejected_before_allocation(rate):
    with pytest.raises(ValueError):
        synthesize_soundtrack({'style': {'soundtrack': 'holiday-bells'}, 'scenes': [{'duration': 5}]}, rate)


@pytest.mark.parametrize('duration', (0, math.nan, math.inf, 121))
def test_invalid_duration_is_rejected_before_allocation(duration):
    with pytest.raises(ValueError):
        synthesize_soundtrack({'style': {'soundtrack': 'holiday-bells'}, 'scenes': [{'duration': duration}]})


def test_unknown_profile_is_not_silently_mapped_to_another_score():
    for mode in ('song', '', 'ambient-copy'):
        with pytest.raises(ValueError):
            soundtrack_profile(mode)
