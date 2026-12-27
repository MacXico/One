import { describe, expect, it } from 'vitest';
import {
  ALL_FIELD_PRESETS,
  CUSTOM_FIELD_SLOTS,
  FIELD_PRESETS,
  NAMED_FIELD_PRESETS,
  PITCH_CONFIGS,
  STADIUM_CATALOG,
  clampToBoundary,
  createRng,
  getBoundaryRadiusAtAngle,
  getPresetFieldCoords,
  getStadiumById,
  isBehindSquareLegCoord,
  isInsideBoundary,
  isInsideCloseCircle,
  isInsideInnerCircle,
  isLegSideCoord,
  mirrorFieldCoords,
  solveFieldIntercept,
  toBatterSideX,
  validateField,
} from '../src/index.js';

describe('Field presets, capsule geometry & mirroring', () => {
  it('exposes 11 named presets + 3 custom slots = 14 total FieldPresetId entries', () => {
    expect(NAMED_FIELD_PRESETS).toHaveLength(11);
    expect(CUSTOM_FIELD_SLOTS).toHaveLength(3);
    expect(ALL_FIELD_PRESETS).toHaveLength(14);
    for (const preset of NAMED_FIELD_PRESETS) {
      expect(FIELD_PRESETS[preset]).toHaveLength(9);
    }
  });

  it('validates all 11 named presets post-Powerplay across all 6 stadiums for both RHB and LHB', () => {
    for (const stadium of STADIUM_CATALOG) {
      for (const preset of NAMED_FIELD_PRESETS) {
        const rhbCoords = getPresetFieldCoords(preset, 'RHB');
        const lhbCoords = getPresetFieldCoords(preset, 'LHB');
        const rhbResult = validateField(rhbCoords, false, 'RHB', stadium);
        const lhbResult = validateField(lhbCoords, false, 'LHB', stadium);
        expect(rhbResult.valid, `${preset} RHB @ ${stadium.id}: ${rhbResult.violations.map((v) => v.message).join('; ')}`).toBe(true);
        expect(lhbResult.valid, `${preset} LHB @ ${stadium.id}: ${lhbResult.violations.map((v) => v.message).join('; ')}`).toBe(true);
      }
    }
  });

  it('validates POWERPLAY_ATTACK in Powerplay and rejects DEATH_BOUNDARY in Powerplay', () => {
    const stadium = getStadiumById('MUMBAI_BOWL');
    expect(validateField(getPresetFieldCoords('POWERPLAY_ATTACK', 'RHB'), true, 'RHB', stadium).valid).toBe(true);
    const deathInPp = validateField(getPresetFieldCoords('DEATH_BOUNDARY', 'RHB'), true, 'RHB', stadium);
    expect(deathInPp.valid).toBe(false);
    expect(deathInPp.violations.some((v) => v.code === 'POWERPLAY_OUTSIDE_LIMIT')).toBe(true);
    expect(deathInPp.outsideCircleCount).toBe(5);
  });

  it('mirrors field coordinates cleanly between RHB and LHB via toBatterSideX', () => {
    expect(toBatterSideX(10, 'RHB')).toBe(10);
    expect(toBatterSideX(10, 'LHB')).toBe(-10);
    expect(isLegSideCoord({ x: -10, y: 10 }, 'RHB')).toBe(true);
    expect(isLegSideCoord({ x: -10, y: 10 }, 'LHB')).toBe(false);
    expect(isLegSideCoord({ x: 10, y: 10 }, 'LHB')).toBe(true);
    expect(isBehindSquareLegCoord({ x: -10, y: -5 }, 'RHB')).toBe(true);
    expect(isBehindSquareLegCoord({ x: 10, y: -5 }, 'LHB')).toBe(true);
    expect(isBehindSquareLegCoord({ x: -10, y: 5 }, 'RHB')).toBe(false);

    const rhb = getPresetFieldCoords('TEST_THREE_SLIPS', 'RHB');
    const mirrored = mirrorFieldCoords(rhb);
    expect(mirrored[0]!.x).toBe(-rhb[0]!.x);
  });

  it('computes exact ICC 30-yard capsule geometry and 15-yard close circle', () => {
    expect(isInsideInnerCircle({ x: 27.0, y: 10.0 })).toBe(true);
    expect(isInsideInnerCircle({ x: 28.0, y: 10.0 })).toBe(false);
    expect(isInsideInnerCircle({ x: 0, y: 21.34 + 27.0 })).toBe(true);
    expect(isInsideInnerCircle({ x: 0, y: 21.34 + 28.0 })).toBe(false);
    expect(isInsideInnerCircle({ x: 0, y: -1.22 - 27.0 })).toBe(true);
    expect(isInsideInnerCircle({ x: 0, y: -1.22 - 28.0 })).toBe(false);

    expect(isInsideCloseCircle({ x: 10, y: -1.22 })).toBe(true);
    expect(isInsideCloseCircle({ x: 15, y: -1.22 })).toBe(false);
  });

  it('loads custom field slots and falls back to mirrored BALANCED when unset', () => {
    const custom = getPresetFieldCoords('SINGLE_SAVER_RING', 'RHB');
    expect(getPresetFieldCoords('CUSTOM_1', 'RHB', { CUSTOM_1: custom })).toEqual(custom);
    const fallbackLhb = getPresetFieldCoords('CUSTOM_2', 'LHB');
    expect(fallbackLhb[0]!.x).toBe(-FIELD_PRESETS.BALANCED[0]!.x);
  });
});

describe('ICC field legality validator violations', () => {
  const stadium = getStadiumById('MUMBAI_BOWL');

  it('rejects >2 outside 30-yd circle in Powerplay', () => {
    const illegal = getPresetFieldCoords('POWERPLAY_ATTACK', 'RHB');
    illegal[0] = { id: 'f1', label: 'Deep X', x: 40, y: 20 }; // now 3 outside
    const res = validateField(illegal, true, 'RHB', stadium);
    expect(res.valid).toBe(false);
    expect(res.violations.some((v) => v.code === 'POWERPLAY_OUTSIDE_LIMIT')).toBe(true);
  });

  it('rejects >5 outside 30-yd circle post-Powerplay', () => {
    const illegal = getPresetFieldCoords('DEATH_BOUNDARY', 'RHB');
    illegal[0] = { id: 'f1', label: 'Deep 6', x: 45, y: 12 };
    const res = validateField(illegal, false, 'RHB', stadium);
    expect(res.valid).toBe(false);
    expect(res.violations.some((v) => v.code === 'POST_PP_OUTSIDE_LIMIT')).toBe(true);
  });

  it('rejects >5 fielders on leg side for both RHB and LHB', () => {
    const illegalRhb = [
      { id: 'f1', label: '1', x: -10, y: 5 },
      { id: 'f2', label: '2', x: -12, y: 10 },
      { id: 'f3', label: '3', x: -15, y: 15 },
      { id: 'f4', label: '4', x: -18, y: 20 },
      { id: 'f5', label: '5', x: -14, y: 25 },
      { id: 'f6', label: '6', x: -20, y: 3 },
      { id: 'f7', label: '7', x: 15, y: 10 },
      { id: 'f8', label: '8', x: 18, y: 20 },
      { id: 'f9', label: '9', x: 12, y: 26 },
    ];
    expect(validateField(illegalRhb, false, 'RHB', stadium).violations.some((v) => v.code === 'LEG_SIDE_LIMIT')).toBe(true);
    const illegalLhb = mirrorFieldCoords(illegalRhb);
    expect(validateField(illegalLhb, false, 'LHB', stadium).violations.some((v) => v.code === 'LEG_SIDE_LIMIT')).toBe(true);
  });

  it('rejects >2 fielders behind square on the leg side for both RHB and LHB', () => {
    const illegalRhb = getPresetFieldCoords('BALANCED', 'RHB');
    illegalRhb[0] = { id: 'f1', label: 'Leg Slip 1', x: -4, y: -4 };
    illegalRhb[1] = { id: 'f2', label: 'Short Fine', x: -12, y: -8 };
    illegalRhb[2] = { id: 'f3', label: 'Deep Fine', x: -30, y: -15 };
    const resRhb = validateField(illegalRhb, false, 'RHB', stadium);
    expect(resRhb.violations.some((v) => v.code === 'BEHIND_SQUARE_LEG_LIMIT')).toBe(true);

    const resLhb = validateField(mirrorFieldCoords(illegalRhb), false, 'LHB', stadium);
    expect(resLhb.violations.some((v) => v.code === 'BEHIND_SQUARE_LEG_LIMIT')).toBe(true);
  });

  it('rejects wrong fielder counts and outside-boundary placement, and clamps to rope', () => {
    const shortList = getPresetFieldCoords('BALANCED', 'RHB').slice(0, 8);
    expect(validateField(shortList, false, 'RHB', stadium).violations.some((v) => v.code === 'WRONG_FIELDER_COUNT')).toBe(true);

    const outsideRope = getPresetFieldCoords('BALANCED', 'RHB');
    outsideRope[0] = { id: 'f1', label: 'Crowd', x: 90, y: 10 };
    expect(validateField(outsideRope, false, 'RHB', stadium).violations.some((v) => v.code === 'OUTSIDE_BOUNDARY')).toBe(true);

    const clamped = clampToBoundary(outsideRope[0], stadium, 1);
    expect(isInsideBoundary(clamped, stadium, 0)).toBe(true);
    expect(getBoundaryRadiusAtAngle(stadium, 0)).toBeCloseTo(stadium.straightBoundaryM, 1);
    expect(getBoundaryRadiusAtAngle(stadium, 90)).toBeCloseTo(stadium.squareBoundaryM, 1);
  });
});

describe('Fielding intercept & dive solver', () => {
  const stadium = getStadiumById('MUMBAI_BOWL');
  const pitch = PITCH_CONFIGS.BALANCED;

  it('awards SIX when lofted ball clears boundary rope on the full', () => {
    const res = solveFieldIntercept({
      hitTrajectory: [{ x: 0, y: 76, z: 3.5, t: 2.2 }],
      landingPoint: { x: 0, y: 80 },
      fielders: getPresetFieldCoords('BALANCED', 'RHB'),
      stadium,
      pitch,
      attemptedRuns: 2,
      triggerDive: false,
      isLofted: true,
      isThickEdge: false,
      isThinEdge: false,
      batterRunningSpeed: 70,
      fieldingRating: 70,
      catchRadiusBonusPct: 0,
      throwSpeedBonusPct: 0,
      isFreeHit: false,
      rng: createRng(1),
    });
    expect(res.isBoundarySix).toBe(true);
    expect(res.runsCompleted).toBe(6);
    expect(res.caught).toBe(false);
  });

  it('detects catch when fielder is directly under descending ball', () => {
    const fielders = getPresetFieldCoords('BALANCED', 'RHB');
    const cover = fielders[1]!;
    const res = solveFieldIntercept({
      hitTrajectory: [
        { x: cover.x * 0.5, y: cover.y * 0.5, z: 5.5, t: 0.7 },
        { x: cover.x, y: cover.y, z: 1.4, t: 1.6 },
      ],
      landingPoint: { x: cover.x, y: cover.y + 1 },
      fielders,
      stadium,
      pitch,
      attemptedRuns: 1,
      triggerDive: false,
      isLofted: true,
      isThickEdge: false,
      isThinEdge: false,
      batterRunningSpeed: 65,
      fieldingRating: 95,
      catchRadiusBonusPct: 18,
      throwSpeedBonusPct: 18,
      isFreeHit: false,
      rng: createRng(2),
    });
    expect(res.caught).toBe(true);
    expect(res.fielderId).toBe(cover.id);
  });

  it('awards FOUR when ground ball beats ring into open pocket', () => {
    const res = solveFieldIntercept({
      hitTrajectory: [{ x: 40, y: -25, z: 0, t: 1.2 }],
      landingPoint: { x: 60, y: -40 },
      fielders: getPresetFieldCoords('SINGLE_SAVER_RING', 'RHB'),
      stadium,
      pitch,
      attemptedRuns: 1,
      triggerDive: false,
      isLofted: false,
      isThickEdge: false,
      isThinEdge: false,
      batterRunningSpeed: 70,
      fieldingRating: 65,
      catchRadiusBonusPct: 0,
      throwSpeedBonusPct: 0,
      isFreeHit: false,
      rng: createRng(3),
    });
    expect(res.isBoundaryFour).toBe(true);
    expect(res.runsCompleted).toBe(4);
  });

  it('allows run-out on greedy 3 runs even during a Free Hit', () => {
    const res = solveFieldIntercept({
      hitTrajectory: [{ x: 11, y: 24, z: 0, t: 0.5 }],
      landingPoint: { x: 11.5, y: 25.5 },
      fielders: getPresetFieldCoords('POWERPLAY_ATTACK', 'RHB'),
      stadium,
      pitch,
      attemptedRuns: 3,
      triggerDive: false,
      isLofted: false,
      isThickEdge: false,
      isThinEdge: false,
      batterRunningSpeed: 55,
      fieldingRating: 90,
      catchRadiusBonusPct: 10,
      throwSpeedBonusPct: 18,
      isFreeHit: true,
      rng: createRng(4),
    });
    expect(res.runOut).toBe(true);
    expect(res.caught).toBe(false);
  });
});
