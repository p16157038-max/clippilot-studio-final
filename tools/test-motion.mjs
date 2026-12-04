import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
for (const name of ['motion', 'video', 'storage']) await build({ entryPoints: [`src/lib/${name}.ts`], outfile: `.qa/motion-${name}.mjs`, bundle: true, platform: 'node', format: 'esm' });
const { motionFrame, applyMotionPreset, alignProjectToBeat, characterFrameIndex, isSceneMotion, MOTION_PRESETS, sceneFrameProgress, sceneProgressAtTime } = await import(pathToFileURL(path.resolve('.qa/motion-motion.mjs')));
const { validateProject, drawFrame, buildSrt } = await import(pathToFileURL(path.resolve('.qa/motion-video.mjs')));
const { parseProject } = await import(pathToFileURL(path.resolve('.qa/motion-storage.mjs')));
const animationMetadata = JSON.parse(await fs.readFile('public/assets/character/pip-animation-metadata.json', 'utf8'));
const idleRegistration = animationMetadata.sheets.find(sheet => sheet.file === 'pip-idle-sheet.png');
const project = {
  schemaVersion: 2, id: 'motion-test', title: 'Motion test', brand: 'Studio', product: 'Cup', price: 60,
  brief: { audience: 'People', goal: 'Introduce', tone: 'Quiet', language: 'both', duration: 10, aspect: '9:16' },
  facts: [{ id: 'F1', label: 'Product', value: 'Cup NT$60', source: 'Confirmed product card', approved: true }], wiki: [],
  assets: [{ id: 'A1', name: 'Cup', src: '/assets/demo/01-product.png', origin: 'Original source image' }],
  scenes: [
    { id: 'S1', assetId: 'A1', title: 'Cup', lineZh: '一只杯子', lineVi: 'Một chiếc cốc', duration: 4.13, sourceIds: ['F1'] },
    { id: 'S2', assetId: 'A1', title: 'Details', lineZh: '日常細節', lineVi: 'Chi tiết thường ngày', duration: 5.87, sourceIds: ['F1'] },
  ], activeStrategyId: 'original', style: { theme: 'atelier', characterInVideo: false },
};
const cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }
const settings = (preset, intensity = .8, fade = false) => ({ preset, intensity, fade });
const near = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} != ${b}`);

check('legacy default geometry stays exactly compatible at every sampled frame', () => {
  for (const p of [0, .1, .5, .999, 1]) {
    const scale = Math.max(720 / 1600, 1280 / 900) * (1.035 + p * .04);
    assert.deepEqual(motionFrame(1600, 900, 720, 1280, p), { x: (720 - 1600 * scale) / 2, y: (1280 - 900 * scale) / 2 - p * 1280 * .012, width: 1600 * scale, height: 900 * scale, opacity: 1 });
  }
});
check('all camera paths cover portrait, square, landscape and extreme source crops', () => {
  for (const [iw, ih] of [[1600, 900], [900, 1600], [800, 800], [10, 5000], [5000, 10]]) {
    for (const [w, h] of [[720, 1280], [720, 720], [1280, 720]]) for (const preset of MOTION_PRESETS) for (const intensity of [0, .2, 1]) for (const p of [-1, 0, .001, .2, .5, .8, .999, 1, 2]) {
      const frame = motionFrame(iw, ih, w, h, p, settings(preset, intensity));
      assert.ok(Object.values(frame).every(Number.isFinite));
      assert.ok(frame.x <= 1e-8 && frame.y <= 1e-8 && frame.x + frame.width >= w - 1e-8 && frame.y + frame.height >= h - 1e-8, `${preset} exposed an edge`);
    }
  }
});
check('push/pull endpoints are reversed and pans move in opposite directions', () => {
  const frame = (preset, p) => motionFrame(1600, 900, 720, 1280, p, settings(preset));
  assert.ok(frame('push-in', 1).width > frame('push-in', 0).width);
  assert.deepEqual(frame('push-in', 0), frame('pull-out', 1));
  assert.deepEqual(frame('push-in', 1), frame('pull-out', 0));
  assert.ok(frame('pan-left', 1).x < frame('pan-left', 0).x);
  assert.ok(frame('pan-right', 1).x > frame('pan-right', 0).x);
  near(frame('pan-left', 0).x, frame('pan-right', 1).x);
  assert.deepEqual(frame('still', 0), frame('still', 1));
});
check('intensity zero is stationary and increasing intensity increases movement', () => {
  for (const preset of MOTION_PRESETS) assert.deepEqual(motionFrame(900, 1600, 720, 1280, 0, settings(preset, 0)), motionFrame(900, 1600, 720, 1280, 1, settings(preset, 0)));
  assert.ok(motionFrame(900, 1600, 720, 1280, 1, settings('push-in', 1)).width > motionFrame(900, 1600, 720, 1280, 1, settings('push-in', .2)).width);
});
check('fade is black at both edges, full exposure inside, and independent of motion', () => {
  for (const preset of MOTION_PRESETS) {
    const f = p => motionFrame(1600, 900, 720, 1280, p, settings(preset, .6, true));
    assert.equal(f(0).opacity, 0); assert.equal(f(1).opacity, 0); assert.equal(f(.5).opacity, 1);
    near(f(.06).opacity, .5); near(f(.94).opacity, .5);
    assert.equal(motionFrame(1600, 900, 720, 1280, 0, settings(preset, .6, false)).opacity, 1);
  }
});
check('preview timestamps and encoder frame indices reach the same explicit fade endpoints', () => {
  const scene = { ...project.scenes[0], motion: settings('push-in', .6, true) }, frames = Math.round(scene.duration * 24);
  assert.equal(sceneFrameProgress(scene, 0), 0);
  assert.equal(sceneFrameProgress(scene, frames - 1), 1);
  assert.equal(sceneFrameProgress(project.scenes[0], frames - 1), (frames - 1) / frames);
  const seconds = 1.5;
  near(sceneFrameProgress(scene, seconds * 24), sceneFrameProgress(scene, 36));
  assert.equal(motionFrame(1600, 900, 720, 1280, sceneFrameProgress(scene, frames - 1), scene.motion).opacity, 0);
});
check('every preview frame matches exported progress across fractional scene boundaries', () => {
  const p = structuredClone(project);
  p.scenes.push({ ...structuredClone(p.scenes[0]), id: 'S3', duration: 1.1875 });
  for (const hasMotion of [false, true]) {
    if (hasMotion) p.scenes.forEach(scene => { scene.motion = settings('push-in', .6, true); });
    let start = 0;
    for (const scene of p.scenes) {
      const frames = Math.round(scene.duration * 24);
      for (let f = 0; f < frames; f++) near(sceneProgressAtTime(p, scene.id, (start + f) / 24), f / (hasMotion ? frames - 1 : frames));
      assert.equal(sceneProgressAtTime(p, scene.id, -10), 0);
      near(sceneProgressAtTime(p, scene.id, 10000), (frames - 1) / (hasMotion ? frames - 1 : frames));
      start += frames;
    }
  }
});
check('invalid motion, dimensions and presets are rejected rather than silently defaulted', () => {
  for (const invalid of [null, [], {}, { preset: 'spin', intensity: .5, fade: true }, { preset: 'push-in', intensity: NaN, fade: true }, { preset: 'still', intensity: Infinity, fade: false }, { preset: 'still', intensity: -.1, fade: false }, { preset: 'still', intensity: 1.1, fade: false }, { preset: 'still', intensity: true, fade: false }, { preset: 'still', intensity: .5, fade: 'yes' }, { preset: 'still', intensity: .5 }, { preset: 'still', intensity: .5, fade: false, extra: 1 }]) {
    assert.equal(isSceneMotion(invalid), false);
    assert.throws(() => motionFrame(900, 1600, 720, 1280, .5, invalid));
    const p = structuredClone(project); p.scenes[0].motion = invalid;
    assert.ok(validateProject(p).errors.some(text => text.includes('鏡頭運動')));
    assert.throws(() => parseProject(p));
    assert.match(validateProject(p, 'en').errors.join(' '), /camera motion/i);
    assert.throws(() => parseProject(p, 'en'), /camera motion/i);
  }
  assert.throws(() => motionFrame(0, 1600, 720, 1280, .5));
  assert.throws(() => applyMotionPreset(project, 'unrecognized'));
});
check('old v2 imports remain motion-free; explicit settings round-trip without loss', () => {
  assert.deepEqual(parseProject(project), project);
  const p = applyMotionPreset(project, 'signature');
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(validateProject(p).errors, []);
});
check('style presets are distinct and immutable, preserving every authored field and asset', () => {
  const before = structuredClone(project), motions = [];
  for (const name of ['signature', 'editorial', 'social']) {
    const changed = applyMotionPreset(project, name);
    motions.push(changed.scenes.map(scene => scene.motion));
    assert.ok(changed.scenes.every(scene => isSceneMotion(scene.motion)));
    const stripped = structuredClone(changed); stripped.scenes.forEach(scene => delete scene.motion);
    assert.deepEqual(stripped, before); assert.deepEqual(project, before);
    changed.facts[0].value = 'changed clone'; assert.deepEqual(project, before);
  }
  assert.equal(new Set(motions.map(value => JSON.stringify(value))).size, 3);
});
check('beat grouping uses whole musical groups with frame-quantized SRT boundaries', () => {
  const before = applyMotionPreset(project, 'signature'), frozen = structuredClone(before);
  const result = alignProjectToBeat(before, 120);
  assert.deepEqual(result.scenes.map(scene => scene.duration), [4, 6]);
  assert.equal(result.brief.duration, 10);
  assert.ok(buildSrt(result).includes('00:00:04,000 --> 00:00:10,000'));
  assert.deepEqual(before, frozen);
  const stripped = structuredClone(result); stripped.brief.duration = frozen.brief.duration; stripped.scenes.forEach((scene, i) => { scene.duration = frozen.scenes[i].duration; });
  assert.deepEqual(stripped, frozen);
  const uncommon = alignProjectToBeat(before, 103, 3);
  for (const scene of uncommon.scenes) {
    near(scene.duration * 24, Math.round(scene.duration * 24));
    const groups = Math.round(scene.duration / (60 / 103 * 3));
    near(scene.duration, Math.round(groups * 60 / 103 * 3 * 24) / 24);
  }
});
check('beat limits remain valid when twenty long scenes require shortening', () => {
  const long = structuredClone(project);
  long.scenes = Array.from({ length: 20 }, (_, i) => ({ ...structuredClone(project.scenes[0]), id: `S${i}`, duration: 20 }));
  const result = alignProjectToBeat(long, 120);
  assert.equal(result.brief.duration, 120);
  assert.ok(result.scenes.every(scene => scene.duration >= 1 && scene.duration <= 20 && scene.duration % 2 === 0));
  assert.equal(result.scenes.reduce((sum, scene) => sum + Math.round(scene.duration * 24), 0), 2880);
  for (const args of [[0, 4], [NaN, 4], [Infinity, 4], [120, 0], [120, NaN], [1, 4]]) assert.throws(() => alignProjectToBeat(project, ...args));
});
check('preview and browser encoder share the selected camera rectangle and complete-shot fade', () => {
  const calls = [], ctx = { fillStyle: '', font: '', measureText: text => ({ width: text.length * 8 }), createLinearGradient: () => ({ addColorStop() {} }), fillRect(...args) { calls.push(['fillRect', this.fillStyle, ...args]); }, drawImage(...args) { calls.push(['drawImage', ...args]); }, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
  const image = { naturalWidth: 1600, naturalHeight: 900 }, scene = { ...project.scenes[0], motion: settings('pan-left', .7, true) };
  drawFrame(ctx, project, scene, image, 720, 1280, .06);
  const frame = motionFrame(1600, 900, 720, 1280, .06, scene.motion);
  assert.deepEqual(calls.find(call => call[0] === 'drawImage'), ['drawImage', image, frame.x, frame.y, frame.width, frame.height]);
  assert.deepEqual(calls.at(-1), ['fillRect', 'rgba(0,0,0,0.5)', 0, 0, 720, 1280]);
});
check('PIP sprite holds neutral, briefly blinks, and repeats at three seconds', () => {
  for (const [seconds, index] of [[0, 0], [1.19, 0], [1.2, 1], [1.6, 2], [1.9, 3], [2.04, 3], [2.05, 4], [2.4, 5], [2.99, 5], [3, 0], [4, 0], [4.7, 2], [NaN, 0]]) assert.equal(characterFrameIndex(seconds), index);
  let blinkFrames = 0;
  for (let frame = 0; frame < 72; frame++) if (characterFrameIndex(frame / 24) === 3) blinkFrames++;
  assert.ok(blinkFrames >= 3 && blinkFrames <= 4, 'Blink must stay brief at 24fps');
});
check('optional PIP compositing selects one exact sprite cell and static fallback stays valid', () => {
  const calls = [], ctx = { fillStyle: '', font: '', measureText: text => ({ width: text.length * 8 }), createLinearGradient: () => ({ addColorStop() {} }), fillRect() {}, drawImage(...args) { calls.push(args); }, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
  const image = { naturalWidth: 1600, naturalHeight: 900 }, p = structuredClone(project);
  p.style.characterInVideo = true;
  const scene = { ...p.scenes[0], duration: 4, motion: settings('still') };
  const sprite = { naturalWidth: 1254, naturalHeight: 1254, src: '/assets/character/pip-idle-sheet.png' };
  drawFrame(ctx, p, scene, image, 720, 1280, .5, sprite);
  const h = 1280 * .24, w = h * 418 / 627;
  const registeredX = 720 - w - 720 * .02 + idleRegistration.frames[3].translation.x / 418 * w;
  assert.deepEqual(calls.at(-1), [sprite, 0, 627, 418, 627, registeredX, 1280 * .40, w, h]);
  for (const frame of idleRegistration.frames) {
    near(frame.footAnchor.x + frame.translation.x, animationMetadata.registration.targetFootAnchorX, .001);
    near(frame.footAnchor.baseline + frame.translation.y, animationMetadata.registration.targetBaseline, .001);
  }
  const original = { naturalWidth: 900, naturalHeight: 1200, src: '/assets/character/director.png' };
  drawFrame(ctx, p, scene, image, 720, 1280, .5, original);
  assert.equal(calls.at(-1).length, 5);
  p.style.characterInVideo = false; calls.length = 0;
  drawFrame(ctx, p, scene, image, 720, 1280, .5, sprite);
  assert.equal(calls.length, 1);
});

await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/motion-tests.json', JSON.stringify({ suite: 'Motion geometry, import/export validation and musical timing', passed: cases.length, total: cases.length, cases }, null, 2));
console.log(`${cases.length}/${cases.length} motion checks passed`);
