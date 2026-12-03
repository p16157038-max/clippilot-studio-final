"""Backend contract, grounding, bounded orchestration, and real encode tests."""
from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import json
import subprocess
import sys
import time
from copy import deepcopy
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
if (ROOT / "backend/.vendor").is_dir():
    sys.path.insert(0, str(ROOT / "backend/.vendor"))

from fastapi.testclient import TestClient
from PIL import Image

from backend import ai
from backend.app import app
from backend.domain import ProjectError, approved_sources, factual_issues, quantized_timeline, retrieve, snapshot_hash, srt_text, validate_project
from backend.rendering import _font, _font_runs, asset_bytes, ffmpeg_executable, font_path, latin_font_path, render_snapshot


@pytest.fixture
def project():
    image = Image.new("RGB", (240, 320), "#4C7567")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return {
        "schemaVersion": 2, "id": "test-project", "title": "測試專案", "brand": "晴青飲所", "product": "青檸氣泡飲", "price": 60,
        "brief": {"audience": "年輕上班族", "goal": "介紹商品", "tone": "清爽", "language": "both", "duration": 5, "aspect": "9:16"},
        "facts": [{"id": "F01", "label": "商品", "value": "晴青飲所的青檸氣泡飲", "source": "店家確認", "approved": True}, {"id": "F02", "label": "價格", "value": "每杯 NT$60", "source": "店家菜單", "approved": True}],
        "wiki": [{"id": "W01", "title": "風格", "content": "清爽自然，避免誇大功效。", "source": "品牌指引", "approved": True}, {"id": "W02", "title": "未核實", "content": "買一送一", "source": "網路留言", "approved": False}],
        "assets": [{"id": "A01", "name": "商品照片", "src": "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode(), "origin": "test fixture"}],
        "scenes": [{"id": "S01", "assetId": "A01", "title": "一杯清爽", "lineZh": "青檸氣泡飲，每杯60元。", "lineVi": "Đồ uống chanh có ga, 60 Đài tệ mỗi ly.", "duration": 1, "sourceIds": ["F01", "F02"]}],
        "activeStrategyId": "intro", "style": {"theme": "atelier", "characterInVideo": False},
    }


def make_strategies(project):
    output = []
    for n, angle in enumerate(("商品介紹", "感官細節", "價格選擇")):
        scenes = [{**deepcopy(project["scenes"][0]), "id": f"S{i + 1:02}", "duration": 1} for i in range(5)]
        output.append({"id": f"strategy-{n}", "title": angle, "hook": f"開場{n}", "description": f"不同敘事方式{n}", "angle": angle, "scenes": scenes})
    return output


def test_validation_clones_snapshot_and_source_retrieval(project):
    clone = validate_project(project, render=True)
    project["scenes"][0]["title"] = "changed after validation"
    assert clone["scenes"][0]["title"] == "一杯清爽"
    assert {row["id"] for row in approved_sources(project)} == {"F01", "F02", "W01"}
    assert retrieve(project, "價格60", 1)[0]["id"] == "F02"
    assert all(row["id"] != "W02" for row in retrieve(project, "買一送一"))
    assert retrieve(project, "astronomy quantum telescope") == []


@pytest.mark.parametrize("mutation", ["duplicate-scene", "unknown-asset", "unapproved-source", "nan-duration", "duplicate-source", "too-long"])
def test_invalid_snapshots_are_rejected(project, mutation):
    if mutation == "duplicate-scene":
        project["scenes"].append(deepcopy(project["scenes"][0]))
    elif mutation == "unknown-asset":
        project["scenes"][0]["assetId"] = "missing"
    elif mutation == "unapproved-source":
        project["scenes"][0]["sourceIds"] = ["W02"]
    elif mutation == "nan-duration":
        project["scenes"][0]["duration"] = float("nan")
    elif mutation == "duplicate-source":
        project["wiki"][0]["id"] = "F01"
    else:
        project["scenes"][0]["lineZh"] = "字" * 101
    with pytest.raises(ProjectError):
        validate_project(project, render=True)


def test_grounding_blocks_changed_price_and_unapproved_promotion(project):
    project["scenes"][0]["lineZh"] = "只要50元，買一送一！"
    issues = factual_issues(project, project["scenes"])
    assert any("price differs" in issue for issue in issues)
    assert any("unsupported promotion" in issue for issue in issues)
    with pytest.raises(ProjectError):
        validate_project(project, render=True)


def test_price_requires_a_cited_approved_source(project):
    project["scenes"][0]["sourceIds"] = ["F01"]
    assert any("no cited approved source" in issue for issue in factual_issues(project, project["scenes"]))


def test_vietnamese_price_and_comma_amounts_are_checked(project):
    project["scenes"][0]["lineVi"] = "Chỉ 50 Đài tệ mỗi ly."
    assert any("price differs" in issue for issue in factual_issues(project, project["scenes"]))
    project["price"] = 1900
    project["facts"][1]["value"] = "NT$1,900"
    project["scenes"][0]["lineZh"] = "商品售價 NT$1,900。"
    project["scenes"][0]["lineVi"] = "Giá NT$1,900."
    assert factual_issues(project, project["scenes"]) == []


def test_srt_uses_variable_cumulative_durations(project):
    project["scenes"][0]["duration"] = 1.25
    project["scenes"].append({**deepcopy(project["scenes"][0]), "id": "S02", "duration": 2.5})
    result = srt_text(project)
    assert "00:00:00,000 --> 00:00:01,250" in result
    assert "00:00:01,250 --> 00:00:03,750" in result
    assert "Đồ uống chanh" in result


def test_frame_quantization_matches_browser_including_half_frames(project):
    project["scenes"][0]["duration"] = 4.13
    project["scenes"].append({**deepcopy(project["scenes"][0]), "id": "S02", "duration": 5.87})
    timeline = quantized_timeline(project)
    assert timeline[0]["endFrame"] == 99
    assert timeline[1]["endFrame"] == 240
    assert "00:00:00,000 --> 00:00:04,125" in srt_text(project)
    assert "00:00:04,125 --> 00:00:10,000" in srt_text(project)
    project["scenes"] = [{**project["scenes"][0], "duration": 1.1875}]
    assert quantized_timeline(project)[0]["endFrame"] == 29


@pytest.mark.parametrize("src", ["/assets/demo/../../../.env", "/assets/demo/%2e%2e/%2e%2e/.env", "https://example.org/x.png", "C:/Windows/secrets.png", "data:image/svg+xml;base64,PHN2Zy8+", "file:///x.png"])
def test_unsafe_asset_inputs_rejected(src):
    with pytest.raises(ProjectError):
        asset_bytes(src)


def test_missing_key_is_explicit_and_health_does_not_leak_it(project, monkeypatch):
    monkeypatch.delenv("CLIPPILOT_API_KEY", raising=False)
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200 and health.json()["providerConfigured"] is False
        response = client.post("/api/direct", json={"project": project})
        assert response.status_code == 503
        assert response.json()["engine"] == "unconfigured"
        monkeypatch.setenv("CLIPPILOT_API_KEY", "secret-do-not-return")
        assert "secret-do-not-return" not in client.get("/api/health").text


def test_direct_uses_two_calls_without_unnecessary_revision(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    calls = []
    async def fake(messages):
        calls.append(messages)
        return ({"strategies": make_strategies(project)} if len(calls) == 1 else {"issues": []}, {"prompt_tokens": 10, "completion_tokens": 20, "total_tokens": 30})
    monkeypatch.setattr(ai, "complete", fake)
    result = asyncio.run(ai.direct(project))
    assert len(calls) == 2 and result["usage"]["calls"] == 2
    assert result["usage"]["total_tokens"] == 60
    assert result["review"]["revised"] is False
    assert result["engine"] == "live-ai"
    assert "approved_retrieved_sources" in calls[0][1]["content"]


def test_direct_repairs_once_and_stops_at_three_calls(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    calls = []
    async def fake(messages):
        calls.append(messages)
        return ({"issues": ["Use a more distinct opening"]} if len(calls) == 2 else {"strategies": make_strategies(project)}, {})
    monkeypatch.setattr(ai, "complete", fake)
    result = asyncio.run(ai.direct(project))
    assert len(calls) == 3 and result["usage"]["maximumCalls"] == 3
    assert result["review"]["revised"] is True


def test_failed_third_draft_is_not_silently_applied(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    calls = []
    async def fake(messages):
        calls.append(messages)
        return ({"issues": ["bad draft"]} if len(calls) == 2 else {"strategies": []}, {})
    monkeypatch.setattr(ai, "complete", fake)
    before = snapshot_hash(project)
    with pytest.raises(ai.ProviderFailure):
        asyncio.run(ai.direct(project))
    assert len(calls) == 3 and snapshot_hash(project) == before


def test_chat_cannot_mutate_scene_identity(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    async def fake(_messages):
        return {"reply": "修改建議", "citations": ["F01"], "scene": {**project["scenes"][0], "id": "other"}}, {}
    monkeypatch.setattr(ai, "complete", fake)
    with pytest.raises(ai.ProviderFailure, match="protected scene"):
        asyncio.run(ai.chat(project, "改寫這個鏡頭", "S01"))


def test_chat_returns_suggestion_without_modifying_project(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    async def fake(_messages):
        return {"reply": "建議縮短標題", "citations": ["F01"], "scene": {**project["scenes"][0], "title": "清爽此刻"}}, {}
    monkeypatch.setattr(ai, "complete", fake)
    before = snapshot_hash(project)
    result = asyncio.run(ai.chat(project, "改寫標題", "S01"))
    assert result["scene"]["title"] == "清爽此刻" and snapshot_hash(project) == before


def test_chat_no_hit_does_not_call_provider_or_invent_sources(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    async def forbidden(_messages):
        raise AssertionError("A no-hit source search must not call the model")
    monkeypatch.setattr(ai, "complete", forbidden)
    result = asyncio.run(ai.chat(project, "astronomy quantum telescope"))
    assert result["noRelevantSource"] is True and result["usage"]["calls"] == 0
    assert result["citations"] == [] and result["engine"] == "source-check"


def test_english_chat_uses_explicit_language_without_changing_subtitles(project, monkeypatch):
    before = deepcopy(project)
    monkeypatch.setattr(ai, 'provider_configured', lambda: True)
    captured = []
    async def fake_complete(messages):
        captured.extend(messages)
        return {'reply': 'Use soft side light for this product.', 'citations': ['F01']}, {}
    monkeypatch.setattr(ai, 'complete', fake_complete)
    result = asyncio.run(ai.chat(project, '青檸氣泡飲', 'S01', ui_language='en'))
    assert result['reply'].startswith('Use soft side light')
    assert any('director in English' in row['content'] for row in captured)
    assert any('authored Chinese and Vietnamese' in row['content'] for row in captured)
    assert project == before


def test_english_no_hit_and_invalid_interface_locale(project, monkeypatch):
    monkeypatch.setattr(ai, 'provider_configured', lambda: True)
    async def never_call(_messages):
        raise AssertionError('No relevant source must not call the provider')
    monkeypatch.setattr(ai, 'complete', never_call)
    result = asyncio.run(ai.chat(project, 'astronomy quantum telescope', ui_language='en'))
    assert result['reply'].startswith('No relevant approved')
    assert result['usage']['calls'] == 0
    with pytest.raises(ProjectError, match='Unsupported interface language'):
        asyncio.run(ai.chat(project, 'hello', ui_language='malicious instruction'))
    response = TestClient(app).post('/api/chat', json={'project': project, 'message': 'hello', 'uiLanguage': 'unsupported'})
    assert response.status_code == 422


def test_chat_uses_bounded_multiturn_history(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    received = []
    async def fake(messages):
        received.extend(messages)
        return {"reply": "已參考前文，保留商品與價格。", "citations": ["F01"]}, {}
    monkeypatch.setattr(ai, "complete", fake)
    history = [{"role": "user", "content": "請維持清爽風格"}, {"role": "assistant", "content": "好的，保留短句。"}]
    result = asyncio.run(ai.chat(project, "青檸氣泡飲", history=history))
    assert result["usage"]["calls"] == 1
    assert received[1:3] == history
    with pytest.raises(ProjectError, match="history"):
        asyncio.run(ai.chat(project, "青檸氣泡飲", history=history * 5))


def test_real_mp4_matches_immutable_snapshot_and_source_hashes(project, tmp_path):
    if not ffmpeg_executable() or not font_path() or not latin_font_path():
        pytest.skip("FFmpeg and a CJK font are required for the native integration test")
    original = deepcopy(project)
    updates = []
    manifest = render_snapshot(project, tmp_path, updates.append, size_override=(180, 320), fps=8)
    assert manifest["snapshotSha256"] == snapshot_hash(original)
    assert manifest["video"]["frames"] == 8 and manifest["video"]["duration"] == 1
    assert manifest["timeline"][0]["sourceIds"] == ["F01", "F02"]
    assert updates[-1] == 100
    for name in ("film.mp4", "subtitles.srt", "project.json"):
        assert hashlib.sha256((tmp_path / name).read_bytes()).hexdigest() == manifest["files"][name]
    assert json.loads((tmp_path / "project.json").read_text("utf-8")) == original
    assert len(manifest["assetSha256"]["A01"]) == 64
    decoded = subprocess.run([ffmpeg_executable(), "-v", "error", "-i", str(tmp_path / "film.mp4"), "-f", "null", "-"], capture_output=True, timeout=30)
    assert decoded.returncode == 0 and decoded.stderr == b""


def test_bilingual_renderer_uses_vietnamese_font_and_cjk_font():
    if not font_path() or not latin_font_path():
        pytest.skip("CJK and Vietnamese-capable fonts required")
    runs = list(_font_runs("Dành một khoảnh khắc 青檸", _font(24)))
    assert any("khoảnh" in text and Path(font.path).resolve() == latin_font_path().resolve() for text, font in runs)
    assert any("青檸" in text and Path(font.path).resolve() == font_path().resolve() for text, font in runs)


def test_api_invalid_project_and_file_paths_are_rejected(project):
    with TestClient(app) as client:
        invalid = deepcopy(project)
        invalid["scenes"][0]["assetId"] = "missing"
        assert client.post("/api/render", json={"project": invalid}).status_code == 400
        assert client.get("/api/render/not-a-job/film.mp4").status_code == 404
        assert client.get("/api/render/" + "a" * 32 + "/.env").status_code == 404
