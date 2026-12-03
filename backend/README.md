# ClipPilot local API

The public static studio uses an explicitly labelled local demonstration engine and browser MP4 export. This optional local service enables a real OpenAI-compatible model and a native FFmpeg fallback. It does not run on a static website host.

## Run

From the repository root, with Python 3.11 or newer:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python backend/run.py
```

For a single-process local studio, first run `npm install` and `npm run build` at the repository root, then start `python backend/run.py` and open `http://127.0.0.1:8787`. Alternatively, run the frontend development server in another terminal; Vite proxies `/api` to `http://127.0.0.1:8787`. API reference: `http://127.0.0.1:8787/api/docs`.

Copy the root `.env.example` to `.env` and configure it before starting the server, or use environment variables directly. Existing process environment variables take precedence over `.env`; no values are logged.

- `CLIPPILOT_API_KEY`: provider key; never paste it into source, project JSON, screenshots or the browser.
- `CLIPPILOT_HOST`: loopback only, default `127.0.0.1`.
- `CLIPPILOT_PORT`: local port, default `8787`.
- `CLIPPILOT_BASE_URL`: OpenAI-compatible API base, default `https://api.openai.com/v1`.
- `CLIPPILOT_MODEL`: provider model ID, default `gpt-4.1-mini`.
- `CLIPPILOT_FONT`: optional CJK TTF/TTC/OTF font. Windows Microsoft JhengHei and common Noto/PingFang locations are detected.
- `CLIPPILOT_LATIN_FONT`: optional Vietnamese-capable Latin font. Arial, Segoe UI, Noto Sans or DejaVu Sans locations are detected; mixed Chinese/Vietnamese lines use both fonts.
- `CLIPPILOT_FFMPEG`: optional FFmpeg executable. System FFmpeg or the `imageio-ffmpeg` bundled executable is detected.
- `CLIPPILOT_CORS_ORIGINS`: comma-separated frontend origins when a development proxy is not used. No wildcard is enabled.
- `CLIPPILOT_RENDER_DIR`: optional local render directory, default the OS temp directory under `clippilot-studio-renders`.
- `CLIPPILOT_CHARACTER_ASSET`: optional trusted `/assets/...` path for character compositing in native renders.

On Linux, install a Chinese font and a Latin font, e.g. the distribution's Noto CJK and DejaVu Sans packages, or set `CLIPPILOT_FONT` and `CLIPPILOT_LATIN_FONT`.

## Behavior and limits

`GET /api/health` reports whether a model key and native rendering prerequisites are configured. A missing key produces HTTP 503 for live AI routes, not synthetic text labelled as live AI.

`POST /api/direct` runs at most three model calls: generate all three strategies, critique all three, and revise all three only if needed. Approved facts/Wiki pages are retrieved using deterministic lexical matching; this is not vector search. Returned scene and source identities, durations, price patterns and promotion terms are checked. Full semantic support and subjective quality still need user review.

`POST /api/chat` returns a response and optional selected-scene suggestion. Scene and asset identities are protected. The browser must obtain the user's action before applying a suggestion.

`POST /api/render` captures an immutable snapshot and queues one H.264 MP4 at a time. It creates `film.mp4`, `subtitles.srt`, `project.json` and `manifest.json`. The manifest contains the snapshot SHA256, each output file's SHA256, original source-image SHA256 values and a source-linked scene timeline. Each scene is rounded to the nearest frame at 24 fps, matching browser export. Both the video and SRT use those same frame boundaries; the difference from each requested scene duration is at most half a frame. The native render has no audio track.

Only trusted bundled `/assets/demo/` images and PNG/JPEG/WebP data URLs are accepted. Arbitrary network fetches, filesystem paths, traversal paths and SVG data URLs are rejected. Maximum request body is 30 MB; each decoded source image is at most 10 MB/30 megapixels; projects have at most 20 scenes (1–20 seconds each) and 120 seconds in total. Maximum three active render jobs. This is a local single-user development service, not a multi-user production deployment.

Render outputs remain in the local temporary directory for recovery; completed job metadata is retired after 24 hours on the next render request. Restarting the server clears its in-memory job index. Copy downloaded outputs to permanent storage.

## Tests

```powershell
python -m pytest tests/test_backend.py
```

The test suite covers input validation, retrieval, blocked ungrounded claims, bounded AI orchestration using a fake provider, protected scene edits, immutable render outputs and rejected unsafe asset paths. A real-provider test requires a locally configured key and is reported separately from these tests.

