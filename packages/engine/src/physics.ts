import {
  getDeliveryDefinition,
  getTraitById,
  isPaceBowler,
} from './catalog.js';
import {
  BALL_AGING_CONSTANTS,
  BALL_RADIUS_M,
  BOWLER_POPPING_CREASE_Y,
  CONFIDENCE_CONSTANTS,
  DEW_SKID_BONUS_PCT,
  DEW_SPIN_GRIP_PENALTY_PCT,
  FOOTWORK_FULL_MAX_Y,
  FOOTWORK_SHORT_MIN_Y,
  GRAVITY_MPS2,
  GREEN_EFFORT_MAX,
  GREEN_EFFORT_MIN,
  HALF_STUMP_WIDTH_M,
  OVERDRIVE_NO_BALL_CHANCE,
  OVERDRIVE_THRESHOLD,
  ROUGH_PATCH_SPIN_BONUS_PCT,
  SPECIAL_UNLOCK_CONFIDENCE,
  STAMINA_CONSTANTS,
  STRIKER_POPPING_CREASE_Y,
  STRIKER_STUMPS_Y,
  STUMP_HEIGHT_M,
  WIDE_LEG_M,
  WIDE_OFF_M,
} from './constants.js';
import { toBatterSideX } from './fielding.js';
import type { SeededRng } from './rng.js';
import type {
  BatDefinition,
  BatInput,
  BattingHand,
  BowlInput,
  FootworkChoice,
  FootworkMatch,
  MatchPlayerSnapshot,
  PitchConfig,
  RoughPatch,
  ShotAnimStyle,
  ShotPaceTier,
  StadiumDefinition,
  TimedVec3,
  TimingGrade,
  Vec3,
} from './types.js';

export interface BallPhysicsContext {
  bowl: BowlInput;
  bat: BatInput;
  batter: MatchPlayerSnapshot;
  bowler: MatchPlayerSnapshot;
  batBonus: BatDefinition['baseBonus'];
  stadium: StadiumDefinition;
  pitch: PitchConfig;
  ballShine: number;           // 0..100
  dewActive: boolean;
  bowlerStamina: number;       // 0..100
  batterConfidence: number;    // 0..100
  roughPatches: readonly RoughPatch[];
  isFreeHit: boolean;
  overNumber: number;
  ballId: string;
  seed: number;
}

export interface PhysicsBallResult {
  speedKph: number;
  rpmSpin: number;
  swingDeg: number;
  spinDeg: number;
  reverseSwingActive: boolean;
  roughPatchHit: boolean;
  footworkMatch: FootworkMatch;
  timingGrade: TimingGrade;
  shotAnimStyle: ShotAnimStyle;
  isNoBall: boolean;
  isWide: boolean;
  ballContactMade: boolean;
  isThinEdge: boolean;
  isThickEdge: boolean;
  isLofted: boolean;
  exitSpeedMps: number;
  launchElevationDeg: number;
  hitsStumpsUnplayed: boolean;
  lbwCandidate: boolean;
  caughtBehindCandidate: boolean;
  stumpingCandidate: boolean;
  impactPoint: Vec3;
  projectedStumpPoint: Vec3;
  deliveryTrajectory: TimedVec3[];
  hitTrajectory: TimedVec3[];
  landingPoint: { x: number; y: number };
  nextBallShine: number;
  nextConfidenceDelta: number;
  nextStaminaDrain: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngleDeg(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

function sumTraitModifier(
  traitIds: readonly string[],
  key: keyof NonNullable<ReturnType<typeof getTraitById>>['modifiers']
): number {
  let total = 0;
  for (const id of traitIds) {
    const trait = getTraitById(id);
    const val = trait?.modifiers[key];
    if (typeof val === 'number') {
      total += val;
    }
  }
  return total;
}

/**
 * Reverse swing unlocks below 35% ball shine at 140+ kph (after Over 13 in T20).
 */
export function isReverseSwingAvailable(
  ballShine: number,
  speedKph: number,
  overNumber: number
): boolean {
  return (
    ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine &&
    speedKph >= BALL_AGING_CONSTANTS.reverseSwingMinKph &&
    overNumber >= BALL_AGING_CONSTANTS.t20ReverseSwingOverStart
  );
}

/**
 * Below 40% stamina, green release window narrows by 18% and pace drops 5 kph.
 */
export function computeStaminaFactor(stamina: number): {
  releaseWindowFactor: number;
  pacePenaltyKph: number;
} {
  if (stamina < STAMINA_CONSTANTS.lowThreshold) {
    return {
      releaseWindowFactor: Number((1 - STAMINA_CONSTANTS.lowReleasePenaltyPct / 100).toFixed(2)),
      pacePenaltyKph: STAMINA_CONSTANTS.lowPacePenaltyKph,
    };
  }
  return {
    releaseWindowFactor: 1,
    pacePenaltyKph: 0,
  };
}

/**
 * Footwork synergy engine (BLUEPRINT §4.1):
 * - pitchY <= 4.2m: FRONT_FOOT = SYNERGY, BACK_FOOT = MISMATCH
 * - pitchY >= 7.2m: BACK_FOOT = SYNERGY, FRONT_FOOT/STEP_OUT = MISMATCH
 * - 4.2 < pitchY < 7.2: STEP_OUT vs spin = SYNERGY (half-volley if timed, stumped risk if missed)
 */
export function computeFootworkMatch(
  pitchY: number,
  footwork: FootworkChoice,
  isSpinner: boolean
): FootworkMatch {
  if (pitchY <= FOOTWORK_FULL_MAX_Y) {
    if (footwork === 'FRONT_FOOT') return 'SYNERGY';
    if (footwork === 'BACK_FOOT') return 'MISMATCH';
    return 'NEUTRAL';
  }
  if (pitchY >= FOOTWORK_SHORT_MIN_Y) {
    if (footwork === 'BACK_FOOT') return 'SYNERGY';
    return 'MISMATCH';
  }
  if (footwork === 'STEP_OUT' && isSpinner) {
    return 'SYNERGY';
  }
  return 'NEUTRAL';
}

/**
 * Unorthodox Specials unlock at Confidence >= 65 OR via Signature Trait (trait_showstopper).
 * Pinned by PRODUCTION_MATRIX R-03.
 */
export function isSpecialShotUnlocked(
  batterConfidence: number,
  activeTraitIds: readonly string[]
): boolean {
  if (batterConfidence >= SPECIAL_UNLOCK_CONFIDENCE) return true;
  return activeTraitIds.some((id) => getTraitById(id)?.modifiers.unlockSpecialAtStart === true);
}

/**
 * Maps shot parameters (in batter-relative angle space) to one of the 13 ShotAnimStyle clips.
 */
export function computeShotAnimStyle(
  shotAngleDeg: number,
  strikerHand: BattingHand,
  footwork: FootworkChoice,
  shotPace: ShotPaceTier,
  timingGrade: TimingGrade,
  pitchY: number,
  isSpinner: boolean,
  edgeType: 'NONE' | 'THIN' | 'THICK'
): ShotAnimStyle {
  if (timingGrade === 'MISSED') {
    return 'PLAY_AND_MISS';
  }
  if (edgeType === 'THIN' || edgeType === 'THICK') {
    return 'THICK_EDGE';
  }

  const normAngle = normalizeAngleDeg(shotAngleDeg);
  const relAngleDeg = strikerHand === 'LHB' ? (360 - normAngle) % 360 : normAngle;

  if (shotPace === 'UNORTHODOX_SPECIAL') {
    if (pitchY <= 2.4) return 'HELICOPTER_SHOT';
    if (pitchY >= FOOTWORK_SHORT_MIN_Y) return 'UPPER_CUT';
    if (isSpinner) return 'REVERSE_SWEEP';
    return 'DILSCOOP_RAMP';
  }

  if (shotPace === 'DEFEND') {
    return 'FORWARD_DEFENSE';
  }

  if (shotPace === 'POWER_LOFT') {
    if (pitchY >= FOOTWORK_SHORT_MIN_Y && relAngleDeg >= 210 && relAngleDeg <= 325) {
      return 'PULL_HOOK';
    }
    if (isSpinner && relAngleDeg >= 225 && relAngleDeg <= 300 && footwork !== 'BACK_FOOT') {
      return 'SWEEP_SLOG';
    }
    return 'LOFT_SIX';
  }

  // TIMED_GROUND
  if (relAngleDeg <= 28 || relAngleDeg >= 332) {
    return 'STRAIGHT_DRIVE';
  }
  if (relAngleDeg > 28 && relAngleDeg <= 82) {
    return 'COVER_DRIVE';
  }
  if (relAngleDeg > 82 && relAngleDeg <= 165) {
    return 'BACKFOOT_CUT';
  }
  if (relAngleDeg > 165 && relAngleDeg <= 215) {
    return footwork === 'BACK_FOOT' ? 'BACKFOOT_CUT' : 'FORWARD_DEFENSE';
  }
  if (relAngleDeg > 215 && relAngleDeg <= 300) {
    if (isSpinner && pitchY <= 6.2) return 'SWEEP_SLOG';
    return 'PULL_HOOK';
  }
  return 'STRAIGHT_DRIVE';
}

/**
 * Dual-phase pace/RPM calculation including green zone (0.78..0.92),
 * amber deadband (0.92..0.94 with 0% Overdrive NB risk per R-15),
 * crimson Overdrive (>0.94 granting +6 kph / +200 RPM with 22% No-Ball risk),
 * and stamina fatigue penalty (-5 kph below 40% stamina).
 */
export function computeDeliverySpeedAndRpm(
  bowler: MatchPlayerSnapshot,
  bowl: BowlInput,
  stamina: number,
  rng: SeededRng
): { speedKph: number; rpmSpin: number; isOverdriveNoBall: boolean } {
  const delivery = getDeliveryDefinition(bowl.deliveryType);
  const pacer = isPaceBowler(bowler.bowlerStyle);
  const effort = clamp(bowl.paceEffort, 0, 1);
  const inOverdrive = effort > OVERDRIVE_THRESHOLD;
  const staminaFactor = computeStaminaFactor(stamina);

  let isOverdriveNoBall = false;
  if (inOverdrive) {
    isOverdriveNoBall = rng.chance(OVERDRIVE_NO_BALL_CHANCE);
  }

  if (pacer) {
    // Base pace 125..152 kph scaled by bowler stat & effort
    const maxBowlerPace = 132 + ((clamp(bowler.stats.paceOrFlight, 30, 100) - 30) / 70) * 23; // 132..155
    const effortScale =
      effort < GREEN_EFFORT_MIN
        ? 0.86 + (effort / GREEN_EFFORT_MIN) * 0.1
        : effort <= GREEN_EFFORT_MAX
          ? 0.96 + ((effort - GREEN_EFFORT_MIN) / (GREEN_EFFORT_MAX - GREEN_EFFORT_MIN)) * 0.04
          : 1.0;

    let speedKph = maxBowlerPace * effortScale + delivery.speedDeltaKph;
    if (inOverdrive) {
      speedKph += 6;
    }
    speedKph -= staminaFactor.pacePenaltyKph;
    speedKph += rng.range(-1.2, 1.2);
    speedKph = clamp(Number(speedKph.toFixed(1)), 102, 161);

    const rpmSpin = Math.max(
      0,
      Math.round(delivery.rpmBonus > 0 ? delivery.rpmBonus * (0.7 + bowl.seamOrRevDial * 0.6) : 0)
    );
    return { speedKph, rpmSpin, isOverdriveNoBall };
  }

  // Spinner
  const baseRpm = 1600 + ((clamp(bowler.stats.movement, 30, 100) - 30) / 70) * 700; // 1600..2300
  const effortRpmFactor =
    effort < GREEN_EFFORT_MIN
      ? 0.88 + (effort / GREEN_EFFORT_MIN) * 0.09
      : 0.97 + Math.min(0.03, ((effort - GREEN_EFFORT_MIN) / 0.14) * 0.03);
  const dialRpmBonus = (bowl.seamOrRevDial - 0.5) * 260;

  let rpmSpin = baseRpm * effortRpmFactor + delivery.rpmBonus + dialRpmBonus;
  if (inOverdrive) {
    rpmSpin += 200;
  }
  if (stamina < STAMINA_CONSTANTS.lowThreshold) {
    rpmSpin -= 110;
  }
  rpmSpin = clamp(Math.round(rpmSpin + rng.range(-35, 35)), 1400, 2700);

  let speedKph = 82 + ((bowler.stats.paceOrFlight - 50) / 50) * 8 + delivery.speedDeltaKph;
  if (inOverdrive) speedKph += 3;
  speedKph -= staminaFactor.pacePenaltyKph * 0.4;
  speedKph = clamp(Number(speedKph.toFixed(1)), 72, 104);

  return { speedKph, rpmSpin, isOverdriveNoBall };
}

export function computeTimingGrade(
  timingDeltaMs: number,
  effectiveWindowMs: number,
  ballContactPossible: boolean
): TimingGrade {
  if (!ballContactPossible) return 'MISSED';
  const safeWindow = Math.max(18, effectiveWindowMs);
  const abs = Math.abs(timingDeltaMs);

  if (abs <= safeWindow * 0.42) return 'PERFECT';
  if (abs <= safeWindow * 0.92) return timingDeltaMs < 0 ? 'EARLY' : 'LATE';
  if (abs <= safeWindow * 1.48) return timingDeltaMs < 0 ? 'TOO_EARLY' : 'TOO_LATE';
  return 'MISSED';
}

/**
 * Accumulates footmark wear on rough patches (faster on DRY_TURNER / CHENNAI_FORTRESS).
 */
export function computeRoughPatchWear(
  roughPatches: readonly RoughPatch[],
  pitchX: number,
  pitchY: number,
  wearRate: number
): RoughPatch[] {
  const safeRate = Math.max(0.2, wearRate);
  return roughPatches.map((patch) => {
    const dist = Math.hypot(pitchX - patch.x, pitchY - patch.y);
    if (dist <= patch.radiusM * 1.45) {
      const proximity = Math.max(0.35, 1 - dist / (patch.radiusM * 1.6));
      return {
        ...patch,
        wear: Number(clamp(patch.wear + 0.045 * safeRate * proximity, 0, 1).toFixed(3)),
      };
    }
    return { ...patch };
  });
}

function buildDeliveryArc(
  release: Vec3,
  bounce: Vec3,
  impact: Vec3,
  stumps: Vec3,
  flightTimeSec: number,
  isSpinner: boolean
): TimedVec3[] {
  const points: TimedVec3[] = [];
  const tBounce = flightTimeSec * 0.62;
  const tImpact = flightTimeSec * 0.9;
  const tStumps = flightTimeSec;

  const apexPre = isSpinner ? Math.max(release.z, 2.75) : release.z;
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const t = u * tBounce;
    const x = release.x + (bounce.x - release.x) * u;
    const y = release.y + (bounce.y - release.y) * u;
    const zBase = (1 - u) * release.z + u * bounce.z;
    const arcLift = isSpinner ? Math.sin(u * Math.PI) * (apexPre - release.z + 0.55) : Math.sin(u * Math.PI) * 0.14 * (1 - u);
    points.push({ x, y, z: Math.max(BALL_RADIUS_M, zBase + arcLift), t });
  }

  for (let i = 1; i <= 6; i++) {
    const u = i / 6;
    const t = tBounce + u * (tImpact - tBounce);
    const x = bounce.x + (impact.x - bounce.x) * u;
    const y = bounce.y + (impact.y - bounce.y) * u;
    const z = bounce.z + (impact.z - bounce.z) * Math.sin(u * (Math.PI / 2));
    points.push({ x, y, z: Math.max(BALL_RADIUS_M, z), t });
  }

  for (let i = 1; i <= 3; i++) {
    const u = i / 3;
    const t = tImpact + u * (tStumps - tImpact);
    points.push({
      x: impact.x + (stumps.x - impact.x) * u,
      y: impact.y + (stumps.y - impact.y) * u,
      z: Math.max(BALL_RADIUS_M, impact.z + (stumps.z - impact.z) * u),
      t,
    });
  }

  return points;
}

function buildHitArc(
  impact: Vec3,
  startTime: number,
  angleDeg: number,
  exitSpeedMps: number,
  elevationDeg: number,
  altitudeCarryPct: number
): { trajectory: TimedVec3[]; landing: { x: number; y: number } } {
  const radAz = (angleDeg * Math.PI) / 180;
  const dirX = Math.sin(radAz);
  const dirY = Math.cos(radAz);
  const radEl = (clamp(elevationDeg, 0.5, 78) * Math.PI) / 180;

  const carryBoost = 1 + altitudeCarryPct / 100;
  const vx = exitSpeedMps * Math.cos(radEl) * carryBoost;
  const vz = exitSpeedMps * Math.sin(radEl);
  const airTime = Math.max(
    0.25,
    (vz + Math.sqrt(Math.max(0, vz * vz + 2 * GRAVITY_MPS2 * Math.max(0.05, impact.z)))) /
      GRAVITY_MPS2
  );

  // Add subtle ground roll for flat/carpet shots
  const rollFactor = elevationDeg <= 12 ? 1.72 : 1.0;
  const samples = 18;
  const trajectory: TimedVec3[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const dt = u * airTime;
    const dist = vx * dt * (1 - 0.14 * u); // light air drag
    const z = Math.max(0, impact.z + vz * dt - 0.5 * GRAVITY_MPS2 * dt * dt);
    trajectory.push({
      x: impact.x + dirX * dist,
      y: impact.y + dirY * dist,
      z,
      t: startTime + dt,
    });
  }

  const landingDistAir = vx * airTime * 0.86;
  const effectiveDist = landingDistAir * rollFactor;
  return {
    trajectory,
    landing: {
      x: impact.x + dirX * effectiveDist,
      y: impact.y + dirY * effectiveDist,
    },
  };
}

export function simulateBallPhysics(
  ctx: BallPhysicsContext,
  rng: SeededRng
): PhysicsBallResult {
  const {
    bowl,
    bat,
    batter,
    bowler,
    batBonus,
    stadium,
    pitch,
    ballShine,
    dewActive,
    bowlerStamina,
    batterConfidence,
    roughPatches,
    overNumber,
  } = ctx;

  const isPacer = isPaceBowler(bowler.bowlerStyle);
  const isSpinner = !isPacer;
  const delivery = getDeliveryDefinition(bowl.deliveryType);
  const staminaFactor = computeStaminaFactor(bowlerStamina);
  const { speedKph, rpmSpin, isOverdriveNoBall } = computeDeliverySpeedAndRpm(
    bowler,
    bowl,
    bowlerStamina,
    rng
  );

  // 1. Release drift & target accuracy (narrowed release band when stamina < 40%)
  const seamDial = clamp(bowl.seamOrRevDial, 0, 1);
  const releaseError = clamp(bowl.releaseTiming, -1, 1);
  const yorkerTraitBonus =
    bowl.pitchY <= 2.2 ? sumTraitModifier(bowler.activeTraitIds, 'yorkerPrecisionPct') : 0;
  const controlFactor = clamp(bowler.stats.control / 100, 0.3, 1.0);
  const scatterScale =
    ((0.12 + seamDial * 0.16) * (1.25 - controlFactor * 0.5)) /
    (staminaFactor.releaseWindowFactor * (1 + yorkerTraitBonus / 100));

  const pitchDriftX = releaseError * 0.34 + rng.range(-scatterScale, scatterScale);
  const pitchDriftY = releaseError * 0.25 + rng.range(-scatterScale * 0.8, scatterScale * 0.8);
  const actualPitchX = clamp(bowl.pitchX + pitchDriftX, -1.55, 1.55);
  const actualPitchY = clamp(bowl.pitchY + pitchDriftY, 0.0, 11.8);

  // 2. Rough patch hit detection
  const hitRoughPatch = roughPatches.some(
    (p) => Math.hypot(actualPitchX - p.x, actualPitchY - p.y) <= p.radiusM && p.wear >= 0.05
  );

  // 3. Swing, reverse swing & spin calculations (world X basis mirrored for LHB)
  const handSign = batter.battingHand === 'LHB' ? -1 : 1;
  const swingTraitPct = sumTraitModifier(bowler.activeTraitIds, 'swingPct');
  const reverseTraitPct = sumTraitModifier(bowler.activeTraitIds, 'reverseSwingPct');
  const spinTraitPct = sumTraitModifier(bowler.activeTraitIds, 'spinPct');
  const movementFactor = 0.65 + (bowler.stats.movement / 100) * 0.7;

  const reverseSwingActive =
    isPacer &&
    (bowl.deliveryType === 'REVERSE_SWING' ||
      (ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine &&
        speedKph >= BALL_AGING_CONSTANTS.reverseSwingMinKph)) &&
    isReverseSwingAvailable(ballShine, speedKph, overNumber);

  let swingDeg = 0;
  let spinDeg = 0;

  if (isPacer) {
    // Conventional swing thrives at shine 100..50; cutters thrive around shine 50
    const shineConventionalFactor =
      ballShine >= 50
        ? 0.72 + ((ballShine - 50) / 50) * 0.45
        : Math.max(0.18, (ballShine / 50) * 0.72);
    const cutterGripFactor = ballShine < 70 && ballShine >= 25 ? 1.2 : 0.9;
    const baseAirMove =
      delivery.baseMovementDeg *
      movementFactor *
      (0.5 + seamDial * 0.9) *
      pitch.seamMovementFactor *
      (1 + stadium.humiditySwingPct / 100);

    if (bowl.deliveryType === 'OUTSWINGER') {
      swingDeg = baseAirMove * shineConventionalFactor * (1 + swingTraitPct / 100) * handSign;
    } else if (bowl.deliveryType === 'INSWINGER') {
      swingDeg = -baseAirMove * shineConventionalFactor * (1 + swingTraitPct / 100) * handSign;
    } else if (bowl.deliveryType === 'REVERSE_SWING') {
      if (reverseSwingActive) {
        // Bends strongly OPPOSITE to conventional outswinger shine side (tailing in unless aftertouch redirects)
        const dir = bowl.aftertouchX > 0.25 ? 1 : bowl.aftertouchX < -0.25 ? -1 : -handSign;
        swingDeg = baseAirMove * 1.32 * (1 + reverseTraitPct / 100) * dir;
      } else {
        swingDeg = baseAirMove * 0.25 * handSign;
      }
    } else if (bowl.deliveryType === 'OFF_CUTTER') {
      spinDeg = -baseAirMove * cutterGripFactor * handSign;
    } else if (bowl.deliveryType === 'LEG_CUTTER') {
      spinDeg = baseAirMove * cutterGripFactor * handSign;
    } else {
      swingDeg = baseAirMove * 0.35 * (bowl.aftertouchX || 0.1);
    }

    // Subtle late aftertouch tweak
    swingDeg += bowl.aftertouchX * 0.75;
    if (reverseSwingActive && bowl.deliveryType !== 'REVERSE_SWING') {
      swingDeg += -handSign * 1.8 * (1 + reverseTraitPct / 100);
    }
  } else {
    // Spinner turn + rough patch (+35%) + dew factor (-12% grip)
    const baseSpin =
      delivery.baseMovementDeg *
      movementFactor *
      (0.5 + seamDial * 0.95) *
      pitch.spinTurnFactor *
      (1 + spinTraitPct / 100);

    let signedDir = 0;
    switch (bowl.deliveryType) {
      case 'OFF_BREAK':
      case 'GOOGLY':
      case 'ARM_BALL':
        signedDir = -handSign; // off-to-leg (RHB: -x)
        break;
      case 'LEG_BREAK':
      case 'DOOSRA':
      case 'CARROM_BALL':
        signedDir = handSign; // leg-to-off (RHB: +x)
        break;
      default:
        signedDir = bowl.aftertouchX >= 0 ? 0.5 : -0.5;
        break;
    }

    spinDeg = baseSpin * signedDir;
    if (hitRoughPatch) {
      spinDeg *= 1 + ROUGH_PATCH_SPIN_BONUS_PCT / 100;
    }
    if (dewActive) {
      spinDeg *= 1 - DEW_SPIN_GRIP_PENALTY_PCT / 100;
    }
    swingDeg = bowl.aftertouchX * 0.95; // drift in flight
  }

  swingDeg = Number(clamp(swingDeg, -10, 10).toFixed(2));
  spinDeg = Number(clamp(spinDeg, -20, 20).toFixed(2));

  // 4. Compute arrival position at popping crease & stumps
  const flightTimeSec = clamp((21.34 / (speedKph / 3.6)) * (isSpinner ? 1.06 : 1.0), 0.38, 1.25);
  const lateralSwingM = Math.tan((swingDeg * Math.PI) / 180) * 1.5;
  const lateralSpinM = Math.tan((spinDeg * Math.PI) / 180) * Math.max(0.8, actualPitchY * 0.42);
  const creaseX = actualPitchX + lateralSwingM * 0.45 + lateralSpinM * 0.85;
  const stumpX = creaseX + lateralSwingM * 0.12 + lateralSpinM * 0.16;

  // Height at popping crease (adjusted by pitch length, bounce factor, dew skid)
  const dewSkidDrop = dewActive ? 1 - DEW_SKID_BONUS_PCT / 100 : 1;
  const deliveryHeightBase =
    actualPitchY <= 1.8
      ? 0.22 + actualPitchY * 0.08
      : actualPitchY <= 4.2
        ? 0.42 + (actualPitchY - 1.8) * 0.12
        : actualPitchY <= 7.2
          ? 0.68 + (actualPitchY - 4.2) * 0.15
          : 1.08 + (actualPitchY - 7.2) * 0.13;
  const topSpinExtra = bowl.deliveryType === 'TOP_SPINNER' ? 0.12 : bowl.deliveryType === 'SLIDER' ? -0.14 : 0;
  const creaseZ = clamp(deliveryHeightBase * pitch.paceBounceFactor * dewSkidDrop + topSpinExtra, 0.12, 1.88);
  const stumpZ = clamp(creaseZ * (actualPitchY >= 7.2 ? 0.96 : 0.91), 0.08, 1.75);

  const releasePoint: Vec3 = {
    x: bowler.bowlingArm === 'LEFT' ? -0.45 : 0.45,
    y: BOWLER_POPPING_CREASE_Y,
    z: isSpinner ? 2.04 : 2.12,
  };
  const bouncePoint: Vec3 = { x: actualPitchX, y: actualPitchY, z: BALL_RADIUS_M };
  const impactPoint: Vec3 = { x: creaseX, y: STRIKER_POPPING_CREASE_Y, z: creaseZ };
  const projectedStumpPoint: Vec3 = { x: stumpX, y: STRIKER_STUMPS_Y, z: stumpZ };

  // 5. Wide & No-Ball checks (mirrored via toBatterSideX)
  const batterCreaseX = toBatterSideX(creaseX, batter.battingHand);
  const isNoBall = isOverdriveNoBall || (actualPitchY < 0.01 && creaseZ > 1.38);
  const isWide =
    !isNoBall &&
    (batterCreaseX > WIDE_OFF_M || batterCreaseX < WIDE_LEG_M || (actualPitchY >= 9.6 && creaseZ > 1.78));

  // 6. Footwork synergy, confidence boost, bat bonus, traits -> effective timing window
  const footworkMatch = computeFootworkMatch(actualPitchY, bat.footwork, isSpinner);
  const specialUnlocked = isSpecialShotUnlocked(batterConfidence, batter.activeTraitIds);
  const requestedSpecial = bat.shotPace === 'UNORTHODOX_SPECIAL';
  const effectiveShotPace: ShotPaceTier =
    requestedSpecial && !specialUnlocked ? 'POWER_LOFT' : bat.shotPace;

  let windowMult = 1.0;
  if (footworkMatch === 'SYNERGY') windowMult *= 1.22;
  if (footworkMatch === 'MISMATCH') windowMult *= 0.75;
  if (batterConfidence >= CONFIDENCE_CONSTANTS.perfectBoostThreshold) {
    windowMult *= 1 + CONFIDENCE_CONSTANTS.perfectWindowBoostPct / 100;
  }
  windowMult *= 1 + batBonus.sweetSpotPct / 100;
  windowMult *= 1 + sumTraitModifier(batter.activeTraitIds, 'timingWindowPct') / 100;
  if (effectiveShotPace === 'DEFEND') windowMult *= 1.35;
  if (effectiveShotPace === 'POWER_LOFT') windowMult *= 0.88;
  if (effectiveShotPace === 'UNORTHODOX_SPECIAL') windowMult *= 0.94;
  // Dew skids nicely onto bat
  if (dewActive) windowMult *= 1.04;

  const baseWindowMs = 36 + (batter.stats.timing / 100) * 34; // 36..70 ms
  const effectiveWindowMs = baseWindowMs * windowMult;
  const ballReachable = !isWide || requestedSpecial;
  const timingGrade = computeTimingGrade(bat.timingDeltaMs, effectiveWindowMs, ballReachable);

  // 7. Determine contact, edges, stump collisions, LBW / Caught-Behind / Stumping candidates
  const edgeProtectionMult =
    1 - clamp((batBonus.edgeProtectionPct + sumTraitModifier(batter.activeTraitIds, 'edgeProtectionPct')) / 100, 0, 0.55);

  let ballContactMade = timingGrade !== 'MISSED' && !isWide;
  let isThinEdge = false;
  let isThickEdge = false;

  if (ballContactMade) {
    const isRiskyPace = effectiveShotPace === 'POWER_LOFT' || effectiveShotPace === 'UNORTHODOX_SPECIAL';
    const mismatchBoost = footworkMatch === 'MISMATCH' ? 0.14 : 0;
    const movementRisk = clamp((Math.abs(swingDeg) + Math.abs(spinDeg)) / 24, 0, 0.25);

    if (timingGrade === 'TOO_EARLY' || timingGrade === 'TOO_LATE') {
      const edgeChance = (isRiskyPace ? 0.44 : effectiveShotPace === 'DEFEND' ? 0.06 : 0.24) * edgeProtectionMult + mismatchBoost + movementRisk * 0.4;
      if (rng.chance(clamp(edgeChance, 0.02, 0.72))) {
        if (effectiveShotPace === 'DEFEND' || rng.chance(0.42)) {
          isThinEdge = true;
        } else {
          isThickEdge = true;
        }
      } else if (isRiskyPace && rng.chance(0.28 + mismatchBoost)) {
        ballContactMade = false; // swung right past it
      }
    } else if (timingGrade === 'EARLY' || timingGrade === 'LATE') {
      const slightEdgeChance = (isRiskyPace ? 0.12 : 0.03) * edgeProtectionMult + mismatchBoost * 0.5;
      if (rng.chance(clamp(slightEdgeChance, 0.01, 0.35))) {
        isThickEdge = true;
      }
    }
  }

  const hitsStumpLine =
    Math.abs(stumpX) <= HALF_STUMP_WIDTH_M + BALL_RADIUS_M &&
    stumpZ >= 0 &&
    stumpZ <= STUMP_HEIGHT_M + BALL_RADIUS_M;

  const hitsStumpsUnplayed = !ballContactMade && !isWide && hitsStumpLine;
  const lbwCandidate =
    !ballContactMade &&
    !isWide &&
    Math.abs(creaseX) <= HALF_STUMP_WIDTH_M + 0.12 &&
    creaseZ <= 0.92 &&
    stumpZ <= STUMP_HEIGHT_M + 0.08 &&
    Math.abs(stumpX) <= HALF_STUMP_WIDTH_M + 0.14;
  const caughtBehindCandidate = isThinEdge && !isWide;
  const stumpingCandidate =
    !ballContactMade &&
    !isWide &&
    bat.footwork === 'STEP_OUT' &&
    isSpinner &&
    !hitsStumpsUnplayed;

  const edgeType: 'NONE' | 'THIN' | 'THICK' = isThinEdge ? 'THIN' : isThickEdge ? 'THICK' : 'NONE';
  const effectiveTiming: TimingGrade = ballContactMade ? timingGrade : 'MISSED';
  const shotAnimStyle = computeShotAnimStyle(
    bat.shotAngleDeg,
    batter.battingHand,
    bat.footwork,
    effectiveShotPace,
    effectiveTiming,
    actualPitchY,
    isSpinner,
    edgeType
  );

  // 8. Compute exit velocity, elevation angle, and hit trajectory
  let exitSpeedMps = 0;
  let launchElevationDeg = 0;
  let isLofted = false;
  let hitTrajectory: TimedVec3[] = [];
  let landingPoint = { x: stumpX, y: STRIKER_STUMPS_Y };

  const deliveryTrajectory = buildDeliveryArc(
    releasePoint,
    bouncePoint,
    impactPoint,
    projectedStumpPoint,
    flightTimeSec,
    isSpinner
  );

  if (ballContactMade && !isThinEdge) {
    const powerTraitPct = sumTraitModifier(batter.activeTraitIds, 'powerPct');
    const powerStatMult = 0.72 + (batter.stats.power / 100) * 0.45;
    const batPowerMult = 1 + batBonus.powerPct / 100;
    const footworkPowerMult = footworkMatch === 'SYNERGY' ? 1.14 : footworkMatch === 'MISMATCH' ? 0.85 : 1.0;
    const dewBatMult = dewActive ? 1 + DEW_SKID_BONUS_PCT / 100 : 1.0;

    let baseSpeed = 12;
    if (effectiveShotPace === 'DEFEND') {
      baseSpeed = 5.5;
      launchElevationDeg = 2;
      isLofted = false;
    } else if (effectiveShotPace === 'TIMED_GROUND') {
      baseSpeed = 23.5;
      launchElevationDeg = 4.5 + (timingGrade === 'PERFECT' ? 1.5 : 3);
      isLofted = false;
    } else if (effectiveShotPace === 'POWER_LOFT') {
      baseSpeed = 27.6;
      launchElevationDeg = timingGrade === 'PERFECT' ? 28 : 42;
      isLofted = true;
    } else {
      // UNORTHODOX_SPECIAL
      baseSpeed = 28.4;
      launchElevationDeg = timingGrade === 'PERFECT' ? 26 : 36;
      isLofted = true;
    }

    const timingMult =
      timingGrade === 'PERFECT'
        ? 1.08
        : timingGrade === 'GOOD'
          ? 0.96
          : timingGrade === 'EARLY' || timingGrade === 'LATE'
            ? 0.78
            : 0.54;

    if (isThickEdge) {
      baseSpeed *= 0.62;
      launchElevationDeg = footworkMatch === 'MISMATCH' ? 46 : 24;
      isLofted = true;
    }

    exitSpeedMps =
      baseSpeed *
      powerStatMult *
      batPowerMult *
      footworkPowerMult *
      dewBatMult *
      timingMult *
      (1 + powerTraitPct / 100);
    exitSpeedMps = Number(clamp(exitSpeedMps, 2, 42).toFixed(2));

    // Slightly deflect thick edges behind square/slips
    const shotAngle = isThickEdge
      ? normalizeAngleDeg((batter.battingHand === 'LHB' ? 210 : 150) + rng.range(-25, 25))
      : normalizeAngleDeg(bat.shotAngleDeg);

    const hitArc = buildHitArc(
      impactPoint,
      flightTimeSec * 0.9,
      shotAngle,
      exitSpeedMps,
      launchElevationDeg,
      stadium.altitudeCarryPct
    );
    hitTrajectory = hitArc.trajectory;
    landingPoint = hitArc.landing;
  } else if (isThinEdge) {
    // Feather behind to wicketkeeper
    const edgeAngle = batter.battingHand === 'LHB' ? 194 : 166;
    const hitArc = buildHitArc(
      impactPoint,
      flightTimeSec * 0.9,
      edgeAngle,
      11.5,
      8,
      stadium.altitudeCarryPct
    );
    hitTrajectory = hitArc.trajectory;
    landingPoint = hitArc.landing;
  }

  // 9. Ball aging, confidence delta, and stamina drain
  const shineWear = isPacer ? 0.95 + seamDial * 0.25 : 0.68;
  const nextBallShine = Number(clamp(ballShine - shineWear, 0, 100).toFixed(2));

  let nextConfidenceDelta = 0;
  if (isWide) {
    nextConfidenceDelta = 2;
  } else if (!ballContactMade) {
    nextConfidenceDelta = -5;
  } else if (effectiveShotPace === 'DEFEND') {
    nextConfidenceDelta = CONFIDENCE_CONSTANTS.defendGain;
  } else if (effectiveShotPace === 'TIMED_GROUND' && (timingGrade === 'PERFECT' || timingGrade === 'GOOD')) {
    nextConfidenceDelta = CONFIDENCE_CONSTANTS.timedGain;
  } else if (
    (effectiveShotPace === 'POWER_LOFT' || effectiveShotPace === 'UNORTHODOX_SPECIAL') &&
    timingGrade === 'PERFECT'
  ) {
    nextConfidenceDelta = 11;
  } else if (isThinEdge || isThickEdge) {
    nextConfidenceDelta = -4;
  } else {
    nextConfidenceDelta = 3;
  }

  if (nextConfidenceDelta > 0) {
    const confTraitPct = sumTraitModifier(batter.activeTraitIds, 'confidenceGainPct');
    nextConfidenceDelta = Math.round(nextConfidenceDelta * (1 + confTraitPct / 100));
  }

  const baseBallDrain = STAMINA_CONSTANTS.drainPerOver / 6; // 3.0 per ball
  const bouncerExtra = bowl.deliveryType === 'BOUNCER' && bowl.paceEffort > 0.85 ? 1.4 : 0;
  const overdriveExtra = bowl.paceEffort > OVERDRIVE_THRESHOLD ? 0.9 : 0;
  const staminaTraitPct = sumTraitModifier(bowler.activeTraitIds, 'staminaDrainPct'); // negative reduces drain
  const nextStaminaDrain = Number(
    Math.max(0.5, (baseBallDrain + bouncerExtra + overdriveExtra) * (1 + staminaTraitPct / 100)).toFixed(2)
  );

  return {
    speedKph,
    rpmSpin,
    swingDeg,
    spinDeg,
    reverseSwingActive,
    roughPatchHit: hitRoughPatch,
    footworkMatch,
    timingGrade: effectiveTiming,
    shotAnimStyle,
    isNoBall,
    isWide,
    ballContactMade,
    isThinEdge,
    isThickEdge,
    isLofted,
    exitSpeedMps,
    launchElevationDeg,
    hitsStumpsUnplayed,
    lbwCandidate,
    caughtBehindCandidate,
    stumpingCandidate,
    impactPoint,
    projectedStumpPoint,
    deliveryTrajectory,
    hitTrajectory,
    landingPoint,
    nextBallShine,
    nextConfidenceDelta,
    nextStaminaDrain,
  };
}
