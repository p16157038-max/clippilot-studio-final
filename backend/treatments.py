"""Native counterparts of the browser's three photo-based film compositions.

The normalized boxes are one shared JSON specification. Authored text and source
images remain inputs; selecting a composition never rewrites project content.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw
from .captions import scene_caption

SPEC = json.loads((Path(__file__).resolve().parents[1] / "src/lib/treatment-spec.json").read_text(encoding="utf-8"))


def _clamp(value: float) -> float:
    return min(1.0, max(0.0, value if math.isfinite(value) else 0.0))


def treatment_plan(project: dict[str, Any], scene: dict[str, Any], width: int, height: int, progress: float) -> dict[str, Any]:
    treatment = project["style"].get("treatment")
    if treatment not in SPEC:
        raise ValueError("Unknown film treatment")
    if not all(math.isfinite(n) and n > 0 for n in (width, height)):
        raise ValueError("Invalid film dimensions")
    spec = SPEC[treatment]
    ratio = "portrait" if height > width * 1.1 else "landscape" if width > height * 1.1 else "square"
    layout = spec[ratio]
    p = _clamp(progress)
    index = next((i for i, item in enumerate(project["scenes"]) if item["id"] == scene["id"]), 0)
    reveal = 1 - (1 - _clamp(p * scene["duration"] / 0.55)) ** 3

    def rect(values):
        return {"x": values[0] * width, "y": values[1] * height, "width": values[2] * width, "height": values[3] * height}

    image, caption, secondary, brand = (rect(layout[name]) for name in ("image", "caption", "secondary", "brand"))
    if treatment == "editorial" and ratio == "landscape" and index % 2:
        for area in (image, caption, secondary, brand):
            area["x"] = width - area["x"] - area["width"]
    if treatment == "editorial":
        image["y"] += height * 0.025 * (1 - reveal)
    if treatment == "kinetic":
        image["x"] += (-1 if index % 2 else 1) * width * 0.10 * (1 - reveal)
        caption["x"] += width * 0.06 * (1 - reveal)
    ivory = "#f4eddf"
    ink = "#102d29" if project["style"]["theme"] == "sage" else "#121218" if project["style"]["theme"] == "noir" else "#271d2c"
    accent = "#c3d5ad" if project["style"]["theme"] == "sage" else "#e0c79c"
    character = {"x": width * 0.78, "y": height * 0.39, "width": width * 0.18, "height": height * 0.19} if treatment == "cinematic" else {"x": image["x"] + image["width"] * 0.72, "y": image["y"] + image["height"] * 0.48, "width": image["width"] * 0.25, "height": min(height * 0.19, image["height"] * 0.47)}
    return {
        "treatment": treatment, "background": ivory if treatment == "editorial" else ink,
        "foreground": ink if treatment == "editorial" else ivory, "accent": accent,
        "image": image, "caption": caption, "secondary": secondary, "brand": brand,
        "index": index, "reveal": reveal, "progress": p,
        "captionSize": min(width, height) * spec["font"],
        "secondarySize": min(width, height) * spec["secondaryFont"],
        "brandSize": min(width, height) * spec["brandFont"],
        "character": character,
    }


def _box(rect):
    return (round(rect["x"]), round(rect["y"]), round(rect["x"] + rect["width"]), round(rect["y"] + rect["height"]))


def _rectangle(canvas, xy, fill, *, outline=False, width=1):
    if xy[2] <= xy[0] or xy[3] <= xy[1]:
        return
    overlay = Image.new("RGBA", canvas.size)
    draw = ImageDraw.Draw(overlay)
    draw.rectangle(tuple(round(n) for n in xy), outline=fill if outline else None, fill=None if outline else fill, width=max(1, round(width)))
    canvas.alpha_composite(overlay)


def _text_in(canvas, text, box, size, color, project=None, role='headline'):
    # The browser uses its local CJK/Latin fonts. Native rendering uses installed
    # CJK + Vietnamese-capable Latin fonts, with the same bounded text boxes.
    from .rendering import _font, _draw_text, _measure
    if project and project['style'].get('typography'):
        from .video_typography import draw_typographic_text
        draw_typographic_text(canvas,text,box,size,color,project,role)
        return

    def wrap(font):
        result, line = [], ""
        for char in text:
            if char == "\n":
                result.append(line)
                line = ""
            elif line and _measure(line + char, font) > box["width"]:
                result.append(line)
                line = char
            else:
                line += char
        if line:
            result.append(line)
        return result

    font_size = max(10.0, size)
    while True:
        font = _font(max(1, round(font_size)))
        rows = wrap(font)
        if len(rows) * font_size * 1.23 <= box["height"] or font_size <= 9:
            break
        font_size -= 1
    layer = Image.new("RGBA", canvas.size)
    draw = ImageDraw.Draw(layer)
    for i, row in enumerate(rows):
        _draw_text(draw, (box["x"], box["y"] + i * font_size * 1.23), row, font=font, fill=color)
    bounds = _box(box)
    if bounds[2] > bounds[0] and bounds[3] > bounds[1]:
        canvas.alpha_composite(layer.crop(bounds), (bounds[0], bounds[1]))


def draw_treatment(project, scene, original, size, progress):
    """Return the composed shot and its full-shot fade opacity, before PIP."""
    from .rendering import motion_frame

    w, h = size
    plan = treatment_plan(project, scene, w, h, progress)
    canvas = Image.new("RGBA", size, plan["background"])
    if plan["treatment"] == "kinetic":
        xy = (w * 0.555, h * 0.20, w * 0.975, h * 0.93) if w > h * 1.1 else (w * 0.045, h * 0.625, w * 0.955, h * 0.95)
        _rectangle(canvas, xy, plan["accent"])
        # The scene counter is decorative; factual product/price copy is not
        # synthesized here and comes solely from the authored caption below.
        from .rendering import _font, _draw_text
        watermark = Image.new("RGBA", size)
        _draw_text(ImageDraw.Draw(watermark), (w * 0.035, h * 0.12), str(plan["index"] + 1).zfill(2), font=_font(max(1, round(min(w, h) * 0.24))), fill=(224, 199, 156, 31))
        canvas.alpha_composite(watermark)
    box = plan["image"]
    if scene.get("motion") is None:
        cover = max(box["width"] / original.width, box["height"] / original.height)
        scale = cover * (1.035 + _clamp(progress) * 0.04)
        fw, fh = original.width * scale, original.height * scale
        camera = {"x": (box["width"] - fw) / 2, "y": (box["height"] - fh) / 2 - _clamp(progress) * box["height"] * 0.012, "width": fw, "height": fh, "opacity": 1.0}
    else:
        camera = motion_frame(original.width, original.height, box["width"], box["height"], progress, scene["motion"])
    sx, sy = original.width / camera["width"], original.height / camera["height"]
    photo = original.transform(size, Image.Transform.AFFINE, (sx, 0, -(box["x"] + camera["x"]) * sx, 0, sy, -(box["y"] + camera["y"]) * sy), resample=Image.Resampling.BICUBIC).convert("RGBA")
    bounds = _box(box)
    canvas.alpha_composite(photo.crop(bounds), (bounds[0], bounds[1]))
    treatment = plan["treatment"]
    if treatment == "cinematic":
        stops = ((0, 0.64), (0.35, 0.03), (0.58, 0.25), (1, 0.96))
        colors = []
        for y in range(h):
            t = y / max(1, h - 1)
            lower, upper = next((a, b) for a, b in zip(stops, stops[1:]) if a[0] <= t <= b[0])
            alpha = lower[1] + (upper[1] - lower[1]) * (t - lower[0]) / (upper[0] - lower[0])
            colors.append((8, 8, 14, round(alpha * 255)))
        gradient = Image.new("RGBA", (1, h))
        gradient.putdata(colors)
        canvas.alpha_composite(gradient.resize(size))
        _rectangle(canvas, (w * 0.035, h * 0.025, w * 0.965, h * 0.975), (224, 199, 156, 140), outline=True, width=max(1, w * 0.001))
        _rectangle(canvas, (plan["caption"]["x"], plan["caption"]["y"] - h * 0.025, plan["caption"]["x"] + w * 0.075 * plan["reveal"], plan["caption"]["y"] - h * 0.025 + max(2, h * 0.002)), plan["accent"])
        plan["caption"]["y"] += h * 0.018 * (1 - plan["reveal"])
    elif treatment == "editorial":
        _rectangle(canvas, _box(box), plan["accent"], outline=True, width=max(1, w * 0.0015))
        _rectangle(canvas, (plan["caption"]["x"], plan["caption"]["y"] - h * 0.028, plan["caption"]["x"] + min(w * 0.1, plan["caption"]["width"]), plan["caption"]["y"] - h * 0.028 + max(2, h * 0.002)), plan["foreground"])
    else:
        _rectangle(canvas, (w * 0.045, h * 0.967, w * (0.045 + 0.91 * plan["progress"]), h * 0.967 + max(2, h * 0.005)), plan["foreground"])
    primary = scene_caption(project,scene)
    _text_in(canvas, project["brand"], plan["brand"], plan["brandSize"], plan["foreground"], project, 'brand')
    caption_color = plan["background"] if treatment == "kinetic" else plan["foreground"]
    _text_in(canvas, primary, plan["caption"], plan["captionSize"], caption_color, project)
    if project["brief"]["language"] == "both":
        _text_in(canvas, scene["lineVi"], plan["secondary"], plan["secondarySize"], caption_color, project, 'support')
    indicator = {"x": w * 0.86, "y": h * 0.035, "width": w * 0.09, "height": h * 0.028}
    _text_in(canvas, f"{plan['index'] + 1:02} / {len(project['scenes']):02}", indicator, min(w, h) * 0.016, plan["foreground"] if treatment == "editorial" else plan["accent"])
    return canvas, camera["opacity"]
