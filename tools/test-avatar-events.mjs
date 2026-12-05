import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/avatar-events.ts'], outfile: '.qa/avatar-events.mjs', bundle: true, packages: 'external', platform: 'node', format: 'esm' });
const { createDirectorActionQueue, emitDirectorAction, subscribeDirectorActions, clearDirectorActions } = await import(pathToFileURL(path.resolve('.qa/avatar-events.mjs')));
const cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }
const event = (clip, id, createdAt = 0, source = 'workspace') => ({ clip, id, createdAt, source });

check('one-shot performances finish and return control to the baseline actor', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('greet', 'first'), 0);
  assert.equal(player.tick(0).performance.clip, 'greet');
  assert.ok(player.tick(400).progress > 0);
  assert.equal(player.tick(7000), null);
  assert.equal(player.snapshot().current, null);
});
check('duplicate UI deliveries and repeated clicks do not restart an active gesture', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('greet', 'first'), 0);
  assert.equal(player.enqueue(event('greet', 'first'), 200), false);
  assert.equal(player.enqueue(event('greet', 'second', 250), 250), false);
  assert.equal(player.tick(500).performance.elapsed, .5);
});
check('rapid inputs remain bounded and keep the newest meaningful pending actions', () => {
  const player = createDirectorActionQueue(2); player.enqueue(event('inspect', 'active'), 0);
  for (let index = 1; index <= 40; index++) player.enqueue(event(index % 2 ? 'look-left' : 'look-right', 'rapid-' + index, index, 'control-' + index % 3), index);
  assert.equal(player.snapshot().pending.length, 2);
  assert.deepEqual(player.snapshot().pending.map(item => item.id).sort(), ['rapid-39', 'rapid-40']);
});
check('urgent cautions settle the previous action rather than snapping its joints', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('greet', 'hello'), 0);
  player.enqueue(event('caution', 'problem', 500), 500);
  assert.equal(player.tick(500).performance.clip, 'greet');
  assert.equal(player.tick(590).performance.weight, .5);
  const next = player.tick(680); assert.equal(next.performance.clip, 'caution'); assert.equal(next.progress, 0);
});
check('the newest different action from one workflow replaces its old inspection with a smooth settle', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('inspect', 'old-inspection', 0, 'director-room'), 0);
  player.enqueue(event('present', 'new-proposal', 500, 'director-room'), 500);
  assert.equal(player.tick(590).performance.clip, 'inspect'); assert.equal(player.tick(590).performance.weight, .5);
  const next = player.tick(680); assert.equal(next.performance.clip, 'present'); assert.equal(next.progress, 0);
  player.enqueue(event('point-right', 'latest-selection', 700, 'director-room'), 700);
  assert.deepEqual(player.snapshot().pending.map(item => item.id), ['latest-selection']);
  assert.equal(player.tick(880).performance.clip, 'point-right');
});
check('actual narration suppresses decorative acting and defers a current workflow response', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('greet', 'hello'), 0);
  player.enqueue(event('present', 'current-idea', 150), 150, true);
  assert.equal(player.tick(160, true).performance.clip, 'greet');
  assert.equal(player.tick(340, true), null);
  assert.equal(player.tick(341, false).performance.clip, 'present');
});
check('old deferred actions expire instead of appearing after a long spoken answer', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('celebrate', 'old-success'), 0, true);
  assert.equal(player.tick(9000, true), null);
  assert.equal(player.tick(9001, false), null);
});
check('visibility clearing prevents an old result from replaying after returning to a stage', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('inspect', 'active'), 0); player.enqueue(event('approve', 'queued', 10), 10);
  player.clear(); assert.equal(player.tick(100), null); assert.deepEqual(player.snapshot().pending, []);
});
check('manual stop clears pending work and fades the active performance to rest', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('present', 'active'), 0); player.enqueue(event('look-left', 'queued', 10, 'other-control'), 10);
  player.cancel(500); assert.equal(player.tick(590).performance.weight, .5);
  assert.equal(player.tick(680), null); assert.deepEqual(player.snapshot().pending, []);
});
check('a real workflow takes priority over a welcome sequence', () => {
  const player = createDirectorActionQueue(); player.enqueue(event('enter', 'welcome-enter', 0, 'welcome'), 0); player.enqueue(event('greet', 'welcome-greet', 0, 'welcome'), 0);
  player.enqueue(event('present', 'user-choice', 50), 50);
  assert.equal(player.snapshot().pending.some(item => item.id === 'welcome-greet'), false);
  assert.equal(player.tick(230).performance.clip, 'present');
});
check('scoped UI events, private actor taps, broadcasts and cancellation have independent lifecycles', () => {
  const previousWindow = globalThis.window; globalThis.window = new EventTarget();
  const received = [], other = []; let canceled = 0;
  const stop = subscribeDirectorActions(value => received.push(value.clip), ['room', 'private-actor'], () => canceled++);
  const stopOther = subscribeDirectorActions(value => other.push(value.clip), 'gallery');
  try {
    emitDirectorAction({ clip: 'present', target: 'room' }); emitDirectorAction({ clip: 'greet', target: 'private-actor' }); emitDirectorAction({ clip: 'inspect' });
    assert.deepEqual(received, ['present', 'greet', 'inspect']); assert.deepEqual(other, ['inspect']);
    clearDirectorActions('gallery'); assert.equal(canceled, 0); clearDirectorActions('room'); assert.equal(canceled, 1);
    stop(); emitDirectorAction({ clip: 'caution' }); clearDirectorActions('room');
    assert.equal(received.length, 3); assert.equal(canceled, 1);
    assert.equal(emitDirectorAction({ clip: 'unknown-action' }), null);
  } finally { stop(); stopOther(); if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow; }
});

const result = { suite: 'Local action delivery and bounded character performance scheduling', passed: cases.length, total: cases.length, cases, scope: 'Pure scheduler and controlled EventTarget tests; actual WebGL pixels and browser interactions are verified separately' };
await fs.writeFile('docs/evidence/avatar-events-tests.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
