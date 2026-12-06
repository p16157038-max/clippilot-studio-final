import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/avatar-rig.ts'], outfile: '.qa/avatar-rig.mjs', bundle: true, packages: 'external', platform: 'node', format: 'esm' });
const { createHW12DirectorRig, updateHW12DirectorRig, HW12_AVATAR_CYCLE_SECONDS, AVATAR_ACTION_CLIPS, sampleAvatarAction, boundedAvatarView } = await import(pathToFileURL(path.resolve('.qa/avatar-rig.mjs')));
const states = ['idle', 'attentive', 'thinking', 'explaining', 'pointing', 'confirming', 'error'];
const cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }
const near = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} != ${b}`);
function snapshot(rig) { rig.root.updateMatrixWorld(true); const values = []; rig.root.traverse(object => values.push(...object.matrixWorld.elements)); return values; }
function equalPose(first, second) { assert.equal(first.length, second.length); first.forEach((value, index) => near(value, second[index])); }

check('HW12 identity is one optical eye, two hollow viewfinder arches and sage triangular scarf on rounded camera', () => {
  const rig = createHW12DirectorRig();
  const objects = []; rig.root.traverse(object => objects.push(object));
  assert.equal(objects.filter(object => object.name === 'Single_optical_eye').length, 1);
  const arches = objects.filter(object => /original_viewfinder_arch$/.test(object.name));
  assert.equal(arches.length, 2); assert.ok(arches.every(arch => arch.geometry.parameters.shapes.holes.length === 1));
  assert.ok(arches.every(arch => arch.position.y > 1));
  assert.ok(rig.head.children.some(child => child.geometry?.type === 'RoundedBoxGeometry'));
  assert.equal(rig.scarf.name, 'Sage_triangular_bandana');
  assert.equal(rig.irisBlades.length, 7);
  const bounds = new THREE.Box3().setFromObject(rig.root); const size = bounds.getSize(new THREE.Vector3());
  assert.ok(size.x > 2 && size.y > 3 && size.z > 1);
  rig.dispose();
});
check('every state closes the declared two-second loop with identical transforms', () => {
  assert.equal(HW12_AVATAR_CYCLE_SECONDS, 2);
  const rig = createHW12DirectorRig();
  for (const state of states) for (const start of [0, .13, .73, 1.41, 1.99]) {
    updateHW12DirectorRig(rig, start, state); const first = snapshot(rig);
    updateHW12DirectorRig(rig, start + HW12_AVATAR_CYCLE_SECONDS, state); equalPose(first, snapshot(rig));
  }
  rig.dispose();
});
check('seven actual task states produce distinct joint and optical poses', () => {
  const rig = createHW12DirectorRig(); const seen = new Set();
  for (const state of states) { updateHW12DirectorRig(rig, .47, state); seen.add(JSON.stringify(snapshot(rig).map(value => +value.toFixed(6)))); }
  assert.equal(seen.size, 7); rig.dispose();
});
check('subframe updates are continuous through the mechanical blink and cycle boundary', () => {
  const rig = createHW12DirectorRig();
  for (const state of states) {
    updateHW12DirectorRig(rig, 0, state); let previous = snapshot(rig), largest = 0;
    for (let sample = 1; sample <= 481; sample++) { updateHW12DirectorRig(rig, sample / 240, state); const next = snapshot(rig); largest = Math.max(largest, ...next.map((value, index) => Math.abs(value - previous[index]))); previous = next; }
    assert.ok(largest < .15, `${state} transform jumped ${largest}`);
  }
  rig.dispose();
});
check('state interpolation begins at the previous pose and ends at the requested pose', () => {
  const rig = createHW12DirectorRig();
  for (const from of states) for (const to of states) {
    updateHW12DirectorRig(rig, .53, from); const previous = snapshot(rig);
    updateHW12DirectorRig(rig, .53, to, { x: 0, y: 0 }, { from, progress: 0 }); equalPose(previous, snapshot(rig));
    updateHW12DirectorRig(rig, .53, to); const next = snapshot(rig);
    updateHW12DirectorRig(rig, .53, to, { x: 0, y: 0 }, { from, progress: 1 }); equalPose(next, snapshot(rig));
  }
  rig.dispose();
});
check('invalid time and pointer values stay finite; extreme pointer values are bounded', () => {
  const rig = createHW12DirectorRig();
  for (const state of states) {
    updateHW12DirectorRig(rig, NaN, state, { x: Infinity, y: NaN }); assert.ok(snapshot(rig).every(Number.isFinite));
    updateHW12DirectorRig(rig, .5, state, { x: 1000, y: -1000 }); const extreme = snapshot(rig);
    updateHW12DirectorRig(rig, .5, state, { x: 1, y: -1 }); equalPose(extreme, snapshot(rig));
  }
  rig.dispose();
});
check('rig disposal releases every unique geometry/material exactly once and detaches its scene', () => {
  const scene = new THREE.Scene(), rig = createHW12DirectorRig(scene);
  const geometries = new Set(), materials = new Set();
  rig.root.traverse(object => { if (object.isMesh) { geometries.add(object.geometry); for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material); } });
  let releasedGeometry = 0, releasedMaterial = 0;
  geometries.forEach(geometry => geometry.addEventListener('dispose', () => releasedGeometry++));
  materials.forEach(material => material.addEventListener('dispose', () => releasedMaterial++));
  rig.dispose(); rig.dispose();
  assert.equal(releasedGeometry, geometries.size); assert.equal(releasedMaterial, materials.size); assert.equal(rig.root.parent, null); assert.ok(!scene.children.includes(rig.root));
});
check('the moving iris stays inside the tinted glass aperture instead of protruding as a fan', () => {
  const rig = createHW12DirectorRig();
  const glass = rig.lens.getObjectByName('Protective_optical_glass');
  assert.ok(glass); assert.ok(glass.position.z > rig.iris.position.z); assert.ok(glass.material.transparent && glass.material.opacity > .8);
  const vertex = new THREE.Vector3(), transform = new THREE.Matrix4();
  for (const state of states) for (const time of [0, .2, .7, 1.42, 1.49, 1.8]) {
    updateHW12DirectorRig(rig, time, state); rig.iris.updateMatrix();
    for (const blade of rig.irisBlades) {
      blade.updateMatrix(); const shape = blade.children[0]; shape.updateMatrix();
      transform.copy(rig.iris.matrix).multiply(blade.matrix).multiply(shape.matrix);
      const positions = shape.geometry.getAttribute('position');
      for (let index = 0; index < positions.count; index++) { vertex.fromBufferAttribute(positions, index).applyMatrix4(transform); assert.ok(Math.hypot(vertex.x, vertex.y) < .55); }
    }
  }
  rig.dispose();
});
const clips = Object.keys(AVATAR_ACTION_CLIPS);
check('forty-two bounded acting clips have distinct meaningful joint or travel performances', () => {
  assert.equal(clips.length, 42);
  const rig = createHW12DirectorRig(), distinct = new Set();
  updateHW12DirectorRig(rig, .53, 'idle'); const baseline = snapshot(rig);
  for (const clip of clips) {
    const meta = AVATAR_ACTION_CLIPS[clip]; assert.ok(meta.duration >= 1 && meta.duration <= 4); assert.ok(meta.labelZh && meta.labelEn);
    updateHW12DirectorRig(rig, .53, 'idle', {x:0,y:0}, undefined, {clip,elapsed:meta.duration*.47});
    const pose = snapshot(rig); assert.ok(pose.every(Number.isFinite));
    assert.ok(pose.some((value,index)=>Math.abs(value-baseline[index])>.05), `${clip} is only a negligible sway`);
    distinct.add(JSON.stringify(pose.map(value=>+value.toFixed(5))));
  }
  assert.equal(distinct.size, clips.length); rig.dispose();
});
check('acting clips settle exactly to the current intent and zero weight preserves all baseline transforms', () => {
  const rig = createHW12DirectorRig();
  for (const state of states) for (const clip of clips) {
    updateHW12DirectorRig(rig,.61,state); const baseline = snapshot(rig);
    updateHW12DirectorRig(rig,.61,state,{x:0,y:0},undefined,{clip,elapsed:AVATAR_ACTION_CLIPS[clip].duration}); equalPose(baseline,snapshot(rig));
    updateHW12DirectorRig(rig,.61,state,{x:0,y:0},undefined,{clip,elapsed:AVATAR_ACTION_CLIPS[clip].duration*.4,weight:0}); equalPose(baseline,snapshot(rig));
    updateHW12DirectorRig(rig,.61,state,{x:0,y:0},undefined,{clip,elapsed:999}); equalPose(baseline,snapshot(rig));
  }
  rig.dispose();
});
check('entry travels into place with alternating planted and lifted articulated feet', () => {
  const duration = AVATAR_ACTION_CLIPS.enter.duration, samples = Array.from({length:121},(_,index)=>sampleAvatarAction('enter',index/120*duration));
  near(samples[0].x,-.9); near(samples.at(-1).x,0);
  assert.ok(samples.some(pose=>pose.leftFootY>.10) && samples.some(pose=>pose.rightFootY>.10));
  assert.ok(samples.some(pose=>Math.abs(pose.leftFootX)>.12) && samples.some(pose=>Math.abs(pose.rightFootX)>.12));
  assert.ok(samples.every(pose=>Math.min(pose.leftFootY,pose.rightFootY)<1e-10), 'both feet must not float together during walking');
  const rig = createHW12DirectorRig();
  updateHW12DirectorRig(rig,.3,'idle',{x:0,y:0},undefined,{clip:'enter',elapsed:.55});
  assert.ok(Math.abs(rig.leftFoot.position.y-rig.rightFoot.position.y)>.02);
  assert.ok(rig.root.position.x<-.4); rig.dispose();
});
check('an acting clip temporarily owns its joints instead of doubling an existing raised-arm intent', () => {
  const rig=createHW12DirectorRig();
  for(const clip of clips) {
    const elapsed=AVATAR_ACTION_CLIPS[clip].duration*.47;
    updateHW12DirectorRig(rig,.37,'idle',{x:0,y:0},undefined,{clip,elapsed}); const directed=snapshot(rig);
    for(const state of states) {
      updateHW12DirectorRig(rig,.37,state,{x:0,y:0},undefined,{clip,elapsed}); equalPose(directed,snapshot(rig));
      assert.ok(Math.abs(rig.leftArm.rotation.z)<2.8 && Math.abs(rig.rightArm.rotation.z)<2.8);
    }
  }
  rig.dispose();
});
check('directional attention moves the intended arm and head toward the selected side', () => {
  const rig = createHW12DirectorRig(); const point = new THREE.Vector3();
  updateHW12DirectorRig(rig,.4,'idle'); rig.root.updateMatrixWorld(true);
  const originalLeft=rig.leftElbow.getWorldPosition(point.clone()).x, originalRight=rig.rightElbow.getWorldPosition(point.clone()).x;
  updateHW12DirectorRig(rig,.4,'idle',{x:0,y:0},undefined,{clip:'point-left',elapsed:1.1}); rig.root.updateMatrixWorld(true);
  assert.ok(rig.leftElbow.getWorldPosition(point.clone()).x<originalLeft-.10); assert.ok(rig.head.rotation.y<0);
  updateHW12DirectorRig(rig,.4,'idle',{x:0,y:0},undefined,{clip:'point-right',elapsed:1.1}); rig.root.updateMatrixWorld(true);
  assert.ok(rig.rightElbow.getWorldPosition(point.clone()).x>originalRight+.10); assert.ok(rig.head.rotation.y>0); rig.dispose();
});
check('one-shot anticipation, acting and settling remain continuous at animation frame boundaries', () => {
  const rig = createHW12DirectorRig();
  for (const clip of clips) {
    const duration = AVATAR_ACTION_CLIPS[clip].duration;
    updateHW12DirectorRig(rig,.47,'idle',{x:0,y:0},undefined,{clip,elapsed:0}); let previous=snapshot(rig),largest=0;
    for(let frame=1;frame<=Math.ceil(duration*240)+1;frame++) {
      updateHW12DirectorRig(rig,.47,'idle',{x:0,y:0},undefined,{clip,elapsed:frame/240}); const next=snapshot(rig);
      largest=Math.max(largest,...next.map((value,index)=>Math.abs(value-previous[index]))); previous=next;
    }
    assert.ok(largest<.15, `${clip} jumped ${largest}`);
    updateHW12DirectorRig(rig,.47,'idle'); equalPose(snapshot(rig),previous);
  }
  rig.dispose();
});
check('seeking a performance is deterministic and invalid performance inputs never poison the rig', () => {
  const rig=createHW12DirectorRig();
  for(const clip of clips) {
    updateHW12DirectorRig(rig,.29,'attentive',{x:.2,y:-.1},undefined,{clip,elapsed:AVATAR_ACTION_CLIPS[clip].duration*.38}); const first=snapshot(rig);
    updateHW12DirectorRig(rig,1.4,'thinking',{x:-.8,y:.4},undefined,{clip:'enter',elapsed:.33});
    updateHW12DirectorRig(rig,.29,'attentive',{x:.2,y:-.1},undefined,{clip,elapsed:AVATAR_ACTION_CLIPS[clip].duration*.38}); equalPose(first,snapshot(rig));
    for(const elapsed of [NaN,Infinity,-Infinity,-.4]) {updateHW12DirectorRig(rig,.4,'idle',{x:0,y:0},undefined,{clip,elapsed,weight:NaN}); assert.ok(snapshot(rig).every(Number.isFinite));}
  }
  assert.ok(Object.values(sampleAvatarAction('constructor',.3)).every(value=>value===0)); rig.dispose();
});
check('showcase orbit clamps yaw and pitch and normalizes nonfinite controls independently', () => {
  assert.deepEqual(boundedAvatarView(0,0),{yaw:0,pitch:0});
  assert.deepEqual(boundedAvatarView(100,-100),{yaw:Math.PI,pitch:-.4});
  assert.deepEqual(boundedAvatarView(-100,100),{yaw:-Math.PI,pitch:.4});
  assert.deepEqual(boundedAvatarView(NaN,Infinity),{yaw:0,pitch:0});
  assert.deepEqual(boundedAvatarView(.7,-.1),{yaw:.7,pitch:-.1});
});
check('pointer attention turns the optical lens and head without moving the feet off their marks', () => {
  const rig=createHW12DirectorRig();
  updateHW12DirectorRig(rig,.4,'attentive',{x:0,y:0}); const left=rig.leftFoot.position.clone(),right=rig.rightFoot.position.clone();
  updateHW12DirectorRig(rig,.4,'attentive',{x:1,y:.6});
  assert.ok(rig.head.rotation.y>.10 && rig.lens.rotation.y>.06 && rig.lens.rotation.x>.02);
  assert.ok(rig.leftFoot.position.equals(left) && rig.rightFoot.position.equals(right));
  updateHW12DirectorRig(rig,.4,'attentive',{x:-1,y:-.6});
  assert.ok(rig.head.rotation.y<-.10 && rig.lens.rotation.y<-.06 && rig.lens.rotation.x<-.02); rig.dispose();
});
check('high five has preparation, a forward reach, a contact recoil and a settled release', () => {
  const duration=AVATAR_ACTION_CLIPS['high-five'].duration;
  const prepare=sampleAvatarAction('high-five',.12*duration),reach=sampleAvatarAction('high-five',.43*duration),contact=sampleAvatarAction('high-five',.53*duration);
  assert.ok(prepare.rightArm<reach.rightArm && reach.rightArm>1.4);
  assert.ok(reach.z>.15 && contact.z<reach.z);
  assert.ok(contact.nod>reach.nod && Math.abs(contact.scarf)>Math.abs(reach.scarf));
  assert.ok(Object.values(sampleAvatarAction('high-five',duration)).every(value=>value===0));
});
check('a complete turn uses alternating footwork and covers the full orientation before settling', () => {
  const duration=AVATAR_ACTION_CLIPS['turn-around'].duration;
  const samples=Array.from({length:181},(_,index)=>sampleAvatarAction('turn-around',index/180*duration));
  assert.ok(samples.some(pose=>pose.yaw>Math.PI*1.95));
  assert.ok(samples.some(pose=>pose.leftFootY>.08) && samples.some(pose=>pose.rightFootY>.08));
  assert.ok(samples.every(pose=>Math.min(pose.leftFootY,pose.rightFootY)<1e-10));
  assert.ok(Object.values(samples.at(-1)).every(value=>value===0));
});
check('enabling the live layer at rest preserves existing states and authored acting exactly', () => {
  const rig=createHW12DirectorRig();
  const neutral=Object.fromEntries(['rootX','rootY','rootZ','yaw','tilt','headYaw','headNod','scarf','scarfYaw','slate','slatePitch','leftFootX','rightFootX','leftFootY','rightFootY','leftFootPitch','rightFootPitch','leftArm','rightArm','iris'].map(key=>[key,0]));
  for(const state of states) for(const clip of [undefined,'jump','catch-spark']) {
    const action=clip?{clip,elapsed:AVATAR_ACTION_CLIPS[clip].duration*.42}:undefined;
    updateHW12DirectorRig(rig,.47,state,{x:.3,y:-.2},undefined,action); const original=snapshot(rig);
    updateHW12DirectorRig(rig,.47,state,{x:.3,y:-.2},undefined,action,neutral); equalPose(original,snapshot(rig));
  }
  rig.dispose();
});
const result = { suite: 'Original HW12 camera rig, continuous acting clips and resource lifecycle', passed: cases.length, total: cases.length, cycleSeconds: HW12_AVATAR_CYCLE_SECONDS, states, actingClips: Object.fromEntries(clips.map(clip=>[clip,AVATAR_ACTION_CLIPS[clip].duration])), cases, scope: 'Pure Node scene graph, deterministic motion and pose tests; no GPU pixels, frame-rate, browser interaction, context restore or atlas generation claimed.' };
await fs.writeFile('docs/evidence/avatar-rig-tests.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
