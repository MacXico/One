import type { Vec3 } from '@pitchcraft/engine';
import type { CameraMode } from './MatchCanvas';
import { clamp, damp, dampVec3, type CameraPose } from './projection';

export type DirectorCameraMode = CameraMode | 'CELEBRATION' | 'OVERVIEW';

interface ShakeState {
  amplitudePx: number;
  durationSec: number;
  elapsedSec: number;
  freqHz: number;
  seedPhase: number;
}

export interface CameraDirectorContext {
  mode: DirectorCameraMode;
  dt: number;
  timeSec: number;
  /** Optional dynamic focal point (ball position or diving fielder) */
  focusWorld?: Vec3 | null;
  /** Striker handedness subtly biases the off-side camera peek */
  strikerHand?: 'RHB' | 'LHB';
  /** Disable shake amplitude for prefers-reduced-motion */
  reducedMotion?: boolean;
  /** Bowler current Y coordinate during runup */
  bowlerY?: number;
}

function getBasePose(
  mode: DirectorCameraMode,
  timeSec: number,
  focusWorld: Vec3 | null | undefined,
  strikerHand: 'RHB' | 'LHB',
  bowlerY: number
): Omit<CameraPose, 'shakeX' | 'shakeY'> {
  // Subtle umpire/broadcast camera shoulder offset so bowler doesn't completely occlude stumps
  // RHB: bowler slightly screen-right (-x), so nudging camera slightly +x peeks clearly down pitch corridor
  const handOffset = strikerHand === 'LHB' ? -1.15 : 1.15;

  switch (mode) {
    case 'BOWLER_RUNUP': {
      // Classic broadcast bowler-POV: frames full bowler runup (y=26.5m), entire 22yd pitch, striker & Jumbotron horizon
      const followShift = clamp((26.5 - bowlerY) * 0.35, 0, 3.2);
      return {
        pos: { x: handOffset * 0.95, y: 42.5 - followShift, z: 7.4 - followShift * 0.12 },
        target: { x: 0, y: 8.5 - followShift * 0.4, z: 2.05 },
        fovDeg: 40,
        rollDeg: 0,
      };
    }

    case 'DELIVERY_FOCUS': {
      // Balanced batting focus keeping full bowler runup, pitch bounce ring, seam line & striker visible
      return {
        pos: { x: handOffset * 0.85, y: 40.5, z: 6.15 },
        target: { x: 0, y: 6.8, z: 1.85 },
        fovDeg: 38.5,
        rollDeg: 0,
      };
    }

    case 'PERFECT_IMPACT': {
      // Dramatic low-angle impact zoom on striker follow-through & bat smear fan
      const sideSign = strikerHand === 'LHB' ? -1 : 1;
      const fx = focusWorld ? clamp(focusWorld.x * 0.35, -3.5, 3.5) : 0;
      return {
        pos: { x: sideSign * 4.2 + fx, y: 12.2, z: 2.65 },
        target: { x: fx * 0.35, y: -0.2, z: 1.15 },
        fovDeg: 28,
        rollDeg: sideSign * -1.1,
      };
    }

    case 'OUTFIELD_TRACK': {
      const ball = focusWorld ?? { x: 0, y: 26, z: 3.0 };
      const distFromCenter = Math.hypot(ball.x, ball.y - 10.06);
      const camLift = 8.5 + clamp(ball.z * 0.45 + distFromCenter * 0.08, 0, 8.5);
      // Keep camera roughly on the bowler-end side, swinging gently to track ball cleanly
      return {
        pos: {
          x: clamp(ball.x * 0.18, -14, 14),
          y: 44.0 + clamp((10 - ball.y) * 0.12, -5, 6),
          z: camLift,
        },
        target: {
          x: clamp(ball.x * 0.85, -62, 62),
          y: clamp(ball.y * 0.88, -52, 68),
          z: Math.max(0.9, ball.z * 0.72),
        },
        fovDeg: clamp(38 + distFromCenter * 0.16, 36, 52),
        rollDeg: 0,
      };
    }

    case 'WICKET_ZOOM': {
      // Tight close-up framing shattering stumps & cartwheeling bails
      const sideSign = strikerHand === 'LHB' ? -1 : 1;
      return {
        pos: { x: sideSign * 2.85, y: 8.6, z: 1.85 },
        target: { x: 0, y: -1.15, z: 0.72 },
        fovDeg: 27,
        rollDeg: sideSign * 0.8,
      };
    }

    case 'HAWK_EYE_REPLAY': {
      // Clinical broadcast Hawk-Eye line looking straight along pitch axis into stumps
      const focus = focusWorld ?? { x: 0, y: 2.0, z: 0.5 };
      return {
        pos: { x: 0.55, y: 18.8, z: 2.65 },
        target: { x: clamp(focus.x * 0.25, -0.8, 0.8), y: -1.22, z: 0.62 },
        fovDeg: 25,
        rollDeg: 0,
      };
    }

    case 'CELEBRATION': {
      const orbit = Math.sin(timeSec * 0.55) * 3.8;
      const target = focusWorld ?? { x: 0, y: 0.6, z: 1.2 };
      return {
        pos: { x: orbit, y: target.y + 13.5, z: 3.1 },
        target: { x: target.x * 0.5, y: target.y, z: 1.15 },
        fovDeg: 32,
        rollDeg: 0,
      };
    }

    case 'OVERVIEW': {
      return {
        pos: { x: 0, y: 58.0, z: 32.0 },
        target: { x: 0, y: 10.06, z: 0.5 },
        fovDeg: 50,
        rollDeg: 0,
      };
    }

    case 'STADIUM_SWEEP':
    default: {
      // Graceful slow establishing sweep showcasing stadium silhouette & lighting
      const angle = timeSec * 0.16;
      return {
        pos: {
          x: Math.sin(angle) * 20,
          y: 45.5 + Math.cos(angle) * 3.2,
          z: 10.4 + Math.sin(angle * 0.7) * 1.4,
        },
        target: { x: 0, y: 7.5, z: 2.15 },
        fovDeg: 43,
        rollDeg: 0,
      };
    }
  }
}

export class CameraDirector {
  private pose: CameraPose;
  private shake: ShakeState | null = null;
  private hitStopRemainingSec = 0;

  constructor(initialMode: DirectorCameraMode = 'BOWLER_RUNUP') {
    const base = getBasePose(initialMode, 0, null, 'RHB', 26.5);
    this.pose = { ...base, shakeX: 0, shakeY: 0 };
  }

  public snapTo(
    mode: DirectorCameraMode,
    timeSec = 0,
    focusWorld?: Vec3 | null,
    strikerHand: 'RHB' | 'LHB' = 'RHB',
    bowlerY = 26.5
  ): void {
    const base = getBasePose(mode, timeSec, focusWorld, strikerHand, bowlerY);
    this.pose = { ...base, shakeX: 0, shakeY: 0 };
  }

  public triggerShake(amplitudePx: number, durationMs: number, freqHz = 24): void {
    if (amplitudePx <= 0 || durationMs <= 0) return;
    // Keep the stronger shake if one is already running
    if (
      this.shake &&
      this.shake.amplitudePx * (1 - this.shake.elapsedSec / this.shake.durationSec) > amplitudePx
    ) {
      return;
    }
    this.shake = {
      amplitudePx,
      durationSec: durationMs / 1000,
      elapsedSec: 0,
      freqHz,
      seedPhase: Math.sin(amplitudePx * 13.7) * Math.PI,
    };
  }

  public triggerHitStop(durationMs: number): void {
    if (durationMs <= 0) return;
    this.hitStopRemainingSec = Math.max(this.hitStopRemainingSec, durationMs / 1000);
  }

  public consumeHitStop(dt: number): boolean {
    if (this.hitStopRemainingSec <= 0) return false;
    this.hitStopRemainingSec = Math.max(0, this.hitStopRemainingSec - dt);
    return true;
  }

  public getHitStopRemainingMs(): number {
    return this.hitStopRemainingSec * 1000;
  }

  public update(ctx: CameraDirectorContext): CameraPose {
    const safeDt = clamp(ctx.dt, 0, 0.05);
    const targetPose = getBasePose(
      ctx.mode,
      ctx.timeSec,
      ctx.focusWorld,
      ctx.strikerHand ?? 'RHB',
      ctx.bowlerY ?? 26.5
    );

    const lambda =
      ctx.mode === 'PERFECT_IMPACT' || ctx.mode === 'WICKET_ZOOM'
        ? 9.5
        : ctx.mode === 'OUTFIELD_TRACK'
          ? 5.8
          : ctx.mode === 'DELIVERY_FOCUS'
            ? 6.4
            : ctx.mode === 'STADIUM_SWEEP'
              ? 3.2
              : 4.8;

    this.pose.pos = dampVec3(this.pose.pos, targetPose.pos, lambda, safeDt);
    this.pose.target = dampVec3(this.pose.target, targetPose.target, lambda * 1.15, safeDt);
    this.pose.fovDeg = damp(this.pose.fovDeg, targetPose.fovDeg, lambda, safeDt);
    this.pose.rollDeg = damp(this.pose.rollDeg, targetPose.rollDeg, lambda, safeDt);

    if (this.shake && !ctx.reducedMotion) {
      this.shake.elapsedSec += safeDt;
      const p = this.shake.elapsedSec / this.shake.durationSec;
      if (p >= 1) {
        this.shake = null;
        this.pose.shakeX = 0;
        this.pose.shakeY = 0;
      } else {
        const decay = (1 - p) * (1 - p);
        const w = this.shake.elapsedSec * this.shake.freqHz * Math.PI * 2 + this.shake.seedPhase;
        this.pose.shakeX = Math.sin(w) * this.shake.amplitudePx * decay;
        this.pose.shakeY = Math.cos(w * 1.27 + 0.7) * this.shake.amplitudePx * 0.72 * decay;
      }
    } else {
      if (ctx.reducedMotion) {
        this.shake = null;
      }
      this.pose.shakeX = 0;
      this.pose.shakeY = 0;
    }

    return this.getPose();
  }

  public getPose(): CameraPose {
    return {
      pos: { ...this.pose.pos },
      target: { ...this.pose.target },
      fovDeg: this.pose.fovDeg,
      rollDeg: this.pose.rollDeg,
      shakeX: this.pose.shakeX,
      shakeY: this.pose.shakeY,
    };
  }
}
