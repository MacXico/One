import type { Vec3 } from '@pitchcraft/engine';
import { clamp, lerpVec3 } from '../projection';
import type { JointName, RigPose } from '../rig';

/**
 * CANONICAL LOCAL RIG SPACE (used by ALL animation clips):
 *   +y = player forward (direction of travel / run-up / batter looking toward bowler)
 *   +x = player anatomical RIGHT
 *   -x = player anatomical LEFT
 *   +z = vertical UP (z = 0 is turf ground)
 *
 * When rendered in world space:
 *   - Batter at striker crease faces bowler (+y): facingRad = 0
 *     RHB stance stands side-on: chest faces +x (off side), front LEFT shoulder toward +y (bowler),
 *     back RIGHT shoulder toward -y (keeper).
 *   - Bowler running toward striker (-y): facingRad = Math.PI
 *     local +y -> world -y, local +x (right bowling arm) -> world -x (screen-RIGHT in bowler-POV!).
 *   - LHB / Left-Arm mirroring flips local x -> -x AND swaps anatomical l* <-> r* joints cleanly.
 */

export type EaseName = 'linear' | 'easeInQuad' | 'easeOutCubic' | 'easeInOutSine' | 'whipSnap';

export interface Keyframe {
  t: number; // normalized [0, 1]
  pose: RigPose;
  ease?: EaseName; // easing from THIS keyframe to the next
}

export interface AnimationClip {
  name: string;
  durationSec: number;
  loop?: boolean;
  keyframes: readonly Keyframe[];
}

export const ALL_RIG_JOINTS: readonly JointName[] = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'lShoulder',
  'rShoulder',
  'lElbow',
  'rElbow',
  'lWrist',
  'rWrist',
  'lHip',
  'rHip',
  'lKnee',
  'rKnee',
  'lAnkle',
  'rAnkle',
  'batGrip',
  'batTip',
];

export const JOINT_SWAP_MAP: ReadonlyArray<readonly [JointName, JointName]> = [
  ['lShoulder', 'rShoulder'],
  ['lElbow', 'rElbow'],
  ['lWrist', 'rWrist'],
  ['lHip', 'rHip'],
  ['lKnee', 'rKnee'],
  ['lAnkle', 'rAnkle'],
];

/** Default neutral standing athlete pose (H = 1.82m) */
export const NEUTRAL_POSE: RigPose = {
  pelvis: { x: 0, y: 0, z: 0.96 },
  spine: { x: 0, y: 0, z: 1.18 },
  chest: { x: 0, y: 0, z: 1.44 },
  neck: { x: 0, y: 0, z: 1.56 },
  head: { x: 0, y: 0.01, z: 1.72 },
  lShoulder: { x: -0.21, y: 0, z: 1.45 },
  rShoulder: { x: 0.21, y: 0, z: 1.45 },
  lElbow: { x: -0.25, y: 0.03, z: 1.15 },
  rElbow: { x: 0.25, y: 0.03, z: 1.15 },
  lWrist: { x: -0.23, y: 0.09, z: 0.90 },
  rWrist: { x: 0.23, y: 0.09, z: 0.90 },
  lHip: { x: -0.11, y: 0, z: 0.92 },
  rHip: { x: 0.11, y: 0, z: 0.92 },
  lKnee: { x: -0.12, y: 0.03, z: 0.50 },
  rKnee: { x: 0.12, y: 0.03, z: 0.50 },
  lAnkle: { x: -0.12, y: 0, z: 0.07 },
  rAnkle: { x: 0.12, y: 0, z: 0.07 },
  batGrip: { x: 0.23, y: 0.09, z: 0.90 },
  batTip: { x: 0.23, y: 0.09, z: 0.04 },
};

export type PartialPose = Partial<Record<JointName, Vec3>>;

/** Construct a complete RigPose from partial overrides relative to a base pose */
export function makePose(overrides: PartialPose, base: RigPose = NEUTRAL_POSE): RigPose {
  const result = {} as RigPose;
  for (const joint of ALL_RIG_JOINTS) {
    const src = overrides[joint] ?? base[joint];
    result[joint] = { x: src.x, y: src.y, z: src.z };
  }
  return result;
}

/** Shifts every joint in a pose by a 3D translation delta */
export function offsetPose(pose: RigPose, dx: number, dy: number, dz: number): RigPose {
  const result = {} as RigPose;
  for (const joint of ALL_RIG_JOINTS) {
    const p = pose[joint];
    result[joint] = { x: p.x + dx, y: p.y + dy, z: p.z + dz };
  }
  return result;
}

/** Rotates a pose around its pelvis vertical (Z) axis by yawRad radians */
export function rotatePoseZ(pose: RigPose, yawRad: number): RigPose {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const result = {} as RigPose;
  for (const joint of ALL_RIG_JOINTS) {
    const p = pose[joint];
    result[joint] = {
      x: p.x * c - p.y * s,
      y: p.x * s + p.y * c,
      z: p.z,
    };
  }
  return result;
}

/** Solve 1D cubic Bezier curve B(s) with endpoints (0,0) and (1,1) and control points (x1,y1), (x2,y2) */
function solveCubicBezier(t: number, x1: number, y1: number, x2: number, y2: number): number {
  const u = clamp(t, 0, 1);
  if (u === 0 || u === 1) return u;

  const sampleX = (s: number): number =>
    3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
  const sampleY = (s: number): number =>
    3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;

  // Binary search converges reliably for monotonic [0,1] timing curves
  let lo = 0;
  let hi = 1;
  let mid = u;
  for (let i = 0; i < 10; i++) {
    mid = (lo + hi) * 0.5;
    if (sampleX(mid) < u) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return sampleY(mid);
}

export function applyEase(t: number, ease: EaseName = 'linear'): number {
  const u = clamp(t, 0, 1);
  switch (ease) {
    case 'easeInQuad':
      return solveCubicBezier(u, 0.42, 0.0, 0.82, 0.52);
    case 'easeOutCubic':
      return solveCubicBezier(u, 0.22, 1.0, 0.36, 1.0);
    case 'easeInOutSine':
      return 0.5 - 0.5 * Math.cos(Math.PI * u);
    case 'whipSnap':
      // Explosive athletic acceleration into crisp whip follow-through
      return solveCubicBezier(u, 0.16, 0.88, 0.28, 1.0);
    case 'linear':
    default:
      return u;
  }
}

/** Smoothly cross-fade between two RigPoses (used for 120ms clip transitions) */
export function blendPoses(a: RigPose, b: RigPose, alpha: number): RigPose {
  const k = clamp(alpha, 0, 1);
  const result = {} as RigPose;
  for (const joint of ALL_RIG_JOINTS) {
    result[joint] = lerpVec3(a[joint], b[joint], k);
  }
  return result;
}

/**
 * Mirrors an RHB/right-arm pose horizontally to LHB/left-arm:
 *   x -> -x AND swaps anatomical l* <-> r* limb semantics.
 * Double-mirroring is an exact identity transform.
 */
export function mirrorPose(pose: RigPose): RigPose {
  const result = {} as RigPose;
  for (const joint of ALL_RIG_JOINTS) {
    const p = pose[joint];
    result[joint] = { x: -p.x, y: p.y, z: p.z };
  }
  for (const [leftJoint, rightJoint] of JOINT_SWAP_MAP) {
    const tmp = result[leftJoint];
    result[leftJoint] = result[rightJoint];
    result[rightJoint] = tmp;
  }
  return result;
}

/**
 * Computes a pose deterministically at normalized time t in [0, 1].
 * Supports optional RHB -> LHB (or Right-Arm -> Left-Arm) horizontal mirroring.
 */
export function sampleClip(clip: AnimationClip, t: number, mirrorLhb = false): RigPose {
  const kfs = clip.keyframes;
  if (kfs.length === 0) {
    return mirrorLhb ? mirrorPose(NEUTRAL_POSE) : NEUTRAL_POSE;
  }
  if (kfs.length === 1) {
    return mirrorLhb ? mirrorPose(kfs[0].pose) : makePose(kfs[0].pose);
  }

  let u = Number.isFinite(t) ? t : 0;
  if (clip.loop) {
    u = ((u % 1) + 1) % 1;
  } else {
    u = clamp(u, 0, 1);
  }

  let prev = kfs[0];
  let next = kfs[kfs.length - 1];

  for (let i = 0; i < kfs.length - 1; i++) {
    if (u >= kfs[i].t && u <= kfs[i + 1].t) {
      prev = kfs[i];
      next = kfs[i + 1];
      break;
    }
  }

  const span = next.t - prev.t;
  const localT = span > 1e-6 ? clamp((u - prev.t) / span, 0, 1) : 0;
  const eased = applyEase(localT, prev.ease ?? 'easeInOutSine');
  const blended = blendPoses(prev.pose, next.pose, eased);
  return mirrorLhb ? mirrorPose(blended) : blended;
}

/** Smooth 120ms clip cross-fade helper */
export const DEFAULT_CROSSFADE_SEC = 0.12;

export class ClipCrossFader {
  private prevPose: RigPose | null = null;
  private fadeElapsedSec = DEFAULT_CROSSFADE_SEC;
  private fadeDurationSec = DEFAULT_CROSSFADE_SEC;
  private activeClipName = '';

  public transitionTo(currentPose: RigPose, nextClipName: string, durationSec = DEFAULT_CROSSFADE_SEC): void {
    if (nextClipName === this.activeClipName) return;
    this.prevPose = makePose(currentPose);
    this.fadeElapsedSec = 0;
    this.fadeDurationSec = Math.max(0.01, durationSec);
    this.activeClipName = nextClipName;
  }

  public apply(targetPose: RigPose, dt: number): RigPose {
    if (!this.prevPose || this.fadeElapsedSec >= this.fadeDurationSec) {
      return targetPose;
    }
    this.fadeElapsedSec = Math.min(this.fadeDurationSec, this.fadeElapsedSec + Math.max(0, dt));
    const alpha = applyEase(this.fadeElapsedSec / this.fadeDurationSec, 'easeOutCubic');
    return blendPoses(this.prevPose, targetPose, alpha);
  }

  public reset(): void {
    this.prevPose = null;
    this.fadeElapsedSec = this.fadeDurationSec;
    this.activeClipName = '';
  }
}

/**
 * Computes a bat tip point from grip and direction vector (length 0.92m regulation willow blade).
 */
export function computeBatTip(grip: Vec3, dirX: number, dirY: number, dirZ: number, length = 0.92): Vec3 {
  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  return {
    x: grip.x + (dirX / len) * length,
    y: grip.y + (dirY / len) * length,
    z: grip.z + (dirZ / len) * length,
  };
}
