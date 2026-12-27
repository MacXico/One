import type { DeliveryType } from '@pitchcraft/engine';
import { makePose, type AnimationClip } from './keyframeEngine';

/** 1. Ball-toss ready at y = 23.0m */
export const SPINNER_IDLE_CLIP: AnimationClip = {
  name: 'SPINNER_IDLE',
  durationSec: 2.0,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        spine: { x: 0, y: 0.02, z: 1.17 },
        chest: { x: 0, y: 0.04, z: 1.43 },
        neck: { x: 0, y: 0.05, z: 1.55 },
        head: { x: 0, y: 0.06, z: 1.71 },
        lShoulder: { x: -0.21, y: 0.04, z: 1.44 },
        rShoulder: { x: 0.21, y: 0.04, z: 1.44 },
        lElbow: { x: -0.22, y: 0.14, z: 1.16 },
        rElbow: { x: 0.24, y: 0.14, z: 1.18 },
        lWrist: { x: -0.08, y: 0.24, z: 1.06 },
        rWrist: { x: 0.10, y: 0.24, z: 1.06 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.94 },
        chest: { x: 0, y: 0.06, z: 1.42 },
        head: { x: 0, y: 0.08, z: 1.70 },
        lElbow: { x: -0.22, y: 0.18, z: 1.24 },
        rElbow: { x: 0.22, y: 0.18, z: 1.28 },
        lWrist: { x: -0.08, y: 0.28, z: 1.16 },
        rWrist: { x: 0.12, y: 0.26, z: 1.26 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        spine: { x: 0, y: 0.02, z: 1.17 },
        chest: { x: 0, y: 0.04, z: 1.43 },
        neck: { x: 0, y: 0.05, z: 1.55 },
        head: { x: 0, y: 0.06, z: 1.71 },
        lShoulder: { x: -0.21, y: 0.04, z: 1.44 },
        rShoulder: { x: 0.21, y: 0.04, z: 1.44 },
        lElbow: { x: -0.22, y: 0.14, z: 1.16 },
        rElbow: { x: 0.24, y: 0.14, z: 1.18 },
        lWrist: { x: -0.08, y: 0.24, z: 1.06 },
        rWrist: { x: 0.10, y: 0.24, z: 1.06 },
      }),
    },
  ],
};

/** 2. Measured 4-step upright rhythmic jog approach */
export const SPINNER_APPROACH_CLIP: AnimationClip = {
  name: 'SPINNER_APPROACH',
  durationSec: 0.72,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        spine: { x: 0, y: 0.04, z: 1.17 },
        chest: { x: 0, y: 0.08, z: 1.43 },
        neck: { x: 0, y: 0.09, z: 1.55 },
        head: { x: 0, y: 0.10, z: 1.71 },
        lElbow: { x: -0.22, y: 0.20, z: 1.18 },
        rElbow: { x: 0.24, y: 0.04, z: 1.16 },
        lWrist: { x: -0.14, y: 0.34, z: 1.14 },
        rWrist: { x: 0.18, y: 0.16, z: 1.04 },
        lKnee: { x: -0.12, y: -0.10, z: 0.50 },
        rKnee: { x: 0.12, y: 0.22, z: 0.55 },
        lAnkle: { x: -0.12, y: -0.26, z: 0.14 },
        rAnkle: { x: 0.12, y: 0.20, z: 0.11 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        spine: { x: 0, y: 0.04, z: 1.17 },
        chest: { x: 0, y: 0.08, z: 1.43 },
        neck: { x: 0, y: 0.09, z: 1.55 },
        head: { x: 0, y: 0.10, z: 1.71 },
        lElbow: { x: -0.24, y: 0.04, z: 1.16 },
        rElbow: { x: 0.22, y: 0.20, z: 1.18 },
        lWrist: { x: -0.18, y: 0.16, z: 1.04 },
        rWrist: { x: 0.14, y: 0.34, z: 1.14 },
        lKnee: { x: -0.12, y: 0.22, z: 0.55 },
        rKnee: { x: 0.12, y: -0.10, z: 0.50 },
        lAnkle: { x: -0.12, y: 0.20, z: 0.11 },
        rAnkle: { x: 0.12, y: -0.26, z: 0.14 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        spine: { x: 0, y: 0.04, z: 1.17 },
        chest: { x: 0, y: 0.08, z: 1.43 },
        neck: { x: 0, y: 0.09, z: 1.55 },
        head: { x: 0, y: 0.10, z: 1.71 },
        lElbow: { x: -0.22, y: 0.20, z: 1.18 },
        rElbow: { x: 0.24, y: 0.04, z: 1.16 },
        lWrist: { x: -0.14, y: 0.34, z: 1.14 },
        rWrist: { x: 0.18, y: 0.16, z: 1.04 },
        lKnee: { x: -0.12, y: -0.10, z: 0.50 },
        rKnee: { x: 0.12, y: 0.22, z: 0.55 },
        lAnkle: { x: -0.12, y: -0.26, z: 0.14 },
        rAnkle: { x: 0.12, y: 0.20, z: 0.11 },
      }),
    },
  ],
};

/** 3. Side-on pivot & high-arm skyward coil (90° hip coil) */
export const SPINNER_COIL_CLIP: AnimationClip = {
  name: 'SPINNER_COIL',
  durationSec: 0.42,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.96 },
        spine: { x: 0.04, y: -0.02, z: 1.18 },
        chest: { x: 0.08, y: -0.04, z: 1.44 },
        head: { x: 0.02, y: 0.06, z: 1.72 },
        lShoulder: { x: -0.04, y: 0.18, z: 1.46 },
        rShoulder: { x: 0.22, y: -0.20, z: 1.42 },
        lElbow: { x: -0.06, y: 0.32, z: 1.76 },
        rElbow: { x: 0.26, y: -0.34, z: 1.24 },
        lWrist: { x: -0.06, y: 0.30, z: 2.06 },
        rWrist: { x: 0.24, y: -0.26, z: 1.06 },
        lHip: { x: -0.06, y: 0.09, z: 0.92 },
        rHip: { x: 0.06, y: -0.09, z: 0.92 },
        lKnee: { x: -0.08, y: 0.28, z: 0.56 },
        rKnee: { x: 0.08, y: -0.14, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.34, z: 0.14 },
        rAnkle: { x: 0.08, y: -0.20, z: 0.07 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.91 },
        spine: { x: 0.06, y: -0.04, z: 1.13 },
        chest: { x: 0.12, y: -0.08, z: 1.39 },
        head: { x: 0.04, y: 0.04, z: 1.67 },
        lShoulder: { x: -0.02, y: 0.20, z: 1.41 },
        rShoulder: { x: 0.26, y: -0.24, z: 1.37 },
        lElbow: { x: -0.04, y: 0.36, z: 1.74 },
        rElbow: { x: 0.34, y: -0.44, z: 1.42 },
        lWrist: { x: -0.04, y: 0.32, z: 2.08 },
        rWrist: { x: 0.36, y: -0.56, z: 1.68 },
        lHip: { x: -0.06, y: 0.10, z: 0.87 },
        rHip: { x: 0.06, y: -0.10, z: 0.87 },
        lKnee: { x: -0.06, y: 0.38, z: 0.52 },
        rKnee: { x: 0.08, y: -0.16, z: 0.46 },
        lAnkle: { x: -0.06, y: 0.48, z: 0.07 },
        rAnkle: { x: 0.08, y: -0.26, z: 0.07 },
      }),
    },
  ],
};

/** 4a. Distinct Off-Spin high-arm finger-flick loop release */
export const SPINNER_OFFSPIN_RELEASE_CLIP: AnimationClip = {
  name: 'SPINNER_OFFSPIN_RELEASE',
  durationSec: 0.42,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInQuad',
      pose: SPINNER_COIL_CLIP.keyframes[1].pose,
    },
    {
      t: 0.48,
      ease: 'whipSnap',
      pose: makePose({
        pelvis: { x: 0, y: 0.10, z: 0.92 },
        spine: { x: 0, y: 0.16, z: 1.14 },
        chest: { x: -0.02, y: 0.22, z: 1.40 },
        head: { x: 0, y: 0.26, z: 1.68 },
        lShoulder: { x: -0.22, y: 0.18, z: 1.38 },
        rShoulder: { x: 0.18, y: 0.24, z: 1.46 },
        lElbow: { x: -0.26, y: 0.06, z: 1.08 },
        rElbow: { x: 0.20, y: 0.22, z: 1.78 },
        lWrist: { x: -0.20, y: -0.08, z: 0.92 },
        rWrist: { x: 0.18, y: 0.30, z: 2.12 },
        lKnee: { x: -0.08, y: 0.42, z: 0.50 },
        rKnee: { x: 0.12, y: -0.16, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.56, z: 0.07 },
        rAnkle: { x: 0.12, y: -0.44, z: 0.12 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.14, z: 0.92 },
        spine: { x: -0.06, y: 0.24, z: 1.13 },
        chest: { x: -0.10, y: 0.32, z: 1.36 },
        head: { x: -0.04, y: 0.36, z: 1.62 },
        lShoulder: { x: -0.28, y: 0.26, z: 1.34 },
        rShoulder: { x: 0.08, y: 0.38, z: 1.36 },
        lElbow: { x: -0.32, y: 0.08, z: 1.06 },
        rElbow: { x: -0.10, y: 0.42, z: 1.08 },
        lWrist: { x: -0.24, y: -0.06, z: 0.92 },
        rWrist: { x: -0.24, y: 0.30, z: 0.90 },
        lKnee: { x: -0.08, y: 0.44, z: 0.48 },
        rKnee: { x: 0.12, y: -0.08, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.54, z: 0.07 },
        rAnkle: { x: 0.12, y: -0.32, z: 0.16 },
      }),
    },
  ],
};

/** 4b. Dramatic Leg-Spin / Googly / Carrom wrist-whip rip release */
export const SPINNER_LEGSPIN_RELEASE_CLIP: AnimationClip = {
  name: 'SPINNER_LEGSPIN_RELEASE',
  durationSec: 0.44,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInQuad',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.89 },
        spine: { x: 0.08, y: -0.06, z: 1.11 },
        chest: { x: 0.16, y: -0.12, z: 1.36 },
        head: { x: 0.04, y: 0.04, z: 1.64 },
        lShoulder: { x: 0.0, y: 0.18, z: 1.40 },
        rShoulder: { x: 0.30, y: -0.22, z: 1.34 },
        lElbow: { x: -0.02, y: 0.36, z: 1.72 },
        rElbow: { x: 0.44, y: -0.40, z: 1.28 },
        lWrist: { x: 0.0, y: 0.30, z: 2.04 },
        rWrist: { x: 0.52, y: -0.46, z: 1.54 },
        lKnee: { x: -0.06, y: 0.40, z: 0.50 },
        rKnee: { x: 0.10, y: -0.18, z: 0.46 },
        lAnkle: { x: -0.06, y: 0.54, z: 0.07 },
        rAnkle: { x: 0.10, y: -0.34, z: 0.07 },
      }),
    },
    {
      t: 0.50,
      ease: 'whipSnap',
      pose: makePose({
        pelvis: { x: 0, y: 0.10, z: 0.88 },
        spine: { x: -0.04, y: 0.14, z: 1.10 },
        chest: { x: -0.08, y: 0.22, z: 1.34 },
        head: { x: -0.02, y: 0.28, z: 1.62 },
        lShoulder: { x: -0.24, y: 0.16, z: 1.32 },
        rShoulder: { x: 0.14, y: 0.26, z: 1.40 },
        lElbow: { x: -0.30, y: 0.0, z: 1.00 },
        rElbow: { x: 0.30, y: 0.24, z: 1.70 },
        lWrist: { x: -0.26, y: -0.18, z: 0.84 },
        rWrist: { x: 0.40, y: 0.36, z: 2.02 },
        lKnee: { x: -0.08, y: 0.44, z: 0.48 },
        rKnee: { x: 0.14, y: -0.16, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.62, z: 0.07 },
        rAnkle: { x: 0.14, y: -0.44, z: 0.12 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.16, z: 0.90 },
        spine: { x: -0.12, y: 0.22, z: 1.11 },
        chest: { x: -0.20, y: 0.28, z: 1.33 },
        head: { x: -0.10, y: 0.34, z: 1.58 },
        lShoulder: { x: -0.34, y: 0.24, z: 1.32 },
        rShoulder: { x: 0.02, y: 0.38, z: 1.34 },
        lElbow: { x: -0.38, y: 0.04, z: 1.06 },
        rElbow: { x: -0.20, y: 0.40, z: 1.06 },
        lWrist: { x: -0.30, y: -0.12, z: 0.92 },
        rWrist: { x: -0.36, y: 0.22, z: 0.88 },
        lKnee: { x: -0.08, y: 0.42, z: 0.48 },
        rKnee: { x: 0.14, y: -0.04, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.56, z: 0.07 },
        rAnkle: { x: 0.14, y: -0.24, z: 0.18 },
      }),
    },
  ],
};

/** 5. Balanced 1-step hop follow-through */
export const SPINNER_FOLLOW_THROUGH_CLIP: AnimationClip = {
  name: 'SPINNER_FOLLOW_THROUGH',
  durationSec: 0.55,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: SPINNER_OFFSPIN_RELEASE_CLIP.keyframes[2].pose,
    },
    {
      t: 0.45,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.12, z: 1.02 },
        chest: { x: 0, y: 0.18, z: 1.48 },
        head: { x: 0, y: 0.20, z: 1.76 },
        lElbow: { x: -0.28, y: 0.18, z: 1.24 },
        rElbow: { x: 0.28, y: 0.18, z: 1.24 },
        lKnee: { x: -0.12, y: 0.16, z: 0.62 },
        rKnee: { x: 0.12, y: 0.10, z: 0.58 },
        lAnkle: { x: -0.12, y: 0.08, z: 0.22 },
        rAnkle: { x: 0.12, y: 0.02, z: 0.16 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.10, z: 0.94 },
        chest: { x: 0, y: 0.14, z: 1.42 },
        head: { x: 0, y: 0.16, z: 1.70 },
        lWrist: { x: -0.24, y: 0.20, z: 0.94 },
        rWrist: { x: 0.24, y: 0.20, z: 0.94 },
      }),
    },
  ],
};

/** 6. HOWZAT! passionate appeal arms thrust upward toward umpire */
export const SPINNER_APPEAL_CLIP: AnimationClip = {
  name: 'SPINNER_APPEAL',
  durationSec: 0.95,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'whipSnap',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.92 },
        spine: { x: 0, y: 0.06, z: 1.14 },
        chest: { x: 0, y: 0.12, z: 1.40 },
        head: { x: 0, y: 0.14, z: 1.68 },
        lShoulder: { x: -0.20, y: 0.12, z: 1.42 },
        rShoulder: { x: 0.20, y: 0.12, z: 1.42 },
        lElbow: { x: -0.26, y: 0.26, z: 1.74 },
        rElbow: { x: 0.26, y: 0.26, z: 1.74 },
        lWrist: { x: -0.24, y: 0.28, z: 2.08 },
        rWrist: { x: 0.24, y: 0.28, z: 2.08 },
        lKnee: { x: -0.14, y: 0.22, z: 0.50 },
        rKnee: { x: 0.14, y: 0.18, z: 0.50 },
        lAnkle: { x: -0.16, y: 0.24, z: 0.07 },
        rAnkle: { x: 0.16, y: -0.06, z: 0.07 },
      }),
    },
    {
      t: 0.65,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.90 },
        chest: { x: 0, y: 0.10, z: 1.38 },
        head: { x: 0, y: 0.12, z: 1.66 },
        lElbow: { x: -0.28, y: 0.24, z: 1.78 },
        rElbow: { x: 0.28, y: 0.24, z: 1.78 },
        lWrist: { x: -0.26, y: 0.24, z: 2.12 },
        rWrist: { x: 0.26, y: 0.24, z: 2.12 },
      }),
    },
    {
      t: 1.0,
      pose: SPINNER_FOLLOW_THROUGH_CLIP.keyframes[2].pose,
    },
  ],
};

export function getSpinnerDeliveryClip(deliveryType: DeliveryType): AnimationClip {
  switch (deliveryType) {
    case 'LEG_BREAK':
    case 'GOOGLY':
    case 'CARROM_BALL':
    case 'DOOSRA':
    case 'SLIDER':
      return SPINNER_LEGSPIN_RELEASE_CLIP;
    default:
      return SPINNER_OFFSPIN_RELEASE_CLIP;
  }
}

export const ALL_SPINNER_CLIPS: readonly AnimationClip[] = [
  SPINNER_IDLE_CLIP,
  SPINNER_APPROACH_CLIP,
  SPINNER_COIL_CLIP,
  SPINNER_OFFSPIN_RELEASE_CLIP,
  SPINNER_LEGSPIN_RELEASE_CLIP,
  SPINNER_FOLLOW_THROUGH_CLIP,
  SPINNER_APPEAL_CLIP,
];
