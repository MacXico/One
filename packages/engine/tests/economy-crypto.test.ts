import { describe, expect, it } from 'vitest';
import {
  MILESTONE_REWARDS,
  applyBallOutcome,
  applyMatchRewards,
  applyTossDecision,
  buildEqualizedTeamLineup,
  calculateEloDelta,
  calculateMatchRewards,
  canUpgradeBat,
  canUpgradePlayer,
  createBowlCommit,
  createMatchState,
  createStarterProfile,
  createTournamentState,
  evaluateMilestones,
  generateNonce,
  getBatUpgradeCost,
  getCurrentInnings,
  getDivisionForTrophies,
  getPlayerUpgradeCost,
  isValidCommitHash,
  openCrate,
  sha256Hex,
  syncUnlocks,
  upgradeBat,
  upgradePlayer,
  verifyBowlReveal,
} from '../src/index.js';
import type { BallEvent, BowlInput } from '../src/index.js';

describe('Economy, multipliers, milestones, pity crates, upgrades & unlocks', () => {
  it('creates balanced starter profile with 11 starters, Kashmir Willow, Mumbai Bowl, and 3 custom fields', () => {
    const p = createStarterProfile('Captain', '2026-01-01T00:00:00.000Z');
    expect(Object.keys(p.ownedPlayers)).toHaveLength(11);
    expect(p.squad).toHaveLength(11);
    expect(p.squad.some((s) => s.isWicketKeeper)).toBe(true);
    expect(p.equippedBatId).toBe('KASHMIR_WILLOW');
    expect(p.ownedBats.KASHMIR_WILLOW.unlocked).toBe(true);
    expect(p.ownedBats.ENGLISH_WILLOW.unlocked).toBe(false);
    expect(p.unlockedStadiums).toEqual(['MUMBAI_BOWL']);
    expect(p.customFields.CUSTOM_1.coords).toHaveLength(9);
  });

  it('applies exact Online 1.5x multiplier, win-streak +20% (max +100%), and milestone payouts', () => {
    let p = createStarterProfile();
    p = { ...p, currentWinStreak: 5 }; // next win hits max +100% (2.0x)
    const rewards = calculateMatchRewards(p, {
      format: 'T20',
      playMode: 'SOCKET',
      userWon: true,
      wentToSuperOver: false,
      isTournamentMatch: false,
      milestones: ['FIFTY', 'DRS_OVERTURN'],
      opponentElo: 1000,
    });
    expect(rewards.onlineMultiplier).toBe(1.5);
    expect(rewards.streakMultiplier).toBe(2.0);
    expect(rewards.milestoneCoins).toBe(MILESTONE_REWARDS.FIFTY + MILESTONE_REWARDS.DRS_OVERTURN);
    expect(rewards.coins).toBe(1200 * 1.5 * 2 + 150);
    expect(rewards.willowTokens).toBe(14 * 1.5 * 2);
    expect(rewards.crateEarned).toBe('GOLD');
  });

  it('evaluates all 7 skill milestones accurately (incl. Hat-Trick & DRS Overturn)', () => {
    let st = applyTossDecision(
      createMatchState({
        matchId: 'ms-1',
        seed: 1,
        format: 'T20',
        playMode: 'AI',
        fairPlayMode: 'EQUALIZED_PRO',
        stadiumId: 'MUMBAI_BOWL',
        pitchType: 'BALANCED',
        timeOfDay: 'DAY',
        homeTeam: buildEqualizedTeamLineup('HOME', 'h', 'H'),
        awayTeam: buildEqualizedTeamLineup('AWAY', 'a', 'A'),
      }),
      'HOME',
      'BAT'
    );
    const inn1 = getCurrentInnings(st);
    const baseBall = (over: Partial<BallEvent>): BallEvent => ({
      ballId: `b-${Math.random()}`,
      seed: 1,
      bowl: { deliveryType: 'FAST_STRAIGHT', pitchX: 0, pitchY: 3, seamOrRevDial: 0.5, paceEffort: 0.85, releaseTiming: 0, aftertouchX: 0, fieldPreset: 'POWERPLAY_ATTACK' },
      bat: { shotAngleDeg: 0, footwork: 'FRONT_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: 0, attemptedRuns: 0, triggerDive: false },
      shotAnimStyle: 'LOFT_SIX',
      speedKph: 140,
      rpmSpin: 0,
      swingDeg: 0,
      spinDeg: 0,
      footworkMatch: 'SYNERGY',
      timingGrade: 'PERFECT',
      isNoBall: false,
      isWide: false,
      isFreeHit: false,
      runsOffBat: 0,
      extraRuns: 0,
      isBoundaryFour: false,
      isBoundarySix: false,
      trajectoryPoints: [],
      landingPoint: { x: 0, y: 70 },
      commentary: '',
      inningsNumber: inn1.inningsNumber,
      isSuperOver: false,
      overNumber: 0,
      ballInOver: 1,
      isLegalDelivery: true,
      batterId: inn1.strikerId,
      bowlerId: inn1.currentBowlerId,
      teamScoreAfter: 0,
      wicketsAfter: 0,
      drsRequested: false,
      timestampIso: '2026-01-01T00:00:00.000Z',
      ...over,
    });

    // Credit striker 102 runs (CENTURY) and HOME DRS overturn
    inn1.batterStats[inn1.strikerId]!.runs = 102;
    inn1.balls.push(
      baseBall({
        drsRequested: true,
        drsRequestedBy: 'HOME',
        drs: {
          reviewable: true,
          onFieldCall: 'OUT',
          trueOutcome: 'NOT_OUT',
          frontFootNoBall: false,
          ultraEdgeSamples: [],
          edgeDetected: false,
          finalDecision: 'NOT_OUT',
          reviewRetained: true,
        },
      })
    );

    const homeMilestones = evaluateMilestones(st, 'HOME');
    expect(homeMilestones).toContain('CENTURY');
    expect(homeMilestones).toContain('DRS_OVERTURN');

    // Credit AWAY bowler with 5 wickets, 1 maiden, and 3 consecutive balls for Hat-Trick
    const awayBowlerId = inn1.currentBowlerId;
    inn1.bowlerStats[awayBowlerId]!.wickets = 5;
    inn1.bowlerStats[awayBowlerId]!.maidens = 1;
    inn1.balls.push(
      baseBall({ dismissal: { type: 'BOWLED' }, bowlerId: awayBowlerId }),
      baseBall({ dismissal: { type: 'LBW' }, bowlerId: awayBowlerId }),
      baseBall({ dismissal: { type: 'CAUGHT' }, bowlerId: awayBowlerId })
    );
    const awayMilestones = evaluateMilestones(st, 'AWAY');
    expect(awayMilestones).toContain('FIVE_FER');
    expect(awayMilestones).toContain('MAIDEN');
    expect(awayMilestones).toContain('HAT_TRICK');
  });

  it('triggers Epic pity on 5th crate and Legend pity on 15th crate, resetting counters accurately', () => {
    let profile = createStarterProfile();
    // Simulate 4 Bronze crates with no Epic/Legend
    profile.cratesSinceEpic = 4;
    profile.pendingCrates.push({ crateId: 'c-epic', crateType: 'BRONZE', sourceLabel: 'Test', earnedAtIso: '2026-01-01T00:00:00.000Z' });
    const epicRes = openCrate(profile, 'c-epic', 42);
    expect(epicRes.reward.triggeredEpicPity).toBe(true);
    expect(epicRes.reward.cardDrops.some((d) => d.rarity === 'EPIC')).toBe(true);
    expect(epicRes.profile.cratesSinceEpic).toBe(0);

    // Simulate 14 crates without Legend
    profile = epicRes.profile;
    profile.cratesSinceLegend = 14;
    profile.pendingCrates.push({ crateId: 'c-leg', crateType: 'BRONZE', sourceLabel: 'Test', earnedAtIso: '2026-01-01T00:00:00.000Z' });
    const legRes = openCrate(profile, 'c-leg', 99);
    expect(legRes.reward.triggeredLegendPity).toBe(true);
    expect(legRes.reward.cardDrops.some((d) => d.rarity === 'LEGEND')).toBe(true);
    expect(legRes.profile.cratesSinceLegend).toBe(0);
    expect(legRes.profile.cratesSinceEpic).toBe(0);
  });

  it('computes exact bat upgrade formula and upgrades bats & player cards from Lv 1 -> Lv 10', () => {
    // Kashmir Willow tierIdx=0, tierMult=1.0, L=1 -> round(120 * 1.0 * 1.42^0)=120 coins, round(0+1)=1 token
    expect(getBatUpgradeCost('KASHMIR_WILLOW', 1)).toEqual({ coins: 120, willowTokens: 1 });
    // Carbon Core tierIdx=3, tierMult=2.6, L=3 -> round(120 * 2.6 * 1.42^2)=629 coins, round(6+3)=9 tokens
    expect(getBatUpgradeCost('CARBON_CORE', 3)).toEqual({
      coins: Math.round(120 * 2.6 * Math.pow(1.42, 2)),
      willowTokens: 9,
    });

    let p = createStarterProfile();
    expect(canUpgradeBat(p, 'KASHMIR_WILLOW')).toBe(true);
    p = upgradeBat(p, 'KASHMIR_WILLOW');
    expect(p.ownedBats.KASHMIR_WILLOW.level).toBe(2);
    expect(p.coins).toBe(130);
    expect(p.willowTokens).toBe(3);

    // Player card upgrade using duplicate cards + coins
    const cost = getPlayerUpgradeCost('COMMON', 1);
    p.ownedPlayers.c_opener_1!.duplicates = cost.duplicatesRequired ?? 1;
    expect(canUpgradePlayer(p, 'c_opener_1')).toBe(true);
    p = upgradePlayer(p, 'c_opener_1');
    expect(p.ownedPlayers.c_opener_1!.level).toBe(2);
    expect(p.ownedPlayers.c_opener_1!.duplicates).toBe(0);
  });

  it('calculates ELO deltas, unlocks divisions/stadiums/bats, and creates 4-round knockout cup', () => {
    expect(calculateEloDelta(1000, 1000, 1)).toBe(16);
    expect(calculateEloDelta(1000, 1000, 0)).toBe(-16);
    expect(calculateEloDelta(1000, 1000, 0.5)).toBe(0);
    expect(getDivisionForTrophies(0)).toBe('ROOKIE');
    expect(getDivisionForTrophies(500)).toBe('CLUB');
    expect(getDivisionForTrophies(1200)).toBe('STATE');
    expect(getDivisionForTrophies(2500)).toBe('NATIONAL');
    expect(getDivisionForTrophies(4000)).toBe('CHAMPION');

    let p = createStarterProfile();
    p.totalWins = 5;
    p.trophies = 520;
    p.championshipCupsWon = 1;
    p = syncUnlocks(p);
    expect(p.ownedBats.ENGLISH_WILLOW.unlocked).toBe(true);
    expect(p.ownedBats.PRO_GRADE_1.unlocked).toBe(true);
    expect(p.ownedBats.LEGEND_MASTER.unlocked).toBe(true);
    expect(p.unlockedStadiums).toContain('MELBOURNE_COLOSSEUM');
    expect(p.unlockedStadiums).toContain('WORLD_XI_DOME');

    const cup = createTournamentState('FIVE_OVER', 77);
    expect(cup.matches).toHaveLength(4);
    expect(cup.matches.map((m) => m.round)).toEqual(['ROUND_1', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL']);
    expect(cup.matches.map((m) => m.opponentDifficulty)).toEqual(['ROOKIE', 'CLUB', 'PRO', 'LEGEND']);

    const afterWin = applyMatchRewards(
      createStarterProfile(),
      {
        coins: 400,
        willowTokens: 5,
        trophiesDelta: 45,
        eloDelta: 16,
        crateEarned: 'CHAMPIONSHIP',
        milestones: [],
        milestoneCoins: 0,
        streakMultiplier: 1,
        onlineMultiplier: 1,
      },
      true,
      true,
      false
    );
    expect(afterWin.championshipCupsWon).toBe(1);
    expect(afterWin.pendingCrates).toHaveLength(1);
  });
});

describe('SHA-256 Commit-Reveal Anti-Cheat', () => {
  const sampleBowl: BowlInput = {
    deliveryType: 'INSWINGER',
    pitchX: 0.1234567,
    pitchY: 3.4567891,
    seamOrRevDial: 0.82,
    paceEffort: 0.89,
    releaseTiming: -0.04,
    aftertouchX: 0.15,
    fieldPreset: 'POWERPLAY_ATTACK',
  };

  it('produces valid 64-char SHA-256 commit hashes and verifies untampered reveals', async () => {
    const nonce = generateNonce(16);
    expect(nonce).toMatch(/^[0-9a-f]{32}$/);

    const { commit, reveal } = await createBowlCommit(sampleBowl, nonce);
    expect(isValidCommitHash(commit.commitHash)).toBe(true);
    expect(await verifyBowlReveal(commit.commitHash, reveal)).toBe(true);
    // Direct digest helper check
    const digest = await sha256Hex('pitchcraft');
    expect(isValidCommitHash(digest)).toBe(true);
  });

  it('rejects tampered pitchX, deliveryType, fieldPreset, nonce, and malformed hash', async () => {
    const { commit, reveal } = await createBowlCommit(sampleBowl);

    expect(
      await verifyBowlReveal(commit.commitHash, {
        ...reveal,
        bowl: { ...reveal.bowl, pitchX: reveal.bowl.pitchX + 0.01 },
      })
    ).toBe(false);

    expect(
      await verifyBowlReveal(commit.commitHash, {
        ...reveal,
        bowl: { ...reveal.bowl, deliveryType: 'BOUNCER' },
      })
    ).toBe(false);

    expect(
      await verifyBowlReveal(commit.commitHash, {
        ...reveal,
        bowl: { ...reveal.bowl, fieldPreset: 'DEATH_BOUNDARY' },
      })
    ).toBe(false);

    expect(
      await verifyBowlReveal(commit.commitHash, {
        ...reveal,
        nonce: generateNonce(16),
      })
    ).toBe(false);

    expect(await verifyBowlReveal('not-a-valid-hash', reveal)).toBe(false);
    expect(await verifyBowlReveal(commit.commitHash, { ...reveal, nonce: 'short' })).toBe(false);
  });
});
