import { getDeliveriesForStyle, isPaceBowler } from './catalog.js';
import { BALL_AGING_CONSTANTS, SPECIAL_UNLOCK_CONFIDENCE } from './constants.js';
import { createRng } from './rng.js';
import {
  getAvailableBatters,
  getAvailableBowlers,
  getCurrentBowler,
  getCurrentInnings,
  getCurrentStriker,
  isPowerplayOver,
} from './rules.js';
import type {
  AiDifficulty,
  BatInput,
  BowlInput,
  DeliveryType,
  FieldPresetId,
  FootworkChoice,
  MatchState,
  PendingDrsPrompt,
  ShotPaceTier,
  TossChoice,
} from './types.js';

interface AiProfile {
  timingNoiseMs: number;
  releaseNoise: number;
  accuracyBias: number;
  reviewAccuracy: number;
  fieldAdaptation: number;
}

const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  ROOKIE: {
    timingNoiseMs: 68,
    releaseNoise: 0.52,
    accuracyBias: 0.25,
    reviewAccuracy: 0.48,
    fieldAdaptation: 0.2,
  },
  CLUB: {
    timingNoiseMs: 26,
    releaseNoise: 0.25,
    accuracyBias: 0.62,
    reviewAccuracy: 0.64,
    fieldAdaptation: 0.55,
  },
  PRO: {
    timingNoiseMs: 14,
    releaseNoise: 0.13,
    accuracyBias: 0.82,
    reviewAccuracy: 0.78,
    fieldAdaptation: 0.82,
  },
  LEGEND: {
    timingNoiseMs: 7,
    releaseNoise: 0.05,
    accuracyBias: 0.94,
    reviewAccuracy: 0.89,
    fieldAdaptation: 0.96,
  },
};

export function chooseAiTossDecision(
  state: MatchState,
  difficulty: AiDifficulty
): TossChoice {
  // Dew in Innings 2 favors chasing under lights at higher AI tiers
  const hasDewAdvantage =
    state.config.timeOfDay === 'DYNAMIC_DUSK_TO_NIGHT' || state.config.timeOfDay === 'NIGHT';
  if (hasDewAdvantage && (difficulty === 'PRO' || difficulty === 'LEGEND')) {
    return 'BOWL';
  }
  if (state.config.pitchType === 'GREEN_SEAMER' && difficulty !== 'ROOKIE') {
    return 'BOWL';
  }
  return 'BAT';
}

export function chooseAiFieldPreset(
  state: MatchState,
  difficulty: AiDifficulty
): FieldPresetId {
  const inn = getCurrentInnings(state);
  const striker = getCurrentStriker(state);
  const bowler = getCurrentBowler(state);
  const isPP = isPowerplayOver(state);
  const isSpinner = !isPaceBowler(bowler.bowlerStyle);
  const oversLeft = (inn.maxBalls - inn.legalBalls) / 6;

  if (difficulty === 'ROOKIE') {
    return isPP ? 'POWERPLAY_ATTACK' : 'BALANCED';
  }

  if (isPP) {
    if (striker.battingHand === 'LHB' && isSpinner) return 'LEFT_HANDER_SPIN_CAGE';
    if (inn.wickets >= 2) return 'ALL_OUT_ATTACK';
    if (isSpinner) return 'SPIN_TRAP';
    return 'POWERPLAY_ATTACK';
  }

  // Post-Powerplay tactical adaptation
  if (oversLeft <= 2.5 || inn.isSuperOver) {
    return difficulty === 'LEGEND' && inn.targetRuns !== null && inn.runs >= inn.targetRuns - 12
      ? 'YORKER_STRAIGHT_SCREEN'
      : 'DEATH_BOUNDARY';
  }
  if (isSpinner) {
    return striker.battingHand === 'LHB' ? 'LEFT_HANDER_SPIN_CAGE' : 'SPIN_TRAP';
  }

  // Inspect wagon wheel of current striker to plug off-side dominance
  const wagon = inn.batterStats[striker.cardId]?.wagonWheel ?? [];
  if (wagon.length >= 3 && (difficulty === 'PRO' || difficulty === 'LEGEND')) {
    const offRuns = wagon
      .filter((w) => {
        const a = striker.battingHand === 'LHB' ? (360 - w.angleDeg) % 360 : w.angleDeg;
        return a >= 25 && a <= 135;
      })
      .reduce((sum, w) => sum + w.runs, 0);
    const totalRuns = wagon.reduce((sum, w) => sum + w.runs, 0);
    if (totalRuns > 6 && offRuns / totalRuns > 0.58) {
      return 'OFF_SIDE_RING';
    }
  }

  return inn.wickets >= 4 ? 'BALANCED' : 'DEATH_BOUNDARY';
}

export function chooseAiNextBowler(
  state: MatchState,
  difficulty: AiDifficulty
): string {
  const inn = getCurrentInnings(state);
  const available = getAvailableBowlers(state);
  if (available.length === 0) {
    return inn.currentBowlerId;
  }

  const oversLeft = (inn.maxBalls - inn.legalBalls) / 6;
  const roughWearAvg =
    inn.roughPatches.reduce((s, p) => s + p.wear, 0) / Math.max(1, inn.roughPatches.length);

  const scored = available.map((bowler) => {
    const st = inn.bowlerStats[bowler.cardId];
    const stamina = st?.stamina ?? 100;
    const isPacer = isPaceBowler(bowler.bowlerStyle);
    let score = bowler.stats.paceOrFlight * 0.4 + bowler.stats.movement * 0.4 + bowler.stats.control * 0.2;
    score += stamina * 0.35;

    if (difficulty !== 'ROOKIE') {
      if (oversLeft <= 2 && isPacer) score += 20;
      if (roughWearAvg > 0.32 && !isPacer && state.config.pitchType === 'DRY_TURNER') score += 18;
      if (inn.ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine && isPacer) score += 22;
      if (stamina < 40) score -= 28;
    }
    return { id: bowler.cardId, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]!.id;
}

export function chooseAiNextBatter(
  state: MatchState,
  _difficulty: AiDifficulty
): string {
  const available = getAvailableBatters(state);
  if (available.length === 0) {
    return getCurrentStriker(state).cardId;
  }
  const inn = getCurrentInnings(state);
  const ballsLeft = inn.maxBalls - inn.legalBalls;
  if (ballsLeft <= 12) {
    // Send highest-power finisher late in innings
    const best = [...available].sort((a, b) => b.stats.power - a.stats.power)[0]!;
    return best.cardId;
  }
  const sorted = [...available].sort((a, b) => a.battingOrder - b.battingOrder);
  return sorted[0]!.cardId;
}

export function chooseAiBowlInput(
  state: MatchState,
  difficulty: AiDifficulty,
  seed: number
): BowlInput {
  const rng = createRng(seed);
  const profile = AI_PROFILES[difficulty];
  const inn = getCurrentInnings(state);
  const striker = getCurrentStriker(state);
  const bowler = getCurrentBowler(state);
  const isPacer = isPaceBowler(bowler.bowlerStyle);
  const overNumber = Math.floor(inn.legalBalls / 6);
  const ballsLeft = inn.maxBalls - inn.legalBalls;
  const handSign = striker.battingHand === 'LHB' ? -1 : 1;
  const deliveries = getDeliveriesForStyle(bowler.bowlerStyle);

  let deliveryType: DeliveryType = rng.pick(deliveries);
  let pitchX = rng.range(-0.28, 0.36) * handSign;
  let pitchY = rng.range(3.6, 6.2);

  if (isPacer) {
    const canReverse =
      inn.ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine &&
      overNumber >= BALL_AGING_CONSTANTS.t20ReverseSwingOverStart;
    if (canReverse && rng.chance(profile.accuracyBias * 0.7)) {
      deliveryType = 'REVERSE_SWING';
      pitchX = 0.08 * handSign;
      pitchY = rng.range(0.9, 2.8);
    } else if (ballsLeft <= 12 && rng.chance(profile.accuracyBias * 0.65)) {
      deliveryType = rng.chance(0.7) ? 'YORKER' : 'KNUCKLE_SLOWER';
      pitchX = rng.range(-0.1, 0.14) * handSign;
      pitchY = deliveryType === 'YORKER' ? rng.range(0.2, 1.4) : rng.range(4.5, 6.8);
    } else if (inn.ballShine >= 60 && rng.chance(profile.accuracyBias * 0.55)) {
      deliveryType = rng.chance(0.55) ? 'OUTSWINGER' : 'INSWINGER';
      pitchX = (deliveryType === 'OUTSWINGER' ? 0.24 : 0.05) * handSign;
      pitchY = rng.range(3.0, 4.9);
    } else if (rng.chance(0.25)) {
      deliveryType = 'BOUNCER';
      pitchY = rng.range(8.0, 10.2);
      pitchX = rng.range(-0.15, 0.25) * handSign;
    }
  } else {
    // Spinners actively target rough patches on higher tiers
    const wornPatch = [...inn.roughPatches].sort((a, b) => b.wear - a.wear)[0];
    if (wornPatch && rng.chance(profile.accuracyBias * 0.65)) {
      pitchX = Math.max(-1.0, Math.min(1.0, wornPatch.x + rng.range(-0.15, 0.15)));
      pitchY = Math.max(2.6, Math.min(6.8, wornPatch.y + rng.range(-0.35, 0.35)));
      deliveryType = bowler.bowlerStyle === 'LEG_SPIN' ? 'LEG_BREAK' : 'OFF_BREAK';
    } else if (rng.chance(0.22)) {
      deliveryType = bowler.bowlerStyle === 'LEG_SPIN' ? 'GOOGLY' : 'CARROM_BALL';
      pitchY = rng.range(3.5, 5.8);
    }
  }

  const paceEffort =
    difficulty === 'ROOKIE'
      ? rng.range(0.6, 0.88)
      : rng.range(0.79, 0.91); // stays cleanly in green/gold zone avoiding careless NB

  const fieldPreset = chooseAiFieldPreset(state, difficulty);
  return {
    deliveryType,
    pitchX: Number(Math.max(-1.1, Math.min(1.1, pitchX)).toFixed(2)),
    pitchY: Number(Math.max(0.1, Math.min(11.0, pitchY)).toFixed(2)),
    seamOrRevDial: Number(rng.range(0.45, 0.92).toFixed(2)),
    paceEffort: Number(paceEffort.toFixed(2)),
    releaseTiming: Number(rng.range(-profile.releaseNoise, profile.releaseNoise).toFixed(3)),
    aftertouchX: Number(rng.range(-0.4, 0.4).toFixed(2)),
    fieldPreset,
  };
}

function findBestGapAngle(state: MatchState, strikerHand: 'RHB' | 'LHB', rng: ReturnType<typeof createRng>): number {
  const inn = getCurrentInnings(state);
  const fielders = inn.activeFieldCoords;
  let bestAngle = strikerHand === 'LHB' ? 305 : 55;
  let bestClearance = -1;

  for (let angle = 0; angle < 360; angle += 15) {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = Math.cos(rad);
    let minPerp = Infinity;
    for (const f of fielders) {
      const along = f.x * dx + f.y * dy;
      if (along <= 0) continue;
      const perp = Math.abs(f.x * -dy + f.y * dx);
      if (perp < minPerp) minPerp = perp;
    }
    const score = minPerp + rng.range(-1.5, 1.5);
    if (score > bestClearance) {
      bestClearance = score;
      bestAngle = angle;
    }
  }
  return bestAngle;
}

export function chooseAiBatInput(
  state: MatchState,
  bowl: BowlInput,
  difficulty: AiDifficulty,
  seed: number
): BatInput {
  const rng = createRng(seed);
  const profile = AI_PROFILES[difficulty];
  const inn = getCurrentInnings(state);
  const striker = getCurrentStriker(state);
  const bowler = getCurrentBowler(state);
  const isSpinner = !isPaceBowler(bowler.bowlerStyle);
  const confidence = inn.batterStats[striker.cardId]?.confidence ?? 35;

  // Footwork selection matching pitchY
  let footwork: FootworkChoice = 'FRONT_FOOT';
  if (rng.chance(profile.accuracyBias)) {
    if (bowl.pitchY <= 4.2) footwork = 'FRONT_FOOT';
    else if (bowl.pitchY >= 7.2) footwork = 'BACK_FOOT';
    else if (isSpinner && rng.chance(0.28)) footwork = 'STEP_OUT';
    else footwork = bowl.pitchY > 5.8 ? 'BACK_FOOT' : 'FRONT_FOOT';
  } else {
    footwork = rng.pick(['FRONT_FOOT', 'BACK_FOOT'] as const);
  }

  // Chase pacing / aggression
  const ballsRemaining = Math.max(1, inn.maxBalls - inn.legalBalls);
  const requiredRate =
    inn.targetRuns !== null ? ((inn.targetRuns - inn.runs) / ballsRemaining) * 6 : 8.5;

  let shotPace: ShotPaceTier = 'TIMED_GROUND';
  const specialUnlocked =
    confidence >= SPECIAL_UNLOCK_CONFIDENCE || striker.activeTraitIds.includes('trait_showstopper');

  if (specialUnlocked && requiredRate > 11 && rng.chance(profile.fieldAdaptation * 0.45)) {
    shotPace = 'UNORTHODOX_SPECIAL';
  } else if (inn.freeHitNextBall || requiredRate >= 10.5 || ballsRemaining <= 6) {
    const loftChance = difficulty === 'ROOKIE' ? 0.22 : 0.75;
    shotPace = rng.chance(loftChance) ? 'POWER_LOFT' : 'TIMED_GROUND';
  } else if (requiredRate < 6 && inn.wickets >= 5 && rng.chance(0.3)) {
    shotPace = 'DEFEND';
  } else {
    const loftChance = difficulty === 'ROOKIE' ? 0.12 : 0.32;
    shotPace = rng.chance(loftChance) ? 'POWER_LOFT' : 'TIMED_GROUND';
  }

  const gapAngle = findBestGapAngle(state, striker.battingHand, rng);
  const timingDeltaMs = Number(
    rng.range(-profile.timingNoiseMs, profile.timingNoiseMs).toFixed(1)
  );
  const attemptedRuns =
    shotPace === 'DEFEND' ? 0 : shotPace === 'POWER_LOFT' ? 2 : rng.chance(0.7) ? 1 : 2;

  return {
    shotAngleDeg: Number(((gapAngle + rng.range(-8, 8) + 360) % 360).toFixed(1)),
    footwork,
    shotPace,
    timingDeltaMs,
    attemptedRuns,
    triggerDive: difficulty !== 'ROOKIE' && rng.chance(0.35),
  };
}

export function chooseAiDrsDecision(
  state: MatchState,
  prompt: PendingDrsPrompt,
  difficulty: AiDifficulty,
  seed: number
): boolean {
  const rng = createRng(seed);
  const profile = AI_PROFILES[difficulty];
  const lastBall = state.lastBall;
  if (!lastBall || !lastBall.drs) return false;
  if (prompt.reviewsRemaining <= 0) return false;

  // Higher difficulty reads ball closeness more sharply (without cheating 100%)
  const favorsReviewer = lastBall.drs.trueOutcome !== lastBall.drs.onFieldCall;
  if (favorsReviewer) {
    return rng.chance(profile.reviewAccuracy);
  }

  const umpsCall =
    lastBall.drs.hawkEye?.wickets === 'UMPIRES_CALL' ||
    lastBall.drs.hawkEye?.impact === 'UMPIRES_CALL';
  if (umpsCall) {
    return rng.chance(0.35 * profile.fieldAdaptation);
  }
  // Low chance of speculative burn review
  return rng.chance(Math.max(0.08, 0.35 - profile.reviewAccuracy * 0.25));
}
