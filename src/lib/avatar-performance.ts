/** Bounded, deterministic acting clips. These are authored motion, not model inference. */
export const AVATAR_ACTION_CLIPS = {
  enter: { duration: 2.9, priority: 1, labelZh: '走進工作室', labelEn: 'Walk into the studio' },
  greet: { duration: 2.4, priority: 1, labelZh: '揮手問好', labelEn: 'A warm hello' },
  'look-left': { duration: 1.7, priority: 1, labelZh: '看向左側', labelEn: 'Look left' },
  'look-right': { duration: 1.7, priority: 1, labelZh: '看向右側', labelEn: 'Look right' },
  'point-left': { duration: 2.2, priority: 1, labelZh: '指向左側畫面', labelEn: 'Direct attention left' },
  'point-right': { duration: 2.2, priority: 1, labelZh: '指向右側畫面', labelEn: 'Direct attention right' },
  present: { duration: 2.6, priority: 1, labelZh: '呈現創作提案', labelEn: 'Present a creative take' },
  inspect: { duration: 2.7, priority: 1, labelZh: '仔細閱讀分鏡', labelEn: 'Inspect the storyboard' },
  clap: { duration: 2.0, priority: 1, labelZh: '打板開拍', labelEn: 'Ready for the take' },
  approve: { duration: 1.8, priority: 2, labelZh: '點頭確認', labelEn: 'Acknowledge the edit' },
  celebrate: { duration: 2.6, priority: 2, labelZh: '完成的小慶祝', labelEn: 'Celebrate a completed step' },
  caution: { duration: 2.2, priority: 3, labelZh: '溫和提醒', labelEn: 'A careful reminder' },
  goodbye: { duration: 2.7, priority: 1, labelZh: '揮手道別', labelEn: 'See you next time' },
  bow: { duration: 2.8, priority: 1, labelZh: '禮貌致意', labelEn: 'A gracious bow' },
  'high-five': { duration: 2.5, priority: 2, labelZh: '和你擊掌', labelEn: 'A high five with you' },
  'offer-hand': { duration: 2.7, priority: 1, labelZh: '邀請一起創作', labelEn: 'An invitation to create' },
  listen: { duration: 3.2, priority: 1, labelZh: '靠近聆聽', labelEn: 'Lean in and listen' },
  idea: { duration: 2.7, priority: 2, labelZh: '想到一個方向', labelEn: 'A spark of an idea' },
  search: { duration: 3.4, priority: 1, labelZh: '尋找資料線索', labelEn: 'Look for the evidence' },
  'photo-scan': { duration: 3.1, priority: 1, labelZh: '查看照片配置', labelEn: 'Review the photo layout' },
  'frame-shot': { duration: 3.0, priority: 1, labelZh: '陪你找構圖', labelEn: 'Find the frame together' },
  countdown: { duration: 3.5, priority: 1, labelZh: '三拍準備', labelEn: 'Ready in three beats' },
  teach: { duration: 3.3, priority: 1, labelZh: '一步一步說明', labelEn: 'Explain it step by step' },
  compare: { duration: 3.4, priority: 1, labelZh: '看看兩個版本', labelEn: 'Consider both takes' },
  balance: { duration: 3.0, priority: 1, labelZh: '衡量兩種取捨', labelEn: 'Weigh the choices' },
  stretch: { duration: 3.2, priority: 1, labelZh: '伸展再出發', labelEn: 'A small studio stretch' },
  'turn-around': { duration: 3.6, priority: 1, labelZh: '轉身看看', labelEn: 'A complete turn' },
  'take-note': { duration: 3.2, priority: 1, labelZh: '記下創作重點', labelEn: 'Take a creative note' },
  'walk-left': { duration: 3.8, priority: 1, labelZh: '走向左側', labelEn: 'Walk to the left' },
  'walk-right': { duration: 3.8, priority: 1, labelZh: '走向右側', labelEn: 'Walk to the right' },
  peek: { duration: 3.0, priority: 1, labelZh: '探身看看', labelEn: 'A curious peek' },
  dodge: { duration: 2.6, priority: 2, labelZh: '輕巧側讓', labelEn: 'Make a little room' },
  recover: { duration: 3.2, priority: 1, labelZh: '穩住再出發', labelEn: 'Find your balance' },
  jump: { duration: 2.8, priority: 2, labelZh: '蓄力輕躍', labelEn: 'A little leap' },
  'wave-both': { duration: 3.4, priority: 1, labelZh: '雙手歡迎', labelEn: 'A wholehearted welcome' },
  'hand-heart': { duration: 3.4, priority: 1, labelZh: '把心意交給你', labelEn: 'Made with care' },
  'ready-listen': { duration: 3.6, priority: 1, labelZh: '準備聽你說', labelEn: 'Ready for your direction' },
  proud: { duration: 2.9, priority: 2, labelZh: '為作品感到驕傲', labelEn: 'A proud little moment' },
  yes: { duration: 2.4, priority: 2, labelZh: '肯定這個選擇', labelEn: 'Yes to this choice' },
  no: { duration: 2.7, priority: 2, labelZh: '再想一個方向', labelEn: 'Let’s consider another way' },
  spotlight: { duration: 3.7, priority: 1, labelZh: '讓作品成為主角', labelEn: 'Give the work its spotlight' },
  'catch-spark': { duration: 3.6, priority: 2, labelZh: '接住一點靈感', labelEn: 'Catch a spark' }
} as const;

export type AvatarActionClip = keyof typeof AVATAR_ACTION_CLIPS;
export interface AvatarPerformance { clip: AvatarActionClip; elapsed: number; weight?: number }

export interface AvatarActionPose {
  /** Temporarily own the pose, then ease back to the live task intent. */
  blend: number;
  x: number; y: number; z: number; yaw: number; tilt: number; nod: number; headYaw: number;
  leftArm: number; rightArm: number; leftArmX: number; rightArmX: number; leftElbow: number; rightElbow: number;
  leftFootX: number; leftFootY: number; leftFootZ: number; leftFootPitch: number; leftFootRoll: number;
  rightFootX: number; rightFootY: number; rightFootZ: number; rightFootPitch: number; rightFootRoll: number;
  scarf: number; slate: number; slatePitch: number; focus: number; iris: number;
}

function emptyPose(): AvatarActionPose {
  return { blend: 0, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, nod: 0, headYaw: 0,
    leftArm: 0, rightArm: 0, leftArmX: 0, rightArmX: 0, leftElbow: 0, rightElbow: 0,
    leftFootX: 0, leftFootY: 0, leftFootZ: 0, leftFootPitch: 0, leftFootRoll: 0,
    rightFootX: 0, rightFootY: 0, rightFootZ: 0, rightFootPitch: 0, rightFootRoll: 0,
    scarf: 0, slate: 0, slatePitch: 0, focus: 0, iris: 0 };
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const p = clamp(value); return p * p * p * (p * (p * 6 - 15) + 10); };
const windowAt = (p: number, arrive = .20, leave = .73) => ease(p / arrive) * ease((1 - p) / (1 - leave));
const beatAt = (p: number, center: number, width: number) => Math.exp(-(((p - center) / width) ** 2));

/** Elapsed seconds are clamped; a completed clip contributes exactly zero, never a stuck pose. */
export function sampleAvatarAction(clip: AvatarActionClip, elapsed: number): AvatarActionPose {
  const pose = emptyPose();
  if (!Object.prototype.hasOwnProperty.call(AVATAR_ACTION_CLIPS, clip)) return pose;
  if (!Number.isFinite(elapsed)) return pose;
  const duration = AVATAR_ACTION_CLIPS[clip].duration;
  const time = Math.max(0, elapsed);
  const p = clamp(time / duration);
  if (p >= 1) return pose;
  const hold = windowAt(p), anticipation = Math.sin(Math.PI * ease(p / .21)) * (p < .21 ? 1 : 0);
  const pulse = Math.sin(p * Math.PI * 2), twice = Math.sin(p * Math.PI * 4);
  pose.blend = hold;

  if (clip === 'enter') {
    // Alternating lifted feet accompany real lateral travel; this is not a sliding rigid body.
    const walking = windowAt(p, .09, .74), stride = p * Math.PI * 6;
    pose.x = -.9 * (1 - ease(p / .90));
    pose.y = .035 * (1 - Math.cos(stride * 2)) * walking;
    pose.yaw = .18 * walking; pose.tilt = Math.sin(stride) * .035 * walking;
    pose.leftFootX = Math.sin(stride) * .17 * walking;
    pose.rightFootX = -pose.leftFootX;
    pose.leftFootY = Math.max(0, Math.sin(stride)) * .16 * walking;
    pose.rightFootY = Math.max(0, -Math.sin(stride)) * .16 * walking;
    pose.leftFootPitch = Math.sin(stride) * .11 * walking;
    pose.rightFootPitch = -pose.leftFootPitch;
    pose.leftFootRoll = -Math.sin(stride) * .08 * walking;
    pose.rightFootRoll = -pose.leftFootRoll;
    pose.leftArm = -.18 * Math.sin(stride) * walking;
    pose.rightArm = -.18 * Math.sin(stride) * walking;
    pose.scarf = Math.sin(stride + .7) * .09 * walking;
    pose.nod = -.035 * walking;
  } else if (clip === 'greet' || clip === 'goodbye') {
    const wave = Math.sin(p * Math.PI * 8) * .12;
    pose.rightArm = (1.92 + wave) * hold; pose.rightArmX = -.18 * hold;
    pose.rightElbow = -.30 * hold + Math.sin(p * Math.PI * 8 + .5) * .15 * hold;
    pose.tilt = -.045 * hold; pose.nod = -.035 * hold;
    pose.y = -.025 * anticipation + .025 * Math.sin(Math.PI * p) * hold;
    // The hand leads; head, opposite shoulder and scarf follow at different phases.
    pose.x = -.045 * hold; pose.leftArm = -.09 * hold;
    pose.headYaw = .06 * Math.sin(p * Math.PI) * hold;
    pose.leftFootRoll = -.025 * hold; pose.rightFootRoll = -.015 * hold;
    pose.scarf = .055 * Math.sin(p * Math.PI * 2 - .55) * hold;
    if (clip === 'goodbye') { pose.z = -.14 * hold; pose.x = .11 * hold; pose.leftArm = -.20 * hold; pose.nod += .06 * twice * hold; }
  } else if (clip === 'look-left' || clip === 'look-right') {
    const side = clip === 'look-left' ? -1 : 1;
    pose.headYaw = side * .25 * hold; pose.yaw = side * .13 * hold;
    pose.tilt = -side * .035 * hold; pose.nod = .025 * hold;
    pose.focus = side * .12 * hold; pose.iris = .08 * hold;
  } else if (clip === 'point-left' || clip === 'point-right') {
    const side = clip === 'point-left' ? -1 : 1;
    pose.x = -side * .07 * hold; pose.yaw = side * .18 * hold; pose.headYaw = side * .11 * hold;
    pose.nod = -.025 * hold; pose.tilt = -side * .04 * hold;
    if (side > 0) { pose.rightArm = .91 * hold; pose.rightArmX = -.19 * hold; pose.rightElbow = -.29 * hold; }
    else { pose.leftArm = -.91 * hold; pose.leftArmX = -.19 * hold; pose.leftElbow = -.29 * hold; }
    pose.y = -.025 * anticipation; pose.scarf = -side * .055 * hold; pose.iris = .09 * hold;
  } else if (clip === 'present') {
    pose.rightArm = .80 * hold; pose.leftArm = -.49 * hold;
    pose.rightElbow = -.35 * hold; pose.leftElbow = -.23 * hold;
    pose.rightArmX = -.23 * hold; pose.leftArmX = -.14 * hold;
    pose.yaw = -.11 * hold; pose.nod = -.045 * hold + .022 * twice * hold;
    pose.y = -.035 * anticipation + .02 * hold; pose.slate = -.08 * hold; pose.slatePitch = -.09 * hold;
    pose.iris = .07 * hold; pose.scarf = pulse * .04 * hold;
  } else if (clip === 'inspect') {
    pose.nod = .18 * hold; pose.headYaw = -.10 * hold;
    pose.yaw = -.10 * hold; pose.tilt = .055 * hold;
    pose.rightArm = .54 * hold; pose.rightElbow = -.70 * hold;
    pose.leftArm = -.13 * hold; pose.slatePitch = -.19 * hold;
    pose.focus = .16 * twice * hold; pose.iris = -.22 * hold; pose.y = -.035 * hold;
  } else if (clip === 'clap') {
    // A preparatory board lift, two stylus/hand taps, then a settled ready pose.
    const tap = Math.sin(clamp((p - .25) / .47) * Math.PI * 4) * windowAt(p, .28, .70);
    pose.rightArm = .58 * hold; pose.leftArm = -.25 * hold;
    pose.rightElbow = -.73 * hold + .19 * tap; pose.leftElbow = -.18 * hold;
    pose.slatePitch = -.22 * hold + .05 * tap; pose.slate = -.05 * hold;
    pose.nod = .045 * tap; pose.y = -.035 * anticipation + .015 * tap;
    pose.focus = .08 * hold; pose.iris = -.10 * Math.max(0, tap);
  } else if (clip === 'approve') {
    pose.nod = .105 * Math.sin(clamp((p - .13) / .70) * Math.PI * 4) * hold;
    pose.rightArm = .44 * hold; pose.rightElbow = -.30 * hold;
    pose.y = -.025 * anticipation + .018 * hold; pose.iris = .11 * hold;
  } else if (clip === 'celebrate') {
    const hop = Math.sin(clamp((p - .18) / .60) * Math.PI * 2);
    const landing = beatAt(p, .73, .075) * hold;
    pose.y = -.045 * anticipation + Math.max(0, hop) ** 2 * .15 * hold - .045 * landing;
    pose.rightArm = 1.35 * hold; pose.leftArm = -1.15 * hold;
    pose.rightElbow = -.20 * hold; pose.leftElbow = -.14 * hold;
    pose.tilt = .07 * twice * hold; pose.nod = -.055 * hold;
    pose.leftFootPitch = .07 * hold; pose.rightFootPitch = -.07 * hold;
    pose.scarf = .11 * Math.sin(p * Math.PI * 2 - .6) * hold + .065 * landing;
    pose.slatePitch = -.07 * landing; pose.iris = .14 * hold;
  } else if (clip === 'caution') {
    pose.headYaw = .085 * twice * hold; pose.nod = .055 * hold; pose.tilt = .035 * hold;
    pose.rightArm = .66 * hold; pose.rightArmX = -.34 * hold; pose.rightElbow = -.21 * hold;
    pose.leftArm = -.10 * hold; pose.iris = -.20 * hold; pose.y = -.025 * hold;
  } else if (clip === 'bow') {
    const bow = windowAt(p, .35, .62);
    pose.nod = .38 * bow; pose.y = -.11 * bow; pose.z = .10 * bow;
    pose.leftArm = -.12 * hold; pose.rightArm = .12 * hold;
    pose.leftElbow = -.16 * hold; pose.rightElbow = -.16 * hold;
    pose.slatePitch = .08 * bow; pose.scarf = .035 * pulse * hold; pose.iris = -.15 * bow;
  } else if (clip === 'high-five') {
    const reach = windowAt(p, .26, .60), tap = Math.exp(-(((p - .53) / .065) ** 2));
    pose.rightArm = 1.58 * reach; pose.rightArmX = -.48 * reach; pose.rightElbow = -.28 * reach;
    pose.z = .20 * reach - .06 * tap; pose.y = -.035 * anticipation + .07 * reach;
    pose.tilt = -.08 * reach; pose.nod = -.07 * reach + .10 * tap;
    pose.scarf = .12 * tap - .04 * hold; pose.iris = .17 * reach;
  } else if (clip === 'offer-hand') {
    pose.rightArm = .52 * hold; pose.rightArmX = -.62 * hold; pose.rightElbow = -.28 * hold;
    pose.leftArm = -.16 * hold; pose.yaw = -.13 * hold; pose.nod = -.06 * hold;
    pose.z = .13 * hold; pose.tilt = -.035 * hold; pose.iris = .15 * hold;
  } else if (clip === 'listen') {
    const nods = Math.sin(clamp((p - .32) / .40) * Math.PI * 4);
    pose.headYaw = .14 * hold; pose.nod = -.09 * hold + .045 * nods * hold;
    pose.tilt = -.10 * hold; pose.z = .18 * hold; pose.y = -.035 * hold;
    pose.rightArm = .22 * hold; pose.rightElbow = -.26 * hold; pose.iris = .19 * hold;
  } else if (clip === 'idea') {
    const reveal = ease((p - .21) / .20) * ease((1 - p) / .24);
    pose.nod = .12 * anticipation - .12 * reveal; pose.tilt = -.06 * reveal;
    pose.rightArm = .36 * anticipation + 1.16 * reveal; pose.rightElbow = -.48 * reveal;
    pose.y = -.06 * anticipation + .08 * reveal; pose.focus = .20 * reveal;
    pose.iris = -.15 * anticipation + .21 * reveal; pose.scarf = .06 * twice * hold;
  } else if (clip === 'search') {
    const sweep = Math.sin(p * Math.PI * 3 - Math.PI / 2) * hold;
    pose.yaw = .25 * sweep; pose.headYaw = .18 * sweep; pose.nod = .05 * hold;
    pose.rightArm = .46 * hold; pose.rightElbow = -.59 * hold;
    pose.focus = .32 * sweep; pose.iris = -.20 * hold; pose.slatePitch = -.15 * hold;
    pose.leftFootY = Math.max(0, sweep) * .04; pose.rightFootY = Math.max(0, -sweep) * .04;
  } else if (clip === 'photo-scan') {
    const sweep = Math.sin(p * Math.PI * 4) * hold;
    pose.headYaw = .16 * sweep; pose.nod = .16 * hold; pose.yaw = -.08 * hold;
    pose.rightArm = .42 * hold; pose.rightElbow = -.64 * hold;
    pose.rightArmX = -.22 * hold; pose.slatePitch = -.24 * hold;
    pose.focus = sweep * .24; pose.iris = -.12 * hold + Math.sin(p * Math.PI * 8) * .055 * hold;
  } else if (clip === 'frame-shot') {
    pose.leftArm = -.80 * hold; pose.rightArm = .84 * hold;
    pose.leftArmX = -.40 * hold; pose.rightArmX = -.43 * hold;
    pose.leftElbow = -.65 * hold; pose.rightElbow = -.58 * hold;
    pose.headYaw = .08 * pulse * hold; pose.focus = .25 * hold;
    pose.nod = -.045 * hold; pose.y = .035 * hold; pose.iris = -.17 * hold;
    pose.slate = .07 * hold; pose.slatePitch = -.10 * hold;
  } else if (clip === 'countdown') {
    const beats = Math.sin(clamp((p - .18) / .62) * Math.PI * 6) * hold;
    pose.rightArm = (.86 + .15 * beats) * hold; pose.rightElbow = -.35 * hold + .12 * beats;
    pose.nod = .055 * beats; pose.y = .025 * beats - .025 * anticipation;
    pose.leftArm = -.23 * hold; pose.iris = .10 * hold; pose.focus = .08 * beats;
  } else if (clip === 'teach') {
    const emphasis = Math.sin(p * Math.PI * 6) * hold;
    pose.rightArm = (.69 + .14 * emphasis) * hold; pose.rightElbow = -.43 * hold;
    pose.leftArm = -.43 * hold; pose.slatePitch = -.15 * hold;
    pose.yaw = .08 * pulse * hold; pose.nod = -.07 * hold + .045 * emphasis;
    pose.iris = .12 * hold; pose.scarf = .045 * twice * hold;
  } else if (clip === 'compare' || clip === 'balance') {
    const side = Math.sin(p * Math.PI * 3) * hold;
    pose.leftArm = (-.63 - .23 * Math.max(0, -side)) * hold;
    pose.rightArm = (.63 + .23 * Math.max(0, side)) * hold;
    pose.leftElbow = -.30 * hold; pose.rightElbow = -.30 * hold;
    pose.yaw = (clip === 'compare' ? .23 : .10) * side;
    pose.headYaw = (clip === 'compare' ? .22 : .07) * side;
    pose.tilt = (clip === 'balance' ? .11 : .035) * side;
    pose.nod = clip === 'balance' ? .035 * hold : -.04 * hold;
    pose.slate = -.06 * side; pose.iris = .10 * hold;
  } else if (clip === 'stretch') {
    pose.leftArm = -1.52 * hold; pose.rightArm = 1.52 * hold;
    pose.leftElbow = .18 * hold; pose.rightElbow = .14 * hold;
    pose.y = .07 * hold; pose.tilt = .10 * pulse * hold; pose.nod = -.08 * hold;
    pose.leftFootX = -.06 * hold; pose.rightFootX = .06 * hold;
    pose.scarf = .07 * twice * hold; pose.iris = -.10 * hold;
  } else if (clip === 'turn-around') {
    const turn = ease(p / .84), steps = Math.sin(p * Math.PI * 8) * hold;
    pose.yaw = Math.PI * 2 * turn;
    pose.y = .035 * Math.abs(steps); pose.leftFootY = Math.max(0, steps) * .09;
    pose.rightFootY = Math.max(0, -steps) * .09; pose.leftFootPitch = .10 * steps;
    pose.rightFootPitch = -.10 * steps; pose.leftArm = -.17 * hold;
    pose.rightArm = .20 * hold; pose.scarf = -.16 * hold + .04 * twice * hold;
  } else if (clip === 'take-note') {
    const write = Math.sin(p * Math.PI * 12) * hold;
    pose.nod = .22 * hold; pose.headYaw = -.11 * hold; pose.yaw = -.12 * hold;
    pose.rightArm = .62 * hold; pose.rightArmX = -.22 * hold;
    pose.rightElbow = -.79 * hold + .06 * write; pose.slatePitch = -.26 * hold;
    pose.focus = .12 * write; pose.iris = -.24 * hold; pose.y = -.035 * hold;
  } else if (clip === 'walk-left' || clip === 'walk-right') {
    const side = clip === 'walk-left' ? -1 : 1;
    const outbound = ease((p - .05) / .36), returning = ease((p - .62) / .36);
    const travel = outbound - returning;
    const walk = windowAt(p, .13, .82), stride = p * Math.PI * 10;
    const returnDirection = 1 - 2 * ease((p - .50) / .16);
    pose.x = side * .64 * travel;
    pose.yaw = side * .29 * returnDirection * walk;
    pose.headYaw = side * .13 * travel;
    pose.y = .028 * (1 - Math.cos(stride * 2)) * walk;
    pose.tilt = -side * .035 * returnDirection * walk + .022 * Math.sin(stride) * walk;
    pose.leftFootX = side * Math.sin(stride) * .15 * walk;
    pose.rightFootX = -pose.leftFootX;
    pose.leftFootY = Math.max(0, Math.sin(stride)) * .14 * walk;
    pose.rightFootY = Math.max(0, -Math.sin(stride)) * .14 * walk;
    pose.leftFootPitch = .11 * Math.sin(stride) * walk;
    pose.rightFootPitch = -pose.leftFootPitch;
    pose.leftArm = -.19 * Math.sin(stride) * walk;
    pose.rightArm = -.19 * Math.sin(stride) * walk;
    pose.scarf = -.065 * side * returnDirection * walk + .045 * Math.sin(stride - .7) * walk;
    pose.slatePitch = .028 * Math.sin(stride - .4) * walk;
  } else if (clip === 'peek') {
    const lean = windowAt(p, .30, .66), glance = Math.sin(p * Math.PI * 3) * hold;
    pose.x = .31 * lean; pose.tilt = -.19 * lean;
    pose.headYaw = -.26 * lean + .045 * glance; pose.nod = -.045 * lean;
    pose.leftArm = -.25 * lean; pose.rightArm = .38 * lean; pose.rightElbow = -.33 * lean;
    pose.leftFootX = -.045 * lean; pose.rightFootRoll = -.07 * lean;
    pose.focus = .21 * lean; pose.iris = .18 * lean;
    pose.scarf = .09 * Math.sin(p * Math.PI * 2 - .6) * hold;
  } else if (clip === 'dodge') {
    const sidestep = windowAt(p, .25, .55), rebound = Math.sin(p * Math.PI * 4) * hold;
    pose.x = -.47 * sidestep; pose.y = -.095 * sidestep;
    pose.tilt = .19 * sidestep; pose.yaw = .19 * sidestep; pose.nod = .095 * sidestep;
    pose.leftFootX = -.14 * sidestep; pose.leftFootY = .12 * beatAt(p, .22, .10) * hold;
    pose.rightFootY = .105 * beatAt(p, .68, .10) * hold;
    pose.rightArm = .67 * sidestep; pose.leftArm = -.57 * sidestep;
    pose.leftElbow = -.18 * sidestep; pose.rightElbow = -.30 * sidestep;
    pose.scarf = -.16 * sidestep + .05 * rebound; pose.iris = -.12 * sidestep;
  } else if (clip === 'recover') {
    const wobble = Math.sin(p * Math.PI * 5) * Math.exp(-p * 2.2) * hold;
    const counter = Math.sin(p * Math.PI * 5 - .5) * Math.exp(-p * 2.2) * hold;
    pose.tilt = .30 * wobble; pose.x = -.14 * wobble; pose.y = -.07 * Math.abs(wobble);
    pose.leftArm = -.78 * Math.max(0, wobble) - .25 * hold;
    pose.rightArm = .78 * Math.max(0, -wobble) + .25 * hold;
    pose.leftElbow = -.24 * hold; pose.rightElbow = -.24 * hold;
    pose.headYaw = -.16 * counter; pose.nod = .08 * Math.abs(wobble);
    pose.leftFootRoll = -.09 * wobble; pose.rightFootRoll = -.09 * wobble;
    pose.scarf = -.19 * counter; pose.slate = -.09 * counter;
  } else if (clip === 'jump') {
    const crouch = beatAt(p, .19, .09) * hold;
    const flightProgress = clamp((p - .27) / .34);
    const flight = Math.sin(flightProgress * Math.PI) ** 2;
    const landing = beatAt(p, .66, .065) * hold;
    pose.y = -.13 * crouch + .39 * flight - .105 * landing;
    pose.leftArm = -.75 * flight - .23 * crouch;
    pose.rightArm = .90 * flight + .23 * crouch;
    pose.leftElbow = -.24 * flight; pose.rightElbow = -.28 * flight;
    pose.nod = .10 * crouch - .08 * flight + .07 * landing;
    pose.leftFootPitch = -.20 * flight + .06 * landing;
    pose.rightFootPitch = -.20 * flight + .06 * landing;
    pose.scarf = -.13 * flight + .16 * landing;
    pose.slatePitch = -.10 * flight + .11 * landing; pose.iris = .13 * flight - .10 * landing;
  } else if (clip === 'wave-both') {
    const leftWave = Math.sin(p * Math.PI * 9), rightWave = Math.sin(p * Math.PI * 9 + .65);
    pose.leftArm = (-1.63 - .15 * leftWave) * hold;
    pose.rightArm = (1.72 + .15 * rightWave) * hold;
    pose.leftElbow = (-.23 + .16 * rightWave) * hold;
    pose.rightElbow = (-.28 + .16 * leftWave) * hold;
    pose.y = -.035 * anticipation + .035 * Math.sin(p * Math.PI) * hold;
    pose.tilt = .065 * Math.sin(p * Math.PI * 4) * hold; pose.nod = -.055 * hold;
    pose.scarf = .075 * Math.sin(p * Math.PI * 4 - .5) * hold; pose.iris = .12 * hold;
  } else if (clip === 'hand-heart') {
    const gather = windowAt(p, .34, .55), offer = windowAt(p, .60, .84);
    pose.leftArm = .61 * gather - .36 * offer;
    pose.rightArm = -.61 * gather + .46 * offer;
    pose.leftArmX = -.38 * gather - .20 * offer; pose.rightArmX = -.38 * gather - .22 * offer;
    pose.leftElbow = -.56 * gather - .13 * offer; pose.rightElbow = -.56 * gather - .17 * offer;
    pose.nod = .13 * gather - .045 * offer; pose.z = .08 * offer;
    pose.y = -.04 * gather; pose.iris = .11 * hold; pose.slatePitch = .05 * gather;
    pose.scarf = .035 * Math.sin(p * Math.PI * 2 - .4) * hold;
  } else if (clip === 'ready-listen') {
    const settle = windowAt(p, .31, .77);
    pose.z = .19 * settle; pose.y = -.065 * settle; pose.tilt = -.055 * settle;
    pose.leftArm = -.19 * settle; pose.rightArm = .25 * settle;
    pose.leftArmX = -.21 * settle; pose.rightArmX = -.24 * settle;
    pose.leftElbow = -.28 * settle; pose.rightElbow = -.28 * settle;
    pose.leftFootX = -.045 * settle; pose.rightFootX = .045 * settle;
    pose.nod = -.08 * settle + .035 * Math.sin(p * Math.PI * 4) * hold;
    pose.headYaw = -.08 * settle; pose.iris = .21 * settle;
    pose.scarf = -.035 * settle;
  } else if (clip === 'proud') {
    const lift = windowAt(p, .31, .70);
    pose.y = -.035 * anticipation + .085 * lift;
    pose.nod = -.145 * lift; pose.tilt = -.055 * lift; pose.yaw = .11 * lift;
    pose.leftArm = -.28 * lift; pose.rightArm = .28 * lift;
    pose.leftElbow = -.64 * lift; pose.rightElbow = -.64 * lift;
    pose.slatePitch = .065 * lift; pose.iris = .16 * lift;
    pose.scarf = .05 * Math.sin(p * Math.PI * 2 - .7) * hold;
  } else if (clip === 'yes') {
    const nods = Math.sin(clamp((p - .18) / .58) * Math.PI * 4) * hold;
    pose.nod = .16 * nods; pose.y = -.045 * Math.max(0, nods);
    pose.rightArm = .42 * hold; pose.rightElbow = -.35 * hold;
    pose.scarf = -.085 * Math.sin(p * Math.PI * 4 - .45) * hold;
    pose.iris = .17 * hold; pose.slatePitch = -.045 * nods;
  } else if (clip === 'no') {
    const shake = Math.sin(clamp((p - .17) / .60) * Math.PI * 4) * hold;
    pose.headYaw = .27 * shake; pose.yaw = -.06 * shake;
    pose.nod = .045 * hold; pose.tilt = .025 * shake;
    pose.rightArm = .64 * hold; pose.rightArmX = -.27 * hold; pose.rightElbow = -.21 * hold;
    pose.scarf = -.06 * Math.sin(p * Math.PI * 4 - .6) * hold;
    pose.iris = -.12 * hold;
  } else if (clip === 'spotlight') {
    const aside = windowAt(p, .34, .65), step = Math.sin(p * Math.PI * 6) * hold;
    pose.x = -.48 * aside; pose.yaw = .27 * aside; pose.headYaw = .13 * aside;
    pose.rightArm = 1.05 * aside; pose.rightArmX = -.23 * aside; pose.rightElbow = -.33 * aside;
    pose.leftArm = -.21 * aside; pose.tilt = -.08 * aside; pose.nod = -.045 * aside;
    pose.leftFootY = .095 * Math.max(0, step); pose.rightFootY = .095 * Math.max(0, -step);
    pose.leftFootX = -.07 * aside; pose.y = .015 * Math.abs(step);
    pose.scarf = .065 * Math.sin(p * Math.PI * 4 - .8) * hold;
    pose.iris = .11 * aside;
  } else if (clip === 'catch-spark') {
    const reach = windowAt(p, .30, .48), catchBeat = beatAt(p, .54, .09) * hold;
    const cradle = windowAt(p, .58, .78);
    pose.rightArm = 1.25 * reach + .44 * cradle;
    pose.leftArm = -.39 * reach + .37 * cradle;
    pose.rightElbow = -.31 * reach - .68 * cradle; pose.leftElbow = -.48 * cradle;
    pose.rightArmX = -.30 * reach - .19 * cradle;
    pose.leftArmX = -.30 * cradle;
    pose.x = .19 * reach; pose.z = .12 * reach - .035 * catchBeat;
    pose.y = -.035 * anticipation + .055 * reach - .045 * catchBeat;
    pose.headYaw = .19 * reach; pose.nod = -.14 * reach + .19 * cradle;
    pose.scarf = -.075 * reach + .13 * catchBeat; pose.iris = .19 * reach - .08 * catchBeat;
    pose.focus = .16 * reach - .08 * cradle; pose.slatePitch = -.09 * cradle;
  }
  return pose;
}
