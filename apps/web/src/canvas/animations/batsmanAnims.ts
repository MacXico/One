import type { ShotAnimStyle } from '@pitchcraft/engine';
import { computeBatTip, makePose, type AnimationClip } from './keyframeEngine';
import type { RigPose } from '../rig';

/**
 * RHB Batting Local Space (+y = bowler, +x = off side, -x = leg side):
 *   Batter places feet around leg-middle guard (x ≈ -0.24), chest side-on facing +x (off side),
 *   front LEFT shoulder/hip/knee pointing toward +y (bowler), back RIGHT toward -y (keeper).
 * LHB mirroring flips x -> -x and swaps l* <-> r* automatically via sampleClip(..., true).
 */

function stancePose(batTapLift = 0, kneeSink = 0): RigPose {
  const grip = { x: -0.02, y: -0.10, z: 0.90 + batTapLift * 0.4 };
  return makePose({
    pelvis: { x: -0.22, y: 0, z: 0.88 - kneeSink },
    spine: { x: -0.14, y: 0.02, z: 1.09 - kneeSink },
    chest: { x: -0.04, y: 0.04, z: 1.32 - kneeSink },
    neck: { x: -0.02, y: 0.07, z: 1.44 - kneeSink },
    head: { x: -0.02, y: 0.10, z: 1.60 - kneeSink },
    lShoulder: { x: -0.06, y: 0.22, z: 1.33 - kneeSink },
    rShoulder: { x: -0.04, y: -0.14, z: 1.30 - kneeSink },
    lElbow: { x: 0.10, y: 0.26, z: 1.12 - kneeSink },
    rElbow: { x: -0.04, y: -0.28, z: 1.06 - kneeSink },
    lWrist: { x: 0.02, y: -0.06, z: 0.92 + batTapLift * 0.4 },
    rWrist: grip,
    lHip: { x: -0.22, y: 0.10, z: 0.84 - kneeSink },
    rHip: { x: -0.22, y: -0.10, z: 0.84 - kneeSink },
    lKnee: { x: -0.16, y: 0.22, z: 0.46 - kneeSink * 0.5 },
    rKnee: { x: -0.18, y: -0.20, z: 0.46 - kneeSink * 0.5 },
    lAnkle: { x: -0.20, y: 0.25, z: 0.07 },
    rAnkle: { x: -0.24, y: -0.24, z: 0.07 },
    batGrip: grip,
    batTip: computeBatTip(grip, 0.06, -0.34, -0.92 + batTapLift * 0.35),
  });
}

/** Athletic stance & crease bat-tap */
export const BATTER_STANCE_CLIP: AnimationClip = {
  name: 'BATTER_STANCE',
  durationSec: 1.8,
  loop: true,
  keyframes: [
    { t: 0.0, ease: 'easeInOutSine', pose: stancePose(0.0, 0.0) },
    { t: 0.35, ease: 'easeInOutSine', pose: stancePose(0.18, 0.01) },
    { t: 0.62, ease: 'easeInOutSine', pose: stancePose(0.0, 0.02) },
    { t: 0.82, ease: 'easeInOutSine', pose: stancePose(0.14, 0.01) },
    { t: 1.0, pose: stancePose(0.0, 0.0) },
  ],
};

/** Pre-delivery trigger press (weight loads smoothly onto back/front ball of foot) */
export const BATTER_TRIGGER_CLIP: AnimationClip = {
  name: 'BATTER_TRIGGER',
  durationSec: 0.32,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeOutCubic', pose: stancePose(0.04, 0.0) },
    {
      t: 1.0,
      pose: (() => {
        const grip = { x: -0.02, y: -0.18, z: 1.08 };
        return makePose({
          pelvis: { x: -0.16, y: -0.04, z: 0.85 },
          spine: { x: -0.08, y: -0.02, z: 1.06 },
          chest: { x: 0.02, y: 0.02, z: 1.29 },
          neck: { x: 0.04, y: 0.06, z: 1.41 },
          head: { x: 0.04, y: 0.10, z: 1.56 },
          lShoulder: { x: 0.0, y: 0.20, z: 1.30 },
          rShoulder: { x: 0.02, y: -0.16, z: 1.28 },
          lElbow: { x: 0.12, y: 0.18, z: 1.18 },
          rElbow: { x: 0.04, y: -0.34, z: 1.24 },
          lWrist: { x: 0.02, y: -0.14, z: 1.10 },
          rWrist: grip,
          lHip: { x: -0.16, y: 0.06, z: 0.81 },
          rHip: { x: -0.16, y: -0.14, z: 0.81 },
          lKnee: { x: -0.10, y: 0.20, z: 0.44 },
          rKnee: { x: -0.12, y: -0.26, z: 0.44 },
          lAnkle: { x: -0.14, y: 0.26, z: 0.07 },
          rAnkle: { x: -0.18, y: -0.30, z: 0.07 },
          batGrip: grip,
          batTip: computeBatTip(grip, 0.18, -0.58, 0.78),
        });
      })(),
    },
  ],
};

function makeShotClip(
  name: string,
  durationSec: number,
  backlift: RigPose,
  contact: RigPose,
  followThrough: RigPose
): AnimationClip {
  return {
    name,
    durationSec,
    loop: false,
    keyframes: [
      { t: 0.0, ease: 'easeInOutSine', pose: stancePose(0.08, 0.02) },
      { t: 0.28, ease: 'whipSnap', pose: backlift },
      { t: 0.52, ease: 'easeOutCubic', pose: contact },
      { t: 1.0, pose: followThrough },
    ],
  };
}

// 1. FORWARD_DEFENSE
const FORWARD_DEFENSE_CLIP = makeShotClip(
  'FORWARD_DEFENSE',
  0.46,
  (() => {
    const g = { x: -0.02, y: -0.14, z: 1.08 };
    return makePose({
      pelvis: { x: -0.16, y: 0.12, z: 0.82 },
      chest: { x: 0.02, y: 0.20, z: 1.26 },
      head: { x: 0.06, y: 0.28, z: 1.54 },
      lElbow: { x: 0.18, y: 0.24, z: 1.22 },
      rElbow: { x: -0.02, y: -0.22, z: 1.18 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: -0.02, y: 0.44, z: 0.46 },
      rKnee: { x: -0.16, y: -0.16, z: 0.44 },
      lAnkle: { x: -0.04, y: 0.58, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.32, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.08, -0.45, 0.88),
    });
  })(),
  (() => {
    const g = { x: 0.08, y: 0.44, z: 0.86 };
    return makePose({
      pelvis: { x: -0.10, y: 0.24, z: 0.78 },
      spine: { x: 0.0, y: 0.30, z: 0.99 },
      chest: { x: 0.08, y: 0.36, z: 1.22 },
      neck: { x: 0.10, y: 0.42, z: 1.34 },
      head: { x: 0.10, y: 0.48, z: 1.48 },
      lShoulder: { x: 0.06, y: 0.50, z: 1.24 },
      rShoulder: { x: 0.02, y: 0.20, z: 1.20 },
      lElbow: { x: 0.18, y: 0.62, z: 1.14 },
      rElbow: { x: 0.04, y: 0.26, z: 0.98 },
      lWrist: g,
      rWrist: { x: 0.06, y: 0.40, z: 0.80 },
      lKnee: { x: 0.04, y: 0.58, z: 0.44 },
      rKnee: { x: -0.18, y: -0.14, z: 0.42 },
      lAnkle: { x: 0.02, y: 0.72, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.36, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.04, 0.22, -0.96),
    });
  })(),
  (() => {
    const g = { x: 0.08, y: 0.42, z: 0.84 };
    return makePose({
      pelvis: { x: -0.10, y: 0.22, z: 0.80 },
      chest: { x: 0.06, y: 0.32, z: 1.24 },
      head: { x: 0.08, y: 0.44, z: 1.50 },
      lElbow: { x: 0.18, y: 0.58, z: 1.12 },
      rElbow: { x: 0.04, y: 0.24, z: 0.98 },
      lWrist: g,
      rWrist: { x: 0.06, y: 0.38, z: 0.78 },
      lKnee: { x: 0.02, y: 0.54, z: 0.44 },
      rKnee: { x: -0.18, y: -0.14, z: 0.42 },
      lAnkle: { x: 0.0, y: 0.68, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.36, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.04, 0.18, -0.97),
    });
  })()
);

// 2. COVER_DRIVE (textbook front stride, high elbow, held follow-through)
const COVER_DRIVE_CLIP = makeShotClip(
  'COVER_DRIVE',
  0.54,
  (() => {
    const g = { x: 0.04, y: -0.26, z: 1.24 };
    return makePose({
      pelvis: { x: -0.14, y: 0.10, z: 0.86 },
      chest: { x: 0.04, y: 0.16, z: 1.30 },
      head: { x: 0.08, y: 0.26, z: 1.56 },
      lShoulder: { x: 0.08, y: 0.30, z: 1.32 },
      rShoulder: { x: 0.0, y: -0.02, z: 1.28 },
      lElbow: { x: 0.18, y: 0.12, z: 1.26 },
      rElbow: { x: 0.06, y: -0.38, z: 1.44 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: 0.10, y: 0.46, z: 0.46 },
      rKnee: { x: -0.16, y: -0.18, z: 0.44 },
      lAnkle: { x: 0.14, y: 0.64, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.36, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.24, -0.66, 0.70),
    });
  })(),
  (() => {
    const g = { x: 0.22, y: 0.46, z: 0.88 };
    return makePose({
      pelvis: { x: -0.06, y: 0.28, z: 0.78 },
      spine: { x: 0.06, y: 0.34, z: 0.99 },
      chest: { x: 0.16, y: 0.40, z: 1.22 },
      head: { x: 0.18, y: 0.48, z: 1.49 },
      lShoulder: { x: 0.18, y: 0.56, z: 1.24 },
      rShoulder: { x: 0.06, y: 0.24, z: 1.20 },
      lElbow: { x: 0.30, y: 0.62, z: 1.12 },
      rElbow: { x: 0.12, y: 0.24, z: 0.98 },
      lWrist: g,
      rWrist: { x: 0.18, y: 0.42, z: 0.82 },
      lKnee: { x: 0.18, y: 0.62, z: 0.44 },
      rKnee: { x: -0.18, y: -0.12, z: 0.42 },
      lAnkle: { x: 0.24, y: 0.78, z: 0.07 },
      rAnkle: { x: -0.24, y: -0.40, z: 0.08 },
      batGrip: g,
      batTip: computeBatTip(g, 0.56, 0.30, -0.76),
    });
  })(),
  (() => {
    const g = { x: 0.42, y: 0.56, z: 1.56 };
    return makePose({
      pelvis: { x: -0.06, y: 0.28, z: 0.84 },
      chest: { x: 0.18, y: 0.36, z: 1.29 },
      head: { x: 0.20, y: 0.42, z: 1.56 },
      lShoulder: { x: 0.22, y: 0.50, z: 1.31 },
      rShoulder: { x: 0.10, y: 0.20, z: 1.28 },
      lElbow: { x: 0.36, y: 0.64, z: 1.48 },
      rElbow: { x: 0.28, y: 0.40, z: 1.36 },
      lWrist: g,
      rWrist: { x: 0.38, y: 0.52, z: 1.48 },
      lKnee: { x: 0.18, y: 0.58, z: 0.46 },
      rKnee: { x: -0.18, y: -0.12, z: 0.44 },
      lAnkle: { x: 0.24, y: 0.76, z: 0.07 },
      rAnkle: { x: -0.24, y: -0.38, z: 0.10 },
      batGrip: g,
      batTip: computeBatTip(g, 0.52, -0.22, 0.82),
    });
  })()
);

// 3. STRAIGHT_DRIVE (full-face classical check drive down the V)
const STRAIGHT_DRIVE_CLIP = makeShotClip(
  'STRAIGHT_DRIVE',
  0.52,
  COVER_DRIVE_CLIP.keyframes[1].pose,
  (() => {
    const g = { x: 0.02, y: 0.48, z: 0.90 };
    return makePose({
      pelvis: { x: -0.10, y: 0.28, z: 0.80 },
      chest: { x: 0.04, y: 0.40, z: 1.25 },
      head: { x: 0.06, y: 0.48, z: 1.52 },
      lElbow: { x: 0.14, y: 0.66, z: 1.18 },
      rElbow: { x: -0.02, y: 0.28, z: 1.00 },
      lWrist: g,
      rWrist: { x: 0.0, y: 0.44, z: 0.84 },
      lKnee: { x: -0.02, y: 0.64, z: 0.45 },
      rKnee: { x: -0.16, y: -0.12, z: 0.43 },
      lAnkle: { x: -0.02, y: 0.80, z: 0.07 },
      rAnkle: { x: -0.20, y: -0.38, z: 0.08 },
      batGrip: g,
      batTip: computeBatTip(g, 0.06, 0.44, -0.89),
    });
  })(),
  (() => {
    const g = { x: 0.04, y: 0.64, z: 1.62 };
    return makePose({
      pelvis: { x: -0.10, y: 0.28, z: 0.84 },
      chest: { x: 0.06, y: 0.38, z: 1.30 },
      head: { x: 0.06, y: 0.44, z: 1.58 },
      lElbow: { x: 0.14, y: 0.66, z: 1.56 },
      rElbow: { x: -0.04, y: 0.48, z: 1.40 },
      lWrist: g,
      rWrist: { x: 0.02, y: 0.60, z: 1.54 },
      lKnee: { x: -0.02, y: 0.60, z: 0.46 },
      rKnee: { x: -0.16, y: -0.12, z: 0.44 },
      lAnkle: { x: -0.02, y: 0.78, z: 0.07 },
      rAnkle: { x: -0.20, y: -0.38, z: 0.10 },
      batGrip: g,
      batTip: computeBatTip(g, 0.0, 0.18, 0.98),
    });
  })()
);

// 4. BACKFOOT_CUT (weight deep on back foot, slashing square past point)
const BACKFOOT_CUT_CLIP = makeShotClip(
  'BACKFOOT_CUT',
  0.48,
  (() => {
    const g = { x: -0.14, y: -0.38, z: 1.46 };
    return makePose({
      pelvis: { x: -0.30, y: -0.28, z: 0.88 },
      chest: { x: -0.26, y: -0.32, z: 1.34 },
      head: { x: -0.18, y: -0.24, z: 1.60 },
      lElbow: { x: -0.10, y: -0.18, z: 1.42 },
      rElbow: { x: -0.18, y: -0.52, z: 1.52 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: -0.18, y: 0.06, z: 0.48 },
      rKnee: { x: -0.32, y: -0.36, z: 0.46 },
      lAnkle: { x: -0.18, y: 0.16, z: 0.10 },
      rAnkle: { x: -0.34, y: -0.42, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.12, -0.78, 0.62),
    });
  })(),
  (() => {
    const g = { x: 0.24, y: -0.06, z: 1.24 };
    return makePose({
      pelvis: { x: -0.24, y: -0.26, z: 0.84 },
      chest: { x: -0.06, y: -0.20, z: 1.30 },
      head: { x: 0.02, y: -0.10, z: 1.56 },
      lElbow: { x: 0.16, y: -0.02, z: 1.30 },
      rElbow: { x: 0.20, y: -0.22, z: 1.24 },
      lWrist: g,
      rWrist: { x: 0.22, y: -0.12, z: 1.20 },
      lKnee: { x: -0.12, y: 0.10, z: 0.48 },
      rKnee: { x: -0.28, y: -0.38, z: 0.45 },
      lAnkle: { x: -0.12, y: 0.18, z: 0.09 },
      rAnkle: { x: -0.32, y: -0.44, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.94, 0.26, -0.14),
    });
  })(),
  (() => {
    const g = { x: 0.34, y: 0.30, z: 1.26 };
    return makePose({
      pelvis: { x: -0.22, y: -0.22, z: 0.88 },
      chest: { x: -0.04, y: -0.14, z: 1.33 },
      head: { x: 0.04, y: -0.04, z: 1.59 },
      lElbow: { x: 0.24, y: 0.26, z: 1.26 },
      rElbow: { x: 0.24, y: 0.12, z: 1.18 },
      lWrist: g,
      rWrist: { x: 0.30, y: 0.24, z: 1.20 },
      lKnee: { x: -0.12, y: 0.10, z: 0.48 },
      rKnee: { x: -0.28, y: -0.34, z: 0.46 },
      lAnkle: { x: -0.12, y: 0.18, z: 0.07 },
      rAnkle: { x: -0.30, y: -0.40, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.32, 0.92, -0.08),
    });
  })()
);

// 5. PULL_HOOK (pivot swivel cross-bat smash to leg side)
const PULL_HOOK_CLIP = makeShotClip(
  'PULL_HOOK',
  0.50,
  (() => {
    const g = { x: 0.22, y: -0.26, z: 1.54 };
    return makePose({
      pelvis: { x: -0.24, y: -0.22, z: 0.88 },
      chest: { x: -0.08, y: -0.24, z: 1.34 },
      head: { x: -0.08, y: -0.12, z: 1.60 },
      lElbow: { x: 0.14, y: -0.02, z: 1.48 },
      rElbow: { x: 0.24, y: -0.44, z: 1.52 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: -0.14, y: 0.16, z: 0.50 },
      rKnee: { x: -0.28, y: -0.32, z: 0.46 },
      lAnkle: { x: -0.14, y: 0.26, z: 0.14 },
      rAnkle: { x: -0.32, y: -0.38, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.44, -0.68, 0.58),
    });
  })(),
  (() => {
    const g = { x: -0.34, y: 0.22, z: 1.32 };
    return makePose({
      pelvis: { x: -0.28, y: -0.18, z: 0.84 },
      chest: { x: -0.22, y: -0.06, z: 1.28 },
      head: { x: -0.24, y: 0.06, z: 1.54 },
      lElbow: { x: -0.30, y: 0.16, z: 1.34 },
      rElbow: { x: -0.16, y: 0.08, z: 1.28 },
      lWrist: g,
      rWrist: { x: -0.28, y: 0.16, z: 1.26 },
      lKnee: { x: -0.22, y: 0.20, z: 0.48 },
      rKnee: { x: -0.28, y: -0.30, z: 0.46 },
      lAnkle: { x: -0.24, y: 0.24, z: 0.07 },
      rAnkle: { x: -0.30, y: -0.40, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.94, 0.24, 0.20),
    });
  })(),
  (() => {
    const g = { x: -0.36, y: -0.26, z: 1.48 };
    return makePose({
      pelvis: { x: -0.30, y: -0.16, z: 0.88 },
      chest: { x: -0.34, y: -0.12, z: 1.32 },
      head: { x: -0.36, y: -0.02, z: 1.58 },
      lElbow: { x: -0.42, y: -0.10, z: 1.42 },
      rElbow: { x: -0.22, y: -0.18, z: 1.48 },
      lWrist: g,
      rWrist: { x: -0.30, y: -0.22, z: 1.42 },
      lKnee: { x: -0.26, y: 0.16, z: 0.52 },
      rKnee: { x: -0.28, y: -0.28, z: 0.46 },
      lAnkle: { x: -0.26, y: 0.20, z: 0.07 },
      rAnkle: { x: -0.30, y: -0.38, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.48, -0.78, 0.40),
    });
  })()
);

// 6. SWEEP_SLOG (drops onto back knee with long leg-side sweep)
const SWEEP_SLOG_CLIP = makeShotClip(
  'SWEEP_SLOG',
  0.54,
  (() => {
    const g = { x: 0.20, y: -0.06, z: 1.24 };
    return makePose({
      pelvis: { x: -0.18, y: 0.14, z: 0.56 },
      spine: { x: -0.08, y: 0.22, z: 0.78 },
      chest: { x: 0.02, y: 0.30, z: 1.02 },
      head: { x: 0.06, y: 0.38, z: 1.26 },
      lElbow: { x: 0.20, y: 0.26, z: 1.16 },
      rElbow: { x: 0.18, y: -0.14, z: 1.18 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: 0.02, y: 0.54, z: 0.42 },
      rKnee: { x: -0.24, y: -0.10, z: 0.10 }, // Back knee dropped on turf!
      lAnkle: { x: 0.04, y: 0.62, z: 0.07 },
      rAnkle: { x: -0.34, y: -0.42, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.76, -0.34, 0.54),
    });
  })(),
  (() => {
    const g = { x: -0.26, y: 0.44, z: 0.68 };
    return makePose({
      pelvis: { x: -0.16, y: 0.18, z: 0.50 },
      spine: { x: -0.12, y: 0.28, z: 0.72 },
      chest: { x: -0.08, y: 0.38, z: 0.96 },
      head: { x: -0.08, y: 0.48, z: 1.20 },
      lElbow: { x: -0.10, y: 0.56, z: 0.86 },
      rElbow: { x: -0.22, y: 0.34, z: 0.78 },
      lWrist: g,
      rWrist: { x: -0.24, y: 0.38, z: 0.64 },
      lKnee: { x: 0.02, y: 0.58, z: 0.40 },
      rKnee: { x: -0.24, y: -0.12, z: 0.08 },
      lAnkle: { x: 0.04, y: 0.66, z: 0.07 },
      rAnkle: { x: -0.34, y: -0.46, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.92, 0.26, -0.26),
    });
  })(),
  (() => {
    const g = { x: -0.38, y: 0.12, z: 1.18 };
    return makePose({
      pelvis: { x: -0.18, y: 0.16, z: 0.54 },
      chest: { x: -0.22, y: 0.24, z: 1.00 },
      head: { x: -0.20, y: 0.32, z: 1.26 },
      lElbow: { x: -0.38, y: 0.28, z: 1.18 },
      rElbow: { x: -0.28, y: 0.06, z: 1.20 },
      lWrist: g,
      rWrist: { x: -0.32, y: 0.08, z: 1.14 },
      lKnee: { x: 0.0, y: 0.54, z: 0.42 },
      rKnee: { x: -0.24, y: -0.12, z: 0.09 },
      lAnkle: { x: 0.02, y: 0.62, z: 0.07 },
      rAnkle: { x: -0.34, y: -0.44, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.58, -0.52, 0.62),
    });
  })()
);

// 7. LOFT_SIX (dance down pitch, monumental upward arc, towering finish!)
const LOFT_SIX_CLIP = makeShotClip(
  'LOFT_SIX',
  0.58,
  (() => {
    const g = { x: -0.02, y: -0.10, z: 1.06 };
    return makePose({
      pelvis: { x: -0.12, y: 0.34, z: 0.80 },
      spine: { x: -0.06, y: 0.36, z: 1.02 },
      chest: { x: 0.02, y: 0.38, z: 1.26 },
      head: { x: 0.04, y: 0.46, z: 1.54 },
      lElbow: { x: 0.14, y: 0.38, z: 1.18 },
      rElbow: { x: 0.04, y: 0.0, z: 1.28 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: 0.02, y: 0.72, z: 0.44 },
      rKnee: { x: -0.18, y: 0.06, z: 0.44 },
      lAnkle: { x: 0.04, y: 0.90, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.18, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.12, -0.78, 0.60),
    });
  })(),
  (() => {
    const g = { x: 0.08, y: 0.78, z: 1.06 };
    return makePose({
      pelvis: { x: -0.08, y: 0.42, z: 0.82 },
      spine: { x: -0.02, y: 0.46, z: 1.05 },
      chest: { x: 0.06, y: 0.50, z: 1.30 },
      head: { x: 0.06, y: 0.56, z: 1.58 },
      lElbow: { x: 0.12, y: 0.78, z: 1.22 },
      rElbow: { x: 0.06, y: 0.54, z: 1.06 },
      lWrist: g,
      rWrist: { x: 0.06, y: 0.72, z: 0.98 },
      lKnee: { x: 0.02, y: 0.78, z: 0.45 },
      rKnee: { x: -0.18, y: 0.10, z: 0.44 },
      lAnkle: { x: 0.02, y: 0.94, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.16, z: 0.09 },
      batGrip: g,
      batTip: computeBatTip(g, 0.14, 0.86, -0.48),
    });
  })(),
  (() => {
    const g = { x: -0.18, y: 0.48, z: 1.88 };
    return makePose({
      pelvis: { x: -0.08, y: 0.42, z: 0.88 },
      spine: { x: -0.08, y: 0.38, z: 1.12 },
      chest: { x: -0.08, y: 0.34, z: 1.38 },
      head: { x: -0.06, y: 0.36, z: 1.66 },
      lShoulder: { x: -0.14, y: 0.46, z: 1.40 },
      rShoulder: { x: 0.08, y: 0.24, z: 1.38 },
      lElbow: { x: -0.24, y: 0.52, z: 1.72 },
      rElbow: { x: 0.0, y: 0.42, z: 1.68 },
      lWrist: g,
      rWrist: { x: -0.14, y: 0.42, z: 1.82 },
      lKnee: { x: 0.0, y: 0.70, z: 0.48 },
      rKnee: { x: -0.18, y: 0.08, z: 0.48 },
      lAnkle: { x: 0.02, y: 0.86, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.14, z: 0.12 },
      batGrip: g,
      batTip: computeBatTip(g, -0.44, -0.58, 0.68),
    });
  })()
);

// 8. HELICOPTER_SHOT (iconic whip-twirl spinning bat dramatically overhead!)
const HELICOPTER_SHOT_CLIP: AnimationClip = {
  name: 'HELICOPTER_SHOT',
  durationSec: 0.64,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeInQuad', pose: stancePose(0.06, 0.04) },
    {
      t: 0.22,
      ease: 'whipSnap',
      pose: (() => {
        const g = { x: 0.10, y: -0.18, z: 1.02 };
        return makePose({
          pelvis: { x: -0.14, y: 0.06, z: 0.76 },
          chest: { x: 0.06, y: 0.12, z: 1.20 },
          head: { x: 0.08, y: 0.22, z: 1.48 },
          lWrist: g,
          rWrist: g,
          lKnee: { x: 0.04, y: 0.40, z: 0.42 },
          rKnee: { x: -0.22, y: -0.24, z: 0.42 },
          lAnkle: { x: 0.06, y: 0.52, z: 0.07 },
          rAnkle: { x: -0.26, y: -0.38, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.34, -0.78, 0.52),
        });
      })(),
    },
    {
      t: 0.46,
      ease: 'whipSnap',
      pose: (() => {
        const g = { x: -0.14, y: 0.46, z: 0.92 };
        return makePose({
          pelvis: { x: -0.12, y: 0.10, z: 0.76 },
          chest: { x: -0.06, y: 0.20, z: 1.22 },
          head: { x: -0.04, y: 0.28, z: 1.50 },
          lWrist: g,
          rWrist: { x: -0.10, y: 0.40, z: 0.86 },
          lKnee: { x: 0.02, y: 0.44, z: 0.42 },
          rKnee: { x: -0.22, y: -0.22, z: 0.42 },
          lAnkle: { x: 0.02, y: 0.56, z: 0.07 },
          rAnkle: { x: -0.26, y: -0.36, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, -0.44, 0.82, -0.36),
        });
      })(),
    },
    {
      t: 0.72,
      ease: 'easeOutCubic',
      pose: (() => {
        // High overhead helicopter whip!
        const g = { x: -0.26, y: 0.06, z: 1.92 };
        return makePose({
          pelvis: { x: -0.14, y: 0.10, z: 0.84 },
          chest: { x: -0.18, y: 0.12, z: 1.32 },
          head: { x: -0.14, y: 0.18, z: 1.60 },
          lElbow: { x: -0.30, y: 0.22, z: 1.72 },
          rElbow: { x: -0.08, y: 0.14, z: 1.74 },
          lWrist: g,
          rWrist: { x: -0.20, y: 0.04, z: 1.84 },
          lKnee: { x: 0.0, y: 0.42, z: 0.46 },
          rKnee: { x: -0.22, y: -0.22, z: 0.44 },
          lAnkle: { x: 0.02, y: 0.56, z: 0.07 },
          rAnkle: { x: -0.26, y: -0.36, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.86, -0.36, 0.34),
        });
      })(),
    },
    {
      t: 1.0,
      pose: (() => {
        const g = { x: -0.30, y: -0.18, z: 1.84 };
        return makePose({
          pelvis: { x: -0.14, y: 0.10, z: 0.86 },
          chest: { x: -0.20, y: 0.10, z: 1.34 },
          head: { x: -0.14, y: 0.16, z: 1.62 },
          lElbow: { x: -0.36, y: 0.04, z: 1.68 },
          rElbow: { x: -0.14, y: -0.08, z: 1.66 },
          lWrist: g,
          rWrist: { x: -0.24, y: -0.14, z: 1.76 },
          lKnee: { x: 0.0, y: 0.40, z: 0.46 },
          rKnee: { x: -0.22, y: -0.20, z: 0.44 },
          lAnkle: { x: 0.02, y: 0.54, z: 0.07 },
          rAnkle: { x: -0.26, y: -0.34, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, -0.58, -0.78, 0.22),
        });
      })(),
    },
  ],
};

// 9. DILSCOOP_RAMP (deep knee drop, scooping flat blade back behind head/keeper!)
const DILSCOOP_RAMP_CLIP = makeShotClip(
  'DILSCOOP_RAMP',
  0.52,
  (() => {
    const g = { x: 0.0, y: 0.24, z: 0.72 };
    return makePose({
      pelvis: { x: -0.08, y: 0.08, z: 0.54 },
      spine: { x: -0.04, y: 0.12, z: 0.76 },
      chest: { x: 0.0, y: 0.18, z: 1.00 },
      head: { x: 0.0, y: 0.26, z: 1.24 },
      lElbow: { x: -0.18, y: 0.28, z: 0.88 },
      rElbow: { x: 0.18, y: 0.26, z: 0.88 },
      lWrist: g,
      rWrist: { x: 0.04, y: 0.20, z: 0.68 },
      lKnee: { x: -0.16, y: 0.36, z: 0.12 },
      rKnee: { x: 0.14, y: 0.34, z: 0.14 },
      lAnkle: { x: -0.20, y: -0.02, z: 0.07 },
      rAnkle: { x: 0.16, y: -0.02, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.0, 0.56, -0.82),
    });
  })(),
  (() => {
    const g = { x: 0.0, y: 0.18, z: 1.18 };
    return makePose({
      pelvis: { x: -0.08, y: 0.06, z: 0.52 },
      spine: { x: -0.02, y: 0.04, z: 0.74 },
      chest: { x: 0.0, y: 0.02, z: 0.98 },
      head: { x: 0.0, y: 0.08, z: 1.20 },
      lElbow: { x: -0.22, y: 0.20, z: 1.10 },
      rElbow: { x: 0.22, y: 0.20, z: 1.10 },
      lWrist: g,
      rWrist: { x: 0.04, y: 0.16, z: 1.12 },
      lKnee: { x: -0.16, y: 0.36, z: 0.10 },
      rKnee: { x: 0.14, y: 0.34, z: 0.12 },
      lAnkle: { x: -0.20, y: -0.02, z: 0.07 },
      rAnkle: { x: 0.16, y: -0.02, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.0, -0.82, 0.56), // Scooped over keeper!
    });
  })(),
  (() => {
    const g = { x: 0.02, y: -0.16, z: 1.48 };
    return makePose({
      pelvis: { x: -0.08, y: 0.04, z: 0.56 },
      chest: { x: 0.0, y: -0.06, z: 1.02 },
      head: { x: 0.0, y: -0.04, z: 1.26 },
      lElbow: { x: -0.22, y: 0.0, z: 1.32 },
      rElbow: { x: 0.24, y: -0.02, z: 1.34 },
      lWrist: g,
      rWrist: { x: 0.06, y: -0.14, z: 1.42 },
      lKnee: { x: -0.16, y: 0.34, z: 0.12 },
      rKnee: { x: 0.14, y: 0.32, z: 0.14 },
      lAnkle: { x: -0.20, y: -0.04, z: 0.07 },
      rAnkle: { x: 0.16, y: -0.04, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.06, -0.92, -0.38),
    });
  })()
);

// 10. REVERSE_SWEEP (switch-grip crouch slashing hard past point/third man)
const REVERSE_SWEEP_CLIP = makeShotClip(
  'REVERSE_SWEEP',
  0.54,
  (() => {
    const g = { x: -0.28, y: -0.04, z: 1.24 };
    return makePose({
      pelvis: { x: 0.02, y: 0.12, z: 0.56 },
      chest: { x: -0.12, y: 0.22, z: 1.02 },
      head: { x: -0.10, y: 0.32, z: 1.28 },
      lElbow: { x: -0.26, y: 0.02, z: 1.22 },
      rElbow: { x: -0.24, y: 0.24, z: 1.18 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: 0.12, y: -0.08, z: 0.10 },
      rKnee: { x: -0.08, y: 0.52, z: 0.42 },
      lAnkle: { x: 0.22, y: -0.40, z: 0.07 },
      rAnkle: { x: -0.10, y: 0.62, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, -0.78, -0.36, 0.50),
    });
  })(),
  (() => {
    const g = { x: 0.32, y: 0.40, z: 0.72 };
    return makePose({
      pelvis: { x: 0.04, y: 0.16, z: 0.52 },
      chest: { x: 0.14, y: 0.34, z: 0.96 },
      head: { x: 0.12, y: 0.44, z: 1.20 },
      lElbow: { x: 0.28, y: 0.32, z: 0.80 },
      rElbow: { x: 0.14, y: 0.52, z: 0.84 },
      lWrist: g,
      rWrist: { x: 0.26, y: 0.36, z: 0.68 },
      lKnee: { x: 0.12, y: -0.08, z: 0.09 },
      rKnee: { x: -0.06, y: 0.56, z: 0.40 },
      lAnkle: { x: 0.22, y: -0.44, z: 0.07 },
      rAnkle: { x: -0.08, y: 0.66, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.92, 0.28, -0.24),
    });
  })(),
  (() => {
    const g = { x: 0.42, y: 0.06, z: 1.22 };
    return makePose({
      pelvis: { x: 0.04, y: 0.16, z: 0.56 },
      chest: { x: 0.22, y: 0.22, z: 1.00 },
      head: { x: 0.18, y: 0.30, z: 1.26 },
      lElbow: { x: 0.40, y: 0.08, z: 1.18 },
      rElbow: { x: 0.26, y: 0.28, z: 1.18 },
      lWrist: g,
      rWrist: { x: 0.36, y: 0.04, z: 1.16 },
      lKnee: { x: 0.12, y: -0.08, z: 0.10 },
      rKnee: { x: -0.06, y: 0.52, z: 0.42 },
      lAnkle: { x: 0.22, y: -0.42, z: 0.07 },
      rAnkle: { x: -0.08, y: 0.62, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.64, -0.58, 0.50),
    });
  })()
);

// 11. UPPER_CUT (arch back, open face guiding short ball over third man!)
const UPPER_CUT_CLIP = makeShotClip(
  'UPPER_CUT',
  0.50,
  (() => {
    const g = { x: 0.16, y: -0.22, z: 1.48 };
    return makePose({
      pelvis: { x: -0.24, y: -0.18, z: 0.86 },
      chest: { x: -0.16, y: -0.26, z: 1.30 },
      head: { x: -0.14, y: -0.28, z: 1.56 },
      lWrist: g,
      rWrist: g,
      lKnee: { x: -0.14, y: 0.18, z: 0.50 },
      rKnee: { x: -0.28, y: -0.28, z: 0.46 },
      lAnkle: { x: -0.14, y: 0.24, z: 0.12 },
      rAnkle: { x: -0.30, y: -0.34, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.34, -0.62, -0.70),
    });
  })(),
  (() => {
    const g = { x: 0.32, y: -0.16, z: 1.66 };
    return makePose({
      pelvis: { x: -0.22, y: -0.18, z: 0.88 },
      chest: { x: -0.06, y: -0.28, z: 1.34 },
      head: { x: 0.0, y: -0.30, z: 1.62 },
      lElbow: { x: 0.14, y: -0.06, z: 1.56 },
      rElbow: { x: 0.26, y: -0.28, z: 1.52 },
      lWrist: g,
      rWrist: { x: 0.28, y: -0.20, z: 1.60 },
      lKnee: { x: -0.12, y: 0.16, z: 0.52 },
      rKnee: { x: -0.28, y: -0.28, z: 0.46 },
      lAnkle: { x: -0.12, y: 0.22, z: 0.16 },
      rAnkle: { x: -0.30, y: -0.36, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.72, -0.36, 0.58),
    });
  })(),
  (() => {
    const g = { x: 0.28, y: -0.36, z: 1.84 };
    return makePose({
      pelvis: { x: -0.22, y: -0.16, z: 0.88 },
      chest: { x: -0.04, y: -0.26, z: 1.34 },
      head: { x: 0.04, y: -0.28, z: 1.62 },
      lWrist: g,
      rWrist: { x: 0.24, y: -0.32, z: 1.78 },
      lKnee: { x: -0.12, y: 0.16, z: 0.50 },
      rKnee: { x: -0.28, y: -0.28, z: 0.46 },
      lAnkle: { x: -0.12, y: 0.22, z: 0.10 },
      rAnkle: { x: -0.30, y: -0.36, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.48, -0.78, 0.38),
    });
  })()
);

// 12. PLAY_AND_MISS (lunging reach, beaten outside off, glance back)
const PLAY_AND_MISS_CLIP = makeShotClip(
  'PLAY_AND_MISS',
  0.54,
  COVER_DRIVE_CLIP.keyframes[1].pose,
  (() => {
    const g = { x: 0.26, y: 0.46, z: 0.96 };
    return makePose({
      pelvis: { x: -0.06, y: 0.24, z: 0.80 },
      chest: { x: 0.16, y: 0.36, z: 1.24 },
      head: { x: 0.20, y: 0.32, z: 1.50 },
      lWrist: g,
      rWrist: { x: 0.22, y: 0.40, z: 0.90 },
      lKnee: { x: 0.16, y: 0.56, z: 0.44 },
      rKnee: { x: -0.18, y: -0.14, z: 0.42 },
      lAnkle: { x: 0.22, y: 0.70, z: 0.07 },
      rAnkle: { x: -0.24, y: -0.38, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.62, 0.14, -0.76),
    });
  })(),
  (() => {
    const g = { x: 0.18, y: 0.20, z: 0.88 };
    return makePose({
      pelvis: { x: -0.14, y: 0.12, z: 0.88 },
      chest: { x: 0.02, y: 0.12, z: 1.32 },
      head: { x: 0.14, y: -0.06, z: 1.58 }, // Looking back toward keeper!
      lWrist: g,
      rWrist: { x: 0.16, y: 0.16, z: 0.84 },
      lKnee: { x: -0.02, y: 0.36, z: 0.48 },
      rKnee: { x: -0.20, y: -0.18, z: 0.46 },
      lAnkle: { x: -0.02, y: 0.46, z: 0.07 },
      rAnkle: { x: -0.24, y: -0.30, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.22, -0.24, -0.94),
    });
  })()
);

// 13. THICK_EDGE (jammed angled bat face & startled recoil)
const THICK_EDGE_CLIP = makeShotClip(
  'THICK_EDGE',
  0.46,
  COVER_DRIVE_CLIP.keyframes[1].pose,
  (() => {
    const g = { x: 0.16, y: 0.26, z: 0.94 };
    return makePose({
      pelvis: { x: -0.14, y: 0.10, z: 0.84 },
      chest: { x: 0.06, y: 0.16, z: 1.28 },
      head: { x: 0.10, y: 0.22, z: 1.54 },
      lWrist: g,
      rWrist: { x: 0.14, y: 0.22, z: 0.88 },
      lKnee: { x: 0.04, y: 0.42, z: 0.46 },
      rKnee: { x: -0.18, y: -0.18, z: 0.44 },
      lAnkle: { x: 0.06, y: 0.56, z: 0.07 },
      rAnkle: { x: -0.22, y: -0.34, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.68, -0.26, -0.68),
    });
  })(),
  (() => {
    const g = { x: 0.24, y: -0.06, z: 1.06 };
    return makePose({
      pelvis: { x: -0.18, y: 0.04, z: 0.86 },
      chest: { x: 0.02, y: 0.04, z: 1.32 },
      head: { x: 0.18, y: -0.08, z: 1.58 },
      lWrist: g,
      rWrist: { x: 0.22, y: -0.10, z: 1.02 },
      lKnee: { x: -0.06, y: 0.30, z: 0.48 },
      rKnee: { x: -0.20, y: -0.22, z: 0.46 },
      lAnkle: { x: -0.08, y: 0.38, z: 0.07 },
      rAnkle: { x: -0.24, y: -0.32, z: 0.07 },
      batGrip: g,
      batTip: computeBatTip(g, 0.58, -0.44, -0.68),
    });
  })()
);

/** Sprint between creases (bat carried firmly ready to slide) */
export const BATTER_SPRINT_CLIP: AnimationClip = {
  name: 'BATTER_SPRINT',
  durationSec: 0.5,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: (() => {
        const g = { x: 0.22, y: 0.34, z: 1.02 };
        return makePose({
          pelvis: { x: 0, y: 0.02, z: 0.90 },
          chest: { x: 0, y: 0.24, z: 1.34 },
          head: { x: 0, y: 0.32, z: 1.60 },
          lElbow: { x: -0.24, y: -0.04, z: 1.16 },
          rElbow: { x: 0.24, y: 0.26, z: 1.16 },
          lWrist: { x: -0.20, y: 0.14, z: 1.02 },
          rWrist: g,
          lKnee: { x: -0.12, y: -0.18, z: 0.54 },
          rKnee: { x: 0.12, y: 0.34, z: 0.62 },
          lAnkle: { x: -0.12, y: -0.46, z: 0.22 },
          rAnkle: { x: 0.12, y: 0.38, z: 0.18 },
          batGrip: g,
          batTip: computeBatTip(g, 0.06, -0.78, -0.62),
        });
      })(),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: (() => {
        const g = { x: 0.22, y: 0.12, z: 0.98 };
        return makePose({
          pelvis: { x: 0, y: 0.02, z: 0.90 },
          chest: { x: 0, y: 0.24, z: 1.34 },
          head: { x: 0, y: 0.32, z: 1.60 },
          lElbow: { x: -0.24, y: 0.34, z: 1.24 },
          rElbow: { x: 0.24, y: 0.02, z: 1.14 },
          lWrist: { x: -0.18, y: 0.52, z: 1.38 },
          rWrist: g,
          lKnee: { x: -0.12, y: 0.34, z: 0.62 },
          rKnee: { x: 0.12, y: -0.18, z: 0.54 },
          lAnkle: { x: -0.12, y: 0.38, z: 0.18 },
          rAnkle: { x: 0.12, y: -0.46, z: 0.22 },
          batGrip: g,
          batTip: computeBatTip(g, 0.06, -0.72, -0.68),
        });
      })(),
    },
    {
      t: 1.0,
      pose: (() => {
        const g = { x: 0.22, y: 0.34, z: 1.02 };
        return makePose({
          pelvis: { x: 0, y: 0.02, z: 0.90 },
          chest: { x: 0, y: 0.24, z: 1.34 },
          head: { x: 0, y: 0.32, z: 1.60 },
          lElbow: { x: -0.24, y: -0.04, z: 1.16 },
          rElbow: { x: 0.24, y: 0.26, z: 1.16 },
          lWrist: { x: -0.20, y: 0.14, z: 1.02 },
          rWrist: g,
          lKnee: { x: -0.12, y: -0.18, z: 0.54 },
          rKnee: { x: 0.12, y: 0.34, z: 0.62 },
          lAnkle: { x: -0.12, y: -0.46, z: 0.22 },
          rAnkle: { x: 0.12, y: 0.38, z: 0.18 },
          batGrip: g,
          batTip: computeBatTip(g, 0.06, -0.78, -0.62),
        });
      })(),
    },
  ],
};

/** Emergency horizontal sliding dive with bat fully outstretched forward! */
export const BATTER_DIVE_CLIP: AnimationClip = {
  name: 'BATTER_DIVE',
  durationSec: 0.62,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeOutCubic',
      pose: BATTER_SPRINT_CLIP.keyframes[0].pose,
    },
    {
      t: 0.38,
      ease: 'easeInOutSine',
      pose: (() => {
        const g = { x: 0.08, y: 1.06, z: 0.22 };
        return makePose({
          pelvis: { x: 0, y: -0.06, z: 0.34 },
          spine: { x: 0, y: 0.18, z: 0.36 },
          chest: { x: 0, y: 0.42, z: 0.38 },
          neck: { x: 0, y: 0.54, z: 0.40 },
          head: { x: 0, y: 0.66, z: 0.44 },
          lShoulder: { x: -0.20, y: 0.42, z: 0.34 },
          rShoulder: { x: 0.18, y: 0.46, z: 0.36 },
          lElbow: { x: -0.24, y: 0.62, z: 0.18 },
          rElbow: { x: 0.14, y: 0.78, z: 0.28 },
          lWrist: { x: -0.18, y: 0.80, z: 0.10 },
          rWrist: g,
          lHip: { x: -0.11, y: -0.10, z: 0.30 },
          rHip: { x: 0.11, y: -0.10, z: 0.30 },
          lKnee: { x: -0.12, y: -0.52, z: 0.22 },
          rKnee: { x: 0.12, y: -0.54, z: 0.24 },
          lAnkle: { x: -0.14, y: -0.94, z: 0.14 },
          rAnkle: { x: 0.14, y: -0.92, z: 0.18 },
          batGrip: g,
          batTip: computeBatTip(g, 0.02, 0.98, -0.14), // Outstretched over crease!
        });
      })(),
    },
    {
      t: 1.0,
      pose: (() => {
        const g = { x: 0.08, y: 1.12, z: 0.10 };
        return makePose({
          pelvis: { x: 0, y: 0.0, z: 0.16 },
          spine: { x: 0, y: 0.24, z: 0.18 },
          chest: { x: 0, y: 0.48, z: 0.20 },
          neck: { x: 0, y: 0.60, z: 0.22 },
          head: { x: 0, y: 0.72, z: 0.28 },
          lShoulder: { x: -0.20, y: 0.48, z: 0.18 },
          rShoulder: { x: 0.18, y: 0.50, z: 0.20 },
          lElbow: { x: -0.24, y: 0.68, z: 0.12 },
          rElbow: { x: 0.14, y: 0.82, z: 0.14 },
          lWrist: { x: -0.18, y: 0.86, z: 0.08 },
          rWrist: g,
          lHip: { x: -0.11, y: -0.04, z: 0.15 },
          rHip: { x: 0.11, y: -0.04, z: 0.15 },
          lKnee: { x: -0.12, y: -0.46, z: 0.10 },
          rKnee: { x: 0.12, y: -0.46, z: 0.10 },
          lAnkle: { x: -0.14, y: -0.88, z: 0.07 },
          rAnkle: { x: 0.14, y: -0.88, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.0, 0.99, -0.04),
        });
      })(),
    },
  ],
};

/** Helmet-off bat raise saluting crowd on 50 / 100 milestone! */
export const BATTER_MILESTONE_CLIP: AnimationClip = {
  name: 'BATTER_MILESTONE',
  durationSec: 1.5,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: (() => {
        const g = { x: 0.26, y: 0.16, z: 1.88 };
        return makePose({
          pelvis: { x: 0, y: 0, z: 0.94 },
          chest: { x: 0, y: -0.04, z: 1.42 },
          head: { x: 0, y: -0.04, z: 1.72 },
          lElbow: { x: -0.34, y: 0.10, z: 1.24 },
          rElbow: { x: 0.30, y: 0.14, z: 1.66 },
          lWrist: { x: -0.26, y: 0.18, z: 1.04 }, // Holding helmet in left hand
          rWrist: g,
          lAnkle: { x: -0.16, y: 0.02, z: 0.07 },
          rAnkle: { x: 0.16, y: 0.02, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.18, 0.12, 0.97),
        });
      })(),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: (() => {
        const g = { x: 0.34, y: 0.22, z: 1.94 };
        return makePose({
          pelvis: { x: 0, y: 0, z: 0.95 },
          chest: { x: 0.04, y: -0.04, z: 1.43 },
          head: { x: 0.06, y: -0.06, z: 1.73 },
          lElbow: { x: -0.36, y: 0.12, z: 1.28 },
          rElbow: { x: 0.34, y: 0.18, z: 1.72 },
          lWrist: { x: -0.28, y: 0.20, z: 1.08 },
          rWrist: g,
          lAnkle: { x: -0.16, y: 0.02, z: 0.07 },
          rAnkle: { x: 0.16, y: 0.02, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.32, 0.16, 0.93),
        });
      })(),
    },
    {
      t: 1.0,
      pose: (() => {
        const g = { x: 0.26, y: 0.16, z: 1.88 };
        return makePose({
          pelvis: { x: 0, y: 0, z: 0.94 },
          chest: { x: 0, y: -0.04, z: 1.42 },
          head: { x: 0, y: -0.04, z: 1.72 },
          lElbow: { x: -0.34, y: 0.10, z: 1.24 },
          rElbow: { x: 0.30, y: 0.14, z: 1.66 },
          lWrist: { x: -0.26, y: 0.18, z: 1.04 },
          rWrist: g,
          lAnkle: { x: -0.16, y: 0.02, z: 0.07 },
          rAnkle: { x: 0.16, y: 0.02, z: 0.07 },
          batGrip: g,
          batTip: computeBatTip(g, 0.18, 0.12, 0.97),
        });
      })(),
    },
  ],
};

export const BATSMAN_SHOT_CLIPS: Record<ShotAnimStyle, AnimationClip> = {
  FORWARD_DEFENSE: FORWARD_DEFENSE_CLIP,
  COVER_DRIVE: COVER_DRIVE_CLIP,
  STRAIGHT_DRIVE: STRAIGHT_DRIVE_CLIP,
  BACKFOOT_CUT: BACKFOOT_CUT_CLIP,
  PULL_HOOK: PULL_HOOK_CLIP,
  SWEEP_SLOG: SWEEP_SLOG_CLIP,
  LOFT_SIX: LOFT_SIX_CLIP,
  HELICOPTER_SHOT: HELICOPTER_SHOT_CLIP,
  DILSCOOP_RAMP: DILSCOOP_RAMP_CLIP,
  REVERSE_SWEEP: REVERSE_SWEEP_CLIP,
  UPPER_CUT: UPPER_CUT_CLIP,
  PLAY_AND_MISS: PLAY_AND_MISS_CLIP,
  THICK_EDGE: THICK_EDGE_CLIP,
};

export function getBatsmanShotClip(style: ShotAnimStyle): AnimationClip {
  return BATSMAN_SHOT_CLIPS[style] ?? COVER_DRIVE_CLIP;
}

export const ALL_BATSMAN_CLIPS: readonly AnimationClip[] = [
  BATTER_STANCE_CLIP,
  BATTER_TRIGGER_CLIP,
  ...Object.values(BATSMAN_SHOT_CLIPS),
  BATTER_SPRINT_CLIP,
  BATTER_DIVE_CLIP,
  BATTER_MILESTONE_CLIP,
];
