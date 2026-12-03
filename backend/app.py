"""Optional local API. Bind to loopback; no secrets are returned to the browser."""
from __future__ import annotations

import os
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import ai
from .domain import ProjectError, snapshot_hash, validate_project
from .rendering import render_ready, render_snapshot

app = FastAPI(title="ClipPilot Studio local API", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json")
default_origins = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173,http://127.0.0.1:8787,http://localhost:8787"
app.add_middleware(CORSMiddleware, allow_origins=[value.strip() for value in os.environ.get("CLIPPILOT_CORS_ORIGINS", default_origins).split(",") if value.strip()], allow_methods=["GET", "POST"], allow_headers=["Content-Type"], allow_credentials=False)

MAX_BODY = 30000000
POOL = ThreadPoolExecutor(max_workers=1, thread_name_prefix="clippilot-render")
JOBS: dict[str, dict[str, Any]] = {}
LOCK = threading.RLock()
JOB_ROOT = Path(os.environ.get("CLIPPILOT_RENDER_DIR", str(Path(tempfile.gettempdir()) / "clippilot-studio-renders"))).resolve()
FILES = {"film.mp4": "video/mp4", "subtitles.srt": "application/x-subrip", "project.json": "application/json", "manifest.json": "application/json"}


class ProjectRequest(BaseModel):
    project: dict[str, Any]


class ChatRequest(ProjectRequest):
    message: str = Field(min_length=1, max_length=3000)
    sceneId: str | None = Field(default=None, max_length=100)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=8)
    uiLanguage: Literal['zh-TW', 'en'] = 'zh-TW'


@app.middleware("http")
async def cap_request_size(request: Request, call_next):
    if request.method == "POST":
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > MAX_BODY:
                    return JSONResponse({"detail": "Project request exceeds 30 MB"}, status_code=413)
            except ValueError:
                return JSONResponse({"detail": "Invalid content length"}, status_code=400)
        data = await request.body()
        if len(data) > MAX_BODY:
            return JSONResponse({"detail": "Project request exceeds 30 MB"}, status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(ProjectError)
async def project_error(_request: Request, exc: ProjectError):
    return JSONResponse({"detail": str(exc)}, status_code=400)


@app.exception_handler(ai.ProviderUnavailable)
async def unavailable(_request: Request, exc: ai.ProviderUnavailable):
    return JSONResponse({"detail": str(exc), "engine": "unconfigured"}, status_code=503)


@app.exception_handler(ai.ProviderFailure)
async def provider_failure(_request: Request, exc: ai.ProviderFailure):
    return JSONResponse({"detail": str(exc), "engine": "live-ai"}, status_code=502)


@app.get("/api/health")
async def health():
    return {"status": "ok", "providerConfigured": ai.provider_configured(), "renderReady": render_ready(), "engine": "live-ai" if ai.provider_configured() else "unconfigured", "version": "1.0.0", "maximumProviderCalls": 3}


@app.post("/api/direct")
async def direct(body: ProjectRequest):
    return await ai.direct(body.project)


@app.post("/api/chat")
async def chat(body: ChatRequest):
    return await ai.chat(body.project, body.message, body.sceneId, body.history, body.uiLanguage)


def _run_job(job_id: str, project: dict[str, Any]) -> None:
    with LOCK:
        job = JOBS[job_id]
        if job.get("cancelled"):
            job["status"] = "cancelled"
            return
        job["status"] = "rendering"
        job["progress"] = 1
    def progress(value: float):
        with LOCK:
            if JOBS[job_id].get("cancelled"):
                raise InterruptedError("Render cancelled by user")
            JOBS[job_id]["progress"] = value
    try:
        result = render_snapshot(project, JOB_ROOT / job_id, progress)
        with LOCK:
            job = JOBS[job_id]
            job.update(status="completed", progress=100, manifest=result, files={name: f"/api/render/{job_id}/{name}" for name in FILES})
    except InterruptedError:
        with LOCK:
            JOBS[job_id].update(status="cancelled", error="Render cancelled; the project remains unchanged.")
    except Exception as exc:
        with LOCK:
            # Only anticipated domain errors may contain user-facing details.
            detail = str(exc) if isinstance(exc, ProjectError) else "Video encoding failed. The project was preserved; check the local FFmpeg installation and try again."
            JOBS[job_id].update(status="failed", error=detail)


@app.post("/api/render", status_code=202)
async def start_render(body: ProjectRequest):
    project = validate_project(body.project, render=True)
    if not render_ready():
        raise HTTPException(status_code=503, detail="Local rendering needs FFmpeg and a CJK font; use browser MP4 export or complete the local installation.")
    with LOCK:
        active = sum(job["status"] in ("queued", "rendering") for job in JOBS.values())
        if active >= 3:
            raise HTTPException(status_code=429, detail="Three renders are already queued; wait for a render to finish.")
        # Drop in-memory metadata for finished jobs after 24 h. Files remain in
        # the documented temp directory so users can recover their exports.
        expired = [key for key, job in JOBS.items() if time.time() - job["created"] > 86400 and job["status"] not in ("queued", "rendering")]
        for key in expired:
            del JOBS[key]
        job_id = uuid.uuid4().hex
        JOBS[job_id] = {"jobId": job_id, "status": "queued", "progress": 0, "snapshotSha256": snapshot_hash(project), "created": time.time(), "files": {}}
    POOL.submit(_run_job, job_id, project)
    return {"jobId": job_id, "status": "queued", "snapshotSha256": snapshot_hash(project)}


def get_job(job_id: str) -> dict[str, Any]:
    if not re_job_id(job_id):
        raise HTTPException(status_code=404, detail="Render not found")
    with LOCK:
        if job_id not in JOBS:
            raise HTTPException(status_code=404, detail="Render not found")
        return dict(JOBS[job_id])


def re_job_id(value: str) -> bool:
    return len(value) == 32 and all(char in "0123456789abcdef" for char in value)


@app.get("/api/render/{job_id}")
async def render_status(job_id: str):
    job = get_job(job_id)
    return {key: value for key, value in job.items() if key not in ("created", "cancelled")}


@app.post("/api/render/{job_id}/cancel")
async def cancel_render(job_id: str):
    job = get_job(job_id)
    with LOCK:
        if job["status"] in ("queued", "rendering"):
            JOBS[job_id]["cancelled"] = True
    return {"jobId": job_id, "status": "cancellation-requested" if job["status"] in ("queued", "rendering") else job["status"]}


@app.get("/api/render/{job_id}/{filename}")
async def download_render(job_id: str, filename: str):
    job = get_job(job_id)
    if job["status"] != "completed" or filename not in FILES:
        raise HTTPException(status_code=404, detail="Completed export file not found")
    path = JOB_ROOT / job_id / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Export file no longer exists in local temporary storage")
    return FileResponse(path, media_type=FILES[filename], filename=filename)


# A built frontend can be served by the same local process. API routes above
# retain priority; no development server is needed after `npm run build`.
DIST = Path(__file__).resolve().parents[1] / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="studio")

