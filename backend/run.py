"""Run with `python backend/run.py`; task-local dependencies are optional."""
from pathlib import Path
import os
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
if (HERE / ".vendor").is_dir():
    sys.path.insert(0, str(HERE / ".vendor"))

if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv(HERE.parent / ".env", override=False)
    import uvicorn
    host = os.environ.get("CLIPPILOT_HOST", "127.0.0.1")
    if host not in ("127.0.0.1", "localhost", "::1"):
        raise SystemExit("ClipPilot local service must bind to loopback. Set CLIPPILOT_HOST to127.0.0.1.")
    try:
        port = int(os.environ.get("CLIPPILOT_PORT", "8787"))
        if not 1024 <= port <= 65535:
            raise ValueError
    except ValueError:
        raise SystemExit("CLIPPILOT_PORT must be a number between1024 and65535.") from None
    uvicorn.run("backend.app:app", host=host, port=port, log_level="warning")
