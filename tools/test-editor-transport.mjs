import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/editorTransport.ts'], outfile: '.qa/editor-transport.mjs', bundle: true, platform: 'node', format: 'esm' });
const { EDITOR_FPS, sceneFrameCount, editorDuration, sceneStartTime, editorPosition, seekEditorScene } = await import(pathToFileURL(path.resolve('.qa/editor-transport.mjs')));
const scenes = Object.freeze([
  Object.freeze({ id: 'opening', duration: 3 }),
  Object.freeze({ id: 'detail', duration: 2 }),
  Object.freeze({ id: 'closing', duration: 4 }),
]);
const cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }

check('pause preserves the current frame and visible shot instead of the earlier selection', () => {
  const playingPosition = editorPosition(scenes, 4.5);
  const pausedPosition = editorPosition(scenes, playingPosition.time);
  assert.deepEqual(pausedPosition, { time: 4.5, sceneId: 'detail', index: 1, localTime: 1.5 });
  assert.deepEqual(pausedPosition, playingPosition);
});
check('scrubbing to a cut selects the next shot and a frame before it remains in the previous shot', () => {
  assert.deepEqual(editorPosition(scenes, 3), { time: 3, sceneId: 'detail', index: 1, localTime: 0 });
  assert.deepEqual(editorPosition(scenes, 5), { time: 5, sceneId: 'closing', index: 2, localTime: 0 });
  assert.equal(editorPosition(scenes, 3 - 1 / EDITOR_FPS).sceneId, 'opening');
});
check('seeking the film endpoint remains in the final shot and is stable when paused', () => {
  const endpoint = editorPosition(scenes, editorDuration(scenes));
  assert.deepEqual(endpoint, { time: 9, sceneId: 'closing', index: 2, localTime: 4 });
  assert.deepEqual(editorPosition(scenes, endpoint.time), endpoint);
});
check('non-finite and out-of-range times always resolve to a bounded usable position', () => {
  const start = { time: 0, sceneId: 'opening', index: 0, localTime: 0 };
  const end = { time: 9, sceneId: 'closing', index: 2, localTime: 4 };
  for (const time of [NaN, -Infinity, -10]) assert.deepEqual(editorPosition(scenes, time), start);
  for (const time of [Infinity, 100]) assert.deepEqual(editorPosition(scenes, time), end);
});
check('fractional durations quantize per shot to the same cuts as export instead of rounding their sum', () => {
  const fractional = [{ id: 'a', duration: 1.021 }, { id: 'b', duration: 1.021 }, { id: 'c', duration: 1.021 }];
  assert.equal(editorDuration(fractional), 75 / 24);
  assert.notEqual(editorDuration(fractional), Math.round(fractional.reduce((sum, scene) => sum + scene.duration, 0) * 24) / 24);
  assert.equal(sceneStartTime(fractional, 'b'), 25 / 24);
  assert.equal(sceneStartTime(fractional, 'c'), 50 / 24);
  assert.deepEqual(editorPosition(fractional, 50 / 24), { time: 50 / 24, sceneId: 'c', index: 2, localTime: 0 });
});
check('subframe scrubs resolve to the displayed frame and exact frame timestamps survive roundoff', () => {
  assert.equal(editorPosition(scenes, 1.07).time, 25 / 24);
  for (let frame = 0; frame <= 9 * EDITOR_FPS; frame++) assert.equal(editorPosition(scenes, frame / EDITOR_FPS).time, frame / EDITOR_FPS);
});
check('a reordered scene remains selected by id and receives its new start time', () => {
  const reordered = [scenes[2], scenes[0], scenes[1]];
  assert.deepEqual(seekEditorScene(reordered, 'detail', 1), { time: 7, sceneId: 'detail', index: 2, localTime: 0 });
  assert.deepEqual(seekEditorScene(reordered, 'closing', 2), { time: 0, sceneId: 'closing', index: 0, localTime: 0 });
});
check('deleting the selected scene falls forward at its prior index, or back from the removed last shot', () => {
  assert.deepEqual(seekEditorScene([scenes[0], scenes[2]], 'detail', 1), { time: 3, sceneId: 'closing', index: 1, localTime: 0 });
  assert.deepEqual(seekEditorScene([scenes[0], scenes[1]], 'closing', 2), { time: 3, sceneId: 'detail', index: 1, localTime: 0 });
  assert.equal(seekEditorScene(scenes, 'missing', -50).sceneId, 'opening');
  assert.equal(seekEditorScene(scenes, 'missing', NaN).sceneId, 'opening');
});
check('empty timelines and missing ids are safe without inventing a scene', () => {
  assert.equal(editorDuration([]), 0);
  assert.equal(sceneStartTime([], 'missing'), 0);
  assert.equal(sceneStartTime(scenes, 'missing'), 0);
  for (const time of [-1, 0, 10, NaN, Infinity]) assert.deepEqual(editorPosition([], time), { time: 0, sceneId: '', index: -1, localTime: 0 });
  assert.deepEqual(seekEditorScene([], 'missing', 10), { time: 0, sceneId: '', index: -1, localTime: 0 });
});
check('temporary invalid durations remain navigable without mutating authored scene data', () => {
  const invalid = Object.freeze([0, -1, NaN, Infinity, .001, Number.MAX_VALUE].map((duration, index) => Object.freeze({ id: `s${index}`, duration })));
  for (const scene of invalid) assert.equal(sceneFrameCount(scene), 1);
  assert.equal(editorDuration(invalid), 6 / 24);
  assert.deepEqual(seekEditorScene(invalid, 's3'), { time: 3 / 24, sceneId: 's3', index: 3, localTime: 0 });
  assert.equal(scenes[0].duration, 3);
  assert.equal(invalid[2].duration, NaN);
});

await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/editor-transport-tests.json', JSON.stringify({ suite: 'Editor transport frame positioning and selection continuity', passed: cases.length, total: cases.length, cases }, null, 2));
console.log(`${cases.length}/${cases.length} editor transport checks passed`);
