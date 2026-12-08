"""Shared validation and source retrieval. No network or model calls."""
from __future__ import annotations

import hashlib
import json
import math
import re
from copy import deepcopy
from typing import Any
from .captions import caption_character_limit,caption_language_code,is_caption_language,is_caption_map,is_custom_language,scene_subtitle_lines


class ProjectError(ValueError):
    """A submitted project cannot be safely consumed."""


def canonical_bytes(project: dict[str, Any]) -> bytes:
    return json.dumps(project, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")


def snapshot_hash(project: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_bytes(project)).hexdigest()


def approved_sources(project: dict[str, Any]) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for fact in project.get("facts", []):
        if fact.get("approved") is True and str(fact.get("source", "")).strip():
            rows.append({"id": str(fact["id"]), "title": str(fact.get("label", "")), "content": str(fact.get("value", "")), "source": str(fact["source"]), "kind": "fact"})
    for page in project.get("wiki", []):
        if page.get("approved") is True and str(page.get("source", "")).strip():
            rows.append({"id": str(page["id"]), "title": str(page.get("title", "")), "content": str(page.get("content", "")), "source": str(page["source"]), "kind": "wiki"})
    return rows


def tokens(text: str) -> set[str]:
    text = text.lower()
    words = set(re.findall(r"[a-z0-9à-ỹ]+", text))
    for run in re.findall(r"[\u3400-\u9fff]+", text):
        words.update(run)
        words.update(run[i : i + 2] for i in range(len(run) - 1))
    return words


def retrieve(project: dict[str, Any], query: str, limit: int = 8) -> list[dict[str, Any]]:
    """Deterministic lexical retrieval over approved Wiki/facts, not embeddings."""
    q = tokens(query)
    ranked = []
    for index, source in enumerate(approved_sources(project)):
        t = tokens(source["title"] + " " + source["content"])
        score = len(q & t) / max(1, len(q))
        # Facts are tiny and often essential; stable ordering resolves ties.
        if score > 0:
            ranked.append(({**source, "score": round(score, 4)}, index))
    ranked.sort(key=lambda item: (-item[0]["score"], item[1]))
    return [row for row, _ in ranked[:limit]]


def _text(value: Any, name: str, maximum: int = 4000, required: bool = False) -> str:
    if not isinstance(value, str) or len(value) > maximum or (required and not value.strip()):
        raise ProjectError(f"{name} must be a {'nonempty ' if required else ''}string of at most {maximum} characters")
    return value


def validate_project(project: Any, *, render: bool = False) -> dict[str, Any]:
    if not isinstance(project, dict):
        raise ProjectError("project must be an object")
    try:
        frozen = json.loads(canonical_bytes(project))
    except (TypeError, ValueError, OverflowError) as exc:
        raise ProjectError("project must contain finite JSON values") from exc
    if frozen.get("schemaVersion") != 2:
        raise ProjectError("schemaVersion must be 2")
    for name in ("id", "title", "brand", "product"):
        _text(frozen.get(name), name, 160, required=True)
    price = frozen.get("price")
    if isinstance(price, bool) or not isinstance(price, (int, float)) or not math.isfinite(price) or not 0 <= price <= 1000000:
        raise ProjectError("price must be a finite nonnegative number")
    brief = frozen.get("brief")
    if not isinstance(brief, dict) or brief.get("aspect") not in ("9:16", "1:1", "16:9") or not is_caption_language(brief.get("language")):
        raise ProjectError("brief must declare aspect and subtitle language")
    if ('customLanguage' in brief and not is_custom_language(brief['customLanguage'])) or (brief['language']=='custom' and not is_custom_language(brief.get('customLanguage'))):
        raise ProjectError('brief.customLanguage must be a canonical language code')
    for name in ("audience", "goal", "tone"):
        _text(brief.get(name, ""), f"brief.{name}", 2000)
    duration = brief.get("duration")
    if isinstance(duration, bool) or not isinstance(duration, (int, float)) or not math.isfinite(duration) or not 1 <= duration <= 120:
        raise ProjectError("brief.duration must be between 1 and 120 seconds")
    all_ids: set[str] = set()
    for collection, textfields in (("facts", ("label", "value", "source")), ("wiki", ("title", "content", "source"))):
        rows = frozen.get(collection)
        if not isinstance(rows, list) or len(rows) > 80:
            raise ProjectError(f"{collection} must contain at most 80 records")
        for row in rows:
            if not isinstance(row, dict):
                raise ProjectError(f"invalid {collection} record")
            sid = _text(row.get("id"), f"{collection}.id", 100, True)
            if sid in all_ids:
                raise ProjectError("fact and Wiki source IDs must be unique")
            all_ids.add(sid)
            for field in textfields:
                _text(row.get(field, ""), f"{collection}.{field}", 20000 if field == "content" else 4000)
            if not isinstance(row.get("approved"), bool):
                raise ProjectError(f"{collection}.approved must be boolean")
    assets = frozen.get("assets")
    if not isinstance(assets, list) or len(assets) > 24:
        raise ProjectError("assets must contain at most 24 images")
    asset_ids: set[str] = set()
    for asset in assets:
        if not isinstance(asset, dict):
            raise ProjectError("invalid asset")
        aid = _text(asset.get("id"), "asset.id", 100, True)
        if aid in asset_ids:
            raise ProjectError("asset IDs must be unique")
        asset_ids.add(aid)
        _text(asset.get("name", ""), "asset.name", 200)
        _text(asset.get("src"), "asset.src", 15000000, True)
        _text(asset.get("origin", ""), "asset.origin", 1000)
    scenes = frozen.get("scenes")
    if not isinstance(scenes, list) or not 1 <= len(scenes) <= 20:
        raise ProjectError("scenes must contain 1 to 20 scenes")
    ids: set[str] = set()
    total = 0.0
    approved = {row["id"] for row in approved_sources(frozen)}
    for scene in scenes:
        if not isinstance(scene, dict):
            raise ProjectError("invalid scene")
        sid = _text(scene.get("id"), "scene.id", 100, True)
        if sid in ids:
            raise ProjectError("scene IDs must be unique")
        ids.add(sid)
        if scene.get("assetId") not in asset_ids:
            raise ProjectError(f"scene {sid} references an unknown asset")
        for key in ("title", "lineZh", "lineVi"):
            _text(scene.get(key, ""), f"scene.{key}", 500, required=render and key == "title")
        if 'captions' in scene and not is_caption_map(scene['captions']):
            raise ProjectError('scene.captions must contain valid authored language tracks')
        length = scene.get("duration")
        if isinstance(length, bool) or not isinstance(length, (int, float)) or not math.isfinite(length) or not 1 <= length <= 20:
            raise ProjectError("scene.duration must be between 1 and 20 seconds")
        total += length
        if "motion" in scene:
            motion = scene["motion"]
            if not isinstance(motion, dict) or set(motion) != {"preset", "intensity", "fade"}:
                raise ProjectError("scene.motion must contain preset, intensity and fade")
            if motion["preset"] not in ("push-in", "pull-out", "pan-left", "pan-right", "still"):
                raise ProjectError("scene.motion.preset is unsupported")
            intensity = motion["intensity"]
            if isinstance(intensity, bool) or not isinstance(intensity, (int, float)) or not math.isfinite(intensity) or not 0 <= intensity <= 1:
                raise ProjectError("scene.motion.intensity must be a finite number between 0 and 1")
            if not isinstance(motion["fade"], bool):
                raise ProjectError("scene.motion.fade must be boolean")
        refs = scene.get("sourceIds")
        if not isinstance(refs, list) or not all(isinstance(x, str) for x in refs) or len(refs) > 20:
            raise ProjectError("scene.sourceIds must be a list of at most 20 IDs")
        if any(ref not in approved for ref in refs):
            raise ProjectError(f"scene {sid} cites an unapproved or unknown source")
        if render:
            if len(scene.get("lineZh", "")) > 100 or len(scene.get("lineVi", "")) > 180:
                raise ProjectError(f"scene {sid}: subtitles are too long; split this scene")
            if not refs:
                raise ProjectError(f"scene {sid} must cite at least one approved source")
            for caption in scene_subtitle_lines(frozen,scene):
                _text(caption, f"scene {sid} selected {caption_language_code(frozen)} caption", caption_character_limit(caption), True)
    if sum(math.floor(float(scene["duration"]) * 24 + 0.5) / 24 for scene in scenes) > 120:
        raise ProjectError("total scene duration exceeds 120 seconds")
    style = frozen.get("style", {})
    if not isinstance(style, dict) or style.get("theme") not in ("atelier", "noir", "sage") or not isinstance(style.get("characterInVideo"), bool):
        raise ProjectError("invalid style settings")
    if "treatment" in style and style["treatment"] not in ("cinematic", "editorial", "kinetic"):
        raise ProjectError("style.treatment is unsupported")
    from .creator_contract import validate_creator_fields
    validate_creator_fields(frozen, asset_ids)
    if render:
        issues = factual_issues(frozen, scenes)
        if issues:
            raise ProjectError("; ".join(issues))
        if style.get('typography'):
            from .video_typography import unsupported_video_glyphs
            missing=unsupported_video_glyphs(frozen)
            if missing:raise ProjectError('The selected video font does not support: '+' '.join(missing[:12]))
    return frozen


def factual_issues(project: dict[str, Any], scenes: list[dict[str, Any]]) -> list[str]:
    """Conservative numeric/promotion checks, not a claim of semantic entailment."""
    source_map = {row["id"]: row for row in approved_sources(project)}
    issues: list[str] = []
    promotion_patterns = (r"買一送一", r"免費", r"限量", r"限時", r"[1-9](?:\.[0-9])?折", r"free\b", r"buy\s*1\s*get\s*1", r"miễn phí")
    price_pattern = re.compile(r"(?:NT\s*\$|NTD|TWD|新[臺台]幣|售價|價格|只要|每杯)\s*([0-9][0-9,]*(?:\.[0-9]+)?)|([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:元|塊|Đài\s*tệ|đô\s*la\s*Đài\s*Loan)", re.I)
    for scene in scenes:
        text = " ".join([*(str(scene.get(key, "")) for key in ("title", "lineZh", "lineVi")),*scene.get('captions',{}).values()])
        refs = scene.get("sourceIds", [])
        relevant = " ".join(source_map[ref]["content"] for ref in refs if ref in source_map)
        prices = [float((a or b).replace(",", "")) for a, b in price_pattern.findall(text)]
        if any(abs(p - float(project["price"])) > 0.00001 for p in prices):
            issues.append(f"{scene['id']}: price differs from project price")
        if prices and not any(re.search(rf"(?<![0-9]){re.escape(str(int(p) if p.is_integer() else p))}(?![0-9])", relevant.replace(",", "")) for p in prices):
            issues.append(f"{scene['id']}: price has no cited approved source")
        for pattern in promotion_patterns:
            for match in re.finditer(pattern, text, re.I):
                if not re.search(re.escape(match.group()), relevant, re.I):
                    issues.append(f"{scene['id']}: unsupported promotion {match.group()}")
    return list(dict.fromkeys(issues))


def validate_strategies(project: dict[str, Any], value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list) or len(value) != 3:
        raise ProjectError("model must return exactly three strategies")
    result = []
    strategy_ids: set[str] = set()
    for strategy in value:
        if not isinstance(strategy, dict):
            raise ProjectError("invalid strategy")
        sid = _text(strategy.get("id"), "strategy.id", 100, True)
        if sid in strategy_ids:
            raise ProjectError("strategy IDs must be unique")
        strategy_ids.add(sid)
        for field in ("title", "hook", "description", "angle"):
            _text(strategy.get(field), f"strategy.{field}", 2000, True)
        if not isinstance(strategy.get("scenes"), list) or not 5 <= len(strategy["scenes"]) <= 8:
            raise ProjectError("each strategy needs 5 to 8 scenes")
        candidate = deepcopy(project)
        candidate["scenes"] = strategy["scenes"]
        validated = validate_project(candidate)
        issues = factual_issues(project, validated["scenes"])
        if issues:
            raise ProjectError("; ".join(issues))
        result.append({**strategy, "scenes": validated["scenes"]})
    if len({s["angle"].strip().lower() for s in result}) < 3:
        raise ProjectError("the three narrative angles must differ")
    return result


def quantized_timeline(project: dict[str, Any], fps: int = 24) -> list[dict[str, Any]]:
    """Match JavaScript Math.round per scene, including .5-frame boundaries."""
    result, cursor = [], 0
    for scene in project["scenes"]:
        frames = math.floor(float(scene["duration"]) * fps + 0.5)
        result.append({"sceneId": scene["id"], "assetId": scene["assetId"], "sourceIds": scene["sourceIds"], "startFrame": cursor, "endFrame": cursor + frames})
        cursor += frames
    return result


def srt_text(project: dict[str, Any], fps: int = 24) -> str:
    def stamp(ms: int) -> str:
        h, r = divmod(ms, 3600000)
        m, r = divmod(r, 60000)
        s, r = divmod(r, 1000)
        return f"{h:02}:{m:02}:{s:02},{r:03}"
    lines = []
    for i, (scene, segment) in enumerate(zip(project["scenes"], quantized_timeline(project, fps)), 1):
        elapsed = math.floor(segment["startFrame"] / fps * 1000 + 0.5)
        end = math.floor(segment["endFrame"] / fps * 1000 + 0.5)
        captions = scene_subtitle_lines(project,scene)
        lines.extend([str(i), f"{stamp(elapsed)} --> {stamp(end)}", *captions, ""])
    return "\n".join(lines) + "\n"
