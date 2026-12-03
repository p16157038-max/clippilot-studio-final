"""Reproduce backend evidence without calling a paid model provider."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
VENDOR = ROOT / "backend/.vendor"
if VENDOR.is_dir():
    sys.path.insert(0, str(VENDOR))

from backend.rendering import ffmpeg_executable, render_snapshot


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--render-demo", action="store_true", help="Also encode the actual five-scene UI demonstration project")
    args = parser.parse_args()
    runner = "import sys; sys.path.insert(0, 'backend/.vendor'); import pytest; raise SystemExit(pytest.main(['tests/test_backend.py','-q']))"
    tests = subprocess.run([sys.executable, "-c", runner], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
    output = tests.stdout + tests.stderr
    print(output, end="")
    counts = {key: int(match.group(1)) if (match := re.search(rf"(\d+) {key}", output)) else 0 for key in ("passed", "failed", "skipped")}
    evidence = {
        "recordedAtUtc": datetime.now(timezone.utc).isoformat(), "clientDate": "2026-12-03", "clientTimezone": "Asia/Taipei",
        "command": "python -m pytest tests/test_backend.py -q", "exitCode": tests.returncode,
        **counts, "method": "Automated domain, source retrieval, AI orchestration and native FFmpeg integration tests",
        "realProviderCalled": False,
        "limits": ["Live-provider orchestration uses a controlled fake provider, not a paid network call", "Real native MP4 encoding and FFmpeg decoding are tested", "No human usability study or subjective style score is claimed", "The local API is single-user loopback service"],
        "covered": ["Immutable snapshot validation", "Unknown and unapproved source rejection", "Changed Chinese/Vietnamese price and unsupported promotion blocking", "Zero-hit lexical retrieval", "Bounded two/three-call Reflection", "Eight-turn chat history", "Protected scene/asset IDs", "Fractional scene timing parity with browser", "Unsafe asset URL and traversal rejection", "Real H.264 encode/decode", "Vietnamese and CJK font selection", "Snapshot and source SHA256 values", "Explicit no-key503 mode"],
    }
    if args.render_demo and tests.returncode == 0:
        js = "const fs=require('fs'),vm=require('vm'),esbuild=require('esbuild'); const code=esbuild.transformSync(fs.readFileSync('src/lib/engine.ts','utf8'),{loader:'ts',format:'cjs'}).code; const ctx={module:{exports:{}},exports:{}}; vm.runInNewContext(code,ctx); console.log(JSON.stringify(ctx.module.exports.starterProject()));"
        response = subprocess.run(["node", "-e", js], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30, check=True)
        project = json.loads(response.stdout)
        destination = ROOT / ".qa/backend-native"
        manifest = render_snapshot(project, destination)
        decoded = subprocess.run([ffmpeg_executable(), "-v", "error", "-i", str(destination / "film.mp4"), "-f", "null", "-"], capture_output=True, timeout=90)
        subprocess.run([ffmpeg_executable(), "-y", "-v", "error", "-ss", "1", "-i", str(destination / "film.mp4"), "-frames:v", "1", str(destination / "frame.png")], check=True, capture_output=True, timeout=30)
        evidence["nativeDemo"] = {"path": ".qa/backend-native", "decodeExitCode": decoded.returncode, "manifest": manifest, "mp4Bytes": (destination / "film.mp4").stat().st_size}
        print("Native five-scene demonstration encoded and decoded:", destination)
    elif (ROOT / ".qa/backend-native/manifest.json").is_file():
        destination = ROOT / ".qa/backend-native"
        manifest = json.loads((destination / "manifest.json").read_text("utf-8"))
        if (destination / "film.mp4").is_file() and hashlib.sha256((destination / "film.mp4").read_bytes()).hexdigest() == manifest["files"]["film.mp4"]:
            evidence["nativeDemo"] = {"path": ".qa/backend-native", "reusedExistingArtifact": True, "hashRechecked": True, "manifest": manifest, "mp4Bytes": (destination / "film.mp4").stat().st_size}
    destination = ROOT / "docs/evidence/backend-tests.json"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(evidence, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Evidence:", destination)
    return tests.returncode


if __name__ == "__main__":
    raise SystemExit(main())
