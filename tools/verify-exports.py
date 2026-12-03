"""Verify the actual browser downloads without modifying their bytes."""
import hashlib
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend' / '.vendor'))
import imageio_ffmpeg


def digest(value):
    return hashlib.sha256(value).hexdigest()


def decode(path):
    result = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-i', str(path), '-map', '0:v:0', '-progress', 'pipe:1', '-nostats', '-f', 'null', '-'], capture_output=True, text=True)
    frames = re.findall(r'^frame=(\d+)$', result.stdout, re.M)
    sizes = re.findall(r'Video:.*?\b(\d{3,5})x(\d{3,5})\b', result.stderr)
    return {'exitCode': result.returncode, 'decodedFrames': int(frames[-1]) if frames else None, 'dimensions': list(map(int, sizes[0])) if sizes else None}


evidence = ROOT / 'docs' / 'evidence'
master = evidence / 'browser-film'
manifest = json.loads((master / 'manifest.json').read_text(encoding='utf-8'))
master_hashes = {name: digest((master / name).read_bytes()) == expected for name, expected in manifest['files'].items()}
master_decode = decode(master / 'film.mp4')
assert all(master_hashes.values()) and master_decode['exitCode'] == 0
assert master_decode['decodedFrames'] == manifest['frames']
(evidence / 'browser-export-check.json').write_text(json.dumps({'method': 'Actual UI export button downloads, unchanged-byte SHA-256 comparison and full FFmpeg decode', 'sha256Matches': master_hashes, 'decode': master_decode, 'video': {key: manifest[key] for key in ['engine', 'width', 'height', 'fps', 'frames', 'duration']}}, ensure_ascii=False, indent=2), encoding='utf-8')

zip_path = ROOT / '.qa' / 'browser-campaign.zip'
with zipfile.ZipFile(zip_path) as archive:
    campaign = json.loads(archive.read('campaign-manifest.json'))
    parent_hash = digest(archive.read('parent-project.json'))
    assert campaign['parentSnapshotSha256'] == parent_hash
    outputs = []
    for item in campaign['deliveries']:
        identity = item['id']
        assert identity in ('portrait', 'square', 'landscape')
        data = {name: archive.read(f'{identity}/{name}') for name in ('film.mp4', 'subtitles.srt', 'project.json', 'manifest.json')}
        hashes = {name: digest(value) == item['files'][name] for name, value in data.items()}
        video_manifest = json.loads(data['manifest.json'])
        snapshot_hash = digest(data['project.json'])
        assert snapshot_hash == video_manifest['snapshotSha256'] == item['outputSnapshotSha256']
        assert item['parentSnapshotSha256'] == parent_hash
        assert all(hashes.values())
        folder = ROOT / '.qa' / 'campaign-decoded' / identity
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'film.mp4').write_bytes(data['film.mp4'])
        decoded = decode(folder / 'film.mp4')
        assert decoded['exitCode'] == 0 and decoded['decodedFrames'] == video_manifest['frames']
        assert decoded['dimensions'] == [video_manifest['width'], video_manifest['height']]
        output = {'id': identity, 'aspect': item['aspect'], 'duration': item['duration'], 'sourceSceneIds': item['sourceSceneIds'], 'sha256Matches': hashes, 'parentSnapshotMatches': True, 'outputSnapshotMatches': True, 'video': {key: video_manifest[key] for key in ['width', 'height', 'fps', 'frames', 'duration']}, 'decode': decoded}
        outputs.append(output)
    assert len(outputs) == 3
result = {'method': 'Actual UI batch export ZIP; verify parent and child snapshot relationship, every file hash and decode every video frame', 'zipBytes': zip_path.stat().st_size, 'parentSnapshotSha256': parent_hash, 'modelCallsForAdaptation': campaign['modelCallsForAdaptation'], 'deliveries': outputs, 'allPassed': True}
(evidence / 'campaign-browser-check.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'master': master_decode, 'campaign': [{'id': row['id'], 'dimensions': row['decode']['dimensions'], 'frames': row['decode']['decodedFrames']} for row in outputs], 'allPassed': True}, ensure_ascii=False))
