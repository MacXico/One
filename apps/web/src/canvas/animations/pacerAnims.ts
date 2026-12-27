import type { DeliveryType } from '@pitchcraft/engine';
import { computeBatTip, makePose, type AnimationClip } from './keyframeEngine';

const gripNeutral = { x: 0.24, y: 0.14, z: 0.96 };

/** 1. Ball-shine idle at y = 26.5m (rubbing ball briskly on thigh) */
export const PACER_IDLE_CLIP: AnimationClip = {
  name: 'PACER_IDLE',
  durationSec: 2.2,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.94 },
        spine: { x: 0, y: 0.04, z: 1.16 },
        chest: { x: 0, y: 0.08, z: 1.42 },
        neck: { x: 0, y: 0.10, z: 1.54 },
        head: { x: 0, y: 0.13, z: 1.70 },
        lShoulder: { x: -0.21, y: 0.07, z: 1.43 },
        rShoulder: { x: 0.21, y: 0.07, z: 1.43 },
        lElbow: { x: -0.23, y: 0.16, z: 1.15 },
        rElbow: { x: 0.27, y: 0.14, z: 1.16 },
        lWrist: { x: -0.10, y: 0.23, z: 0.96 },
        rWrist: { x: 0.18, y: 0.18, z: 0.88 },
        lHip: { x: -0.12, y: 0, z: 0.90 },
        rHip: { x: 0.12, y: 0, z: 0.90 },
        lKnee: { x: -0.13, y: 0.06, z: 0.49 },
        rKnee: { x: 0.14, y: 0.02, z: 0.49 },
        lAnkle: { x: -0.14, y: 0.04, z: 0.07 },
        rAnkle: { x: 0.15, y: -0.05, z: 0.07 },
        batGrip: gripNeutral,
        batTip: computeBatTip(gripNeutral, 0, 0, -1),
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.93 },
        spine: { x: 0.01, y: 0.05, z: 1.15 },
        chest: { x: 0.01, y: 0.09, z: 1.41 },
        neck: { x: 0.01, y: 0.11, z: 1.53 },
        head: { x: 0.01, y: 0.14, z: 1.69 },
        lShoulder: { x: -0.21, y: 0.08, z: 1.42 },
        rShoulder: { x: 0.21, y: 0.08, z: 1.42 },
        lElbow: { x: -0.24, y: 0.17, z: 1.14 },
        rElbow: { x: 0.26, y: 0.12, z: 1.12 },
        lWrist: { x: -0.09, y: 0.22, z: 0.94 },
        rWrist: { x: 0.16, y: 0.16, z: 0.72 },
        lHip: { x: -0.12, y: 0, z: 0.89 },
        rHip: { x: 0.12, y: 0, z: 0.89 },
        lKnee: { x: -0.13, y: 0.07, z: 0.48 },
        rKnee: { x: 0.14, y: 0.02, z: 0.48 },
        lAnkle: { x: -0.14, y: 0.04, z: 0.07 },
        rAnkle: { x: 0.15, y: -0.05, z: 0.07 },
        batGrip: gripNeutral,
        batTip: computeBatTip(gripNeutral, 0, 0, -1),
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.94 },
        spine: { x: 0, y: 0.04, z: 1.16 },
        chest: { x: 0, y: 0.08, z: 1.42 },
        neck: { x: 0, y: 0.10, z: 1.54 },
        head: { x: 0, y: 0.13, z: 1.70 },
        lShoulder: { x: -0.21, y: 0.07, z: 1.43 },
        rShoulder: { x: 0.21, y: 0.07, z: 1.43 },
        lElbow: { x: -0.23, y: 0.16, z: 1.15 },
        rElbow: { x: 0.27, y: 0.14, z: 1.16 },
        lWrist: { x: -0.10, y: 0.23, z: 0.96 },
        rWrist: { x: 0.18, y: 0.18, z: 0.88 },
        lHip: { x: -0.12, y: 0, z: 0.90 },
        rHip: { x: 0.12, y: 0, z: 0.90 },
        lKnee: { x: -0.13, y: 0.06, z: 0.49 },
        rKnee: { x: 0.14, y: 0.02, z: 0.49 },
        lAnkle: { x: -0.14, y: 0.04, z: 0.07 },
        rAnkle: { x: 0.15, y: -0.05, z: 0.07 },
        batGrip: gripNeutral,
        batTip: computeBatTip(gripNeutral, 0, 0, -1),
      }),
    },
  ],
};

/** 2. Explosive sprint run-up (18° forward torso lean, pumping elbows, airborne drive) */
export const PACER_RUNUP_CLIP: AnimationClip = {
  name: 'PACER_RUNUP',
  durationSec: 0.56,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.93 },
        spine: { x: 0, y: 0.10, z: 1.14 },
        chest: { x: 0, y: 0.18, z: 1.38 },
        neck: { x: 0, y: 0.22, z: 1.50 },
        head: { x: 0, y: 0.25, z: 1.65 },
        lShoulder: { x: -0.21, y: 0.16, z: 1.39 },
        rShoulder: { x: 0.21, y: 0.16, z: 1.39 },
        lElbow: { x: -0.24, y: 0.36, z: 1.24 },
        rElbow: { x: 0.24, y: -0.08, z: 1.16 },
        lWrist: { x: -0.18, y: 0.54, z: 1.41 },
        rWrist: { x: 0.21, y: 0.09, z: 1.00 },
        lHip: { x: -0.11, y: 0.02, z: 0.89 },
        rHip: { x: 0.11, y: 0.02, z: 0.89 },
        lKnee: { x: -0.12, y: -0.20, z: 0.54 },
        rKnee: { x: 0.12, y: 0.34, z: 0.66 },
        lAnkle: { x: -0.12, y: -0.52, z: 0.26 },
        rAnkle: { x: 0.12, y: 0.31, z: 0.22 },
      }),
    },
    {
      t: 0.25,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.04, z: 1.02 },
        spine: { x: 0, y: 0.12, z: 1.23 },
        chest: { x: 0, y: 0.20, z: 1.47 },
        neck: { x: 0, y: 0.24, z: 1.59 },
        head: { x: 0, y: 0.27, z: 1.74 },
        lShoulder: { x: -0.21, y: 0.18, z: 1.48 },
        rShoulder: { x: 0.21, y: 0.18, z: 1.48 },
        lElbow: { x: -0.24, y: 0.20, z: 1.22 },
        rElbow: { x: 0.24, y: 0.14, z: 1.20 },
        lWrist: { x: -0.19, y: 0.42, z: 1.20 },
        rWrist: { x: 0.21, y: 0.36, z: 1.18 },
        lHip: { x: -0.11, y: 0.04, z: 0.98 },
        rHip: { x: 0.11, y: 0.04, z: 0.98 },
        lKnee: { x: -0.12, y: 0.06, z: 0.56 },
        rKnee: { x: 0.12, y: 0.12, z: 0.54 },
        lAnkle: { x: -0.12, y: -0.06, z: 0.14 },
        rAnkle: { x: 0.12, y: 0.04, z: 0.11 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.93 },
        spine: { x: 0, y: 0.10, z: 1.14 },
        chest: { x: 0, y: 0.18, z: 1.38 },
        neck: { x: 0, y: 0.22, z: 1.50 },
        head: { x: 0, y: 0.25, z: 1.65 },
        lShoulder: { x: -0.21, y: 0.16, z: 1.39 },
        rShoulder: { x: 0.21, y: 0.16, z: 1.39 },
        lElbow: { x: -0.24, y: -0.08, z: 1.16 },
        rElbow: { x: 0.24, y: 0.36, z: 1.24 },
        lWrist: { x: -0.21, y: 0.09, z: 1.00 },
        rWrist: { x: 0.18, y: 0.54, z: 1.41 },
        lHip: { x: -0.11, y: 0.02, z: 0.89 },
        rHip: { x: 0.11, y: 0.02, z: 0.89 },
        lKnee: { x: -0.12, y: 0.34, z: 0.66 },
        rKnee: { x: 0.12, y: -0.20, z: 0.54 },
        lAnkle: { x: -0.12, y: 0.31, z: 0.22 },
        rAnkle: { x: 0.12, y: -0.52, z: 0.26 },
      }),
    },
    {
      t: 0.75,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.04, z: 1.02 },
        spine: { x: 0, y: 0.12, z: 1.23 },
        chest: { x: 0, y: 0.20, z: 1.47 },
        neck: { x: 0, y: 0.24, z: 1.59 },
        head: { x: 0, y: 0.27, z: 1.74 },
        lShoulder: { x: -0.21, y: 0.18, z: 1.48 },
        rShoulder: { x: 0.21, y: 0.18, z: 1.48 },
        lElbow: { x: -0.24, y: 0.14, z: 1.20 },
        rElbow: { x: 0.24, y: 0.20, z: 1.22 },
        lWrist: { x: -0.21, y: 0.36, z: 1.18 },
        rWrist: { x: 0.19, y: 0.42, z: 1.20 },
        lHip: { x: -0.11, y: 0.04, z: 0.98 },
        rHip: { x: 0.11, y: 0.04, z: 0.98 },
        lKnee: { x: -0.12, y: 0.12, z: 0.54 },
        rKnee: { x: 0.12, y: 0.06, z: 0.56 },
        lAnkle: { x: -0.12, y: 0.04, z: 0.11 },
        rAnkle: { x: 0.12, y: -0.06, z: 0.14 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.93 },
        spine: { x: 0, y: 0.10, z: 1.14 },
        chest: { x: 0, y: 0.18, z: 1.38 },
        neck: { x: 0, y: 0.22, z: 1.50 },
        head: { x: 0, y: 0.25, z: 1.65 },
        lShoulder: { x: -0.21, y: 0.16, z: 1.39 },
        rShoulder: { x: 0.21, y: 0.16, z: 1.39 },
        lElbow: { x: -0.24, y: 0.36, z: 1.24 },
        rElbow: { x: 0.24, y: -0.08, z: 1.16 },
        lWrist: { x: -0.18, y: 0.54, z: 1.41 },
        rWrist: { x: 0.21, y: 0.09, z: 1.00 },
        lHip: { x: -0.11, y: 0.02, z: 0.89 },
        rHip: { x: 0.11, y: 0.02, z: 0.89 },
        lKnee: { x: -0.12, y: -0.20, z: 0.54 },
        rKnee: { x: 0.12, y: 0.34, z: 0.66 },
        lAnkle: { x: -0.12, y: -0.52, z: 0.26 },
        rAnkle: { x: 0.12, y: 0.31, z: 0.22 },
      }),
    },
  ],
};

/** 3. Bound & gather leap (z = +0.45m airborne, skyward front arm, coiled chest) */
export const PACER_GATHER_CLIP: AnimationClip = {
  name: 'PACER_GATHER',
  durationSec: 0.38,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 1.04 },
        spine: { x: 0.02, y: 0.04, z: 1.26 },
        chest: { x: 0.05, y: 0.08, z: 1.50 },
        neck: { x: 0.05, y: 0.10, z: 1.62 },
        head: { x: 0.03, y: 0.14, z: 1.78 },
        lShoulder: { x: -0.16, y: 0.14, z: 1.51 },
        rShoulder: { x: 0.24, y: -0.02, z: 1.50 },
        lElbow: { x: -0.14, y: 0.32, z: 1.72 },
        rElbow: { x: 0.28, y: -0.16, z: 1.32 },
        lWrist: { x: -0.10, y: 0.34, z: 1.98 },
        rWrist: { x: 0.26, y: 0.02, z: 1.18 },
        lHip: { x: -0.11, y: 0.02, z: 1.00 },
        rHip: { x: 0.11, y: -0.02, z: 1.00 },
        lKnee: { x: -0.10, y: 0.36, z: 0.80 },
        rKnee: { x: 0.14, y: -0.18, z: 0.68 },
        lAnkle: { x: -0.10, y: 0.26, z: 0.42 },
        rAnkle: { x: 0.14, y: -0.44, z: 0.40 },
      }),
    },
    {
      t: 0.52,
      ease: 'easeInQuad',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 1.36 },
        spine: { x: 0.06, y: -0.03, z: 1.58 },
        chest: { x: 0.12, y: -0.06, z: 1.82 },
        neck: { x: 0.10, y: -0.04, z: 1.94 },
        head: { x: 0.06, y: 0.04, z: 2.10 },
        lShoulder: { x: -0.10, y: 0.14, z: 1.84 },
        rShoulder: { x: 0.28, y: -0.16, z: 1.80 },
        lElbow: { x: -0.08, y: 0.28, z: 2.08 },
        rElbow: { x: 0.32, y: -0.34, z: 1.62 },
        lWrist: { x: -0.06, y: 0.24, z: 2.34 },
        rWrist: { x: 0.28, y: -0.42, z: 1.86 },
        lHip: { x: -0.09, y: 0.06, z: 1.32 },
        rHip: { x: 0.11, y: -0.06, z: 1.32 },
        lKnee: { x: -0.08, y: 0.38, z: 1.08 },
        rKnee: { x: 0.14, y: -0.22, z: 0.94 },
        lAnkle: { x: -0.08, y: 0.22, z: 0.62 },
        rAnkle: { x: 0.14, y: -0.38, z: 0.45 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.92 },
        spine: { x: 0.08, y: -0.06, z: 1.14 },
        chest: { x: 0.15, y: -0.12, z: 1.38 },
        neck: { x: 0.12, y: -0.08, z: 1.50 },
        head: { x: 0.06, y: 0.0, z: 1.66 },
        lShoulder: { x: -0.06, y: 0.12, z: 1.40 },
        rShoulder: { x: 0.30, y: -0.22, z: 1.36 },
        lElbow: { x: -0.06, y: 0.28, z: 1.68 },
        rElbow: { x: 0.32, y: -0.48, z: 1.24 },
        lWrist: { x: -0.04, y: 0.24, z: 1.96 },
        rWrist: { x: 0.29, y: -0.62, z: 1.52 },
        lHip: { x: -0.08, y: 0.08, z: 0.88 },
        rHip: { x: 0.10, y: -0.08, z: 0.88 },
        lKnee: { x: -0.08, y: 0.32, z: 0.60 },
        rKnee: { x: 0.12, y: -0.22, z: 0.48 },
        lAnkle: { x: -0.08, y: 0.28, z: 0.18 },
        rAnkle: { x: 0.12, y: -0.28, z: 0.07 },
      }),
    },
  ],
};

function buildPacerDeliveryClip(
  name: string,
  opts: {
    archBack: number;
    lungeDrop: number;
    releaseHeight: number;
    releaseReachY: number;
    wristX: number;
    durationSec: number;
  }
): AnimationClip {
  return {
    name,
    durationSec: opts.durationSec,
    loop: false,
    keyframes: [
      {
        t: 0.0,
        ease: 'easeInQuad',
        pose: makePose({
          pelvis: { x: 0, y: 0, z: 0.90 },
          spine: { x: 0.08, y: -0.08 - opts.archBack, z: 1.12 },
          chest: { x: 0.14, y: -0.16 - opts.archBack * 1.4, z: 1.36 },
          neck: { x: 0.10, y: -0.12 - opts.archBack, z: 1.48 },
          head: { x: 0.04, y: -0.02 - opts.archBack * 0.6, z: 1.64 },
          lShoulder: { x: -0.08, y: 0.12, z: 1.42 },
          rShoulder: { x: 0.28, y: -0.26, z: 1.32 },
          lElbow: { x: -0.08, y: 0.30, z: 1.72 },
          rElbow: { x: 0.32, y: -0.54, z: 1.48 },
          lWrist: { x: -0.04, y: 0.26, z: 2.02 },
          rWrist: { x: 0.28, y: -0.68, z: 1.78 },
          lHip: { x: -0.09, y: 0.08, z: 0.86 },
          rHip: { x: 0.10, y: -0.08, z: 0.86 },
          lKnee: { x: -0.09, y: 0.42, z: 0.56 },
          rKnee: { x: 0.12, y: -0.22, z: 0.46 },
          lAnkle: { x: -0.08, y: 0.64, z: 0.10 },
          rAnkle: { x: 0.12, y: -0.34, z: 0.07 },
        }),
      },
      {
        t: 0.46,
        ease: 'whipSnap',
        pose: makePose({
          pelvis: { x: 0, y: 0.12, z: 0.86 - opts.lungeDrop },
          spine: { x: -0.02, y: 0.22, z: 1.06 - opts.lungeDrop },
          chest: { x: -0.04, y: 0.34, z: 1.28 - opts.lungeDrop },
          neck: { x: -0.04, y: 0.38, z: 1.40 - opts.lungeDrop },
          head: { x: -0.02, y: 0.42, z: 1.56 - opts.lungeDrop },
          lShoulder: { x: -0.22, y: 0.24, z: 1.26 - opts.lungeDrop },
          rShoulder: { x: 0.18, y: 0.34, z: 1.38 - opts.lungeDrop },
          lElbow: { x: -0.26, y: 0.06, z: 0.96 - opts.lungeDrop },
          rElbow: { x: 0.18 + opts.wristX * 0.4, y: 0.26, z: 1.66 + opts.releaseHeight * 0.45 },
          lWrist: { x: -0.20, y: -0.18, z: 0.82 - opts.lungeDrop },
          rWrist: { x: 0.16 + opts.wristX, y: opts.releaseReachY, z: 1.96 + opts.releaseHeight },
          lHip: { x: -0.10, y: 0.18, z: 0.82 - opts.lungeDrop },
          rHip: { x: 0.10, y: 0.06, z: 0.82 - opts.lungeDrop },
          lKnee: { x: -0.10, y: 0.48, z: 0.48 - opts.lungeDrop * 0.4 },
          rKnee: { x: 0.12, y: -0.24, z: 0.44 },
          lAnkle: { x: -0.08, y: 0.72, z: 0.07 },
          rAnkle: { x: 0.14, y: -0.58, z: 0.12 },
        }),
      },
      {
        t: 1.0,
        pose: makePose({
          pelvis: { x: 0, y: 0.20, z: 0.82 - opts.lungeDrop * 0.6 },
          spine: { x: -0.08, y: 0.36, z: 1.00 - opts.lungeDrop * 0.6 },
          chest: { x: -0.14, y: 0.54, z: 1.18 - opts.lungeDrop * 0.6 },
          neck: { x: -0.12, y: 0.62, z: 1.28 - opts.lungeDrop * 0.6 },
          head: { x: -0.08, y: 0.66, z: 1.42 - opts.lungeDrop * 0.6 },
          lShoulder: { x: -0.32, y: 0.46, z: 1.18 - opts.lungeDrop * 0.6 },
          rShoulder: { x: 0.04, y: 0.62, z: 1.16 - opts.lungeDrop * 0.6 },
          lElbow: { x: -0.34, y: 0.20, z: 0.94 },
          rElbow: { x: -0.18, y: 0.56, z: 0.90 },
          lWrist: { x: -0.24, y: -0.06, z: 0.82 },
          rWrist: { x: -0.28, y: 0.38, z: 0.70 },
          lHip: { x: -0.10, y: 0.24, z: 0.78 - opts.lungeDrop * 0.5 },
          rHip: { x: 0.10, y: 0.14, z: 0.78 - opts.lungeDrop * 0.5 },
          lKnee: { x: -0.08, y: 0.54, z: 0.45 },
          rKnee: { x: 0.14, y: -0.16, z: 0.44 },
          lAnkle: { x: -0.08, y: 0.70, z: 0.07 },
          rAnkle: { x: 0.14, y: -0.54, z: 0.20 },
        }),
      },
    ],
  };
}

/** 4. Delivery stride & whip release variants with distinct readable biomechanical cues */
export const PACER_DELIVERY_CLIP = buildPacerDeliveryClip('PACER_DELIVERY', {
  archBack: 0.06,
  lungeDrop: 0.03,
  releaseHeight: 0.12,
  releaseReachY: 0.36,
  wristX: 0.0,
  durationSec: 0.34,
});

export const PACER_BOUNCER_CLIP = buildPacerDeliveryClip('PACER_BOUNCER', {
  archBack: 0.14, // Tall bend-the-back arch!
  lungeDrop: 0.0,
  releaseHeight: 0.26,
  releaseReachY: 0.26,
  wristX: -0.02,
  durationSec: 0.36,
});

export const PACER_YORKER_CLIP = buildPacerDeliveryClip('PACER_YORKER', {
  archBack: 0.02,
  lungeDrop: 0.12, // Deep sling lunge!
  releaseHeight: -0.14,
  releaseReachY: 0.52,
  wristX: 0.08,
  durationSec: 0.33,
});

export const PACER_SWING_CLIP = buildPacerDeliveryClip('PACER_SWING', {
  archBack: 0.08,
  lungeDrop: 0.04,
  releaseHeight: 0.18,
  releaseReachY: 0.38,
  wristX: -0.05,
  durationSec: 0.34,
});

export const PACER_KNUCKLE_SLOWER_CLIP = buildPacerDeliveryClip('PACER_KNUCKLE_SLOWER', {
  archBack: 0.01,
  lungeDrop: 0.02,
  releaseHeight: 0.06,
  releaseReachY: 0.28,
  wristX: 0.14, // Visibly decelerated off-axis finger-roll cue
  durationSec: 0.44, // Deliberately slower shoulder whip!
});

export const PACER_CUTTER_CLIP = buildPacerDeliveryClip('PACER_CUTTER', {
  archBack: 0.04,
  lungeDrop: 0.05,
  releaseHeight: 0.08,
  releaseReachY: 0.34,
  wristX: 0.18,
  durationSec: 0.37,
});

/** 5. Follow-through deceleration strides */
export const PACER_FOLLOW_THROUGH_CLIP: AnimationClip = {
  name: 'PACER_FOLLOW_THROUGH',
  durationSec: 0.72,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: PACER_DELIVERY_CLIP.keyframes[2].pose,
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: -0.08, y: 0.22, z: 0.90 },
        spine: { x: -0.10, y: 0.30, z: 1.12 },
        chest: { x: -0.12, y: 0.38, z: 1.36 },
        neck: { x: -0.10, y: 0.42, z: 1.48 },
        head: { x: -0.06, y: 0.46, z: 1.63 },
        lShoulder: { x: -0.32, y: 0.34, z: 1.36 },
        rShoulder: { x: 0.08, y: 0.40, z: 1.36 },
        lElbow: { x: -0.38, y: 0.20, z: 1.10 },
        rElbow: { x: 0.12, y: 0.24, z: 1.08 },
        lWrist: { x: -0.32, y: 0.06, z: 0.90 },
        rWrist: { x: 0.06, y: 0.12, z: 0.88 },
        lHip: { x: -0.18, y: 0.22, z: 0.86 },
        rHip: { x: 0.02, y: 0.22, z: 0.86 },
        lKnee: { x: -0.18, y: 0.06, z: 0.48 },
        rKnee: { x: 0.04, y: 0.44, z: 0.56 },
        lAnkle: { x: -0.16, y: -0.14, z: 0.07 },
        rAnkle: { x: 0.04, y: 0.58, z: 0.14 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: -0.12, y: 0.12, z: 0.95 },
        spine: { x: -0.10, y: 0.16, z: 1.17 },
        chest: { x: -0.08, y: 0.20, z: 1.42 },
        neck: { x: -0.06, y: 0.20, z: 1.54 },
        head: { x: -0.04, y: 0.22, z: 1.70 },
        lShoulder: { x: -0.28, y: 0.18, z: 1.43 },
        rShoulder: { x: 0.12, y: 0.20, z: 1.43 },
        lElbow: { x: -0.32, y: 0.12, z: 1.15 },
        rElbow: { x: 0.16, y: 0.14, z: 1.15 },
        lWrist: { x: -0.28, y: 0.18, z: 0.92 },
        rWrist: { x: 0.12, y: 0.18, z: 0.92 },
        lHip: { x: -0.22, y: 0.12, z: 0.91 },
        rHip: { x: -0.02, y: 0.12, z: 0.91 },
        lKnee: { x: -0.22, y: 0.10, z: 0.50 },
        rKnee: { x: 0.0, y: 0.14, z: 0.50 },
        lAnkle: { x: -0.22, y: 0.04, z: 0.07 },
        rAnkle: { x: 0.02, y: 0.18, z: 0.07 },
      }),
    },
  ],
};

/** 6. Wicket fist-pump roar celebration */
export const PACER_CELEBRATE_CLIP: AnimationClip = {
  name: 'PACER_CELEBRATE',
  durationSec: 1.1,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'whipSnap',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.92 },
        spine: { x: 0, y: -0.04, z: 1.14 },
        chest: { x: 0, y: -0.08, z: 1.40 },
        neck: { x: 0, y: -0.08, z: 1.52 },
        head: { x: 0, y: -0.10, z: 1.68 },
        lShoulder: { x: -0.22, y: -0.06, z: 1.42 },
        rShoulder: { x: 0.22, y: -0.06, z: 1.42 },
        lElbow: { x: -0.34, y: 0.10, z: 1.56 },
        rElbow: { x: 0.36, y: 0.12, z: 1.62 },
        lWrist: { x: -0.26, y: 0.26, z: 1.84 },
        rWrist: { x: 0.30, y: 0.24, z: 1.94 },
        lHip: { x: -0.12, y: 0, z: 0.88 },
        rHip: { x: 0.12, y: 0, z: 0.88 },
        lKnee: { x: -0.18, y: 0.14, z: 0.48 },
        rKnee: { x: 0.18, y: 0.14, z: 0.48 },
        lAnkle: { x: -0.22, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.22, y: 0.02, z: 0.07 },
      }),
    },
    {
      t: 0.45,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.88 },
        spine: { x: 0, y: 0.04, z: 1.10 },
        chest: { x: 0, y: 0.08, z: 1.36 },
        neck: { x: 0, y: 0.08, z: 1.48 },
        head: { x: 0, y: 0.06, z: 1.64 },
        lShoulder: { x: -0.22, y: 0.08, z: 1.38 },
        rShoulder: { x: 0.22, y: 0.08, z: 1.38 },
        lElbow: { x: -0.36, y: 0.18, z: 1.18 },
        rElbow: { x: 0.38, y: 0.18, z: 1.14 },
        lWrist: { x: -0.26, y: 0.34, z: 1.32 },
        rWrist: { x: 0.28, y: 0.32, z: 1.28 },
        lHip: { x: -0.12, y: 0, z: 0.84 },
        rHip: { x: 0.12, y: 0, z: 0.84 },
        lKnee: { x: -0.20, y: 0.18, z: 0.46 },
        rKnee: { x: 0.20, y: 0.18, z: 0.46 },
        lAnkle: { x: -0.24, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.24, y: 0.02, z: 0.07 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.92 },
        spine: { x: 0, y: -0.04, z: 1.14 },
        chest: { x: 0, y: -0.08, z: 1.40 },
        neck: { x: 0, y: -0.08, z: 1.52 },
        head: { x: 0, y: -0.10, z: 1.68 },
        lShoulder: { x: -0.22, y: -0.06, z: 1.42 },
        rShoulder: { x: 0.22, y: -0.06, z: 1.42 },
        lElbow: { x: -0.34, y: 0.10, z: 1.56 },
        rElbow: { x: 0.36, y: 0.12, z: 1.62 },
        lWrist: { x: -0.26, y: 0.26, z: 1.84 },
        rWrist: { x: 0.30, y: 0.24, z: 1.94 },
        lHip: { x: -0.12, y: 0, z: 0.88 },
        rHip: { x: 0.12, y: 0, z: 0.88 },
        lKnee: { x: -0.18, y: 0.14, z: 0.48 },
        rKnee: { x: 0.18, y: 0.14, z: 0.48 },
        lAnkle: { x: -0.22, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.22, y: 0.02, z: 0.07 },
      }),
    },
  ],
};

/** 7. Hands-on-head reaction after conceding a Six */
export const PACER_FRUSTRATED_CLIP: AnimationClip = {
  name: 'PACER_FRUSTRATED',
  durationSec: 1.4,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.94 },
        chest: { x: 0, y: -0.04, z: 1.42 },
        head: { x: 0, y: -0.06, z: 1.70 },
        lElbow: { x: -0.36, y: 0.06, z: 1.52 },
        rElbow: { x: 0.36, y: 0.06, z: 1.52 },
        lWrist: { x: -0.14, y: 0.02, z: 1.76 },
        rWrist: { x: 0.14, y: 0.02, z: 1.76 },
      }),
    },
    {
      t: 0.6,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.91 },
        spine: { x: 0, y: 0.04, z: 1.13 },
        chest: { x: 0, y: 0.08, z: 1.38 },
        head: { x: 0, y: 0.12, z: 1.62 },
        lElbow: { x: -0.34, y: 0.10, z: 1.48 },
        rElbow: { x: 0.34, y: 0.10, z: 1.48 },
        lWrist: { x: -0.12, y: 0.08, z: 1.72 },
        rWrist: { x: 0.12, y: 0.08, z: 1.72 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.93 },
        chest: { x: 0, y: 0.02, z: 1.41 },
        head: { x: 0, y: 0.04, z: 1.66 },
        lElbow: { x: -0.32, y: 0.08, z: 1.32 },
        rElbow: { x: 0.32, y: 0.08, z: 1.32 },
        lWrist: { x: -0.18, y: 0.12, z: 1.02 },
        rWrist: { x: 0.18, y: 0.12, z: 1.02 },
      }),
    },
  ],
};

export function getPacerDeliveryClip(deliveryType: DeliveryType): AnimationClip {
  switch (deliveryType) {
    case 'BOUNCER':
      return PACER_BOUNCER_CLIP;
    case 'YORKER':
      return PACER_YORKER_CLIP;
    case 'OUTSWINGER':
    case 'INSWINGER':
    case 'REVERSE_SWING':
      return PACER_SWING_CLIP;
    case 'KNUCKLE_SLOWER':
      return PACER_KNUCKLE_SLOWER_CLIP;
    case 'OFF_CUTTER':
    case 'LEG_CUTTER':
      return PACER_CUTTER_CLIP;
    default:
      return PACER_DELIVERY_CLIP;
  }
}

export const ALL_PACER_CLIPS: readonly AnimationClip[] = [
  PACER_IDLE_CLIP,
  PACER_RUNUP_CLIP,
  PACER_GATHER_CLIP,
  PACER_DELIVERY_CLIP,
  PACER_BOUNCER_CLIP,
  PACER_YORKER_CLIP,
  PACER_SWING_CLIP,
  PACER_KNUCKLE_SLOWER_CLIP,
  PACER_CUTTER_CLIP,
  PACER_FOLLOW_THROUGH_CLIP,
  PACER_CELEBRATE_CLIP,
  PACER_FRUSTRATED_CLIP,
];
