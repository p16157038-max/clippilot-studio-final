"""Backend contract, grounding, bounded orchestration, and real encode tests."""
from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import json
import math
import shutil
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
from PIL import Image, ImageChops, ImageOps

from backend import ai
from backend.app import app
from backend.domain import ProjectError, approved_sources, factual_issues, quantized_timeline, retrieve, snapshot_hash, srt_text, validate_project
from backend.rendering import _character_overlays, _font, _font_runs, _scene_image, asset_bytes, character_atlas_frame_index, character_frame_index, ffmpeg_executable, font_path, latin_font_path, motion_frame, render_snapshot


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


@pytest.mark.parametrize("motion", [
    None, [], {}, {"preset": "orbit", "intensity": 0.5, "fade": True},
    {"preset": "push-in", "intensity": float("nan"), "fade": True},
    {"preset": "push-in", "intensity": float("inf"), "fade": True},
    {"preset": "still", "intensity": True, "fade": False},
    {"preset": "still", "intensity": "0.5", "fade": False},
    {"preset": "still", "intensity": -0.1, "fade": False},
    {"preset": "still", "intensity": 1.1, "fade": False},
    {"preset": "still", "intensity": 0.5, "fade": "yes"},
    {"preset": "still", "intensity": 0.5},
    {"preset": "still", "intensity": 0.5, "fade": False, "unknown": 1},
])
def test_invalid_scene_motion_is_rejected(project, motion):
    project["scenes"][0]["motion"] = motion
    with pytest.raises(ProjectError):
        validate_project(project, render=True)


@pytest.mark.parametrize("preset", ["push-in", "pull-out", "pan-left", "pan-right", "still"])
def test_scene_motion_preserves_shape_sources_and_snapshot(project, preset):
    original = deepcopy(project)
    legacy = validate_project(project, render=True)
    assert "motion" not in legacy["scenes"][0]
    project["scenes"][0]["motion"] = {"preset": preset, "intensity": 0.65, "fade": True}
    expected = deepcopy(project)
    validated = validate_project(project, render=True)
    assert validated == expected and project == expected
    assert snapshot_hash(validated) != snapshot_hash(original)
    validated["scenes"][0]["motion"]["intensity"] = 0
    assert project["scenes"][0]["motion"]["intensity"] == 0.65
    del expected["scenes"][0]["motion"]
    assert expected == original


def _motion_test_image():
    image = Image.new("RGB", (300, 200))
    image.putdata([(50 + x // 2, 50 + y // 2, 80 + (x + y) % 80) for y in range(200) for x in range(300)])
    return image


def test_native_motion_crops_cover_frame_and_moves_have_distinct_pixels():
    original, size = _motion_test_image(), (180, 320)
    rendered = {}
    for preset in ("push-in", "pull-out", "pan-left", "pan-right", "still"):
        setting = {"preset": preset, "intensity": 0.8, "fade": False}
        for t in (0, 0.2, 0.5, 0.8, 1):
            rectangle = motion_frame(original.width, original.height, *size, t, setting)
            assert rectangle["x"] <= 0 and rectangle["y"] <= 0
            assert rectangle["x"] + rectangle["width"] >= size[0] - 1e-8
            assert rectangle["y"] + rectangle["height"] >= size[1] - 1e-8
            image, opacity = _scene_image(original, size, t, setting)
            assert opacity == 1 and image.size == size
            assert all(low > 0 for low, high in image.convert("RGB").getextrema())
            rendered[preset, t] = image.convert("RGB")
    assert ImageChops.difference(rendered["push-in", 0], rendered["push-in", 1]).getbbox()
    assert ImageChops.difference(rendered["push-in", 0], rendered["pull-out", 1]).getbbox() is None
    assert ImageChops.difference(rendered["still", 0], rendered["still", 1]).getbbox() is None
    center = (size[0] // 2, size[1] // 2)
    assert rendered["pan-left", 1].getpixel(center)[0] > rendered["pan-left", 0].getpixel(center)[0]
    assert rendered["pan-right", 1].getpixel(center)[0] < rendered["pan-right", 0].getpixel(center)[0]


def test_native_legacy_crop_is_unchanged_and_fade_has_black_endpoints():
    original, size = _motion_test_image(), (180, 320)
    for t in (0, 0.5, 1):
        # Reference the shipped legacy ImageOps.fit behavior for compatibility.
        zoom = 1 + 0.035 * (0.5 - math.cos(t * math.pi) / 2)
        legacy = ImageOps.fit(original, (round(size[0] * zoom), round(size[1] * zoom)), method=Image.Resampling.BICUBIC)
        x, y = (legacy.width - size[0]) // 2, (legacy.height - size[1]) // 2
        legacy = legacy.crop((x, y, x + size[0], y + size[1])).convert("RGBA")
        image, opacity = _scene_image(original, size, t)
        assert image.tobytes() == legacy.tobytes() and opacity == 1
    motion = {"preset": "push-in", "intensity": 0.7, "fade": True}
    assert motion_frame(original.width, original.height, *size, 0, motion)["opacity"] == 0
    assert motion_frame(original.width, original.height, *size, 1, motion)["opacity"] == 0
    assert motion_frame(original.width, original.height, *size, 0.5, motion)["opacity"] == 1
    assert motion_frame(original.width, original.height, *size, 0.06, motion)["opacity"] == pytest.approx(0.5)


def test_real_motion_mp4_keeps_settings_and_encodes_fade_to_black(project, tmp_path):
    # This feature test deliberately fails if the required real renderer is absent.
    executable = ffmpeg_executable()
    assert executable and font_path() and latin_font_path(), "Real motion export requires FFmpeg, CJK and Vietnamese fonts"
    buffer = io.BytesIO()
    _motion_test_image().save(buffer, format="PNG")
    project["assets"][0]["src"] = "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()
    project["scenes"][0]["motion"] = {"preset": "pan-left", "intensity": 0.8, "fade": True}
    original = deepcopy(project)
    size, fps = (180, 320), 12
    manifest = render_snapshot(project, tmp_path, size_override=size, fps=fps)
    assert manifest["video"]["frames"] == 12 and manifest["snapshotSha256"] == snapshot_hash(original)
    assert json.loads((tmp_path / "project.json").read_text("utf-8")) == original and project == original
    result = subprocess.run([executable, "-v", "error", "-i", str(tmp_path / "film.mp4"), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, timeout=30)
    assert result.returncode == 0 and result.stderr == b""
    frame_bytes = size[0] * size[1] * 3
    assert len(result.stdout) == frame_bytes * fps
    frames = [result.stdout[index * frame_bytes:(index + 1) * frame_bytes] for index in range(fps)]
    assert max(frames[0]) <= 5 and max(frames[-1]) <= 5
    assert sum(frames[fps // 2]) / frame_bytes > 15
    assert frames[3] != frames[8]
    assert hashlib.sha256((tmp_path / "film.mp4").read_bytes()).hexdigest() == manifest["files"]["film.mp4"]


def test_pip_sprite_timing_and_exact_cell_crops(tmp_path, monkeypatch):
    from backend import rendering
    for seconds, index in ((0, 0), (1.19, 0), (1.2, 1), (1.6, 2), (1.9, 3), (2.04, 3), (2.05, 4), (2.4, 5), (2.99, 5), (3, 0), (4.7, 2)):
        assert character_frame_index(seconds) == index
    assert 3 <= sum(character_frame_index(frame / 24) == 3 for frame in range(72)) <= 4
    colors = [(255, 20, 20, 255), (20, 255, 20, 255), (20, 20, 255, 255), (255, 255, 20, 255), (255, 20, 255, 255), (20, 255, 255, 255)]
    sheet = Image.new("RGBA", (180, 180))
    for index, color in enumerate(colors):
        sheet.paste(color, (index % 3 * 60, index // 3 * 90, index % 3 * 60 + 60, index // 3 * 90 + 90))
    folder = tmp_path / "public/assets/character"
    folder.mkdir(parents=True)
    sheet.save(folder / "pip-idle-sheet.png")
    monkeypatch.setattr(rendering, "ROOT", tmp_path)
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    layers = _character_overlays((180, 320))
    assert len(layers) == 6
    for layer, color in zip(layers, colors):
        assert layer.size == (180, 320) and layer.getpixel((150, 150)) == color
        assert layer.getpixel((0, 0))[3] == 0


def test_actual_pip_registration_matches_original_sheet_and_stable_foot_anchor(tmp_path, monkeypatch):
    from backend import rendering
    folder = ROOT / "public/assets/character"
    metadata = json.loads((folder / "pip-animation-metadata.json").read_text(encoding="utf-8"))
    idle = next(sheet for sheet in metadata["sheets"] if sheet["file"] == "pip-idle-sheet.png")
    original = folder / idle["file"]
    assert hashlib.sha256(original.read_bytes()).hexdigest() == idle["sha256"]
    with Image.open(original) as sheet:
        assert sheet.size == (idle["width"], idle["height"]) and sheet.mode == "RGBA"
    for frame in idle["frames"]:
        assert frame["footAnchor"]["x"] + frame["translation"]["x"] == pytest.approx(metadata["registration"]["targetFootAnchorX"], abs=0.001)
        assert frame["footAnchor"]["baseline"] + frame["translation"]["y"] == metadata["registration"]["targetBaseline"]
    # Exercise the preserved historical renderer without the newer HW12 default.
    legacy_folder = tmp_path / "public/assets/character"
    legacy_folder.mkdir(parents=True)
    shutil.copy2(original, legacy_folder / original.name)
    shutil.copy2(folder / "pip-animation-metadata.json", legacy_folder / "pip-animation-metadata.json")
    monkeypatch.setattr(rendering, "ROOT", tmp_path)
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    layers = rendering._character_overlays((720, 1280))
    foot_centers = []
    for layer in layers:
        alpha = layer.getchannel("A")
        bounds = alpha.point(lambda value: 255 if value >= 32 else 0).getbbox()
        assert bounds is not None
        x0, y0, x1, y1 = bounds
        region_top = y1 - round((y1 - y0) * 0.15)
        total = weighted = 0
        for y in range(region_top, y1):
            for x in range(x0, x1):
                opacity = alpha.getpixel((x, y))
                if opacity >= 32:
                    total += opacity
                    weighted += x * opacity
        foot_centers.append(weighted / total)
    assert max(foot_centers) - min(foot_centers) < 2, foot_centers


def test_hw12_atlas_timing_and_exact_48_cell_crops(tmp_path, monkeypatch):
    from backend import rendering
    for seconds, index in ((0, 0), (1 / 24, 1), (47 / 24, 47), (2 - 1e-5, 47), (2, 0), (2 + 1 / 24, 1), (-1 / 24, 47), (float("nan"), 0)):
        assert character_atlas_frame_index(seconds) == index
    assert [character_atlas_frame_index(frame / 24) for frame in range(96)] == list(range(48)) * 2
    folder = tmp_path / "public/assets/character"
    folder.mkdir(parents=True)
    atlas = Image.new("RGBA", (1536, 1536))
    colors = [(index * 5, 255 - index * 4, 20 + index * 3, 255) for index in range(48)]
    for index, color in enumerate(colors):
        x, y = index % 8 * 192, index // 8 * 256
        atlas.paste(color, (x, y, x + 192, y + 256))
    atlas.save(folder / "xiaoying-motion-atlas.png")
    # The atlas must win over both newer static and historical sprite assets.
    Image.new("RGBA", (60, 90), "blue").save(folder / "xiaoying-director.png")
    Image.new("RGBA", (180, 180), "red").save(folder / "pip-idle-sheet.png")
    monkeypatch.setattr(rendering, "ROOT", tmp_path)
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    layers = _character_overlays((180, 320))
    assert len(layers) == 48
    for layer, color in zip(layers, colors):
        assert layer.size == (180, 320) and layer.getpixel((150, 150)) == color
        assert layer.getpixel((0, 0))[3] == 0


@pytest.mark.parametrize("dimensions", [(1535, 1536), (1536, 768)])
def test_hw12_malformed_atlas_grid_is_blocked_instead_of_silently_falling_back(tmp_path, monkeypatch, dimensions):
    from backend import rendering
    folder = tmp_path / "public/assets/character"
    folder.mkdir(parents=True)
    Image.new("RGBA", dimensions, "red").save(folder / "xiaoying-motion-atlas.png")
    Image.new("RGBA", (60, 90), "blue").save(folder / "xiaoying-director.png")
    monkeypatch.setattr(rendering, "ROOT", tmp_path)
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    with pytest.raises(ProjectError, match="exact 8 by 6 grid"):
        _character_overlays((180, 320))


def test_hw12_static_identity_precedes_historical_sprite_without_atlas(tmp_path, monkeypatch):
    from backend import rendering
    folder = tmp_path / "public/assets/character"
    folder.mkdir(parents=True)
    Image.new("RGBA", (80, 80), "blue").save(folder / "xiaoying-director.png")
    Image.new("RGBA", (180, 180), "red").save(folder / "pip-idle-sheet.png")
    monkeypatch.setattr(rendering, "ROOT", tmp_path)
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    layers = _character_overlays((180, 320))
    assert len(layers) == 1 and layers[0].getpixel((150, 150)) == (0, 0, 255, 255)


def test_real_mp4_animates_hw12_mascot_atlas_with_a_stationary_product(project, tmp_path, monkeypatch):
    monkeypatch.delenv("CLIPPILOT_CHARACTER_ASSET", raising=False)
    atlas_path = ROOT / "public/assets/character/xiaoying-motion-atlas.png"
    assert atlas_path.is_file(), "Actual Character Studio atlas must exist for final native verification"
    with Image.open(atlas_path) as atlas:
        assert atlas.size == (1536, 1536)
        assert atlas.convert("RGBA").getchannel("A").getextrema() == (0, 255), "The generated mascot atlas must retain genuine transparency"
    assert len(_character_overlays((180, 320))) == 48
    project["style"]["characterInVideo"] = True
    project["scenes"][0]["duration"] = 3
    project["scenes"][0]["motion"] = {"preset": "still", "intensity": 0, "fade": False}
    executable, size, fps = ffmpeg_executable(), (180, 320), 24
    assert executable and font_path() and latin_font_path(), "Real HW12 atlas export requires FFmpeg and bilingual fonts"
    manifest = render_snapshot(project, tmp_path, size_override=size, fps=fps)
    assert manifest["video"]["frames"] == 72
    decoded = subprocess.run([executable, "-v", "error", "-i", str(tmp_path / "film.mp4"), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, timeout=30)
    frame_bytes = size[0] * size[1] * 3
    assert decoded.returncode == 0 and len(decoded.stdout) == frame_bytes * 72
    neutral = Image.frombytes("RGB", size, decoded.stdout[:frame_bytes])
    differences = []
    for index in (8, 16, 24, 32, 40):
        animated = Image.frombytes("RGB", size, decoded.stdout[index * frame_bytes:(index + 1) * frame_bytes])
        differences.append(sum(ImageChops.difference(neutral.crop((110, 120, 180, 220)), animated.crop((110, 120, 180, 220))).tobytes()))
    assert max(differences) > 1000, differences
    assert json.loads((tmp_path / "project.json").read_text("utf-8"))["style"]["characterInVideo"] is True
    assert hashlib.sha256((tmp_path / "film.mp4").read_bytes()).hexdigest() == manifest["files"]["film.mp4"]


@pytest.mark.parametrize("treatment", ["cinematic", "editorial", "kinetic"])
def test_visual_treatment_round_trips_without_rewriting_authored_scenes(project, treatment):
    original_scenes = deepcopy(project["scenes"])
    project["style"]["treatment"] = treatment
    validated = validate_project(project, render=True)
    assert validated["style"]["treatment"] == treatment
    assert validated["scenes"] == original_scenes
    assert validated is not project


@pytest.mark.parametrize("treatment", [None, "", "unknown", 1, True, [], {}])
def test_invalid_visual_treatment_is_rejected(project, treatment):
    project["style"]["treatment"] = treatment
    with pytest.raises(ProjectError, match="style.treatment"):
        validate_project(project)


def test_legacy_visual_treatment_remains_absent(project):
    validated = validate_project(project)
    assert "treatment" not in validated["style"]


def test_browser_native_treatment_geometry_uses_identical_shared_boxes():
    from backend.treatments import treatment_plan
    fixtures = json.loads((ROOT / "docs/evidence/treatment-geometry-fixtures.json").read_text("utf-8"))
    assert len(fixtures) == 54
    for row in fixtures:
        actual = treatment_plan(row["project"], row["scene"], row["width"], row["height"], row["progress"])
        for key in ("image", "caption", "secondary", "brand", "character"):
            assert actual[key] == pytest.approx(row["plan"][key], abs=1e-7)
        for key in ("reveal", "progress", "captionSize", "secondarySize", "brandSize"):
            assert actual[key] == pytest.approx(row["plan"][key], abs=1e-7)


@pytest.mark.parametrize("treatment", ["cinematic", "editorial", "kinetic"])
def test_real_new_treatment_mp4_preserves_snapshot_and_decodes(project, treatment, tmp_path):
    from backend.treatments import draw_treatment
    project["style"].update({"treatment": treatment, "characterInVideo": True})
    project["scenes"][0]["duration"] = 1
    size = (180, 320)
    output = tmp_path / treatment
    manifest = render_snapshot(project, output, size_override=size)
    assert manifest["video"]["frames"] == 24
    assert json.loads((output / "project.json").read_text("utf-8")) == project
    assert hashlib.sha256((output / "film.mp4").read_bytes()).hexdigest() == manifest["files"]["film.mp4"]
    decoded = subprocess.run([ffmpeg_executable(), "-v", "error", "-i", str(output / "film.mp4"), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, timeout=30)
    assert decoded.returncode == 0 and len(decoded.stdout) == 180 * 320 * 3 * 24
    original = Image.new("RGB", (200, 300), "red")
    frame, opacity = draw_treatment(project, project["scenes"][0], original, size, .4)
    assert frame.size == size and opacity == 1


def test_same_input_new_treatments_have_distinct_pixels(project):
    from backend.treatments import draw_treatment
    original = Image.new("RGB", (200, 300), "#e24a2d")
    frames = []
    for treatment in ("cinematic", "editorial", "kinetic"):
        project["style"]["treatment"] = treatment
        frame, _ = draw_treatment(project, project["scenes"][0], original, (180, 320), .5)
        frames.append(frame.convert("RGB"))
    for i, j in ((0, 1), (0, 2), (1, 2)):
        difference = ImageChops.difference(frames[i], frames[j])
        assert sum(value > 15 for value in difference.tobytes()) > 180 * 320


def test_live_direction_context_uses_uploaded_photos_and_rejects_demo_reappearance(project, monkeypatch):
    monkeypatch.setenv("CLIPPILOT_API_KEY", "fake-test-key")
    project["assets"].append({"id": "DEMO", "name": "Bundled sample", "src": "/assets/demo/01-product.png", "origin": "demo"})
    before = deepcopy(project)
    messages_seen = []
    async def fake(messages):
        messages_seen.append(messages)
        if len(messages_seen) == 2:
            return {"issues": []}, {}
        strategies = make_strategies(project)
        for strategy in strategies:
            for scene in strategy["scenes"]:
                scene["assetId"] = "DEMO"
        return {"strategies": strategies}, {}
    monkeypatch.setattr(ai, "complete", fake)
    with pytest.raises(ai.ProviderFailure, match="candidate photos"):
        asyncio.run(ai.direct(project))
    assert len(messages_seen) == 3
    data = json.loads(messages_seen[0][1]["content"].split("Data follows:\n", 1)[1])
    assert [row["id"] for row in data["assets"]] == ["A01"]
    assert project == before


@pytest.mark.parametrize('field,value', [('soundtrack','song'),('role','auto'),('creator',None),('design',{'layout':'fake'})])
def test_invalid_creator_optional_contract_is_rejected(project,field,value):
    if field=='soundtrack':project['style'][field]=value
    elif field=='role':project['assets'][0][field]=value
    elif field=='creator':project[field]=value
    else:project['scenes'][0][field]=value
    with pytest.raises(ProjectError):validate_project(project)


@pytest.mark.parametrize('mode',['ambient','pulse'])
def test_real_creator_mp4_contains_audible_selected_aac_not_just_ui_preview(project,tmp_path,mode):
    project['style']['soundtrack']=mode
    project['scenes'][0]['duration']=2
    project['scenes'][0]['design']={'layout':'poster','animation':'typewriter','transition':'wipe','role':'hook'}
    manifest=render_snapshot(project,tmp_path,size_override=(180,320))
    assert manifest['video']['audio']=='aac' and manifest['soundtrack']['mode']==mode
    assert json.loads((tmp_path/'project.json').read_text('utf-8'))['style']['soundtrack']==mode
    decoded=subprocess.run([ffmpeg_executable(),'-v','error','-i',str(tmp_path/'film.mp4'),'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True,timeout=30)
    assert decoded.returncode==0 and abs(len(decoded.stdout)//4-2*48000)<=2048
    import array
    samples=array.array('f');samples.frombytes(decoded.stdout)
    rms=math.sqrt(sum(x*x for x in samples)/len(samples))
    assert .01<rms<.4 and max(abs(x) for x in samples)<1
    assert hashlib.sha256((tmp_path/'film.mp4').read_bytes()).hexdigest()==manifest['files']['film.mp4']


def test_secondary_photo_and_creator_metadata_survive_native_snapshot(project):
    project['creator']={'formatId':'compare','hookId':'h1','objective':'consideration','platform':'feed'}
    project['assets'][0]['role']='hero'
    project['scenes'][0]['design']={'layout':'split','animation':'pop','transition':'cut','role':'proof','secondaryAssetId':'A01'}
    assert validate_project(project,render=True)==project
