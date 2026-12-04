# PIP character animation assets

Generated on 2026-12-03 with the built-in `image_gen.imagegen` tool, `transparent_background: true`. The tool response does not expose a model name or version; none is asserted here. No CLI/API fallback or paid API call was used. These are generated raster sprite animations, not a 3D model, Live2D rig, or lip-sync system.

The original identity reference was `public/assets/character/director.png`, inspected before generation. Final PNGs are unmodified generated outputs copied into the project; the original director asset remains unchanged.

## Deliverables and verification

| Asset | Actual dimensions | Grid | Cell dimensions | SHA-256 |
|---|---|---|---|---|
| `public/assets/character/pip-idle-sheet.png` | 1254 × 1254 | 3 columns × 2 rows | 418 × 627, aspect 2:3 | `b3c602cd7d7d6f6fb66a7c959165c32c6c54c684402d52113bd19e20c4ec2b32` |
| `public/assets/character/pip-speaking-sheet.png` | 1254 × 1254 | 3 columns × 2 rows | 418 × 627, aspect 2:3 | `6da0f645c92df012a48966bb77e1b091b20af0155a6df37460fcbadff93f33ed` |

The requested initial dimensions were 1536 × 1536. The built-in tool returned 1254 × 1254 for every call. That square size divides exactly into the required 3 × 2 grid. Both final PNGs are 32-bit RGBA with actual zero-alpha backgrounds and transparent cell dividers. Visual inspection confirmed six full-body sprites each, intact head and shoes, no grid lines or labels, and consistent PIP clothing, silver/champagne bob, film-frame accessories, tablet, and stylus. Tiny low-alpha colored edge pixels remain in the generated transparency; no pixel processing was applied.

The generator retained small registration differences despite a targeted layout pass. Use the non-destructive per-frame registration data in `public/assets/character/pip-animation-metadata.json` when rendering. It records cell rectangles, alpha bounds, foot anchors, source hashes, and translations to a shared foot X of 209 and baseline Y of 616 within a cell. Foot anchors are the alpha-weighted centroid of pixels with alpha ≥ 32 in the lowest 15% of the occupied alpha-bounds height. Translation values are provided both in source-cell pixels and as percentages of the 418 × 627 cell.

## Frame map

Frames use row-major order, left to right on the top row, then left to right on the bottom row. Metadata indices are zero-based.

| Frame | Idle | Speaking |
|---|---|---|
| 1 / index 0 | Neutral attentive, closed mouth | Neutral, nearly closed mouth, stylus poised |
| 2 / index 1 | Tiny breath | Slightly parted lips, beginning gesture |
| 3 / index 2 | Small attentive nod | Small open speaking mouth, raised stylus |
| 4 / index 3 | Closed-eye blink | Blink with speaking mouth and held gesture |
| 5 / index 4 | Open eyes, settling | Settling hand, small speaking mouth |
| 6 / index 5 | Return toward neutral | Return toward closed mouth and initial hand position |

The speaking alignment edit introduced a blink in frame 4; this is documented rather than represented as exact adherence to the initial frame specification. Playback timing and audio are application concerns. The sheet does not imply phoneme alignment.

## Tool provenance

All four calls used `image_gen.imagegen`, the built-in mode, and `transparent_background: true`. The exact prompts follow. No hidden model identifier was returned.

1. Idle initial generation: referenced `director.png`; tool output `exec-858e2fac-abba-427e-9cdb-890cea66bbb2.png`. Not selected because the column registration drifted.
2. Speaking initial generation: referenced `director.png` and initial idle output; tool output `exec-f48bae4e-d0b8-4c32-abd3-a1704c776a15.png`. Not selected because the column registration drifted.
3. Idle alignment edit: referenced initial idle output; tool output `exec-6991e931-72e8-47ae-a903-7e89d5574fe2.png`. Selected as `pip-idle-sheet.png`.
4. Speaking alignment edit: referenced initial speaking output and selected idle output; tool output `exec-c3e16452-76da-462f-a04b-ef756ce9179e.png`. Selected as `pip-speaking-sheet.png`.

The tool saved all source outputs under `C:\Users\win11\.codex\generated_images\01a23c77-c91c-7e31-95a2-aed6dd482cda\`. Project copies preserve their exact bytes.

## Exact initial idle prompt

```text
Use case: identity-preserve
Asset type: production character animation sprite sheet for ClipPilot, PIP idle loop.
Input image 1: identity reference, the original PIP director. Preserve this exact adult woman's face, apparent age, champagne-silver wavy bob haircut, gold film-frame barrette, gold earrings, small gold film-frame lapel brooch, tailored deep-plum long blazer, ivory silk blouse, charcoal wide-leg trousers, black loafers, slate tablet in left hand and dark stylus in right. No redesign.
Primary request: Create ONE square PNG sprite sheet at exactly 1536x1536 pixels, true transparent RGBA background. The square is an EXACT regular grid of 3 columns and 2 rows, SIX equal rectangular cells of 512x768 pixels each (each cell aspect 2:3). No drawn grid lines. Row-major order left-to-right top row then left-to-right bottom row.
In each cell show the SAME full-body PIP from crown through both shoes, fixed frontal three-quarter camera identical to original. Each sprite stays entirely inside its cell with transparent safe space at every edge. Use the same identical camera, scale, body position, feet baseline, crown position, shoulder width, lighting and rendering in all SIX cells. Center each figure on the cell's vertical centerline; baseline at 95% cell height and crown around 5% cell height. Transparent gutters come from the same safe margins inside each cell. Nothing crosses a cell boundary. No floor, shadows or background glow.
Animation: These are SIX sequential frames of ONE very subtle attentive IDLE loop, not a pose/design selection. Frame 1 neutral attentive closed-mouth slight smile; frame 2 tiny breath in with chest raised minimally; frame 3 slight soft head nod of one degree; frame 4 natural blink with eyelids closed; frame 5 eyes open, tiny settling breath; frame 6 returning to frame 1. Feet, torso, tablet and stylus remain stable, hands hardly move. Make frames 1 and 6 closely match for smooth looping. Keep changes very small for no jumping in a CSS sprite animator.
Style: premium polished stylized character illustration matching reference exactly. Adult film director, refined professional presence, soft studio light, clean alpha edges. Keep subject colors and material detail.
Constraints: exactly SIX full-body instances, one per cell, identical character identity, consistent fixed framing. No seventh figure. No labels, text, watermark, panel borders, tile backgrounds, checkerboard, black/white background, collage spacing, zoom changes, cropped hair or feet, independent character designs. The background must be truly transparent.
```

## Exact initial speaking prompt

```text
Use case: identity-preserve
Asset type: production character animation sprite sheet for ClipPilot, PIP speaking loop.
Input image 1: original PIP identity reference. Input image 2: approved PIP idle sprite sheet, exact layout, scale, body registration and visual style reference.
Primary request: Create a companion SPEAKING animation sheet for the exact same adult woman PIP. Match image 2's square 3-column by 2-row regular SIX-cell grid, figure size, full-body composition, transparent margins, shoes baseline and head positions. Use a square canvas, exactly 1536x1536 pixels if possible, each equal cell 512x768 (aspect 2:3). The grid must divide the canvas evenly into 3 columns and 2 rows. No drawn grid lines. Row-major chronological frame order.
Every cell contains the SAME PIP with exact same adult face, champagne-silver bob, gold film-frame barrette and lapel brooch, earrings, tailored deep-plum long blazer, ivory silk blouse, charcoal trousers, black loafers, slate tablet in left hand, dark stylus in right. Preserve image 1 identity and image 2 stylized rendering. Fixed frontal three-quarter camera, scale, head position, torso, feet baseline and soft studio lighting across all frames. Both shoes and complete hair visible within every cell. Pure transparent RGBA background and gutters, no floor/shadow/glow.
Animation: six consecutive frames of a gentle professional SPEAKING loop, with small visible mouth shapes and restrained right-hand stylus gestures. Frame 1 neutral closed-mouth almost smiling, stylus poised as in idle; frame 2 lips slightly parted starting speech and stylus hand begins rising a few pixels; frame 3 small open-mouth speaking vowel, fingers and stylus lift gently in an explanatory gesture; frame 4 narrower mouth speaking consonant with stylus held at that slight lift; frame 5 lips slightly parted, right stylus hand settling; frame 6 mouth returning almost closed and right hand close to frame 1. Make frames 1 and 6 closely match. Keep body, legs, left hand, tablet and camera stable. Mouth opening naturally subtle, no exaggerated grin. A smooth 6-frame loop for a CSS sprite animator, not six separate illustrations or a pose collection.
Constraints: exactly six full-body sprites in exact equal regular grid, one per cell, all centered at same local cell position. Same identity, hairstyle, outfit, proportions, camera and lighting. Safe alpha padding at each cell edge. No cropping, no overlap between cells, no labels/text/watermarks, no panel borders, no backgrounds, no checkerboard baked into image, no extra figures. True transparent background.
```

## Exact idle alignment prompt

```text
Use case: precise-object-edit
Asset type: production registered 6-frame idle sprite sheet.
Edit target: the attached 1254×1254 transparent PIP idle sheet. Preserve all six existing frame drawings, exact original identity, face, outfit, pose, stylus/tablet, blink frame 4, colors, detail and transparency.
Change ONLY layout registration: the current three columns are spaced too closely. Reposition the six figures onto a mathematically exact regular grid of 3 columns × 2 rows on the SAME square 1254×1254 transparent canvas. Each cell is exactly 418×627 pixels (2:3).
Cell rectangles: top left x0–417/y0–626; top middle x418–835/y0–626; top right x836–1253/y0–626; bottom left x0–417/y627–1253; bottom middle x418–835/y627–1253; bottom right x836–1253/y627–1253.
Place every frame at IDENTICAL local coordinates inside its own cell. The nose/pelvis/feet must share the same local X position across all six cells. Match the current middle-column position as the alignment target: move figures 1 and 4 LEFT approximately 26 pixels; move figures 3 and 6 RIGHT approximately 26 pixels; retain middle column. The visual bounding-box centers should be around global x209,627,1045 in the three columns. All head tops at local y12, shoes baseline at local y614. Full body remains inside every cell with safe transparent margin.
These are sequential animation frames, not a collage: pixel registration is crucial or the character jumps sideways when animated. No changes to the character design, scale, camera, expressions or poses. Retain tiny breath/nod and the single closed-eye blink at frame 4. No new extra images, no panel lines, no text, no opaque or checkerboard background. True transparent RGBA. Exactly SIX full-body sprites.
```

## Exact speaking alignment prompt

```text
Use case: precise-object-edit
Asset type: registered PIP speaking animation sprite sheet.
Input image 1 edit target: PIP speaking sheet. Input image 2 reference: improved idle sheet showing desired wider column spacing. Preserve speaking character identity, outfit, tablet/stylus, mouth shapes, all six frames and scale. Adjust ONLY the spacing and alignment of figures in the speaking sheet.
Keep canvas square 1254×1254 with genuine transparency. Divide into exactly 3 columns of 418 pixels and exactly 2 rows of 627 pixels. Every frame must have IDENTICAL local coordinates inside its 418×627 cell. This is an animation sheet, and incorrect spacing makes her jump: the center column must be spaced exactly 418 pixels from the first column, and third column exactly 418 pixels from second.
Target the alpha bounding box of each full-body figure around local x80 through x313 (width234px) with shoes baseline local y616, head top local y10. Thus six target global bounding boxes:
frame1 x80–313,y10–616;
frame2 x498–731,y10–616;
frame3 x916–1149,y10–616;
frame4 x80–313,y637–1243;
frame5 x498–731,y637–1243;
frame6 x916–1149,y637–1243.
Feet, pelvis, shoulders and head should all share the same local position, no column drift. Preserve natural small stylus/hand speaking movements and subtle mouth shapes. Align feet and torso rather than hands.
Clear any red/yellow color fringe along transparent edges: clean neutral alpha edge, no colored rim. No background, shadow, glow, text, labels, grid lines, border. Six full-body sprites only, no cropping. Preserve the same premium stylized adult woman in plum long blazer, silver champagne bob, ivory blouse, charcoal trousers, slate tablet, gold filmframe hair clip and brooch, black loafers. Do not redesign.
```

