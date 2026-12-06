import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sampleAvatarAction, type AvatarPerformance } from './avatar-performance';
import type { AvatarLivePose } from './avatar-dynamics';
export { AVATAR_ACTION_CLIPS, sampleAvatarAction, type AvatarActionClip, type AvatarPerformance } from './avatar-performance';

/** Original procedural reinterpretation of the user's HW12 camera mascot 小映. */
export type AvatarIntent = 'idle' | 'attentive' | 'thinking' | 'explaining' | 'pointing' | 'confirming' | 'error';
export const HW12_AVATAR_CYCLE_SECONDS = 2;
export interface AvatarPointer { x: number; y: number }
export interface HW12DirectorRig {
  root: THREE.Group;
  head: THREE.Group;
  lens: THREE.Group;
  iris: THREE.Group;
  scarf: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  irisBlades: THREE.Group[];
  focusRing: THREE.Group;
  slate: THREE.Group;
  dispose: () => void;
}

function roundedPath<T extends THREE.Path>(path: T, width: number, height: number, radius: number): T {
  const x = -width / 2, y = -height / 2;
  return path.moveTo(x + radius, y).lineTo(x + width - radius, y).quadraticCurveTo(x + width, y, x + width, y + radius)
    .lineTo(x + width, y + height - radius).quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
    .lineTo(x + radius, y + height).quadraticCurveTo(x, y + height, x, y + height - radius)
    .lineTo(x, y + radius).quadraticCurveTo(x, y, x + radius, y) as T;
}

export function createHW12DirectorRig(scene?: THREE.Object3D): HW12DirectorRig {
  const root = new THREE.Group(); root.name = 'HW12_XiaoYing_Original_Director';
  const cream = new THREE.MeshPhysicalMaterial({ color: '#f1e8d4', roughness: .27, metalness: .08, clearcoat: .7, clearcoatRoughness: .28 });
  const inset = new THREE.MeshPhysicalMaterial({ color: '#fff4dc', roughness: .31, metalness: .03, clearcoat: .45 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#c8a06b', metalness: .87, roughness: .25, clearcoat: .22 });
  const goldLight = new THREE.MeshStandardMaterial({ color: '#ebc88b', metalness: .75, roughness: .3 });
  const navy = new THREE.MeshPhysicalMaterial({ color: '#172838', roughness: .39, metalness: .21, clearcoat: .4 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#14212e', roughness: .7 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#102b39', metalness: .35, roughness: .09, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5 });
  const sage = new THREE.MeshPhysicalMaterial({ color: '#6c9b87', roughness: .89, metalness: 0, sheen: .45, sheenRoughness: .85, sheenColor: new THREE.Color('#adc1ad'), side: THREE.DoubleSide });
  const seam = new THREE.MeshStandardMaterial({ color: '#c4d2b5', roughness: 1 });
  const irisMaterials = ['#1a2d3a', '#213748', '#142b3b'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .4, metalness: .64, side: THREE.DoubleSide }));
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, position: [number, number, number] = [0, 0, 0]) => {
    const item = new THREE.Mesh(geometry, material); item.position.set(...position); item.castShadow = true; item.receiveShadow = true; parent.add(item); return item;
  };
  const box = (w: number, h: number, d: number, radius: number, material: THREE.Material, parent: THREE.Object3D, position: [number, number, number] = [0, 0, 0]) => mesh(new RoundedBoxGeometry(w, h, d, 5, radius), material, parent, position);
  const torus = (r: number, thickness: number, material: THREE.Material, parent: THREE.Object3D, position: [number, number, number]) => mesh(new THREE.TorusGeometry(r, thickness, 12, 72), material, parent, position);
  const cylinder = (r: number, depth: number, material: THREE.Material, parent: THREE.Object3D, position: [number, number, number]) => {
    const item = mesh(new THREE.CylinderGeometry(r, r, depth, 72), material, parent, position); item.rotation.x = Math.PI / 2; return item;
  };
  const torso = box(1.65, 1.13, .95, .23, cream, root, [0, .07, 0]); torso.name = 'Ceramic_torso';
  const head = new THREE.Group(); head.name = 'Original_rounded_camera_head'; head.position.y = 1.31; root.add(head);
  box(2.35, 1.85, 1.06, .31, cream, head);
  box(1.98, 1.46, .05, .24, inset, head, [0, -.015, .526]);
  // A fine brass seam and shaded rear shell give the case a machined object scale.
  box(2.19, 1.68, .035, .27, gold, head, [0, .01, -.485]);
  box(2.10, 1.58, .055, .24, navy, head, [0, .01, -.525]);
  for (const side of [-1, 1]) {
    const shape = roundedPath(new THREE.Shape(), .63, .58, .20);
    shape.holes.push(roundedPath(new THREE.Path(), .36, .34, .10));
    const arch = mesh(new THREE.ExtrudeGeometry(shape, { depth: .15, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .025, bevelThickness: .025, curveSegments: 12 }), gold, head, [side * .64, 1.105, -.08]);
    arch.name = side < 0 ? 'Left_original_viewfinder_arch' : 'Right_original_viewfinder_arch';
    const button = cylinder(.12, .065, goldLight, head, [side * .81, .905, .15]); button.rotation.x = 0;
    const screw = cylinder(.027, .016, gold, head, [side * .89, -.62, .57]); screw.name = 'Case_fastener';
  }
  const lens = new THREE.Group(); lens.name = 'Single_optical_eye'; lens.position.set(0, -.01, .54); head.add(lens);
  cylinder(.78, .13, gold, lens, [0, 0, .04]);
  cylinder(.705, .16, navy, lens, [0, 0, .14]);
  torus(.725, .045, goldLight, lens, [0, 0, .15]);
  const focusRing = new THREE.Group(); lens.add(focusRing);
  torus(.665, .038, gold, focusRing, [0, 0, .24]);
  const tickGeometry = new THREE.BoxGeometry(.012, .047, .008);
  const ticks = new THREE.InstancedMesh(tickGeometry, goldLight, 32); const tickTransform = new THREE.Object3D();
  for (let index = 0; index < 32; index++) { const angle = index / 32 * Math.PI * 2; tickTransform.position.set(Math.sin(angle) * .666, Math.cos(angle) * .666, .278); tickTransform.rotation.z = -angle; tickTransform.updateMatrix(); ticks.setMatrixAt(index, tickTransform.matrix); }
  focusRing.add(ticks);
  cylinder(.607, .075, glass, lens, [0, 0, .255]);
  torus(.57, .016, navy, lens, [0, 0, .30]);
  cylinder(.52, .015, rubber, lens, [0, 0, .305]);
  const iris = new THREE.Group(); iris.position.z = .32; iris.scale.setScalar(.60); lens.add(iris);
  const bladeShape = new THREE.Shape().moveTo(-.035, -.12).lineTo(.46, -.28).quadraticCurveTo(.64, -.09, .55, .19).lineTo(.11, .17).closePath();
  const bladeGeometry = new THREE.ShapeGeometry(bladeShape, 10);
  const irisBlades: THREE.Group[] = [];
  for (let index = 0; index < 7; index++) { const blade = new THREE.Group(); blade.rotation.z = index / 7 * Math.PI * 2; mesh(bladeGeometry, irisMaterials[index % 3], blade); iris.add(blade); irisBlades.push(blade); }
  // Keep the shutter inside the optic and beneath tinted protective glass, never exposed as a fan.
  const opticalGlass = new THREE.MeshPhysicalMaterial({ color: '#081923', metalness: .24, roughness: .075, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1.25, transparent: true, opacity: .88, depthWrite: false });
  const cap = cylinder(.55, .012, opticalGlass, lens, [0, 0, .352]); cap.name = 'Protective_optical_glass';
  const reflection = mesh(new THREE.SphereGeometry(.09, 20, 12), new THREE.MeshBasicMaterial({ color: '#f8dfae', transparent: true, opacity: .94 }), lens, [.235, .235, .373]); reflection.scale.set(1, 1.25, .14);
  const softReflection = mesh(new THREE.SphereGeometry(.16, 24, 16), new THREE.MeshBasicMaterial({ color: '#a3cbd0', transparent: true, opacity: .13 }), lens, [-.16, -.16, .370]); softReflection.scale.set(1.2, .35, .08); softReflection.rotation.z = -.4;
  // The sage triangle and tied tails are the recognisable HW12 bandana.
  const scarf = new THREE.Group(); scarf.name = 'Sage_triangular_bandana'; scarf.position.set(0, .49, .50); root.add(scarf);
  box(1.75, .21, .21, .085, sage, scarf, [0, .16, -.025]);
  const triangle = new THREE.Shape().moveTo(-.89, .17).quadraticCurveTo(0, .04, .89, .17).lineTo(.27, -.54).quadraticCurveTo(.20, -.61, .12, -.54).closePath();
  const bandana = mesh(new THREE.ExtrudeGeometry(triangle, { depth: .035, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 12 }), sage, scarf, [0, 0, .06]); bandana.rotation.y = -.035;
  const stitching = new THREE.CatmullRomCurve3([new THREE.Vector3(-.79, .11, .14), new THREE.Vector3(-.25, -.18, .15), new THREE.Vector3(.20, -.50, .15), new THREE.Vector3(.79, .10, .15)]);
  mesh(new THREE.TubeGeometry(stitching, 36, .006, 5, false), seam, scarf);
  const knot = box(.25, .22, .22, .08, sage, scarf, [-.88, .12, -.01]); knot.rotation.z = -.3;
  const tailShape = new THREE.Shape().moveTo(0, 0).quadraticCurveTo(-.32, .24, -.63, .09).lineTo(-.42, -.13).quadraticCurveTo(-.20, -.18, 0, 0);
  const tail = mesh(new THREE.ExtrudeGeometry(tailShape, { depth: .025, bevelEnabled: true, bevelThickness: .016, bevelSize: .016, bevelSegments: 2 }), sage, scarf, [-.94, .05, -.08]); tail.rotation.y = .12;
  const tailTwo = tail.clone(); tailTwo.rotation.z = .66; tailTwo.position.y -= .10; scarf.add(tailTwo);
  const makeArm = (side: number) => {
    const shoulder = new THREE.Group(); shoulder.position.set(side * .95, .30, .07); root.add(shoulder);
    const upper = mesh(new THREE.CapsuleGeometry(.16, .32, 6, 16), cream, shoulder, [0, -.22, 0]); upper.name = 'Ceramic_upper_arm';
    torus(.147, .018, gold, shoulder, [0, -.39, 0]).rotation.x = Math.PI / 2;
    const elbow = new THREE.Group(); elbow.position.y = -.41; shoulder.add(elbow);
    const forearm = mesh(new THREE.CapsuleGeometry(.145, .20, 6, 16), navy, elbow, [0, -.13, .03]); forearm.rotation.x = -.15;
    const hand = mesh(new THREE.SphereGeometry(.205, 24, 16), navy, elbow, [0, -.33, .05]); hand.scale.set(.9, 1.05, .85);
    const thumb = mesh(new THREE.CapsuleGeometry(.075, .10, 4, 12), navy, elbow, [-side * .14, -.28, .17]); thumb.rotation.z = side * .45;
    return { shoulder, elbow };
  };
  const left = makeArm(-1), right = makeArm(1);
  const stylus = new THREE.Group(); stylus.position.set(-.03, -.31, .15); stylus.rotation.z = -.38; right.elbow.add(stylus);
  const shaft = mesh(new THREE.CylinderGeometry(.025, .025, .73, 12), goldLight, stylus, [0, .31, 0]); shaft.name = 'Director_stylus';
  mesh(new THREE.ConeGeometry(.029, .11, 12), navy, stylus, [0, .73, 0]);
  mesh(new THREE.SphereGeometry(.04, 12, 8), gold, stylus, [0, -.07, 0]);
  const slate = new THREE.Group(); slate.position.set(-.15, -.06, .79); slate.rotation.z = -.08; root.add(slate);
  box(.96, .59, .075, .075, navy, slate);
  box(.86, .025, .01, .01, goldLight, slate, [0, .13, .045]);
  box(.57, .017, .01, .007, gold, slate, [-.14, .01, .045]);
  box(.39, .017, .01, .007, gold, slate, [-.23, -.09, .045]);
  for (let i = 0; i < 4; i++) { const slash = box(.105, .09, .015, .01, i % 2 ? cream : gold, slate, [-.31 + i * .21, .26, .046]); slash.rotation.z = -.40; }
  const makeFoot = (side: number) => { const group = new THREE.Group(); group.position.set(side * .45, -.68, .08); root.add(group); const boot = mesh(new THREE.CapsuleGeometry(.245, .22, 6, 20), navy, group, [0, 0, .06]); boot.scale.set(.95, 1, 1.25); box(.47, .065, .55, .035, rubber, group, [0, -.30, .10]); return group; };
  const leftFoot = makeFoot(-1), rightFoot = makeFoot(1);
  let disposed = false;
  const rig: HW12DirectorRig = { root, head, lens, iris, scarf, leftArm: left.shoulder, rightArm: right.shoulder, leftElbow: left.elbow, rightElbow: right.elbow, leftFoot, rightFoot, irisBlades, focusRing, slate, dispose: () => {
    if (disposed) return; disposed = true;
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    root.traverse(object => { if (object instanceof THREE.Mesh) { geometries.add(object.geometry); for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material); } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose()); root.removeFromParent();
  } };
  updateHW12DirectorRig(rig, 0, 'idle'); scene?.add(root); return rig;
}

interface Pose { bob: number; yaw: number; tilt: number; nod: number; left: number; right: number; leftElbow: number; rightElbow: number; iris: number; focus: number; scarf: number; slate: number }
function poseAt(time: number, state: AvatarIntent, pointer: AvatarPointer): Pose {
  const phase = time / HW12_AVATAR_CYCLE_SECONDS * Math.PI * 2;
  const breathe = Math.sin(phase), gesture = Math.sin(phase);
  const pose: Pose = { bob: breathe * .021, yaw: -.14 + pointer.x * .19, tilt: Math.sin(phase) * .014 - pointer.x * .035, nod: pointer.y * .09, left: -.38, right: .38, leftElbow: -.45, rightElbow: -.30, iris: .76, focus: Math.sin(phase) * .025, scarf: Math.sin(phase) * .025, slate: -.08 };
  if (state === 'attentive') { pose.nod -= .045; pose.yaw += .035; pose.iris = .91; pose.right = .59; }
  if (state === 'thinking') { pose.tilt -= .09; pose.nod += .07; pose.right = 1.30; pose.rightElbow = -1.1; pose.iris = .48 + Math.sin(phase * 2) * .04; pose.focus = Math.sin(phase) * .16; }
  if (state === 'explaining') { pose.right = 1.01 + gesture * .12; pose.rightElbow = -.68 + Math.sin(phase * 2) * .10; pose.left = -.48; pose.nod += Math.sin(phase * 2) * .025; pose.iris = .83 + Math.sin(phase * 3) * .035; }
  if (state === 'pointing') { pose.right = 1.40 + Math.sin(phase) * .035; pose.rightElbow = -.38; pose.yaw += .12; pose.tilt -= .025; pose.iris = .93; }
  if (state === 'confirming') { const nod = Math.sin(phase * 2); pose.nod += nod * .065; pose.right = 1.12; pose.rightElbow = -.82; pose.bob += Math.sin(phase) * .018; pose.iris = .95; }
  if (state === 'error') { pose.tilt += .10; pose.nod += .035; pose.yaw += Math.sin(phase * 2) * .035; pose.iris = .39; pose.left = -.68; pose.right = .69; }
  // A short mechanical iris blink; it closes inside the lens, not the whole body.
  const blinkPhase = ((time + .08) % HW12_AVATAR_CYCLE_SECONDS) / HW12_AVATAR_CYCLE_SECONDS;
  if (blinkPhase > .72 && blinkPhase < .79) pose.iris *= 1 - Math.sin((blinkPhase - .72) / .07 * Math.PI) * .95;
  return pose;
}

/** Same input time and intent always produce the same pose; usable for atlas/video rendering. */
export function updateHW12DirectorRig(rig: HW12DirectorRig, timeSeconds: number, state: AvatarIntent = 'idle', pointer: AvatarPointer = { x: 0, y: 0 }, transition?: { from: AvatarIntent; progress: number }, performance?: AvatarPerformance, livePose?: AvatarLivePose): void {
  const time = Number.isFinite(timeSeconds) ? Math.max(0, timeSeconds) : 0;
  const point = { x: THREE.MathUtils.clamp(Number.isFinite(pointer.x) ? pointer.x : 0, -1, 1), y: THREE.MathUtils.clamp(Number.isFinite(pointer.y) ? pointer.y : 0, -1, 1) };
  const pose = poseAt(time, state, point);
  if (transition) { const previous = poseAt(time, transition.from, point); const p = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(transition.progress, 0, 1), 0, 1); (Object.keys(pose) as Array<keyof Pose>).forEach(key => { pose[key] = THREE.MathUtils.lerp(previous[key], pose[key], p); }); }
  const action = sampleAvatarAction(performance?.clip || 'approve', performance ? performance.elapsed : Number.MAX_VALUE);
  const weight = performance?.weight === undefined ? 1 : Number.isFinite(performance.weight) ? THREE.MathUtils.clamp(performance.weight, 0, 1) : 0;
  (Object.keys(action) as Array<keyof typeof action>).forEach(key => { action[key] *= weight; });
  if (action.blend > 0) {
    const neutral = poseAt(time, 'idle', point);
    (Object.keys(pose) as Array<keyof Pose>).forEach(key => { pose[key] = THREE.MathUtils.lerp(pose[key], neutral[key], action.blend); });
  }
  rig.root.position.set(action.x, pose.bob + action.y, action.z); rig.root.rotation.set(0, pose.yaw + action.yaw, pose.tilt + action.tilt);
  rig.head.rotation.set(pose.nod + action.nod, point.x * .12 + action.headYaw, -pose.tilt * .38);
  rig.leftArm.rotation.set(-.15 + action.leftArmX, 0, pose.left + action.leftArm); rig.rightArm.rotation.set(-.12 + action.rightArmX, 0, pose.right + action.rightArm);
  rig.leftElbow.rotation.x = pose.leftElbow + action.leftElbow; rig.rightElbow.rotation.x = pose.rightElbow + action.rightElbow;
  rig.scarf.rotation.z = pose.scarf + action.scarf; rig.scarf.rotation.y = Math.sin(time * Math.PI) * .018;
  if (action.iris !== 0) pose.iris = THREE.MathUtils.clamp(pose.iris + action.iris, .04, 1);
  if (livePose) pose.iris = THREE.MathUtils.clamp(pose.iris + livePose.iris, .04, 1);
  rig.lens.rotation.set(point.y * .055, point.x * .07, 0); rig.focusRing.rotation.z = pose.focus + action.focus;
  rig.iris.rotation.z = (1 - pose.iris) * .28;
  rig.irisBlades.forEach((blade, index) => { const angle = index / 7 * Math.PI * 2; const radius = pose.iris * .22; blade.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, index * .0005); blade.rotation.z = angle + (1 - pose.iris) * .72; });
  rig.leftFoot.position.set(-.45 + action.leftFootX, -.68 + action.leftFootY, .08 + action.leftFootZ);
  rig.rightFoot.position.set(.45 + action.rightFootX, -.68 + action.rightFootY, .08 + action.rightFootZ);
  rig.leftFoot.rotation.set(action.leftFootPitch, 0, -.035 + pose.bob * .15 + action.leftFootRoll);
  rig.rightFoot.rotation.set(action.rightFootPitch, 0, .035 - pose.bob * .15 + action.rightFootRoll);
  rig.slate.rotation.set(action.slatePitch, 0, pose.slate + Math.sin(time * Math.PI) * .006 + action.slate);
  if (livePose) {
    const support = 1 - action.blend * .75;
    rig.root.position.add(new THREE.Vector3(livePose.rootX, livePose.rootY, livePose.rootZ));
    rig.root.rotation.y += livePose.yaw; rig.root.rotation.z += livePose.tilt;
    rig.head.rotation.y += livePose.headYaw; rig.head.rotation.x += livePose.headNod;
    rig.scarf.rotation.z += livePose.scarf; rig.scarf.rotation.y += livePose.scarfYaw;
    rig.slate.rotation.z += livePose.slate; rig.slate.rotation.x += livePose.slatePitch;
    rig.leftFoot.position.x += livePose.leftFootX * support; rig.rightFoot.position.x += livePose.rightFootX * support;
    rig.leftFoot.position.y += livePose.leftFootY * support - livePose.rootY; rig.rightFoot.position.y += livePose.rightFootY * support - livePose.rootY;
    rig.leftFoot.rotation.x += livePose.leftFootPitch * support; rig.rightFoot.rotation.x += livePose.rightFootPitch * support;
    rig.leftArm.rotation.z += livePose.leftArm * support; rig.rightArm.rotation.z += livePose.rightArm * support;
  }
}

export interface HW12AvatarStage {
  rig: HW12DirectorRig;
  render: (time: number, intent?: AvatarIntent, pointer?: AvatarPointer, transition?: { from: AvatarIntent; progress: number }, performance?: AvatarPerformance, livePose?: AvatarLivePose) => void;
  resize: (width: number, height: number) => void;
  setView: (yaw: number, pitch: number) => void;
  dispose: () => void;
}

/** Showcase camera controls never mutate the character or its export animation. */
export function boundedAvatarView(yaw: number, pitch: number): { yaw: number; pitch: number } {
  return { yaw: THREE.MathUtils.clamp(Number.isFinite(yaw) ? yaw : 0, -Math.PI, Math.PI), pitch: THREE.MathUtils.clamp(Number.isFinite(pitch) ? pitch : 0, -.40, .40) };
}

/** Shared transparent PBR stage for the live actor and deterministic export atlas. */
export function createHW12AvatarStage(canvas: HTMLCanvasElement, width: number, height: number, framingScale = 1): HW12AvatarStage {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .94;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 2.2, -2.2, .1, 50);
  camera.position.set(2.6, 1.9, 7); camera.lookAt(.10, .80, 0);
  const viewTarget = new THREE.Vector3(.10, .80, 0);
  const baseView = new THREE.Spherical().setFromVector3(camera.position.clone().sub(viewTarget));
  function setView(yaw: number, pitch: number) {
    const view = boundedAvatarView(yaw, pitch);
    const offset = new THREE.Vector3().setFromSpherical(new THREE.Spherical(baseView.radius, baseView.phi + view.pitch, baseView.theta + view.yaw));
    camera.position.copy(viewTarget).add(offset); camera.lookAt(viewTarget);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(); const environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .7; room.dispose(); pmrem.dispose();
  const hemi = new THREE.HemisphereLight(0xf5ead5, 0x28364a, .8); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffedcf, 2.1); key.position.set(-3.2, 5, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xd7e8ff, .75); fill.position.set(4, 1.5, 3); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xeac8a0, 1.5); rim.position.set(2, 4, -3); scene.add(rim);
  const rig = createHW12DirectorRig(scene);
  const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext('2d');
  if (shadowContext) { const gradient = shadowContext.createRadialGradient(64, 64, 2, 64, 64, 63); gradient.addColorStop(0, 'rgba(5,10,18,.34)'); gradient.addColorStop(.4, 'rgba(5,10,18,.20)'); gradient.addColorStop(1, 'rgba(5,10,18,0)'); shadowContext.fillStyle = gradient; shadowContext.fillRect(0, 0, 128, 128); }
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadowGeometry = new THREE.PlaneGeometry(3.2, 2.1); const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: .55 });
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial); shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -1.01, .04); scene.add(shadow);
  let disposed = false;
  function resize(w: number, h: number) {
    const safeWidth = Math.max(1, Math.round(w)), safeHeight = Math.max(1, Math.round(h));
    const aspect = safeWidth / safeHeight;
    const frame = THREE.MathUtils.clamp(Number.isFinite(framingScale) ? framingScale : 1, 1, 1.5);
    const halfHeight = Math.max(2.15 * frame, 1.65 / aspect);
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect; camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
    renderer.setSize(safeWidth, safeHeight, false);
  }
  resize(width, height);
  return { rig, resize, setView, render(time, intent = 'idle', pointer = { x: 0, y: 0 }, transition, performance, livePose) { if (disposed) return; updateHW12DirectorRig(rig, time, intent, pointer, transition, performance, livePose); if(livePose){shadow.position.x=rig.root.position.x;shadowMaterial.opacity=.55*Math.max(.45,1-Math.max(0,rig.root.position.y)*2);} renderer.render(scene, camera); }, dispose() { if (disposed) return; disposed = true; rig.dispose(); shadowGeometry.dispose(); shadowMaterial.dispose(); shadowTexture.dispose(); environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); } };
}
