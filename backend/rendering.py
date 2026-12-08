"""Portable Pillow → FFmpeg MP4 rendering from one immutable project snapshot."""
from __future__ import annotations

import base64
import hashlib
import io
import json
import math
import os
import re
import shutil
import subprocess
from functools import lru_cache
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any, Callable
from urllib.parse import unquote

from PIL import Image, ImageDraw, ImageFont, ImageOps

from .domain import ProjectError, canonical_bytes, quantized_timeline, snapshot_hash, srt_text, validate_project
from .treatments import draw_treatment, treatment_plan
from .creator_frames import draw_creator_frame, creator_frame_plan
from .captions import scene_caption,scene_subtitle_lines

ROOT = Path(__file__).resolve().parents[1]
Image.MAX_IMAGE_PIXELS = 30000000


def ffmpeg_executable() -> str | None:
    custom = os.environ.get("CLIPPILOT_FFMPEG")
    if custom:
        return custom if Path(custom).is_file() else None
    system = shutil.which("ffmpeg")
    if system:
        return system
    try:
        import imageio_ffmpeg
        path = imageio_ffmpeg.get_ffmpeg_exe()
        return path if Path(path).is_file() else None
    except (ImportError, RuntimeError):
        return None


def font_path() -> Path | None:
    custom = os.environ.get("CLIPPILOT_FONT")
    candidates = [Path(custom)] if custom else []
    candidates.extend([
        ROOT / "public/assets/fonts/NotoSansTC-Regular.ttf",
        Path("C:/Windows/Fonts/msjh.ttc"),
        Path("C:/Windows/Fonts/NotoSansTC-VF.ttf"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc"),
        Path("/System/Library/Fonts/PingFang.ttc"),
    ])
    return next((candidate for candidate in candidates if candidate.is_file()), None)


def render_ready() -> bool:
    return bool(ffmpeg_executable() and font_path() and latin_font_path())


def latin_font_path() -> Path | None:
    custom = os.environ.get("CLIPPILOT_LATIN_FONT")
    candidates = [Path(custom)] if custom else []
    candidates.extend([
        ROOT / "public/assets/fonts/NotoSans-Regular.ttf",
        Path("C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/segoeui.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
        Path("/Library/Fonts/Arial.ttf"),
        Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
    ])
    return next((candidate for candidate in candidates if candidate.is_file()), None)


def asset_bytes(src: str, public_root: Path | None = None) -> bytes:
    if src.startswith("data:image/"):
        match = re.fullmatch(r"data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\r\n]+)", src)
        if not match:
            raise ProjectError("Only base64 PNG, JPEG or WebP images are supported")
        try:
            data = base64.b64decode(match[2], validate=True)
        except ValueError as exc:
            raise ProjectError("Invalid base64 image") from exc
    else:
        decoded = unquote(src)
        relative = PurePosixPath(decoded.removeprefix("/"))
        if not decoded.startswith("/assets/demo/") or ".." in relative.parts or "\\" in decoded or "?" in decoded or "#" in decoded:
            raise ProjectError("Asset paths must be bundled /assets/demo/ images or data:image URLs")
        root = (public_root or ROOT / "public").resolve()
        candidate = (root / Path(*relative.parts)).resolve()
        if root not in candidate.parents or candidate.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp") or not candidate.is_file():
            raise ProjectError("Bundled asset is missing or outside the public asset directory")
        data = candidate.read_bytes()
    if not 0 < len(data) <= 10000000:
        raise ProjectError("Each image must be at most 10 MB")
    return data


def load_asset(src: str, public_root: Path | None = None) -> tuple[Image.Image, str]:
    raw = asset_bytes(src, public_root)
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in ("PNG", "JPEG", "WEBP"):
                raise ProjectError("Only PNG, JPEG and WebP images are allowed")
            image.load()
            if image.width * image.height > Image.MAX_IMAGE_PIXELS:
                raise ProjectError("Image dimensions exceed the 30 megapixel limit")
            output = ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ProjectError("Image could not be decoded safely") from exc
    return output, hashlib.sha256(raw).hexdigest()


def _font(size: int) -> ImageFont.FreeTypeFont:
    path = font_path()
    if not path:
        raise ProjectError("Install a CJK font or set CLIPPILOT_FONT before server rendering")
    return ImageFont.truetype(str(path), size)


@lru_cache(maxsize=80)
def _latin_font(size: int) -> ImageFont.FreeTypeFont:
    path = latin_font_path()
    if not path:
        raise ProjectError("A Vietnamese-capable Latin font is required; set CLIPPILOT_LATIN_FONT")
    return ImageFont.truetype(str(path), size)


def _font_runs(text: str, font: ImageFont.FreeTypeFont):
    """Use CJK glyphs and a real Vietnamese Latin font in the same line."""
    run, previous = "", None
    for character in text:
        code = ord(character)
        cjk = 0x2E80 <= code <= 0xA4CF or 0xAC00 <= code <= 0xD7AF or 0xF900 <= code <= 0xFAFF or 0xFE30 <= code <= 0xFFEF
        if previous is not None and previous != cjk:
            yield run, font if previous else _latin_font(font.size)
            run = ""
        run += character
        previous = cjk
    if run:
        yield run, font if previous else _latin_font(font.size)


def _measure(text: str, font: ImageFont.FreeTypeFont) -> float:
    return sum(run_font.getlength(run) for run, run_font in _font_runs(text, font))


def _draw_text(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str, *, font: ImageFont.FreeTypeFont, fill, anchor: str | None = None) -> None:
    x, y = xy
    if anchor and anchor[0] == "r":
        x -= _measure(text, font)
    for run, run_font in _font_runs(text, font):
        draw.text((round(x), y), run, font=run_font, fill=fill, anchor="lt")
        x += run_font.getlength(run)


def wrap_text(text: str, font: ImageFont.FreeTypeFont, width: int) -> list[str]:
    """Wrap Unicode text and preserve explicit newlines without clipping words."""
    result = []
    for paragraph in text.splitlines() or [""]:
        current = ""
        for char in paragraph:
            trial = current + char
            if _measure(trial, font) > width and current:
                result.append(current.rstrip())
                current = char.lstrip()
            else:
                current = trial
        if current:
            result.append(current.rstrip())
    return result


def _text_layout(texts: list[str], width: int, max_height: int, start_size: int) -> tuple[ImageFont.FreeTypeFont, list[str], int]:
    for size in range(start_size, 13, -1):
        font = _font(size)
        lines = [line for text in texts for line in wrap_text(text, font, width)]
        line_height = round(size * 1.5)
        if len(lines) * line_height <= max_height:
            return font, lines, line_height
    raise ProjectError("Subtitles are too long for the selected video format; shorten this scene")


def _overlay(project: dict[str, Any], scene: dict[str, Any], size: tuple[int, int], index: int) -> Image.Image:
    w, h = size
    scale = min(w / 720, h / 720)
    margin = max(18, round(w * 0.07))
    out = Image.new("RGBA", size)
    dark = (8, 11, 18) if project["style"]["theme"] != "sage" else (8, 30, 23)
    # Gradients retain the photograph while guaranteeing subtitle contrast.
    top = Image.linear_gradient("L").rotate(180).resize((w, max(1, round(h * 0.48))))
    top = top.point(lambda x: round(x * 0.70))
    top_layer = Image.new("RGBA", top.size, (*dark, 0))
    top_layer.putalpha(top)
    out.alpha_composite(top_layer, (0, 0))
    bottom = Image.linear_gradient("L").resize((w, max(1, round(h * 0.62))))
    bottom = bottom.point(lambda x: round(x * 0.94))
    bottom_layer = Image.new("RGBA", bottom.size, (*dark, 0))
    bottom_layer.putalpha(bottom)
    out.alpha_composite(bottom_layer, (0, h - bottom.height))
    draw = ImageDraw.Draw(out)
    gold = "#E3C792"
    white = "#FAF6EE"
    if project['style'].get('typography'):
        from .video_typography import draw_typographic_text
        type_scale=min(w/720,h/950);pad=w*.075;portrait=h>w
        _draw_text(draw,(pad,h*.046),'CLIPPILOT  /  PRODUCT FILM',font=_font(max(1,round(16*type_scale))),fill=gold)
        draw_typographic_text(out,project['brand'],{'x':pad,'y':h*.082,'width':w-2*pad,'height':h*.075},round(24*type_scale),white,project,'brand')
        caption_y=h*(.70 if portrait else .64)
        draw_typographic_text(out,scene_caption(project,scene),{'x':pad,'y':caption_y,'width':w-2*pad,'height':h*(.14 if project['brief']['language']=='both' else .22)},round((43 if portrait else 34)*type_scale),white,project)
        if project['brief']['language']=='both':draw_typographic_text(out,scene['lineVi'],{'x':pad,'y':caption_y+h*.16,'width':w-2*pad,'height':h*.09},round((22 if portrait else 20)*type_scale),'#eee2d4',project,'support')
        draw.line((pad,h*.93,w-pad,h*.93),fill=(224,199,156,115),width=1)
        _draw_text(draw,(pad,h*.951),'CLIPPILOT STUDIO',font=_font(max(1,round(15*type_scale))),fill=gold)
        return out
    brand_font = _font(max(15, round(23 * scale)))
    _draw_text(draw, (margin, round(h * 0.045)), project["brand"], font=brand_font, fill=white)
    _draw_text(draw, (w - margin, round(h * 0.048)), "CLIPPILOT STUDIO", font=_font(max(10, round(12 * scale))), fill=gold, anchor="rt")
    draw.line((margin, round(h * 0.095), w - margin, round(h * 0.095)), fill=(227, 199, 146, 140), width=1)
    title=scene['title'] if project['brief']['language'] in ('zh','vi','both') else scene_caption(project,scene)
    title_font, title_lines, title_height = _text_layout([title], w - 2 * margin, round(h * 0.25), max(23, round((44 if h > w else 38) * scale)))
    title_y = round(h * 0.14)
    for line in title_lines:
        _draw_text(draw, (margin, title_y), line, font=title_font, fill=white)
        title_y += title_height
    texts = scene_subtitle_lines(project,scene)
    caption_font, caption_lines, line_height = _text_layout(texts, w - 2 * margin, round(h * 0.27), max(16, round(28 * scale)))
    caption_y = h - round(h * 0.13) - line_height * len(caption_lines)
    draw.line((margin, caption_y - round(22 * scale), margin + round(56 * scale), caption_y - round(22 * scale)), fill=gold, width=max(1, round(2 * scale)))
    for line in caption_lines:
        _draw_text(draw, (margin, caption_y), line, font=caption_font, fill=white)
        caption_y += line_height
    small = _font(max(11, round(13 * scale)))
    _draw_text(draw, (margin, h - round(h * 0.06)), f"{index + 1:02} / {len(project['scenes']):02}", font=small, fill=gold)
    _draw_text(draw, (w - margin, h - round(h * 0.06)), project["product"], font=small, fill=white, anchor="rt")
    return out


def _character_overlay(size: tuple[int, int], character_box: dict[str, float] | None = None) -> Image.Image:
    """Only a trusted bundled original character may be composited."""
    custom = os.environ.get("CLIPPILOT_CHARACTER_ASSET", "")
    candidates = [ROOT / "public" / custom.lstrip("/")] if custom.startswith("/assets/") and ".." not in custom else []
    candidates.extend([ROOT / "public/assets/character/xiaoying-director.png", ROOT / "public/assets/character/director.png", ROOT / "public/assets/character/pip-director.png", ROOT / "public/assets/characters/pip-director.png", ROOT / "public/assets/pip-director.png"])
    path = next((p for p in candidates if p.is_file()), None)
    if not path:
        raise ProjectError("Character compositing was requested but the bundled character asset is unavailable")
    with Image.open(path) as original:
        image = original.convert("RGBA")
    if character_box:
        ratio = min(character_box["width"] / image.width, character_box["height"] / image.height)
        image = image.resize((max(1, round(image.width * ratio)), max(1, round(image.height * ratio))), Image.Resampling.LANCZOS)
        position = (round(character_box["x"] + (character_box["width"] - image.width) / 2), round(character_box["y"] + (character_box["height"] - image.height) / 2))
    else:
        image.thumbnail((round(size[0] * 0.24), round(size[1] * 0.28)), Image.Resampling.LANCZOS)
        position = (size[0] - image.width - round(size[0] * 0.045), round(size[1] * 0.42))
    layer = Image.new("RGBA", size)
    layer.alpha_composite(image, position)
    return layer


def character_frame_index(seconds: float) -> int:
    """Match the browser's six-pose, three-second idle animation exactly."""
    time = seconds % 3 if math.isfinite(seconds) else 0
    return 0 if time < 1.2 else 1 if time < 1.6 else 2 if time < 1.9 else 3 if time < 2.05 else 4 if time < 2.4 else 5


def character_atlas_frame_index(seconds: float) -> int:
    """Match the browser's 48-frame HW12 camera-mascot loop at 24 fps."""
    return math.floor((seconds if math.isfinite(seconds) else 0) * 24 + 1e-7) % 48


def _character_overlays(size: tuple[int, int], character_box: dict[str, float] | None = None) -> list[Image.Image]:
    """Prefer the trusted HW12 motion atlas, then its static identity, then legacy art."""
    if os.environ.get("CLIPPILOT_CHARACTER_ASSET"):
        return [_character_overlay(size, character_box)]
    atlas_path = ROOT / "public/assets/character/xiaoying-motion-atlas.png"
    if atlas_path.is_file():
        with Image.open(atlas_path) as original:
            if original.format != "PNG" or original.size != (1536, 1536):
                raise ProjectError("The bundled HW12 motion atlas must be a PNG with an exact 8 by 6 grid of 192 by 256 cells")
            atlas = original.convert("RGBA")
        layers = []
        if character_box:
            ratio = min(character_box["width"] / 192, character_box["height"] / 256)
            character_width, character_height = max(1, round(192 * ratio)), max(1, round(256 * ratio))
            position = (round(character_box["x"] + (character_box["width"] - character_width) / 2), round(character_box["y"] + (character_box["height"] - character_height) / 2))
        else:
            character_height = round(size[1] * 0.24)
            character_width = round(character_height * 192 / 256)
            position = (size[0] - character_width - round(size[0] * 0.02), round(size[1] * 0.40))
        for index in range(48):
            x, y = index % 8 * 192, index // 8 * 256
            cell = atlas.crop((x, y, x + 192, y + 256)).resize((character_width, character_height), Image.Resampling.LANCZOS)
            layer = Image.new("RGBA", size)
            layer.alpha_composite(cell, position)
            layers.append(layer)
        return layers
    if (ROOT / "public/assets/character/xiaoying-director.png").is_file():
        return [_character_overlay(size, character_box)]
    path = ROOT / "public/assets/character/pip-idle-sheet.png"
    if not path.is_file():
        return [_character_overlay(size, character_box)]
    with Image.open(path) as original:
        sheet = original.convert("RGBA")
    if sheet.width % 3 or sheet.height % 2:
        raise ProjectError("The bundled PIP idle sprite must use an exact 3 by 2 grid")
    cell_width, cell_height = sheet.width // 3, sheet.height // 2
    metadata_path = path.with_name("pip-animation-metadata.json")
    registration = None
    if metadata_path.is_file():
        metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        registration = next((item for item in metadata.get("sheets", []) if item.get("file") == path.name), None)
    layers = []
    for index in range(6):
        x, y = index % 3 * cell_width, index // 3 * cell_height
        cell = sheet.crop((x, y, x + cell_width, y + cell_height))
        if character_box:
            ratio = min(character_box["width"] / cell_width, character_box["height"] / cell_height)
            cell = cell.resize((max(1, round(cell_width * ratio)), max(1, round(cell_height * ratio))), Image.Resampling.LANCZOS)
            position = (round(character_box["x"] + (character_box["width"] - cell.width) / 2), round(character_box["y"] + (character_box["height"] - cell.height) / 2))
        else:
            character_height = round(size[1] * 0.24)
            cell = cell.resize((round(character_height * cell_width / cell_height), character_height), Image.Resampling.LANCZOS)
            position = (size[0] - cell.width - round(size[0] * 0.02), round(size[1] * 0.40))
        translation = next((frame["translation"] for frame in registration["frames"] if frame["index"] == index), {"x": 0, "y": 0}) if registration else {"x": 0, "y": 0}
        dx = round(translation["x"] / registration["cellWidth"] * cell.width) if registration else 0
        dy = round(translation["y"] / registration["cellHeight"] * cell.height) if registration else 0
        layer = Image.new("RGBA", size)
        layer.alpha_composite(cell, (position[0] + dx, position[1] + dy))
        layers.append(layer)
    return layers


def motion_frame(image_width: int, image_height: int, width: int, height: int, progress: float, motion: dict[str, Any]) -> dict[str, float]:
    """Same cover rectangle and eased movement as the browser motionFrame helper."""
    p = min(1.0, max(0.0, progress))
    cover = max(width / image_width, height / image_height)
    eased = 0.5 - math.cos(p * math.pi) / 2
    amount = 0.18 * motion["intensity"]
    preset = motion["preset"]
    zoom = 1 + amount * eased if preset == "push-in" else 1 + amount * (1 - eased) if preset == "pull-out" else 1 if preset == "still" else 1 + amount
    drawn_width, drawn_height = image_width * cover * zoom, image_height * cover * zoom
    extra_x, extra_y = max(0.0, drawn_width - width), max(0.0, drawn_height - height)
    x = -extra_x / 2
    if preset in ("pan-left", "pan-right"):
        travel = min(extra_x, width * 0.22 * motion["intensity"])
        x += (1 if preset == "pan-left" else -1) * (0.5 - eased) * travel
    edge = min(1.0, max(0.0, min(p / 0.12, (1 - p) / 0.12)))
    return {"x": min(0.0, max(-extra_x, x)), "y": -extra_y / 2, "width": drawn_width, "height": drawn_height, "opacity": edge * edge * (3 - 2 * edge) if motion["fade"] else 1.0}


def _scene_image(original: Image.Image, size: tuple[int, int], progress: float, motion: dict[str, Any] | None = None) -> tuple[Image.Image, float]:
    """Render new motion from the original crop; retain native legacy frames exactly."""
    w, h = size
    if motion is None:
        eased = 0.5 - math.cos(progress * math.pi) / 2
        zoom = 1.0 + 0.035 * eased
        image = ImageOps.fit(original, (round(w * zoom), round(h * zoom)), method=Image.Resampling.BICUBIC)
        x, y = (image.width - w) // 2, (image.height - h) // 2
        return image.crop((x, y, x + w, y + h)).convert("RGBA"), 1.0
    frame = motion_frame(original.width, original.height, w, h, progress, motion)
    sx, sy = original.width / frame["width"], original.height / frame["height"]
    image = original.transform(size, Image.Transform.AFFINE, (sx, 0, -frame["x"] * sx, 0, sy, -frame["y"] * sy), resample=Image.Resampling.BICUBIC)
    return image.convert("RGBA"), frame["opacity"]


def render_snapshot(project: dict[str, Any], output: Path, progress: Callable[[float], None] | None = None, *, public_root: Path | None = None, size_override: tuple[int, int] | None = None, fps: int = 24) -> dict[str, Any]:
    """No mutable frontend state is read after validation; outputs share one hash."""
    project = validate_project(project, render=True)
    executable = ffmpeg_executable()
    if not executable:
        raise ProjectError("FFmpeg is unavailable; install backend requirements or set CLIPPILOT_FFMPEG")
    if not font_path():
        raise ProjectError("A CJK font is required for Chinese captions")
    if not latin_font_path():
        raise ProjectError("A Vietnamese-capable Latin font is required for bilingual rendering")
    size = size_override or {"9:16": (720, 1280), "1:1": (720, 720), "16:9": (1280, 720)}[project["brief"]["aspect"]]
    w, h = size
    if w % 2 or h % 2:
        raise ProjectError("Video dimensions must be even")
    assets = {}
    asset_hashes = {}
    wanted = {scene["assetId"] for scene in project["scenes"]}
    wanted.update(scene["design"]["secondaryAssetId"] for scene in project["scenes"] if scene.get("design", {}).get("secondaryAssetId"))
    for asset in project["assets"]:
        if asset["id"] in wanted:
            assets[asset["id"]], asset_hashes[asset["id"]] = load_asset(asset["src"], public_root)
    treatment = project["style"].get("treatment")
    overlays = [None if treatment or scene.get("design") else _overlay(project, scene, size, i) for i, scene in enumerate(project["scenes"])]
    character_box = treatment_plan(project, project["scenes"][0], w, h, 0)["character"] if treatment else None
    characters = _character_overlays(size, character_box) if project["style"]["characterInVideo"] and any(not scene.get("design") for scene in project["scenes"]) else []
    creator_scene = next((scene for scene in project["scenes"] if scene.get("design")), None)
    creator_characters = _character_overlays(size, creator_frame_plan(project, creator_scene, w, h, 0)["character"]) if creator_scene and project["style"]["characterInVideo"] else []
    output.mkdir(parents=True, exist_ok=True)
    video = output / "film.mp4"
    # Match browser per-scene frame rounding exactly. SRT uses these same
    # boundaries, so fractional user durations cannot accumulate caption drift.
    timeline = quantized_timeline(project, fps)
    frame_ends = [segment["endFrame"] for segment in timeline]
    total_frames = frame_ends[-1]
    cmd = [executable, "-y", "-loglevel", "error", "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-metadata", f"comment=ClipPilot snapshot {snapshot_hash(project)}", str(video)]
    process = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    current, frame_start = 0, 0
    try:
        for frame_index in range(total_frames):
            while frame_index >= frame_ends[current]:
                frame_start = frame_ends[current]
                current += 1
            scene = project["scenes"][current]
            length = frame_ends[current] - frame_start
            denominator = length - 1 if scene.get("motion") or (not treatment and not scene.get("design")) else length
            t = (frame_index - frame_start) / max(1, denominator)
            if scene.get("design"):
                secondary = assets.get(scene["design"].get("secondaryAssetId"))
                image, opacity = draw_creator_frame(project, scene, assets[scene["assetId"]], size, t, secondary)
            elif treatment:
                image, opacity = draw_treatment(project, scene, assets[scene["assetId"]], size, t)
            else:
                image, opacity = _scene_image(assets[scene["assetId"]], size, t, scene.get("motion"))
                image.alpha_composite(overlays[current])
            active_characters = creator_characters if scene.get("design") else characters
            if active_characters:
                character_time = t * scene["duration"]
                character_index = character_atlas_frame_index(character_time) if len(active_characters) == 48 else character_frame_index(character_time) if len(active_characters) == 6 else 0
                if scene.get("design"):
                    image.alpha_composite(active_characters[character_index])
                elif treatment and character_box:
                    current_box = treatment_plan(project, scene, w, h, t)["character"]
                    offset = (round(current_box["x"] - character_box["x"]), round(current_box["y"] - character_box["y"]))
                    image.alpha_composite(active_characters[character_index], offset)
                else:
                    image.alpha_composite(active_characters[character_index])
            if opacity < 1:
                image = Image.blend(Image.new("RGBA", size, (0, 0, 0, 255)), image, opacity)
            assert process.stdin is not None
            process.stdin.write(image.convert("RGB").tobytes())
            if progress and frame_index % max(1, fps // 2) == 0:
                progress(round(4 + frame_index / max(1, total_frames) * 91, 1))
        assert process.stdin is not None
        process.stdin.close()
        returncode = process.wait(timeout=60)
        stderr = process.stderr.read().decode("utf-8", errors="replace") if process.stderr else ""
        if returncode != 0:
            raise RuntimeError("FFmpeg encoding failed: " + stderr[-500:])
    except BaseException:
        process.kill()
        process.wait(timeout=10)
        if video.exists():
            video.unlink()
        raise
    if progress:
        progress(97)
    audio_mode=project['style'].get('soundtrack','none')
    has_audio=bool(project.get('audioTrack')) or audio_mode!='none'
    if has_audio:
        audio_path=output/'soundtrack.wav'
        if project.get('audioTrack'):
            from .imported_audio import render_imported_audio
            render_imported_audio(project,audio_path,executable)
        else:
            from .soundtrack import write_soundtrack
            write_soundtrack(project,audio_path)
        mixed=output/'film-audio.mp4'
        result=subprocess.run([executable,'-y','-v','error','-i',str(video),'-i',str(audio_path),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','96k','-t',str(total_frames/fps),'-movflags','+faststart',str(mixed)],capture_output=True,timeout=90)
        if result.returncode!=0:
            raise RuntimeError('Soundtrack mux failed: '+result.stderr.decode('utf-8',errors='replace')[-500:])
        mixed.replace(video)
        audio_path.unlink()
    (output / "subtitles.srt").write_text(srt_text(project, fps), encoding="utf-8")
    (output / "project.json").write_bytes(canonical_bytes(project))
    hashes = {name: hashlib.sha256((output / name).read_bytes()).hexdigest() for name in ("film.mp4", "subtitles.srt", "project.json")}
    manifest = {
        "schemaVersion": 1, "renderer": "pillow-ffmpeg", "createdAt": datetime.now(timezone.utc).isoformat(),
        "projectId": project["id"], "snapshotSha256": snapshot_hash(project), "files": hashes, "assetSha256": asset_hashes,
        "video": {"width": w, "height": h, "fps": fps, "frames": total_frames, "duration": total_frames / fps, "codec": "H.264", "audio": "aac" if has_audio else "none"},
        "soundtrack": {"mode":'imported' if project.get('audioTrack') else audio_mode,"source":'user-provided audio' if project.get('audioTrack') else 'original procedural instrumental',"sampleRate":48000,"channels":1,**({"originalSha256":hashlib.sha256(base64.b64decode(project['audioTrack']['src'].split(',',1)[1],validate=True)).hexdigest()} if project.get('audioTrack') else {})} if has_audio else None,
        "subtitleDuration": total_frames / fps, "maximumQuantizationErrorPerSceneSeconds": 0.5 / fps, "timeline": timeline,
    }
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    if progress:
        progress(100)
    return manifest

