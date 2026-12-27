import { describe, expect, it } from 'vitest';
import {
  ALL_DELIVERIES,
  BAT_CATALOG,
  DELIVERY_CATALOG,
  PACE_DELIVERIES,
  PITCH_CONFIGS,
  PLAYER_CATALOG,
  SPIN_DELIVERIES,
  STADIUM_CATALOG,
  STARTER_SQUAD_IDS,
  TRAIT_CATALOG,
  buildEqualizedTeamLineup,
  buildMatchPlayerSnapshot,
  createRng,
  deriveBallSeed,
  getActiveTraitsForLevel,
  getDeliveriesForStyle,
  getEffectiveBatBonus,
  getEffectivePlayerStats,
  getPlayerById,
  getStadiumById,
  hashString,
  hashStringToSeed,
  mulberry32,
  pickOne,
  randBool,
  randInt,
  randNormal,
  randRange,
} from '../src/index.js';

describe('RNG determinism & helpers', () => {
  it('produces bit-identical sequences from mulberry32 for equal seeds', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('produces distinct sequences for different seeds', () => {
    const a = createRng(1001);
    const b = createRng(1002);
    expect(a.next()).not.toBe(b.next());
  });

  it('supports range, int, chance, pick, shuffle, randNormal, and getState', () => {
    const rng = createRng(987654);
    const r = randRange(rng, -5, 12);
    expect(r).toBeGreaterThanOrEqual(-5);
    expect(r).toBeLessThan(12);

    const n = randInt(rng, 1, 6);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(6);
    expect(Number.isInteger(n)).toBe(true);

    expect(randBool(rng, 0)).toBe(false);
    expect(randBool(rng, 1)).toBe(true);

    const items = ['a', 'b', 'c', 'd'];
    expect(items).toContain(pickOne(rng, items));
    const shuffled = rng.shuffle(items);
    expect(shuffled.sort()).toEqual(items);

    const normal = randNormal(rng, 10, 2);
    expect(Number.isFinite(normal)).toBe(true);
    expect(rng.getState()).toBeGreaterThan(0);
  });

  it('derives deterministic unique ball seeds and string hashes', () => {
    expect(hashString('match-abc')).toBe(hashStringToSeed('match-abc'));
    expect(hashString('match-abc')).not.toBe(hashString('match-abd'));
    const s1 = deriveBallSeed(555, 1, 0);
    const s2 = deriveBallSeed(555, 1, 1);
    const s3 = deriveBallSeed(555, 2, 0);
    expect(s1).toBe(deriveBallSeed(555, 1, 0));
    expect(s1).not.toBe(s2);
    expect(s1).not.toBe(s3);
  });
});

describe('Catalog integrity (36 cards, 12 traits, 5 bats, 6 stadiums, 18 deliveries)', () => {
  it('contains exact 36 unique player cards with 16C (11 starters), 10R, 6E, 4L', () => {
    expect(PLAYER_CATALOG).toHaveLength(36);
    const ids = new Set(PLAYER_CATALOG.map((p) => p.id));
    expect(ids.size).toBe(36);

    const count = (r: string) => PLAYER_CATALOG.filter((p) => p.rarity === r).length;
    expect(count('COMMON')).toBe(16);
    expect(count('RARE')).toBe(10);
    expect(count('EPIC')).toBe(6);
    expect(count('LEGEND')).toBe(4);

    const starters = PLAYER_CATALOG.filter((p) => p.isStarter);
    expect(starters).toHaveLength(11);
    expect(STARTER_SQUAD_IDS).toHaveLength(11);
    expect(starters.some((p) => p.role === 'KEEPER')).toBe(true);
    expect(starters.some((p) => p.role === 'PACE')).toBe(true);
    expect(starters.some((p) => p.role === 'SPIN')).toBe(true);
    expect(starters.some((p) => p.battingHand === 'LHB')).toBe(true);
    expect(starters.some((p) => p.battingHand === 'RHB')).toBe(true);
  });

  it('defines 12 traits referenced by cards and unlocked at Lv 4 and Lv 8', () => {
    expect(TRAIT_CATALOG).toHaveLength(12);
    const traitIds = new Set(TRAIT_CATALOG.map((t) => t.id));
    for (const card of PLAYER_CATALOG) {
      expect(traitIds.has(card.traitLv4Id)).toBe(true);
      expect(traitIds.has(card.traitLv8Id)).toBe(true);
    }

    const card = getPlayerById('c_finisher_1')!;
    expect(getActiveTraitsForLevel(card, 3)).toHaveLength(0);
    expect(getActiveTraitsForLevel(card, 4)).toHaveLength(1);
    expect(getActiveTraitsForLevel(card, 8)).toHaveLength(2);
  });

  it('defines 5 bat tiers, 6 stadiums matching exact dimensions, 4 pitch types, and 18 deliveries', () => {
    expect(BAT_CATALOG).toHaveLength(5);
    expect(BAT_CATALOG.map((b) => b.tierIndex)).toEqual([0, 1, 2, 3, 4]);
    expect(getEffectiveBatBonus('LEGEND_MASTER', 10).powerPct).toBeGreaterThan(
      getEffectiveBatBonus('KASHMIR_WILLOW', 1).powerPct
    );

    expect(STADIUM_CATALOG).toHaveLength(6);
    expect(getStadiumById('MUMBAI_BOWL')).toMatchObject({ straightBoundaryM: 62, squareBoundaryM: 58 });
    expect(getStadiumById('MELBOURNE_COLOSSEUM')).toMatchObject({ straightBoundaryM: 74, squareBoundaryM: 66 });
    expect(getStadiumById('LONDON_PAVILION')).toMatchObject({ straightBoundaryM: 65, squareBoundaryM: 56 });
    expect(getStadiumById('CHENNAI_FORTRESS')).toMatchObject({ straightBoundaryM: 63, squareBoundaryM: 59 });
    expect(getStadiumById('HIMALAYAN_ARENA')).toMatchObject({ straightBoundaryM: 61, squareBoundaryM: 57, altitudeCarryPct: 8 });
    expect(getStadiumById('WORLD_XI_DOME')).toMatchObject({ straightBoundaryM: 68, squareBoundaryM: 62 });

    expect(Object.keys(PITCH_CONFIGS).sort()).toEqual(['BALANCED', 'DRY_TURNER', 'FLAT', 'GREEN_SEAMER']);
    expect(PACE_DELIVERIES).toHaveLength(9);
    expect(SPIN_DELIVERIES).toHaveLength(9);
    expect(ALL_DELIVERIES).toHaveLength(18);
    expect(DELIVERY_CATALOG).toHaveLength(18);
    expect(getDeliveriesForStyle('FAST')).toEqual(PACE_DELIVERIES);
    expect(getDeliveriesForStyle('LEG_SPIN')).toEqual(SPIN_DELIVERIES);
  });

  it('scales effective player stats cleanly from Lv 1 to Lv 10 and builds equalized lineups', () => {
    const card = getPlayerById('c_opener_1')!;
    const lv1 = getEffectivePlayerStats(card, 1);
    const lv10 = getEffectivePlayerStats(card, 10);
    expect(lv10.timing).toBeGreaterThan(lv1.timing);
    expect(lv10.power).toBeLessThanOrEqual(100);

    const eqHome = buildEqualizedTeamLineup('HOME', 't1', 'Alpha');
    const eqAway = buildEqualizedTeamLineup('AWAY', 't2', 'Beta');
    expect(eqHome.players).toHaveLength(11);
    expect(eqHome.equippedBatId).toBe(eqAway.equippedBatId);
    expect(eqHome.equippedBatLevel).toBe(eqAway.equippedBatLevel);

    const snap = buildMatchPlayerSnapshot(card, 10, { battingOrder: 1, playerId: card.id, isCaptain: true, isWicketKeeper: false }, true);
    expect(snap.level).toBe(5);
    expect(snap.activeTraitIds).toHaveLength(1);
  });
});
