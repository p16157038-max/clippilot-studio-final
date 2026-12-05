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
  'take-note': { duration: 3.2, priority: 1, labelZh: '記下創作重點', labelEn: 'Take a creative note' }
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
    pose.scarf = .055 * pulse * hold;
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
    pose.y = -.045 * anticipation + Math.max(0, hop) ** 2 * .15 * hold;
    pose.rightArm = 1.35 * hold; pose.leftArm = -1.15 * hold;
    pose.rightElbow = -.20 * hold; pose.leftElbow = -.14 * hold;
    pose.tilt = .07 * twice * hold; pose.nod = -.055 * hold;
    pose.leftFootPitch = .07 * hold; pose.rightFootPitch = -.07 * hold;
    pose.scarf = .11 * pulse * hold; pose.iris = .14 * hold;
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
  }
  return pose;
}
