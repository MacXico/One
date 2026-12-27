import {
  BOWLER_STUMPS_Y,
  CLOSE_CATCH_RADIUS_M,
  INNER_CIRCLE_RADIUS_M,
  MAX_BEHIND_SQUARE_LEG_FIELDERS,
  MAX_LEG_SIDE_FIELDERS,
  OUTFIELD_FIELDERS_COUNT,
  PITCH_CENTER_Y,
  POST_PP_MAX_OUTSIDE_CIRCLE,
  POWERPLAY_MAX_OUTSIDE_CIRCLE,
  STRIKER_POPPING_CREASE_Y,
  STRIKER_STUMPS_Y,
} from './constants.js';
import type { SeededRng } from './rng.js';
import type {
  BattingHand,
  FieldPresetId,
  FieldValidationResult,
  FielderCoord,
  PitchConfig,
  StadiumDefinition,
  TimedVec3,
  Vec3,
} from './types.js';

export type NamedFieldPresetId = Exclude<FieldPresetId, 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3'>;
export type CustomFieldSlotId = 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3';

export const NAMED_FIELD_PRESETS: readonly NamedFieldPresetId[] = [
  'POWERPLAY_ATTACK',
  'BALANCED',
  'DEATH_BOUNDARY',
  'SPIN_TRAP',
  'OFF_SIDE_RING',
  'ALL_OUT_ATTACK',
  'TEST_THREE_SLIPS',
  'BODYLINE_LEG_TRAP',
  'YORKER_STRAIGHT_SCREEN',
  'LEFT_HANDER_SPIN_CAGE',
  'SINGLE_SAVER_RING',
] as const;

export const CUSTOM_FIELD_SLOTS: readonly CustomFieldSlotId[] = [
  'CUSTOM_1',
  'CUSTOM_2',
  'CUSTOM_3',
] as const;

export const ALL_FIELD_PRESETS: readonly FieldPresetId[] = [
  ...NAMED_FIELD_PRESETS,
  ...CUSTOM_FIELD_SLOTS,
] as const;

export const FIELD_PRESET_LABELS: Record<FieldPresetId, string> = {
  POWERPLAY_ATTACK: 'Powerplay Attack',
  BALANCED: 'Balanced',
  DEATH_BOUNDARY: 'Death Boundary',
  SPIN_TRAP: 'Spin Trap',
  OFF_SIDE_RING: 'Off-Side Ring',
  ALL_OUT_ATTACK: 'All-Out Attack',
  TEST_THREE_SLIPS: 'Test Three Slips',
  BODYLINE_LEG_TRAP: 'Bodyline Leg Trap',
  YORKER_STRAIGHT_SCREEN: 'Yorker Screen',
  LEFT_HANDER_SPIN_CAGE: 'LHB Spin Cage',
  SINGLE_SAVER_RING: 'Single Saver Ring',
  CUSTOM_1: 'Custom 1',
  CUSTOM_2: 'Custom 2',
  CUSTOM_3: 'Custom 3',
};

/**
 * Canonical helper (PRODUCTION_MATRIX R-05): maps world lateral X to batter-relative X.
 * batterX > 0 is ALWAYS outside off stump; batterX < 0 is ALWAYS outside leg stump.
 */
export function toBatterSideX(worldX: number, strikerHand: BattingHand): number {
  return strikerHand === 'LHB' ? -worldX : worldX;
}

/**
 * 11 named tactical presets authored for a Right-Handed Batter (RHB):
 * +x = off side, -x = leg side, +y = down pitch toward bowler, -y = behind batting crease.
 * All coordinates are strictly inside even the smallest stadium (HIMALAYAN_ARENA 61m/57m).
 */
export const FIELD_PRESETS: Record<NamedFieldPresetId, readonly FielderCoord[]> = {
  // Powerplay legal (2 outside, <=5 leg, <=2 behind square leg)
  POWERPLAY_ATTACK: [
    { id: 'f1', label: '1st Slip', x: 3.2, y: -5.5 },
    { id: 'f2', label: 'Point', x: 20.5, y: 2.0 },
    { id: 'f3', label: 'Cover', x: 20.0, y: 15.0 },
    { id: 'f4', label: 'Mid-Off', x: 11.5, y: 26.0 },
    { id: 'f5', label: 'Mid-On', x: -11.5, y: 26.0 },
    { id: 'f6', label: 'Mid-Wicket', x: -21.0, y: 14.0 },
    { id: 'f7', label: 'Short Fine', x: -16.0, y: -9.0 },
    { id: 'f8', label: 'Deep Square', x: -46.0, y: 3.0 },
    { id: 'f9', label: 'Third Man', x: 36.0, y: -22.0 },
  ],
  // General balanced post-PP spread (4 outside, 4 leg, 1 behind square leg)
  BALANCED: [
    { id: 'f1', label: 'Backward Pt', x: 22.0, y: -1.5 },
    { id: 'f2', label: 'Cover', x: 21.0, y: 14.0 },
    { id: 'f3', label: 'Mid-Off', x: 13.0, y: 26.0 },
    { id: 'f4', label: 'Mid-On', x: -13.0, y: 26.0 },
    { id: 'f5', label: 'Square Leg', x: -22.0, y: 2.5 },
    { id: 'f6', label: 'Long-Off', x: 19.0, y: 55.0 },
    { id: 'f7', label: 'Long-On', x: -19.0, y: 55.0 },
    { id: 'f8', label: 'Deep Cover', x: 47.0, y: 18.0 },
    { id: 'f9', label: 'Deep Fine', x: -34.0, y: -22.0 },
  ],
  // Death overs post-PP (5 outside — max allowed, 4 leg, 1 behind square leg)
  DEATH_BOUNDARY: [
    { id: 'f1', label: 'Point', x: 21.5, y: 1.5 },
    { id: 'f2', label: 'Extra Cover', x: 20.5, y: 17.5 },
    { id: 'f3', label: 'Mid-Off', x: 12.0, y: 25.0 },
    { id: 'f4', label: 'Mid-Wicket', x: -21.0, y: 13.0 },
    { id: 'f5', label: 'Long-Off', x: 22.0, y: 56.0 },
    { id: 'f6', label: 'Long-On', x: -22.0, y: 56.0 },
    { id: 'f7', label: 'Deep Mid-Wkt', x: -45.0, y: 28.0 },
    { id: 'f8', label: 'Deep Square', x: -47.0, y: -3.0 },
    { id: 'f9', label: 'Deep Point', x: 48.0, y: 2.0 },
  ],
  // Spin trap (2 outside — PP legal too! 5 leg, 2 behind square leg)
  SPIN_TRAP: [
    { id: 'f1', label: 'Slip', x: 2.8, y: -4.8 },
    { id: 'f2', label: 'Silly Point', x: 5.5, y: 2.2 },
    { id: 'f3', label: 'Short Leg', x: -5.2, y: 2.0 },
    { id: 'f4', label: 'Cover', x: 19.0, y: 14.5 },
    { id: 'f5', label: 'Mid-Off', x: 11.5, y: 25.5 },
    { id: 'f6', label: 'Leg Slip', x: -4.5, y: -4.5 },
    { id: 'f7', label: 'Short Fine', x: -16.0, y: -8.0 },
    { id: 'f8', label: 'Long-On', x: -17.0, y: 54.0 },
    { id: 'f9', label: 'Deep Mid-Wkt', x: -45.0, y: 24.0 },
  ],
  // Packed off-side ring (2 outside — PP legal! 3 leg, 1 behind square leg)
  OFF_SIDE_RING: [
    { id: 'f1', label: 'Point', x: 19.5, y: 1.5 },
    { id: 'f2', label: 'Cover Point', x: 21.5, y: 9.0 },
    { id: 'f3', label: 'Cover', x: 19.0, y: 17.5 },
    { id: 'f4', label: 'Extra Cover', x: 14.0, y: 24.0 },
    { id: 'f5', label: 'Mid-Off', x: 8.5, y: 27.0 },
    { id: 'f6', label: 'Mid-On', x: -12.0, y: 25.0 },
    { id: 'f7', label: 'Square Leg', x: -20.0, y: 4.5 },
    { id: 'f8', label: 'Deep Extra', x: 42.0, y: 34.0 },
    { id: 'f9', label: 'Deep Fine', x: -34.0, y: -20.0 },
  ],
  // All-out attacking cordon (0 outside — PP legal! 3 leg, 1 behind square leg)
  ALL_OUT_ATTACK: [
    { id: 'f1', label: '1st Slip', x: 2.8, y: -5.2 },
    { id: 'f2', label: '2nd Slip', x: 4.6, y: -4.5 },
    { id: 'f3', label: 'Gully', x: 8.5, y: -1.8 },
    { id: 'f4', label: 'Short Cover', x: 12.5, y: 9.5 },
    { id: 'f5', label: 'Mid-Off', x: 10.0, y: 22.0 },
    { id: 'f6', label: 'Mid-On', x: -10.5, y: 22.0 },
    { id: 'f7', label: 'Mid-Wicket', x: -14.5, y: 11.0 },
    { id: 'f8', label: 'Short Leg', x: -4.8, y: 1.8 },
    { id: 'f9', label: 'Leg Gully', x: -7.5, y: -3.2 },
  ],
  // Test three slips (1 outside — PP legal! 3 leg, 1 behind square leg)
  TEST_THREE_SLIPS: [
    { id: 'f1', label: '1st Slip', x: 2.6, y: -5.5 },
    { id: 'f2', label: '2nd Slip', x: 4.3, y: -4.8 },
    { id: 'f3', label: '3rd Slip', x: 6.0, y: -3.9 },
    { id: 'f4', label: 'Gully', x: 9.5, y: -1.4 },
    { id: 'f5', label: 'Cover Point', x: 21.0, y: 10.0 },
    { id: 'f6', label: 'Mid-Off', x: 11.0, y: 25.0 },
    { id: 'f7', label: 'Mid-On', x: -11.5, y: 25.0 },
    { id: 'f8', label: 'Square Leg', x: -18.5, y: 3.5 },
    { id: 'f9', label: 'Deep Fine', x: -34.0, y: -21.0 },
  ],
  // Bodyline leg trap (2 outside — PP legal! Exact max 5 leg, exact max 2 behind square leg)
  BODYLINE_LEG_TRAP: [
    { id: 'f1', label: 'Backward Pt', x: 20.0, y: -1.0 },
    { id: 'f2', label: 'Cover', x: 20.0, y: 14.0 },
    { id: 'f3', label: 'Mid-Off', x: 11.5, y: 26.0 },
    { id: 'f4', label: 'Mid-On', x: -11.5, y: 26.0 },
    { id: 'f5', label: 'Short Mid-Wkt', x: -13.0, y: 12.0 },
    { id: 'f6', label: 'Short Leg', x: -5.5, y: 2.5 },
    { id: 'f7', label: 'Leg Slip', x: -4.2, y: -4.8 },
    { id: 'f8', label: 'Deep Hook', x: -38.0, y: -18.0 },
    { id: 'f9', label: 'Deep Point', x: 47.0, y: 4.0 },
  ],
  // Yorker straight screen (4 outside — post-PP; 4 leg, 1 behind square leg)
  YORKER_STRAIGHT_SCREEN: [
    { id: 'f1', label: 'Point', x: 20.0, y: 1.5 },
    { id: 'f2', label: 'Cover', x: 19.5, y: 15.0 },
    { id: 'f3', label: 'Mid-Wicket', x: -19.5, y: 15.0 },
    { id: 'f4', label: 'Square Leg', x: -21.0, y: 2.0 },
    { id: 'f5', label: 'Long-Off', x: 12.0, y: 58.0 },
    { id: 'f6', label: 'Straight Hit', x: 0.5, y: 59.0 },
    { id: 'f7', label: 'Long-On', x: -12.0, y: 58.0 },
    { id: 'f8', label: 'Third Man', x: 35.0, y: -22.0 },
    { id: 'f9', label: 'Short Fine', x: -15.5, y: -9.5 },
  ],
  // Spin cage tuned against left-handers (authored in RHB basis, mirrored when LHB faces)
  // 2 outside — PP legal! 5 leg, 2 behind square leg
  LEFT_HANDER_SPIN_CAGE: [
    { id: 'f1', label: 'Slip', x: 3.0, y: -4.6 },
    { id: 'f2', label: 'Short Cover', x: 13.0, y: 11.5 },
    { id: 'f3', label: 'Point', x: 19.5, y: 2.5 },
    { id: 'f4', label: 'Mid-Off', x: 10.5, y: 24.5 },
    { id: 'f5', label: 'Mid-On', x: -12.0, y: 24.5 },
    { id: 'f6', label: 'Short Leg', x: -5.0, y: 1.8 },
    { id: 'f7', label: 'Backward Sq', x: -18.0, y: -7.5 },
    { id: 'f8', label: 'Deep Fine', x: -34.0, y: -19.0 },
    { id: 'f9', label: 'Deep Mid-Wkt', x: -45.0, y: 22.0 },
  ],
  // Tight single-saver ring (0 outside — PP legal! 4 leg, 1 behind square leg)
  SINGLE_SAVER_RING: [
    { id: 'f1', label: 'Point', x: 18.0, y: 1.5 },
    { id: 'f2', label: 'Cover Point', x: 19.5, y: 10.5 },
    { id: 'f3', label: 'Cover', x: 18.0, y: 18.5 },
    { id: 'f4', label: 'Mid-Off', x: 10.0, y: 23.0 },
    { id: 'f5', label: 'Mid-On', x: -10.0, y: 23.0 },
    { id: 'f6', label: 'Mid-Wicket', x: -18.5, y: 14.5 },
    { id: 'f7', label: 'Square Leg', x: -18.0, y: 2.5 },
    { id: 'f8', label: 'Short Fine', x: -15.5, y: -8.5 },
    { id: 'f9', label: 'Short Third', x: 15.5, y: -8.5 },
  ],
};

/**
 * Exact ICC 30-yard stadium-shaped capsule:
 * semicircles centered at (0, -1.22) and (0, 21.34) joined by x = ±27.432.
 */
export function isInsideInnerCircle(coord: { x: number; y: number }): boolean {
  const clampedY = Math.max(STRIKER_STUMPS_Y, Math.min(BOWLER_STUMPS_Y, coord.y));
  const dx = coord.x;
  const dy = coord.y - clampedY;
  return dx * dx + dy * dy <= INNER_CIRCLE_RADIUS_M * INNER_CIRCLE_RADIUS_M + 1e-6;
}

export function isInsideCloseCircle(coord: { x: number; y: number }): boolean {
  const dx = coord.x;
  const dy = coord.y - STRIKER_STUMPS_Y;
  return dx * dx + dy * dy <= CLOSE_CATCH_RADIUS_M * CLOSE_CATCH_RADIUS_M + 1e-6;
}

export function isLegSideCoord(
  coord: { x: number; y: number },
  strikerHand: BattingHand
): boolean {
  return toBatterSideX(coord.x, strikerHand) < -1e-6;
}

export function isBehindSquareLegCoord(
  coord: { x: number; y: number },
  strikerHand: BattingHand
): boolean {
  return isLegSideCoord(coord, strikerHand) && coord.y < STRIKER_POPPING_CREASE_Y - 1e-6;
}

/**
 * Returns the distance from pitch center (0, 10.06) to the elliptical boundary rope
 * along world azimuth angleDeg (0° = +y straight, 90° = +x off).
 */
export function getBoundaryRadiusAtAngle(
  stadium: StadiumDefinition,
  angleDeg: number
): number {
  const rad = (angleDeg * Math.PI) / 180;
  const sx = Math.sin(rad);
  const sy = Math.cos(rad);
  const a = stadium.squareBoundaryM;
  const b = stadium.straightBoundaryM;
  const denom = Math.sqrt((sx * sx) / (a * a) + (sy * sy) / (b * b));
  return denom > 0 ? 1 / denom : Math.min(a, b);
}

export function isInsideBoundary(
  coord: { x: number; y: number },
  stadium: StadiumDefinition,
  bufferM = 0
): boolean {
  const a = Math.max(1, stadium.squareBoundaryM - bufferM);
  const b = Math.max(1, stadium.straightBoundaryM - bufferM);
  const nx = coord.x / a;
  const ny = (coord.y - PITCH_CENTER_Y) / b;
  return nx * nx + ny * ny <= 1 + 1e-6;
}

export function clampToBoundary(
  coord: FielderCoord,
  stadium: StadiumDefinition,
  bufferM = 0.8
): FielderCoord {
  const a = Math.max(1, stadium.squareBoundaryM - bufferM);
  const b = Math.max(1, stadium.straightBoundaryM - bufferM);
  const dy = coord.y - PITCH_CENTER_Y;
  const norm = Math.sqrt((coord.x / a) ** 2 + (dy / b) ** 2);
  if (norm <= 1) {
    return { ...coord };
  }
  const scale = 1 / norm;
  return {
    ...coord,
    x: Number((coord.x * scale).toFixed(2)),
    y: Number((PITCH_CENTER_Y + dy * scale).toFixed(2)),
  };
}

export function mirrorFieldCoords(coords: readonly FielderCoord[]): FielderCoord[] {
  return coords.map((f) => ({
    id: f.id,
    label: f.label,
    x: f.x === 0 ? 0 : -f.x,
    y: f.y,
  }));
}

export function getPresetFieldCoords(
  presetId: FieldPresetId,
  strikerHand: BattingHand,
  customFields?: Partial<Record<CustomFieldSlotId, readonly FielderCoord[]>>
): FielderCoord[] {
  if (presetId === 'CUSTOM_1' || presetId === 'CUSTOM_2' || presetId === 'CUSTOM_3') {
    const saved = customFields?.[presetId];
    if (saved && saved.length === OUTFIELD_FIELDERS_COUNT) {
      return saved.map((f) => ({ ...f }));
    }
    const fallback = FIELD_PRESETS.BALANCED;
    return strikerHand === 'LHB'
      ? mirrorFieldCoords(fallback)
      : fallback.map((f) => ({ ...f }));
  }

  const preset = FIELD_PRESETS[presetId];
  return strikerHand === 'LHB'
    ? mirrorFieldCoords(preset)
    : preset.map((f) => ({ ...f }));
}

/**
 * Live ICC legality validator checking:
 * - exactly 9 outfielders
 * - boundary rope containment (when stadium supplied)
 * - Powerplay max 2 outside 30-yd circle / Post-PP max 5 outside
 * - max 5 fielders on leg side (mirrored for LHB)
 * - max 2 fielders behind square on leg side (mirrored for LHB)
 */
export function validateField(
  coords: readonly FielderCoord[],
  isPowerplay: boolean,
  strikerHand: BattingHand,
  stadium?: StadiumDefinition
): FieldValidationResult {
  const violations: FieldValidationResult['violations'] = [];
  const maxOutsideCircleAllowed = isPowerplay
    ? POWERPLAY_MAX_OUTSIDE_CIRCLE
    : POST_PP_MAX_OUTSIDE_CIRCLE;

  if (coords.length !== OUTFIELD_FIELDERS_COUNT) {
    violations.push({
      code: 'WRONG_FIELDER_COUNT',
      message: `Field must contain exactly ${OUTFIELD_FIELDERS_COUNT} outfielders (got ${coords.length}).`,
      offendingFielderIds: coords.map((f) => f.id),
    });
  }

  if (stadium) {
    const outsideBoundary = coords.filter((f) => !isInsideBoundary(f, stadium, 0));
    if (outsideBoundary.length > 0) {
      violations.push({
        code: 'OUTSIDE_BOUNDARY',
        message: `${outsideBoundary.length} fielder(s) placed outside the boundary rope.`,
        offendingFielderIds: outsideBoundary.map((f) => f.id),
      });
    }
  }

  const outsideCircleFielders = coords.filter((f) => !isInsideInnerCircle(f));
  const outsideCircleCount = outsideCircleFielders.length;
  if (outsideCircleCount > maxOutsideCircleAllowed) {
    violations.push({
      code: isPowerplay ? 'POWERPLAY_OUTSIDE_LIMIT' : 'POST_PP_OUTSIDE_LIMIT',
      message: isPowerplay
        ? `Powerplay allows max ${POWERPLAY_MAX_OUTSIDE_CIRCLE} outside 30-yd circle (got ${outsideCircleCount}).`
        : `Max ${POST_PP_MAX_OUTSIDE_CIRCLE} fielders allowed outside 30-yd circle (got ${outsideCircleCount}).`,
      offendingFielderIds: outsideCircleFielders.map((f) => f.id),
    });
  }

  const legSideFielders = coords.filter((f) => isLegSideCoord(f, strikerHand));
  const legSideCount = legSideFielders.length;
  if (legSideCount > MAX_LEG_SIDE_FIELDERS) {
    violations.push({
      code: 'LEG_SIDE_LIMIT',
      message: `ICC Law allows max ${MAX_LEG_SIDE_FIELDERS} fielders on the leg side (got ${legSideCount}).`,
      offendingFielderIds: legSideFielders.map((f) => f.id),
    });
  }

  const behindSqLegFielders = coords.filter((f) => isBehindSquareLegCoord(f, strikerHand));
  const behindSquareLegCount = behindSqLegFielders.length;
  if (behindSquareLegCount > MAX_BEHIND_SQUARE_LEG_FIELDERS) {
    violations.push({
      code: 'BEHIND_SQUARE_LEG_LIMIT',
      message: `ICC Law allows max ${MAX_BEHIND_SQUARE_LEG_FIELDERS} behind square on the leg side (got ${behindSquareLegCount}).`,
      offendingFielderIds: behindSqLegFielders.map((f) => f.id),
    });
  }

  return {
    valid: violations.length === 0,
    violations,
    outsideCircleCount,
    legSideCount,
    behindSquareLegCount,
    maxOutsideCircleAllowed,
  };
}

export interface FieldingInterceptResult {
  caught: boolean;
  fielderId?: string;
  interceptPoint: Vec3;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  runsCompleted: number;
  runOut: boolean;
  diveSavedRuns: boolean;
}

export function solveFieldIntercept(params: {
  hitTrajectory: readonly TimedVec3[];
  landingPoint: { x: number; y: number };
  fielders: readonly FielderCoord[];
  stadium: StadiumDefinition;
  pitch: PitchConfig;
  attemptedRuns: number;
  triggerDive: boolean;
  isLofted: boolean;
  isThickEdge: boolean;
  isThinEdge: boolean;
  batterRunningSpeed: number;
  fieldingRating: number;
  catchRadiusBonusPct: number;
  throwSpeedBonusPct: number;
  isFreeHit: boolean;
  rng: SeededRng;
}): FieldingInterceptResult {
  const {
    hitTrajectory,
    landingPoint,
    fielders,
    stadium,
    pitch,
    attemptedRuns,
    triggerDive,
    isLofted,
    isThickEdge,
    isThinEdge,
    batterRunningSpeed,
    fieldingRating,
    catchRadiusBonusPct,
    throwSpeedBonusPct,
    isFreeHit,
    rng,
  } = params;

  const angleFromCenterDeg =
    ((Math.atan2(landingPoint.x, landingPoint.y - PITCH_CENTER_Y) * 180) / Math.PI + 360) % 360;
  const distFromCenter = Math.hypot(landingPoint.x, landingPoint.y - PITCH_CENTER_Y);
  const boundaryRadius = getBoundaryRadiusAtAngle(stadium, angleFromCenterDeg);
  const landingOutsideBoundary = distFromCenter >= boundaryRadius;

  const skillFactor = Math.max(0.6, Math.min(1.4, fieldingRating / 75));
  const fielderRunSpeed = 6.2 * skillFactor; // m/s
  const catchReachM = (2.1 + (fieldingRating - 50) * 0.025) * (1 + catchRadiusBonusPct / 100);
  const throwSpeedMps = (26 + (fieldingRating - 50) * 0.14) * (1 + throwSpeedBonusPct / 100);

  // 1. Check airborne catch chance before ball touches ground / crosses rope
  if (isLofted || isThickEdge) {
    let bestFielder: FielderCoord | undefined;
    let bestMargin = Infinity;
    let bestPoint: Vec3 = { x: landingPoint.x, y: landingPoint.y, z: 0 };

    for (const pt of hitTrajectory) {
      if (pt.t <= 0.15) continue;
      if (pt.z < 0.05 || pt.z > 2.35) continue;
      // Don't allow catching cleanly past the rope
      if (!isInsideBoundary(pt, stadium, 0.2)) continue;

      for (const fielder of fielders) {
        const dist = Math.hypot(pt.x - fielder.x, pt.y - fielder.y);
        const reachAtTime = fielderRunSpeed * pt.t + catchReachM;
        const margin = dist - reachAtTime;
        if (margin < bestMargin) {
          bestMargin = margin;
          bestFielder = fielder;
          bestPoint = { x: pt.x, y: pt.y, z: pt.z };
        }
      }
    }

    if (bestFielder && bestMargin <= 0) {
      // Slightly lower drop risk on very tight dives
      const divingCatch = bestMargin > -1.4;
      const catchProb = divingCatch
        ? Math.min(0.92, 0.68 + (fieldingRating - 50) * 0.005)
        : Math.min(0.97, 0.88 + (fieldingRating - 50) * 0.002);
      if (rng.chance(catchProb)) {
        return {
          caught: true,
          fielderId: bestFielder.id,
          interceptPoint: bestPoint,
          isBoundaryFour: false,
          isBoundarySix: false,
          runsCompleted: 0,
          runOut: false,
          diveSavedRuns: false,
        };
      }
    }
  }

  // 2. Check Six (carried over the boundary rope on the full)
  if ((isLofted || isThickEdge) && landingOutsideBoundary) {
    // Check if ball cleared rope at height
    const lastAirborne = hitTrajectory[hitTrajectory.length - 1];
    if (!lastAirborne || lastAirborne.z >= 0 || distFromCenter >= boundaryRadius + 0.5) {
      return {
        caught: false,
        interceptPoint: { x: landingPoint.x, y: landingPoint.y, z: 0 },
        isBoundaryFour: false,
        isBoundarySix: true,
        runsCompleted: 6,
        runOut: false,
        diveSavedRuns: false,
      };
    }
  }

  // 3. Find nearest fielder intercepting ground ball / rolling ball toward rope
  const effectiveRollDistance = distFromCenter * (isLofted ? 1.18 : 1.0) * pitch.outfieldSpeedFactor;
  const maxReachPointDist = Math.min(boundaryRadius + 3, effectiveRollDistance);
  const scaleToRoll = distFromCenter > 0.1 ? maxReachPointDist / distFromCenter : 1;
  const projectedRollX = landingPoint.x * scaleToRoll;
  const projectedRollY = PITCH_CENTER_Y + (landingPoint.y - PITCH_CENTER_Y) * scaleToRoll;

  let closestFielder = fielders[0] ?? { id: 'f1', label: 'Fielder', x: 18, y: 12 };
  let closestDist = Infinity;
  for (const f of fielders) {
    const d = Math.hypot(landingPoint.x - f.x, landingPoint.y - f.y);
    if (d < closestDist) {
      closestDist = d;
      closestFielder = f;
    }
  }

  // Evaluate whether the ball gets past the infield/outfield ring to the rope
  const distAlongRay = (f: FielderCoord): { along: number; perp: number } => {
    const vx = landingPoint.x;
    const vy = landingPoint.y - STRIKER_POPPING_CREASE_Y;
    const len = Math.hypot(vx, vy) || 1;
    const ux = vx / len;
    const uy = vy / len;
    const fx = f.x;
    const fy = f.y - STRIKER_POPPING_CREASE_Y;
    return {
      along: fx * ux + fy * uy,
      perp: Math.abs(fx * -uy + fy * ux),
    };
  };

  let blockedByFielder: FielderCoord | undefined;
  let blockPerp = Infinity;
  let diveSaved = false;
  for (const f of fielders) {
    const proj = distAlongRay(f);
    if (proj.along <= 0 || proj.along > maxReachPointDist + 4) continue;
    const lateralThreshold = (isLofted ? 4.2 : 3.2) * (1 + catchRadiusBonusPct / 150) * skillFactor;
    if (proj.perp < lateralThreshold && proj.perp < blockPerp) {
      blockPerp = proj.perp;
      blockedByFielder = f;
      diveSaved = proj.perp > lateralThreshold * 0.68;
    }
  }

  const hitsRope = effectiveRollDistance >= boundaryRadius;
  if (!blockedByFielder && hitsRope && !isThinEdge) {
    const ropeScale = boundaryRadius / (distFromCenter || 1);
    return {
      caught: false,
      fielderId: closestFielder.id,
      interceptPoint: {
        x: landingPoint.x * ropeScale,
        y: PITCH_CENTER_Y + (landingPoint.y - PITCH_CENTER_Y) * ropeScale,
        z: 0,
      },
      isBoundaryFour: true,
      isBoundarySix: false,
      runsCompleted: 4,
      runOut: false,
      diveSavedRuns: false,
    };
  }

  if (landingOutsideBoundary && !isLofted) {
    return {
      caught: false,
      fielderId: closestFielder.id,
      interceptPoint: { x: landingPoint.x, y: landingPoint.y, z: 0 },
      isBoundaryFour: true,
      isBoundarySix: false,
      runsCompleted: 4,
      runOut: false,
      diveSavedRuns: false,
    };
  }

  // 4. Running between wickets & run-out calculation
  const interceptor = blockedByFielder ?? closestFielder;
  const interceptX = blockedByFielder ? (projectedRollX + interceptor.x) * 0.5 : projectedRollX;
  const interceptY = blockedByFielder ? (projectedRollY + interceptor.y) * 0.5 : projectedRollY;
  const distToBall = Math.hypot(interceptX - interceptor.x, interceptY - interceptor.y);
  const distToStumps = Math.hypot(interceptX, interceptY - STRIKER_STUMPS_Y);

  const retrievalTime = distToBall / fielderRunSpeed + 0.45;
  const throwTime = distToStumps / throwSpeedMps + 0.25;
  const ballReturnTime = retrievalTime + throwTime;

  const targetRuns = Math.max(0, Math.min(3, Math.round(attemptedRuns)));
  if (targetRuns === 0) {
    // Allow natural boundary rollover if untouched ball reached far out
    if (!blockedByFielder && effectiveRollDistance >= boundaryRadius * 0.96) {
      return {
        caught: false,
        fielderId: interceptor.id,
        interceptPoint: { x: interceptX, y: interceptY, z: 0 },
        isBoundaryFour: true,
        isBoundarySix: false,
        runsCompleted: 4,
        runOut: false,
        diveSavedRuns: false,
      };
    }
    return {
      caught: false,
      fielderId: interceptor.id,
      interceptPoint: { x: interceptX, y: interceptY, z: 0 },
      isBoundaryFour: false,
      isBoundarySix: false,
      runsCompleted: 0,
      runOut: false,
      diveSavedRuns: diveSaved,
    };
  }

  const runSpeedMps = 5.4 + (batterRunningSpeed - 50) * 0.032; // ~5.4..7.0 m/s
  const singleTime = 17.68 / runSpeedMps; // popping crease to crease distance
  const diveBonusSec = triggerDive ? 0.32 : 0;
  const totalRunTime = singleTime * targetRuns + Math.max(0, targetRuns - 1) * 0.42 - diveBonusSec;

  // Close margin check — even on Free Hit, RUN_OUT is valid!
  const runOutMargin = totalRunTime - ballReturnTime;
  if (runOutMargin > (isFreeHit ? 0.22 : 0.14)) {
    return {
      caught: false,
      fielderId: interceptor.id,
      interceptPoint: { x: interceptX, y: interceptY, z: 0 },
      isBoundaryFour: false,
      isBoundarySix: false,
      runsCompleted: Math.max(0, targetRuns - 1),
      runOut: true,
      diveSavedRuns: diveSaved,
    };
  }

  // Safe! If dive prevented a tight run-out, mark diveSavedRuns
  const diveHelped = triggerDive && runOutMargin + diveBonusSec > 0.14;
  return {
    caught: false,
    fielderId: interceptor.id,
    interceptPoint: { x: interceptX, y: interceptY, z: 0 },
    isBoundaryFour: false,
    isBoundarySix: false,
    runsCompleted: targetRuns,
    runOut: false,
    diveSavedRuns: diveSaved || diveHelped,
  };
}
