import {
  BALL_RADIUS_M,
  DRS_CONSTANTS,
  HALF_STUMP_WIDTH_M,
  STUMP_HEIGHT_M,
  ULTRA_EDGE_SAMPLE_COUNT,
  ULTRA_EDGE_SPIKE_THRESHOLD,
} from './constants.js';
import { toBatterSideX } from './fielding.js';
import type { PhysicsBallResult } from './physics.js';
import type { SeededRng } from './rng.js';
import type {
  BattingHand,
  BowlInput,
  DrsData,
  HawkEyeVerdict,
  Vec3,
} from './types.js';

export interface DrsEvaluationInput {
  physics: PhysicsBallResult;
  bowl: BowlInput;
  strikerHand: BattingHand;
  appealType: 'LBW' | 'CAUGHT_BEHIND';
  isFreeHit: boolean;
  rng: SeededRng;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number(v.toFixed(4))));
}

/**
 * Generates exactly 64 normalized UltraEdge audio samples in [0, 1].
 * - Noise floor: ~0.02..0.14
 * - Pad hit: muted bump ~0.32..0.52 (strictly below 0.72 threshold)
 * - Bat edge: sharp spike > 0.72 (0.80..0.98) centered near sample 31
 */
export function generateUltraEdgeSamples(
  edgeDetected: boolean,
  padHit: boolean,
  rng: SeededRng
): number[] {
  const samples: number[] = [];
  for (let i = 0; i < ULTRA_EDGE_SAMPLE_COUNT; i++) {
    samples.push(clamp01(rng.range(0.02, 0.14)));
  }

  if (padHit) {
    const padCenter = 40;
    samples[padCenter - 2] = clamp01(rng.range(0.2, 0.28));
    samples[padCenter - 1] = clamp01(rng.range(0.32, 0.42));
    samples[padCenter] = clamp01(rng.range(0.38, 0.52));
    samples[padCenter + 1] = clamp01(rng.range(0.28, 0.38));
    samples[padCenter + 2] = clamp01(rng.range(0.16, 0.25));
  }

  if (edgeDetected) {
    const edgeCenter = 31;
    const peak = Math.max(ULTRA_EDGE_SPIKE_THRESHOLD + 0.08, rng.range(0.81, 0.98));
    samples[edgeCenter - 2] = clamp01(rng.range(0.18, 0.3));
    samples[edgeCenter - 1] = clamp01(rng.range(0.45, 0.62));
    samples[edgeCenter] = clamp01(peak);
    samples[edgeCenter + 1] = clamp01(rng.range(0.5, 0.68));
    samples[edgeCenter + 2] = clamp01(rng.range(0.2, 0.34));
  }

  return samples;
}

/**
 * Evaluates 3D Hawk-Eye pitching, impact, and wickets verdicts using batter-relative X
 * and Umpire's Call margin (one ball radius = 0.036m per DRS_CONSTANTS).
 */
export function evaluateHawkEye(
  pitchPoint: { x: number; y: number },
  impactPoint: Vec3,
  projectedStumpPoint: Vec3,
  strikerHand: BattingHand,
  projectedPoints: Vec3[]
): NonNullable<DrsData['hawkEye']> {
  const margin = DRS_CONSTANTS.umpiresCallMarginM;
  const pitchBatterX = toBatterSideX(pitchPoint.x, strikerHand);
  const impactBatterX = toBatterSideX(impactPoint.x, strikerHand);

  let pitching: HawkEyeVerdict;
  if (pitchBatterX < -(HALF_STUMP_WIDTH_M + BALL_RADIUS_M)) {
    pitching = 'OUTSIDE_LEG';
  } else if (pitchBatterX > HALF_STUMP_WIDTH_M + BALL_RADIUS_M) {
    pitching = 'OUTSIDE_OFF';
  } else {
    pitching = 'IN_LINE';
  }

  let impact: HawkEyeVerdict;
  const absImpactX = Math.abs(impactBatterX);
  if (absImpactX <= HALF_STUMP_WIDTH_M) {
    impact = 'IN_LINE';
  } else if (absImpactX <= HALF_STUMP_WIDTH_M + margin) {
    impact = 'UMPIRES_CALL';
  } else if (impactBatterX > 0) {
    impact = 'OUTSIDE_OFF';
  } else {
    impact = 'OUTSIDE_LEG';
  }

  let wickets: HawkEyeVerdict;
  const absStumpX = Math.abs(projectedStumpPoint.x);
  const z = projectedStumpPoint.z;
  const insideCoreX = absStumpX <= HALF_STUMP_WIDTH_M;
  const insideCoreZ = z >= 0 && z <= STUMP_HEIGHT_M;
  const insideOuterX = absStumpX <= HALF_STUMP_WIDTH_M + margin;
  const insideOuterZ = z >= -margin && z <= STUMP_HEIGHT_M + margin;

  if (insideCoreX && insideCoreZ) {
    wickets = 'HITTING';
  } else if (insideOuterX && insideOuterZ) {
    wickets = 'UMPIRES_CALL';
  } else {
    wickets = 'MISSING';
  }

  return {
    pitching,
    impact,
    wickets,
    projectedPoints: projectedPoints.map((p) => ({ x: p.x, y: p.y, z: p.z })),
  };
}

/**
 * Reviews are retained whenever:
 * 1) The on-field decision is overturned, OR
 * 2) Hawk-Eye returns UMPIRES_CALL on impact or wickets (so on-field stands without penalty).
 */
export function shouldRetainReview(
  onFieldCall: 'OUT' | 'NOT_OUT',
  finalDecision: 'OUT' | 'NOT_OUT',
  hawkEye?: DrsData['hawkEye']
): boolean {
  if (finalDecision !== onFieldCall) {
    return true;
  }
  if (
    hawkEye &&
    (hawkEye.impact === 'UMPIRES_CALL' || hawkEye.wickets === 'UMPIRES_CALL')
  ) {
    return true;
  }
  return false;
}

export function resolveDrsOutcome(data: {
  onFieldCall: 'OUT' | 'NOT_OUT';
  frontFootNoBall: boolean;
  edgeDetected: boolean;
  appealType: 'LBW' | 'CAUGHT_BEHIND';
  hawkEye?: DrsData['hawkEye'];
}): { finalDecision: 'OUT' | 'NOT_OUT'; reviewRetained: boolean } {
  if (data.frontFootNoBall) {
    return {
      finalDecision: 'NOT_OUT',
      reviewRetained: data.onFieldCall === 'OUT',
    };
  }

  if (data.appealType === 'CAUGHT_BEHIND') {
    const finalDecision: 'OUT' | 'NOT_OUT' = data.edgeDetected ? 'OUT' : 'NOT_OUT';
    return {
      finalDecision,
      reviewRetained: shouldRetainReview(data.onFieldCall, finalDecision, data.hawkEye),
    };
  }

  // LBW evaluation
  if (data.edgeDetected) {
    return {
      finalDecision: 'NOT_OUT',
      reviewRetained: shouldRetainReview(data.onFieldCall, 'NOT_OUT', data.hawkEye),
    };
  }

  const he = data.hawkEye;
  if (!he) {
    return {
      finalDecision: data.onFieldCall,
      reviewRetained: false,
    };
  }

  let finalDecision: 'OUT' | 'NOT_OUT';
  if (
    he.pitching === 'OUTSIDE_LEG' ||
    he.impact === 'OUTSIDE_LEG' ||
    he.impact === 'OUTSIDE_OFF' ||
    he.wickets === 'MISSING'
  ) {
    finalDecision = 'NOT_OUT';
  } else if (he.impact === 'IN_LINE' && he.wickets === 'HITTING') {
    finalDecision = 'OUT';
  } else {
    // Umpire's Call on impact or wickets: on-field call stands!
    finalDecision = data.onFieldCall;
  }

  return {
    finalDecision,
    reviewRetained: shouldRetainReview(data.onFieldCall, finalDecision, he),
  };
}

/**
 * Full 3-stage DRS evaluation combining:
 * 1) Front-foot No-Ball check
 * 2) UltraEdge 64-sample waveform
 * 3) 3D Hawk-Eye trajectory & Umpire's Call
 * with a calibrated 7% human umpire error margin on tight calls.
 */
export function buildDrsData(input: DrsEvaluationInput): DrsData {
  const { physics, bowl, strikerHand, appealType, isFreeHit, rng } = input;
  const frontFootNoBall = physics.isNoBall;
  const edgeDetected = physics.isThinEdge;
  const padHit = appealType === 'LBW' && !edgeDetected;
  const ultraEdgeSamples = generateUltraEdgeSamples(edgeDetected, padHit, rng);

  let hawkEye: DrsData['hawkEye'];
  let trueOutcome: 'OUT' | 'NOT_OUT' = 'NOT_OUT';

  if (appealType === 'LBW') {
    const projectedPoints: Vec3[] = [
      ...physics.deliveryTrajectory.slice(-6).map((p) => ({ x: p.x, y: p.y, z: p.z })),
      physics.projectedStumpPoint,
    ];
    hawkEye = evaluateHawkEye(
      { x: bowl.pitchX, y: bowl.pitchY },
      physics.impactPoint,
      physics.projectedStumpPoint,
      strikerHand,
      projectedPoints
    );

    if (
      !frontFootNoBall &&
      !isFreeHit &&
      !edgeDetected &&
      hawkEye.pitching !== 'OUTSIDE_LEG' &&
      hawkEye.impact !== 'OUTSIDE_LEG' &&
      hawkEye.impact !== 'OUTSIDE_OFF' &&
      hawkEye.wickets === 'HITTING'
    ) {
      trueOutcome = 'OUT';
    }
  } else {
    // CAUGHT_BEHIND
    if (!frontFootNoBall && !isFreeHit && edgeDetected) {
      trueOutcome = 'OUT';
    }
  }

  // Calibrated 7% umpire error rate on close appeals
  const isCloseCall =
    appealType === 'CAUGHT_BEHIND' ||
    (hawkEye !== undefined &&
      hawkEye.pitching !== 'OUTSIDE_LEG' &&
      (hawkEye.wickets === 'HITTING' || hawkEye.wickets === 'UMPIRES_CALL'));

  let onFieldCall: 'OUT' | 'NOT_OUT' = trueOutcome;
  if (!isFreeHit && isCloseCall && rng.chance(DRS_CONSTANTS.umpireErrorRate)) {
    onFieldCall = trueOutcome === 'OUT' ? 'NOT_OUT' : 'OUT';
  }

  // Free Hit cannot dismiss on LBW or Caught Behind
  if (isFreeHit) {
    return {
      reviewable: false,
      onFieldCall: 'NOT_OUT',
      trueOutcome: 'NOT_OUT',
      frontFootNoBall,
      ultraEdgeSamples,
      edgeDetected,
      ...(hawkEye ? { hawkEye } : {}),
      finalDecision: 'NOT_OUT',
      reviewRetained: false,
    };
  }

  const { finalDecision, reviewRetained } = resolveDrsOutcome({
    onFieldCall,
    frontFootNoBall,
    edgeDetected,
    appealType,
    hawkEye,
  });

  return {
    reviewable: !isFreeHit && isCloseCall,
    onFieldCall,
    trueOutcome,
    frontFootNoBall,
    ultraEdgeSamples,
    edgeDetected,
    ...(hawkEye ? { hawkEye } : {}),
    finalDecision,
    reviewRetained,
  };
}
