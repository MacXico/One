import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROUGH_PATCHES,
  PITCH_CONFIGS,
  computeDeliverySpeedAndRpm,
  computeFootworkMatch,
  computeRoughPatchWear,
  computeShotAnimStyle,
  computeStaminaFactor,
  computeTimingGrade,
  createRng,
  getEffectiveBatBonus,
  getPlayerById,
  getStadiumById,
  isReverseSwingAvailable,
  isSpecialShotUnlocked,
  simulateBallPhysics,
  buildMatchPlayerSnapshot,
} from '../src/index.js';
import type { BowlInput, BatInput, MatchPlayerSnapshot } from '../src/index.js';

function snap(cardId: string, level = 5, order = 1): MatchPlayerSnapshot {
  const card = getPlayerById(cardId)!;
  return buildMatchPlayerSnapshot(
    card,
    level,
    { battingOrder: order, playerId: card.id, isCaptain: false, isWicketKeeper: card.role === 'KEEPER' },
    false
  );
}

const baseBowl: BowlInput = {
  deliveryType: 'FAST_STRAIGHT',
  pitchX: 0.05,
  pitchY: 3.2,
  seamOrRevDial: 0.7,
  paceEffort: 0.86,
  releaseTiming: 0,
  aftertouchX: 0,
  fieldPreset: 'POWERPLAY_ATTACK',
};

const baseBat: BatInput = {
  shotAngleDeg: 45,
  footwork: 'FRONT_FOOT',
  shotPace: 'TIMED_GROUND',
  timingDeltaMs: 0,
  attemptedRuns: 2,
  triggerDive: false,
};

describe('Footwork synergy, confidence special unlock & animations', () => {
  it('computes footwork synergy and mismatch accurately across pitchY bands', () => {
    expect(computeFootworkMatch(2.5, 'FRONT_FOOT', false)).toBe('SYNERGY');
    expect(computeFootworkMatch(4.2, 'FRONT_FOOT', false)).toBe('SYNERGY');
    expect(computeFootworkMatch(4.2, 'BACK_FOOT', false)).toBe('MISMATCH');

    expect(computeFootworkMatch(7.2, 'BACK_FOOT', false)).toBe('SYNERGY');
    expect(computeFootworkMatch(9.0, 'FRONT_FOOT', false)).toBe('MISMATCH');
    expect(computeFootworkMatch(9.0, 'STEP_OUT', false)).toBe('MISMATCH');

    expect(computeFootworkMatch(5.6, 'STEP_OUT', true)).toBe('SYNERGY');
    expect(computeFootworkMatch(5.6, 'STEP_OUT', false)).toBe('NEUTRAL');
    expect(computeFootworkMatch(5.6, 'FRONT_FOOT', true)).toBe('NEUTRAL');
  });

  it('unlocks Unorthodox Specials at Confidence >= 65 OR via trait_showstopper (R-03)', () => {
    expect(isSpecialShotUnlocked(64, [])).toBe(false);
    expect(isSpecialShotUnlocked(65, [])).toBe(true);
    expect(isSpecialShotUnlocked(10, ['trait_showstopper'])).toBe(true);
    expect(isSpecialShotUnlocked(35, ['trait_power_hitter'])).toBe(false);
  });

  it('selects all 4 Unorthodox Specials and respects RHB/LHB angle mirroring across all 13 ShotAnimStyle values', () => {
    expect(computeShotAnimStyle(0, 'RHB', 'FRONT_FOOT', 'UNORTHODOX_SPECIAL', 'PERFECT', 1.2, false, 'NONE')).toBe('HELICOPTER_SHOT');
    expect(computeShotAnimStyle(90, 'RHB', 'BACK_FOOT', 'UNORTHODOX_SPECIAL', 'PERFECT', 8.5, false, 'NONE')).toBe('UPPER_CUT');
    expect(computeShotAnimStyle(270, 'RHB', 'FRONT_FOOT', 'UNORTHODOX_SPECIAL', 'PERFECT', 4.8, true, 'NONE')).toBe('REVERSE_SWEEP');
    expect(computeShotAnimStyle(180, 'RHB', 'FRONT_FOOT', 'UNORTHODOX_SPECIAL', 'PERFECT', 4.5, false, 'NONE')).toBe('DILSCOOP_RAMP');

    expect(computeShotAnimStyle(0, 'RHB', 'FRONT_FOOT', 'DEFEND', 'GOOD', 4.5, false, 'NONE')).toBe('FORWARD_DEFENSE');
    expect(computeShotAnimStyle(50, 'RHB', 'FRONT_FOOT', 'TIMED_GROUND', 'PERFECT', 4.0, false, 'NONE')).toBe('COVER_DRIVE');
    // LHB mirror of 50° is 310° -> COVER_DRIVE!
    expect(computeShotAnimStyle(310, 'LHB', 'FRONT_FOOT', 'TIMED_GROUND', 'PERFECT', 4.0, false, 'NONE')).toBe('COVER_DRIVE');
    expect(computeShotAnimStyle(0, 'RHB', 'FRONT_FOOT', 'TIMED_GROUND', 'PERFECT', 4.0, false, 'NONE')).toBe('STRAIGHT_DRIVE');
    expect(computeShotAnimStyle(110, 'RHB', 'BACK_FOOT', 'TIMED_GROUND', 'PERFECT', 7.8, false, 'NONE')).toBe('BACKFOOT_CUT');
    expect(computeShotAnimStyle(265, 'RHB', 'BACK_FOOT', 'POWER_LOFT', 'GOOD', 8.0, false, 'NONE')).toBe('PULL_HOOK');
    expect(computeShotAnimStyle(265, 'RHB', 'FRONT_FOOT', 'POWER_LOFT', 'GOOD', 4.8, true, 'NONE')).toBe('SWEEP_SLOG');
    expect(computeShotAnimStyle(15, 'RHB', 'FRONT_FOOT', 'POWER_LOFT', 'PERFECT', 3.5, false, 'NONE')).toBe('LOFT_SIX');
    expect(computeShotAnimStyle(0, 'RHB', 'FRONT_FOOT', 'TIMED_GROUND', 'MISSED', 4.0, false, 'NONE')).toBe('PLAY_AND_MISS');
    expect(computeShotAnimStyle(0, 'RHB', 'FRONT_FOOT', 'TIMED_GROUND', 'LATE', 4.0, false, 'THICK')).toBe('THICK_EDGE');
  });

  it('gives higher exit velocity on SYNERGY footwork than MISMATCH footwork', () => {
    const common = {
      bowl: { ...baseBowl, pitchY: 2.5 },
      batter: snap('e_opener_1', 6),
      bowler: snap('c_pace_1', 4),
      batBonus: getEffectiveBatBonus('PRO_GRADE_1', 5),
      stadium: getStadiumById('MUMBAI_BOWL'),
      pitch: PITCH_CONFIGS.BALANCED,
      ballShine: 80,
      dewActive: false,
      bowlerStamina: 95,
      batterConfidence: 50,
      roughPatches: DEFAULT_ROUGH_PATCHES,
      isFreeHit: false,
      overNumber: 2,
      ballId: 'b1',
      seed: 100,
    };

    const syn = simulateBallPhysics({ ...common, bat: { ...baseBat, footwork: 'FRONT_FOOT' } }, createRng(77));
    const mis = simulateBallPhysics({ ...common, bat: { ...baseBat, footwork: 'BACK_FOOT' } }, createRng(77));
    expect(syn.footworkMatch).toBe('SYNERGY');
    expect(mis.footworkMatch).toBe('MISMATCH');
    expect(syn.exitSpeedMps).toBeGreaterThan(mis.exitSpeedMps);
  });

  it('widens PERFECT timing window at confidence >= 75', () => {
    expect(computeTimingGrade(16, 40, true)).toBe('PERFECT'); // 40 * 0.42 = 16.8
    expect(computeTimingGrade(18, 40, true)).toBe('LATE');
    expect(computeTimingGrade(18, 46, true)).toBe('PERFECT'); // +15% boost = 46 -> 19.32

    const batter = snap('c_anchor_1', 1);
    const bowler = snap('c_pace_1', 1);
    // Find delta where confidence 50 gives LATE/EARLY and confidence 80 gives PERFECT
    const lowConf = simulateBallPhysics(
      {
        bowl: { ...baseBowl, pitchY: 3.5 },
        bat: { ...baseBat, timingDeltaMs: 33 },
        batter,
        bowler,
        batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
        stadium: getStadiumById('MUMBAI_BOWL'),
        pitch: PITCH_CONFIGS.BALANCED,
        ballShine: 90,
        dewActive: false,
        bowlerStamina: 100,
        batterConfidence: 40,
        roughPatches: DEFAULT_ROUGH_PATCHES,
        isFreeHit: false,
        overNumber: 0,
        ballId: 'c1',
        seed: 12,
      },
      createRng(12)
    );
    const highConf = simulateBallPhysics(
      {
        bowl: { ...baseBowl, pitchY: 3.5 },
        bat: { ...baseBat, timingDeltaMs: 33 },
        batter,
        bowler,
        batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
        stadium: getStadiumById('MUMBAI_BOWL'),
        pitch: PITCH_CONFIGS.BALANCED,
        ballShine: 90,
        dewActive: false,
        bowlerStamina: 100,
        batterConfidence: 82,
        roughPatches: DEFAULT_ROUGH_PATCHES,
        isFreeHit: false,
        overNumber: 0,
        ballId: 'c2',
        seed: 12,
      },
      createRng(12)
    );
    expect(lowConf.timingGrade).not.toBe('PERFECT');
    expect(highConf.timingGrade).toBe('PERFECT');
  });
});

describe('Ball aging, reverse swing, rough patches, dew & stamina fatigue', () => {
  it('unlocks Reverse Swing strictly below 35% shine, >=140 kph, and over >= 13', () => {
    expect(isReverseSwingAvailable(34, 142, 13)).toBe(true);
    expect(isReverseSwingAvailable(35, 145, 14)).toBe(false);
    expect(isReverseSwingAvailable(20, 139, 15)).toBe(false);
    expect(isReverseSwingAvailable(20, 145, 10)).toBe(false);
  });

  it('bends REVERSE_SWING opposite to conventional OUTSWINGER once unlocked', () => {
    const bowler = snap('l_pace_1', 8); // has trait_reverse_wizard
    const batter = snap('c_opener_1', 3); // RHB
    const stadium = getStadiumById('MUMBAI_BOWL');

    const conv = simulateBallPhysics(
      {
        bowl: { ...baseBowl, deliveryType: 'OUTSWINGER', seamOrRevDial: 0.9 },
        bat: baseBat,
        batter,
        bowler,
        batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
        stadium,
        pitch: PITCH_CONFIGS.GREEN_SEAMER,
        ballShine: 95,
        dewActive: false,
        bowlerStamina: 100,
        batterConfidence: 35,
        roughPatches: DEFAULT_ROUGH_PATCHES,
        isFreeHit: false,
        overNumber: 1,
        ballId: 'conv',
        seed: 33,
      },
      createRng(33)
    );

    const rev = simulateBallPhysics(
      {
        bowl: { ...baseBowl, deliveryType: 'REVERSE_SWING', seamOrRevDial: 0.9, pitchY: 1.8 },
        bat: baseBat,
        batter,
        bowler,
        batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
        stadium,
        pitch: PITCH_CONFIGS.BALANCED,
        ballShine: 28,
        dewActive: false,
        bowlerStamina: 100,
        batterConfidence: 35,
        roughPatches: DEFAULT_ROUGH_PATCHES,
        isFreeHit: false,
        overNumber: 15,
        ballId: 'rev',
        seed: 33,
      },
      createRng(33)
    );

    expect(rev.reverseSwingActive).toBe(true);
    expect(conv.swingDeg).toBeGreaterThan(0);
    expect(rev.swingDeg).toBeLessThan(0);
  });

  it('amplifies spin turn by +35% on rough patches and reduces grip by -12% with Dew', () => {
    const spinner = snap('l_spin_1', 6);
    const batter = snap('c_opener_1', 3);
    const stadium = getStadiumById('CHENNAI_FORTRESS');
    const cleanRough = [{ x: 0.72, y: 5.2, radiusM: 0.65, wear: 0.4 }];
    const baseCtx = {
      bowl: { ...baseBowl, deliveryType: 'OFF_BREAK' as const, pitchX: 0.72, pitchY: 5.2, seamOrRevDial: 0.9 },
      bat: baseBat,
      batter,
      bowler: spinner,
      batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
      stadium,
      pitch: PITCH_CONFIGS.DRY_TURNER,
      ballShine: 60,
      bowlerStamina: 100,
      batterConfidence: 35,
      isFreeHit: false,
      overNumber: 6,
      ballId: 'sp1',
      seed: 9,
    };

    const noRough = simulateBallPhysics({ ...baseCtx, roughPatches: [], dewActive: false }, createRng(9));
    const onRough = simulateBallPhysics({ ...baseCtx, roughPatches: cleanRough, dewActive: false }, createRng(9));
    const withDew = simulateBallPhysics({ ...baseCtx, roughPatches: [], dewActive: true }, createRng(9));

    expect(onRough.roughPatchHit).toBe(true);
    expect(Math.abs(onRough.spinDeg)).toBeCloseTo(Math.abs(noRough.spinDeg) * 1.35, 1);
    expect(Math.abs(withDew.spinDeg)).toBeCloseTo(Math.abs(noRough.spinDeg) * 0.88, 1);
  });

  it('deepens rough patch wear faster on high wearRate surfaces', () => {
    const base = [{ x: 0.72, y: 5.2, radiusM: 0.62, wear: 0.1 }];
    const low = computeRoughPatchWear(base, 0.72, 5.2, 0.8);
    const high = computeRoughPatchWear(base, 0.72, 5.2, 2.0);
    expect(high[0]!.wear).toBeGreaterThan(low[0]!.wear);
  });

  it('applies stamina fatigue curve below 40% (-18% release window, -5 kph pace)', () => {
    expect(computeStaminaFactor(40)).toEqual({ releaseWindowFactor: 1, pacePenaltyKph: 0 });
    expect(computeStaminaFactor(39.9)).toEqual({ releaseWindowFactor: 0.82, pacePenaltyKph: 5 });

    const bowler = snap('e_pace_1', 6);
    const fresh = computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.88 }, 85, createRng(10));
    const tired = computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.88 }, 25, createRng(10));
    expect(fresh.speedKph - tired.speedKph).toBeCloseTo(5, 0);
  });

  it('enforces amber deadband (0.92..0.94 -> 0% overdrive NB) and overdrive (>0.94 -> ~22% NB +6 kph)', () => {
    const bowler = snap('c_pace_1', 5);
    let deadbandNb = 0;
    for (let i = 0; i < 200; i++) {
      if (computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.93 }, 90, createRng(i)).isOverdriveNoBall) {
        deadbandNb += 1;
      }
    }
    expect(deadbandNb).toBe(0);

    let overdriveNb = 0;
    const samples = 500;
    for (let i = 0; i < samples; i++) {
      if (computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.98 }, 90, createRng(i + 500)).isOverdriveNoBall) {
        overdriveNb += 1;
      }
    }
    const rate = overdriveNb / samples;
    expect(rate).toBeGreaterThan(0.15);
    expect(rate).toBeLessThan(0.29);

    const normal = computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.92 }, 90, createRng(5));
    const overdrive = computeDeliverySpeedAndRpm(bowler, { ...baseBowl, paceEffort: 0.98 }, 90, createRng(5));
    expect(overdrive.speedKph - normal.speedKph).toBeCloseTo(6, 0);
  });

  it('grants high-altitude extra carry in Dharamshala vs Mumbai and handles LHB wide mirroring', () => {
    const ctx = {
      bowl: { ...baseBowl, pitchX: 0.05, pitchY: 3.0 },
      bat: { ...baseBat, shotPace: 'POWER_LOFT' as const, timingDeltaMs: 0 },
      batter: snap('l_batter_1', 8),
      bowler: snap('c_pace_1', 1),
      batBonus: getEffectiveBatBonus('PRO_GRADE_1', 5),
      pitch: PITCH_CONFIGS.FLAT,
      ballShine: 85,
      dewActive: false,
      bowlerStamina: 95,
      batterConfidence: 80,
      roughPatches: DEFAULT_ROUGH_PATCHES,
      isFreeHit: false,
      overNumber: 1,
      ballId: 'alt',
      seed: 202,
    };
    const mumbai = simulateBallPhysics({ ...ctx, stadium: getStadiumById('MUMBAI_BOWL') }, createRng(202));
    const himalayan = simulateBallPhysics({ ...ctx, stadium: getStadiumById('HIMALAYAN_ARENA') }, createRng(202));
    expect(Math.hypot(himalayan.landingPoint.x, himalayan.landingPoint.y)).toBeGreaterThan(
      Math.hypot(mumbai.landingPoint.x, mumbai.landingPoint.y)
    );

    // LHB wide off is at negative world X (-0.89)
    const lhbWide = simulateBallPhysics(
      {
        ...ctx,
        batter: snap('c_opener_2', 2), // LHB
        bowl: { ...baseBowl, pitchX: -1.15, pitchY: 3.5, deliveryType: 'OUTSWINGER' },
        stadium: getStadiumById('MUMBAI_BOWL'),
      },
      createRng(15)
    );
    expect(lhbWide.isWide).toBe(true);
  });

  it('applies trait_iron_engine stamina reduction and produces smooth delivery trajectories', () => {
    const normalBowler = snap('c_pace_1', 1);
    const ironBowler = snap('e_allround_1', 4); // has trait_iron_engine
    const ctx = {
      bowl: baseBowl,
      bat: baseBat,
      batter: snap('c_opener_1', 1),
      batBonus: getEffectiveBatBonus('KASHMIR_WILLOW', 1),
      stadium: getStadiumById('MUMBAI_BOWL'),
      pitch: PITCH_CONFIGS.BALANCED,
      ballShine: 90,
      dewActive: false,
      bowlerStamina: 100,
      batterConfidence: 35,
      roughPatches: DEFAULT_ROUGH_PATCHES,
      isFreeHit: false,
      overNumber: 0,
      ballId: 'tr',
      seed: 44,
    };
    const a = simulateBallPhysics({ ...ctx, bowler: normalBowler }, createRng(44));
    const b = simulateBallPhysics({ ...ctx, bowler: ironBowler }, createRng(44));
    expect(b.nextStaminaDrain).toBeLessThan(a.nextStaminaDrain);
    expect(a.deliveryTrajectory.length).toBeGreaterThan(15);
    expect(a.deliveryTrajectory.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))).toBe(true);
  });
});
