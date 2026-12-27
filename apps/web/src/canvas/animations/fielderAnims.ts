import { makePose, type AnimationClip } from './keyframeEngine';

/** Wicketkeeper deep athletic crouch with wide ready gloves */
export const KEEPER_CROUCH_CLIP: AnimationClip = {
  name: 'KEEPER_CROUCH',
  durationSec: 1.6,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: -0.06, z: 0.56 },
        spine: { x: 0, y: 0.08, z: 0.78 },
        chest: { x: 0, y: 0.22, z: 1.00 },
        neck: { x: 0, y: 0.28, z: 1.12 },
        head: { x: 0, y: 0.34, z: 1.24 },
        lShoulder: { x: -0.22, y: 0.22, z: 0.99 },
        rShoulder: { x: 0.22, y: 0.22, z: 0.99 },
        lElbow: { x: -0.28, y: 0.38, z: 0.72 },
        rElbow: { x: 0.28, y: 0.38, z: 0.72 },
        lWrist: { x: -0.14, y: 0.56, z: 0.56 },
        rWrist: { x: 0.14, y: 0.56, z: 0.56 },
        lHip: { x: -0.15, y: -0.06, z: 0.54 },
        rHip: { x: 0.15, y: -0.06, z: 0.54 },
        lKnee: { x: -0.32, y: 0.22, z: 0.38 },
        rKnee: { x: 0.32, y: 0.22, z: 0.38 },
        lAnkle: { x: -0.34, y: 0.0, z: 0.07 },
        rAnkle: { x: 0.34, y: 0.0, z: 0.07 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: -0.06, z: 0.70 },
        spine: { x: 0, y: 0.06, z: 0.92 },
        chest: { x: 0, y: 0.18, z: 1.14 },
        neck: { x: 0, y: 0.24, z: 1.26 },
        head: { x: 0, y: 0.30, z: 1.40 },
        lShoulder: { x: -0.22, y: 0.18, z: 1.14 },
        rShoulder: { x: 0.22, y: 0.18, z: 1.14 },
        lElbow: { x: -0.28, y: 0.34, z: 0.88 },
        rElbow: { x: 0.28, y: 0.34, z: 0.88 },
        lWrist: { x: -0.16, y: 0.50, z: 0.76 },
        rWrist: { x: 0.16, y: 0.50, z: 0.76 },
        lHip: { x: -0.15, y: -0.06, z: 0.68 },
        rHip: { x: 0.15, y: -0.06, z: 0.68 },
        lKnee: { x: -0.30, y: 0.18, z: 0.44 },
        rKnee: { x: 0.30, y: 0.18, z: 0.44 },
        lAnkle: { x: -0.34, y: 0.0, z: 0.07 },
        rAnkle: { x: 0.34, y: 0.0, z: 0.07 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: -0.06, z: 0.56 },
        spine: { x: 0, y: 0.08, z: 0.78 },
        chest: { x: 0, y: 0.22, z: 1.00 },
        neck: { x: 0, y: 0.28, z: 1.12 },
        head: { x: 0, y: 0.34, z: 1.24 },
        lShoulder: { x: -0.22, y: 0.22, z: 0.99 },
        rShoulder: { x: 0.22, y: 0.22, z: 0.99 },
        lElbow: { x: -0.28, y: 0.38, z: 0.72 },
        rElbow: { x: 0.28, y: 0.38, z: 0.72 },
        lWrist: { x: -0.14, y: 0.56, z: 0.56 },
        rWrist: { x: 0.14, y: 0.56, z: 0.56 },
        lHip: { x: -0.15, y: -0.06, z: 0.54 },
        rHip: { x: 0.15, y: -0.06, z: 0.54 },
        lKnee: { x: -0.32, y: 0.22, z: 0.38 },
        rKnee: { x: 0.32, y: 0.22, z: 0.38 },
        lAnkle: { x: -0.34, y: 0.0, z: 0.07 },
        rAnkle: { x: 0.34, y: 0.0, z: 0.07 },
      }),
    },
  ],
};

/** Wicketkeeper lightning stumping gather & flick */
export const KEEPER_STUMP_CLIP: AnimationClip = {
  name: 'KEEPER_STUMP',
  durationSec: 0.42,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'whipSnap', pose: KEEPER_CROUCH_CLIP.keyframes[0].pose },
    {
      t: 0.48,
      ease: 'easeOutCubic',
      pose: makePose({
        pelvis: { x: 0, y: 0.16, z: 0.68 },
        chest: { x: -0.06, y: 0.40, z: 1.08 },
        head: { x: -0.06, y: 0.50, z: 1.34 },
        lElbow: { x: -0.28, y: 0.46, z: 0.88 },
        rElbow: { x: 0.22, y: 0.68, z: 0.92 },
        lWrist: { x: -0.22, y: 0.64, z: 0.78 },
        rWrist: { x: 0.02, y: 0.96, z: 0.84 },
        lKnee: { x: -0.22, y: 0.36, z: 0.42 },
        rKnee: { x: 0.24, y: 0.28, z: 0.40 },
        lAnkle: { x: -0.24, y: 0.46, z: 0.07 },
        rAnkle: { x: 0.28, y: -0.10, z: 0.07 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.20, z: 0.78 },
        chest: { x: -0.08, y: 0.36, z: 1.24 },
        head: { x: -0.06, y: 0.42, z: 1.50 },
        lWrist: { x: -0.28, y: 0.42, z: 1.78 }, // Appeal arm!
        rWrist: { x: 0.24, y: 0.62, z: 1.64 },
        lAnkle: { x: -0.22, y: 0.42, z: 0.07 },
        rAnkle: { x: 0.24, y: -0.08, z: 0.07 },
      }),
    },
  ],
};

/** Outfielder athletic ready stance */
export const FIELDER_READY_CLIP: AnimationClip = {
  name: 'FIELDER_READY',
  durationSec: 1.5,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.86 },
        spine: { x: 0, y: 0.08, z: 1.08 },
        chest: { x: 0, y: 0.16, z: 1.32 },
        head: { x: 0, y: 0.22, z: 1.58 },
        lElbow: { x: -0.32, y: 0.22, z: 1.06 },
        rElbow: { x: 0.32, y: 0.22, z: 1.06 },
        lWrist: { x: -0.24, y: 0.38, z: 0.90 },
        rWrist: { x: 0.24, y: 0.38, z: 0.90 },
        lKnee: { x: -0.22, y: 0.16, z: 0.46 },
        rKnee: { x: 0.22, y: 0.16, z: 0.46 },
        lAnkle: { x: -0.26, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.26, y: 0.02, z: 0.07 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.81 },
        spine: { x: 0, y: 0.10, z: 1.03 },
        chest: { x: 0, y: 0.19, z: 1.27 },
        head: { x: 0, y: 0.26, z: 1.53 },
        lElbow: { x: -0.34, y: 0.24, z: 1.02 },
        rElbow: { x: 0.34, y: 0.24, z: 1.02 },
        lWrist: { x: -0.26, y: 0.42, z: 0.86 },
        rWrist: { x: 0.26, y: 0.42, z: 0.86 },
        lKnee: { x: -0.24, y: 0.20, z: 0.44 },
        rKnee: { x: 0.24, y: 0.20, z: 0.44 },
        lAnkle: { x: -0.28, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.28, y: 0.02, z: 0.07 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.86 },
        spine: { x: 0, y: 0.08, z: 1.08 },
        chest: { x: 0, y: 0.16, z: 1.32 },
        head: { x: 0, y: 0.22, z: 1.58 },
        lElbow: { x: -0.32, y: 0.22, z: 1.06 },
        rElbow: { x: 0.32, y: 0.22, z: 1.06 },
        lWrist: { x: -0.24, y: 0.38, z: 0.90 },
        rWrist: { x: 0.24, y: 0.38, z: 0.90 },
        lKnee: { x: -0.22, y: 0.16, z: 0.46 },
        rKnee: { x: 0.22, y: 0.16, z: 0.46 },
        lAnkle: { x: -0.26, y: 0.02, z: 0.07 },
        rAnkle: { x: 0.26, y: 0.02, z: 0.07 },
      }),
    },
  ],
};

/** Outfielder sprint chase */
export const FIELDER_SPRINT_CLIP: AnimationClip = {
  name: 'FIELDER_SPRINT',
  durationSec: 0.52,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.92 },
        chest: { x: 0, y: 0.20, z: 1.36 },
        head: { x: 0, y: 0.28, z: 1.62 },
        lElbow: { x: -0.24, y: 0.36, z: 1.24 },
        rElbow: { x: 0.24, y: -0.06, z: 1.16 },
        lWrist: { x: -0.18, y: 0.52, z: 1.38 },
        rWrist: { x: 0.20, y: 0.12, z: 1.00 },
        lKnee: { x: -0.12, y: -0.20, z: 0.54 },
        rKnee: { x: 0.12, y: 0.36, z: 0.64 },
        lAnkle: { x: -0.12, y: -0.48, z: 0.24 },
        rAnkle: { x: 0.12, y: 0.36, z: 0.20 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.92 },
        chest: { x: 0, y: 0.20, z: 1.36 },
        head: { x: 0, y: 0.28, z: 1.62 },
        lElbow: { x: -0.24, y: -0.06, z: 1.16 },
        rElbow: { x: 0.24, y: 0.36, z: 1.24 },
        lWrist: { x: -0.20, y: 0.12, z: 1.00 },
        rWrist: { x: 0.18, y: 0.52, z: 1.38 },
        lKnee: { x: -0.12, y: 0.36, z: 0.64 },
        rKnee: { x: 0.12, y: -0.20, z: 0.54 },
        lAnkle: { x: -0.12, y: 0.36, z: 0.20 },
        rAnkle: { x: 0.12, y: -0.48, z: 0.24 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.02, z: 0.92 },
        chest: { x: 0, y: 0.20, z: 1.36 },
        head: { x: 0, y: 0.28, z: 1.62 },
        lElbow: { x: -0.24, y: 0.36, z: 1.24 },
        rElbow: { x: 0.24, y: -0.06, z: 1.16 },
        lWrist: { x: -0.18, y: 0.52, z: 1.38 },
        rWrist: { x: 0.20, y: 0.12, z: 1.00 },
        lKnee: { x: -0.12, y: -0.20, z: 0.54 },
        rKnee: { x: 0.12, y: 0.36, z: 0.64 },
        lAnkle: { x: -0.12, y: -0.48, z: 0.24 },
        rAnkle: { x: 0.12, y: 0.36, z: 0.20 },
      }),
    },
  ],
};

/** Full-stretch horizontal airborne dive catch! */
export const FIELDER_DIVE_CATCH_CLIP: AnimationClip = {
  name: 'FIELDER_DIVE_CATCH',
  durationSec: 0.72,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeOutCubic', pose: FIELDER_READY_CLIP.keyframes[1].pose },
    {
      t: 0.42,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0.22, y: 0, z: 0.68 },
        spine: { x: 0.44, y: 0.04, z: 0.72 },
        chest: { x: 0.66, y: 0.08, z: 0.74 },
        neck: { x: 0.78, y: 0.10, z: 0.76 },
        head: { x: 0.90, y: 0.12, z: 0.80 },
        lShoulder: { x: 0.64, y: 0.24, z: 0.72 },
        rShoulder: { x: 0.68, y: -0.10, z: 0.76 },
        lElbow: { x: 0.92, y: 0.24, z: 0.68 },
        rElbow: { x: 0.98, y: 0.02, z: 0.80 },
        lWrist: { x: 1.18, y: 0.16, z: 0.66 },
        rWrist: { x: 1.24, y: 0.08, z: 0.84 },
        lHip: { x: 0.18, y: 0.10, z: 0.64 },
        rHip: { x: 0.18, y: -0.10, z: 0.64 },
        lKnee: { x: -0.22, y: 0.14, z: 0.52 },
        rKnee: { x: -0.24, y: -0.12, z: 0.46 },
        lAnkle: { x: -0.62, y: 0.12, z: 0.40 },
        rAnkle: { x: -0.64, y: -0.14, z: 0.34 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0.32, y: 0, z: 0.18 },
        spine: { x: 0.56, y: 0.02, z: 0.20 },
        chest: { x: 0.80, y: 0.04, z: 0.22 },
        neck: { x: 0.92, y: 0.06, z: 0.24 },
        head: { x: 1.02, y: 0.08, z: 0.30 },
        lShoulder: { x: 0.78, y: 0.20, z: 0.20 },
        rShoulder: { x: 0.80, y: -0.12, z: 0.22 },
        lElbow: { x: 1.06, y: 0.20, z: 0.18 },
        rElbow: { x: 1.08, y: -0.02, z: 0.28 },
        lWrist: { x: 1.28, y: 0.12, z: 0.18 },
        rWrist: { x: 1.32, y: 0.08, z: 0.36 },
        lHip: { x: 0.28, y: 0.10, z: 0.16 },
        rHip: { x: 0.28, y: -0.10, z: 0.16 },
        lKnee: { x: -0.12, y: 0.14, z: 0.12 },
        rKnee: { x: -0.14, y: -0.12, z: 0.12 },
        lAnkle: { x: -0.52, y: 0.14, z: 0.07 },
        rAnkle: { x: -0.54, y: -0.12, z: 0.07 },
      }),
    },
  ],
};

/** Crow-hop gather & whip relay throw */
export const FIELDER_THROW_CLIP: AnimationClip = {
  name: 'FIELDER_THROW',
  durationSec: 0.56,
  loop: false,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInQuad',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.90 },
        chest: { x: 0.14, y: -0.12, z: 1.34 },
        head: { x: 0.04, y: 0.02, z: 1.62 },
        lElbow: { x: -0.10, y: 0.34, z: 1.48 },
        rElbow: { x: 0.36, y: -0.34, z: 1.46 },
        lWrist: { x: -0.08, y: 0.56, z: 1.42 },
        rWrist: { x: 0.42, y: -0.58, z: 1.64 },
        lAnkle: { x: -0.08, y: 0.44, z: 0.07 },
        rAnkle: { x: 0.12, y: -0.34, z: 0.07 },
      }),
    },
    {
      t: 0.5,
      ease: 'whipSnap',
      pose: makePose({
        pelvis: { x: 0, y: 0.12, z: 0.88 },
        chest: { x: -0.08, y: 0.24, z: 1.32 },
        head: { x: -0.02, y: 0.30, z: 1.58 },
        lElbow: { x: -0.28, y: 0.02, z: 1.06 },
        rElbow: { x: 0.18, y: 0.38, z: 1.58 },
        lWrist: { x: -0.22, y: -0.16, z: 0.90 },
        rWrist: { x: 0.12, y: 0.62, z: 1.82 },
        lAnkle: { x: -0.08, y: 0.54, z: 0.07 },
        rAnkle: { x: 0.12, y: -0.38, z: 0.12 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0.16, z: 0.88 },
        chest: { x: -0.14, y: 0.34, z: 1.28 },
        head: { x: -0.06, y: 0.40, z: 1.54 },
        lWrist: { x: -0.26, y: -0.08, z: 0.88 },
        rWrist: { x: -0.24, y: 0.38, z: 0.82 },
        lAnkle: { x: -0.08, y: 0.54, z: 0.07 },
        rAnkle: { x: 0.14, y: -0.26, z: 0.14 },
      }),
    },
  ],
};

// ── Umpire Signals ───────────────────────────────────────────────────────────

export const UMPIRE_IDLE_CLIP: AnimationClip = {
  name: 'UMPIRE_IDLE',
  durationSec: 2.0,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.96 },
        chest: { x: 0, y: 0.02, z: 1.44 },
        head: { x: 0, y: 0.04, z: 1.72 },
        lWrist: { x: -0.18, y: 0.12, z: 0.90 },
        rWrist: { x: 0.18, y: 0.12, z: 0.90 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.95 },
        chest: { x: 0, y: 0.03, z: 1.43 },
        head: { x: 0, y: 0.05, z: 1.71 },
        lWrist: { x: -0.16, y: 0.14, z: 0.92 },
        rWrist: { x: 0.16, y: 0.14, z: 0.92 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        pelvis: { x: 0, y: 0, z: 0.96 },
        chest: { x: 0, y: 0.02, z: 1.44 },
        head: { x: 0, y: 0.04, z: 1.72 },
        lWrist: { x: -0.18, y: 0.12, z: 0.90 },
        rWrist: { x: 0.18, y: 0.12, z: 0.90 },
      }),
    },
  ],
};

/** Raised index finger OUT! */
export const UMPIRE_OUT_CLIP: AnimationClip = {
  name: 'UMPIRE_OUT',
  durationSec: 1.0,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'whipSnap', pose: UMPIRE_IDLE_CLIP.keyframes[0].pose },
    {
      t: 0.35,
      ease: 'easeInOutSine',
      pose: makePose({
        rElbow: { x: 0.28, y: 0.12, z: 1.68 },
        rWrist: { x: 0.24, y: 0.14, z: 2.02 },
        lWrist: { x: -0.22, y: 0.08, z: 0.90 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        rElbow: { x: 0.28, y: 0.12, z: 1.68 },
        rWrist: { x: 0.24, y: 0.14, z: 2.02 },
        lWrist: { x: -0.22, y: 0.08, z: 0.90 },
      }),
    },
  ],
};

/** Wave arm across chest for FOUR */
export const UMPIRE_FOUR_CLIP: AnimationClip = {
  name: 'UMPIRE_FOUR',
  durationSec: 1.0,
  loop: true,
  keyframes: [
    {
      t: 0.0,
      ease: 'easeInOutSine',
      pose: makePose({
        rElbow: { x: 0.42, y: 0.16, z: 1.38 },
        rWrist: { x: 0.66, y: 0.18, z: 1.36 },
      }),
    },
    {
      t: 0.5,
      ease: 'easeInOutSine',
      pose: makePose({
        rElbow: { x: 0.14, y: 0.22, z: 1.34 },
        rWrist: { x: -0.18, y: 0.28, z: 1.36 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        rElbow: { x: 0.42, y: 0.16, z: 1.38 },
        rWrist: { x: 0.66, y: 0.18, z: 1.36 },
      }),
    },
  ],
};

/** Both arms straight skyward for SIX! */
export const UMPIRE_SIX_CLIP: AnimationClip = {
  name: 'UMPIRE_SIX',
  durationSec: 1.1,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'whipSnap', pose: UMPIRE_IDLE_CLIP.keyframes[0].pose },
    {
      t: 0.35,
      pose: makePose({
        lElbow: { x: -0.24, y: 0.04, z: 1.74 },
        rElbow: { x: 0.24, y: 0.04, z: 1.74 },
        lWrist: { x: -0.22, y: 0.06, z: 2.08 },
        rWrist: { x: 0.22, y: 0.06, z: 2.08 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        lElbow: { x: -0.24, y: 0.04, z: 1.74 },
        rElbow: { x: 0.24, y: 0.04, z: 1.74 },
        lWrist: { x: -0.22, y: 0.06, z: 2.08 },
        rWrist: { x: 0.22, y: 0.06, z: 2.08 },
      }),
    },
  ],
};

/** Both arms horizontal WIDE */
export const UMPIRE_WIDE_CLIP: AnimationClip = {
  name: 'UMPIRE_WIDE',
  durationSec: 1.0,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeOutCubic', pose: UMPIRE_IDLE_CLIP.keyframes[0].pose },
    {
      t: 0.35,
      pose: makePose({
        lElbow: { x: -0.48, y: 0.04, z: 1.44 },
        rElbow: { x: 0.48, y: 0.04, z: 1.44 },
        lWrist: { x: -0.76, y: 0.06, z: 1.44 },
        rWrist: { x: 0.76, y: 0.06, z: 1.44 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        lElbow: { x: -0.48, y: 0.04, z: 1.44 },
        rElbow: { x: 0.48, y: 0.04, z: 1.44 },
        lWrist: { x: -0.76, y: 0.06, z: 1.44 },
        rWrist: { x: 0.76, y: 0.06, z: 1.44 },
      }),
    },
  ],
};

/** One arm horizontal NO_BALL */
export const UMPIRE_NO_BALL_CLIP: AnimationClip = {
  name: 'UMPIRE_NO_BALL',
  durationSec: 1.0,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeOutCubic', pose: UMPIRE_IDLE_CLIP.keyframes[0].pose },
    {
      t: 0.35,
      pose: makePose({
        rElbow: { x: 0.48, y: 0.04, z: 1.44 },
        rWrist: { x: 0.78, y: 0.06, z: 1.44 },
        lWrist: { x: -0.22, y: 0.08, z: 0.90 },
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        rElbow: { x: 0.48, y: 0.04, z: 1.44 },
        rWrist: { x: 0.78, y: 0.06, z: 1.44 },
        lWrist: { x: -0.22, y: 0.08, z: 0.90 },
      }),
    },
  ],
};

/** Classic crossed-arm DRS TV review 'T' signal */
export const UMPIRE_DRS_CLIP: AnimationClip = {
  name: 'UMPIRE_DRS',
  durationSec: 1.1,
  loop: false,
  keyframes: [
    { t: 0.0, ease: 'easeOutCubic', pose: UMPIRE_IDLE_CLIP.keyframes[0].pose },
    {
      t: 0.35,
      pose: makePose({
        lElbow: { x: -0.22, y: 0.28, z: 1.50 },
        rElbow: { x: 0.22, y: 0.28, z: 1.50 },
        lWrist: { x: -0.14, y: 0.34, z: 1.62 },
        rWrist: { x: 0.14, y: 0.34, z: 1.62 },
      }),
    },
    {
      t: 0.65,
      pose: makePose({
        lElbow: { x: -0.22, y: 0.28, z: 1.48 },
        rElbow: { x: 0.18, y: 0.26, z: 1.38 },
        lWrist: { x: 0.08, y: 0.36, z: 1.64 }, // Horizontal crossbar of T
        rWrist: { x: -0.02, y: 0.36, z: 1.60 }, // Vertical stem meeting center
      }),
    },
    {
      t: 1.0,
      pose: makePose({
        lElbow: { x: -0.22, y: 0.28, z: 1.48 },
        rElbow: { x: 0.18, y: 0.26, z: 1.38 },
        lWrist: { x: 0.08, y: 0.36, z: 1.64 },
        rWrist: { x: -0.02, y: 0.36, z: 1.60 },
      }),
    },
  ],
};

export const ALL_FIELDER_CLIPS: readonly AnimationClip[] = [
  KEEPER_CROUCH_CLIP,
  KEEPER_STUMP_CLIP,
  FIELDER_READY_CLIP,
  FIELDER_SPRINT_CLIP,
  FIELDER_DIVE_CATCH_CLIP,
  FIELDER_THROW_CLIP,
  UMPIRE_IDLE_CLIP,
  UMPIRE_OUT_CLIP,
  UMPIRE_FOUR_CLIP,
  UMPIRE_SIX_CLIP,
  UMPIRE_WIDE_CLIP,
  UMPIRE_NO_BALL_CLIP,
  UMPIRE_DRS_CLIP,
];
