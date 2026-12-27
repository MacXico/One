import { describe, expect, it } from 'vitest';
import {
  FORMAT_CONFIGS,
  advanceAfterInningsBreak,
  applyBallOutcome,
  applyDrsDecision,
  applyTossDecision,
  buildEqualizedTeamLineup,
  chooseAiBatInput,
  chooseAiBowlInput,
  chooseAiDrsDecision,
  chooseAiFieldPreset,
  chooseAiNextBatter,
  chooseAiNextBowler,
  chooseAiTossDecision,
  computeMatchSummary,
  createMatchState,
  declineDrsReview,
  forfeitMatch,
  formatOvers,
  getAvailableBowlers,
  getCurrentInnings,
  getCurrentRunRate,
  getRequiredRunRate,
  isMatchComplete,
  isPowerplayOver,
  requestDrsReview,
  resolveBall,
  selectNewBatter,
  selectNewBowler,
  setActiveField,
  validateField,
  getStadiumById,
  getCurrentStriker,
} from '../src/index.js';
import type { BallEvent, BowlInput, BatInput, MatchConfig, MatchState } from '../src/index.js';

function makeConfig(overrides: Partial<MatchConfig> = {}): MatchConfig {
  return {
    matchId: 'match-test-1',
    seed: 2026,
    format: 'FIVE_OVER',
    playMode: 'AI',
    fairPlayMode: 'EQUALIZED_PRO',
    aiDifficulty: 'PRO',
    stadiumId: 'MUMBAI_BOWL',
    pitchType: 'BALANCED',
    timeOfDay: 'DYNAMIC_DUSK_TO_NIGHT',
    homeTeam: buildEqualizedTeamLineup('HOME', 'h1', 'Mumbai Hawks'),
    awayTeam: buildEqualizedTeamLineup('AWAY', 'a1', 'Melbourne Wolves'),
    ...overrides,
  };
}

function makeBallEvent(state: MatchState, overrides: Partial<BallEvent> = {}): BallEvent {
  const inn = getCurrentInnings(state);
  const bowl: BowlInput = {
    deliveryType: 'FAST_STRAIGHT',
    pitchX: 0,
    pitchY: 3.5,
    seamOrRevDial: 0.5,
    paceEffort: 0.85,
    releaseTiming: 0,
    aftertouchX: 0,
    fieldPreset: inn.activeFieldPreset,
  };
  const bat: BatInput = {
    shotAngleDeg: 35,
    footwork: 'FRONT_FOOT',
    shotPace: 'TIMED_GROUND',
    timingDeltaMs: 0,
    attemptedRuns: 0,
    triggerDive: false,
  };
  return {
    ballId: `b-${state.ballCounter + 1}`,
    seed: 1,
    bowl,
    bat,
    shotAnimStyle: 'COVER_DRIVE',
    speedKph: 140,
    rpmSpin: 0,
    swingDeg: 0,
    spinDeg: 0,
    footworkMatch: 'SYNERGY',
    timingGrade: 'PERFECT',
    isNoBall: false,
    isWide: false,
    isFreeHit: inn.freeHitNextBall,
    runsOffBat: 0,
    extraRuns: 0,
    isBoundaryFour: false,
    isBoundarySix: false,
    trajectoryPoints: [],
    landingPoint: { x: 15, y: 15 },
    commentary: 'test ball',
    inningsNumber: inn.inningsNumber,
    isSuperOver: inn.isSuperOver,
    overNumber: Math.floor(inn.legalBalls / 6),
    ballInOver: (inn.legalBalls % 6) + 1,
    isLegalDelivery: true,
    batterId: inn.strikerId,
    bowlerId: inn.currentBowlerId,
    teamScoreAfter: inn.runs,
    wicketsAfter: inn.wickets,
    drsRequested: false,
    timestampIso: '2026-01-01T00:01:00.000Z',
    ...overrides,
  };
}

describe('Match rules, format configs & extras', () => {
  it('enforces exact format DRS allocations (SUPER_OVER=0, FIVE_OVER=1, T20=2) and override', () => {
    expect(FORMAT_CONFIGS.SUPER_OVER.drsReviewsPerInnings).toBe(0);
    expect(FORMAT_CONFIGS.FIVE_OVER.drsReviewsPerInnings).toBe(1);
    expect(FORMAT_CONFIGS.T20.drsReviewsPerInnings).toBe(2);

    const so = applyTossDecision(createMatchState(makeConfig({ format: 'SUPER_OVER' })), 'HOME', 'BAT');
    expect(getCurrentInnings(so).drsReviewsRemainingBatting).toBe(0);

    const soOverride = applyTossDecision(
      createMatchState(makeConfig({ format: 'SUPER_OVER', drsReviewsOverride: 1 })),
      'HOME',
      'BAT'
    );
    expect(getCurrentInnings(soOverride).drsReviewsRemainingBatting).toBe(1);

    const t20 = applyTossDecision(createMatchState(makeConfig({ format: 'T20' })), 'HOME', 'BAT');
    expect(getCurrentInnings(t20).drsReviewsRemainingBowling).toBe(2);
  });

  it('deterministically resolves identical ball outcomes on identical state, inputs & seed', () => {
    const state = applyTossDecision(createMatchState(makeConfig()), 'HOME', 'BAT');
    const bowl: BowlInput = {
      deliveryType: 'OUTSWINGER',
      pitchX: 0.15,
      pitchY: 3.4,
      seamOrRevDial: 0.75,
      paceEffort: 0.87,
      releaseTiming: 0.02,
      aftertouchX: 0.1,
      fieldPreset: 'POWERPLAY_ATTACK',
    };
    const bat: BatInput = {
      shotAngleDeg: 52,
      footwork: 'FRONT_FOOT',
      shotPace: 'POWER_LOFT',
      timingDeltaMs: 4,
      attemptedRuns: 2,
      triggerDive: false,
    };
    const b1 = resolveBall(state, bowl, bat, { nowIso: '2026-01-01T00:00:00.000Z' });
    const b2 = resolveBall(state, bowl, bat, { nowIso: '2026-01-01T00:00:00.000Z' });
    expect(b1).toEqual(b2);
  });

  it('tracks Wide, No-Ball, Byes, Leg-Byes, and Free Hit carry-over law (R-15)', () => {
    let st = applyTossDecision(createMatchState(makeConfig()), 'HOME', 'BAT');

    // No-Ball sets freeHitNextBall and does not increment legalBalls
    st = applyBallOutcome(st, makeBallEvent(st, { isNoBall: true, isLegalDelivery: false, extraType: 'NB', extraRuns: 1, runsOffBat: 2 }));
    expect(getCurrentInnings(st).runs).toBe(3);
    expect(getCurrentInnings(st).legalBalls).toBe(0);
    expect(getCurrentInnings(st).extras.noBalls).toBe(1);
    expect(getCurrentInnings(st).freeHitNextBall).toBe(true);

    // Wide on Free Hit MUST preserve freeHitNextBall
    st = applyBallOutcome(st, makeBallEvent(st, { isWide: true, isLegalDelivery: false, extraType: 'WD', extraRuns: 1 }));
    expect(getCurrentInnings(st).runs).toBe(4);
    expect(getCurrentInnings(st).legalBalls).toBe(0);
    expect(getCurrentInnings(st).freeHitNextBall).toBe(true);

    // Byes increment legalBalls & extras without crediting batter
    st = applyBallOutcome(st, makeBallEvent(st, { extraType: 'B', extraRuns: 2 }));
    expect(getCurrentInnings(st).extras.byes).toBe(2);
    expect(getCurrentInnings(st).legalBalls).toBe(1);
    expect(getCurrentInnings(st).freeHitNextBall).toBe(false);

    // Leg-Byes
    st = applyBallOutcome(st, makeBallEvent(st, { extraType: 'LB', extraRuns: 1 }));
    expect(getCurrentInnings(st).extras.legByes).toBe(1);
    expect(getCurrentInnings(st).legalBalls).toBe(2);
    expect(getCurrentInnings(st).extras.total).toBe(5);
  });

  it('voids non-Run-Out dismissals on Free Hit via resolveBall while allowing Run-Out', () => {
    let st = applyTossDecision(createMatchState(makeConfig()), 'HOME', 'BAT');
    st = applyBallOutcome(st, makeBallEvent(st, { isNoBall: true, isLegalDelivery: false, extraType: 'NB', extraRuns: 1 }));
    expect(getCurrentInnings(st).freeHitNextBall).toBe(true);

    // Straight yorker on stumps while batter misses wildly -> NOT bowled because Free Hit!
    const missedFh = resolveBall(
      st,
      { deliveryType: 'YORKER', pitchX: 0, pitchY: 1.0, seamOrRevDial: 0.2, paceEffort: 0.85, releaseTiming: 0, aftertouchX: 0, fieldPreset: 'POWERPLAY_ATTACK' },
      { shotAngleDeg: 0, footwork: 'BACK_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: 180, attemptedRuns: 0, triggerDive: false }
    );
    expect(missedFh.dismissal).toBeUndefined();

    // Greedy 3 runs right to a fielder -> RUN_OUT allowed even on Free Hit
    const runOutFh = resolveBall(
      st,
      { deliveryType: 'FAST_STRAIGHT', pitchX: 0, pitchY: 3.0, seamOrRevDial: 0.1, paceEffort: 0.8, releaseTiming: 0, aftertouchX: 0, fieldPreset: 'POWERPLAY_ATTACK' },
      { shotAngleDeg: 18, footwork: 'FRONT_FOOT', shotPace: 'DEFEND', timingDeltaMs: 0, attemptedRuns: 3, triggerDive: false }
    );
    if (runOutFh.dismissal) {
      expect(runOutFh.dismissal.type).toBe('RUN_OUT');
    }
  });

  it('detects maiden overs, rotates bowlers, drains & recovers stamina, persists rough patches & enables Dew in Innings 2', () => {
    let st = applyTossDecision(createMatchState(makeConfig({ timeOfDay: 'DYNAMIC_DUSK_TO_NIGHT' })), 'HOME', 'BAT');
    const firstBowlerId = getCurrentInnings(st).currentBowlerId;
    expect(getCurrentInnings(st).dewActive).toBe(false);

    // Bowl 6 dot balls
    for (let i = 0; i < 6; i++) {
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 0, extraRuns: 0 }));
    }

    const inn1 = getCurrentInnings(st);
    expect(st.phase).toBe('SELECT_BOWLER');
    expect(inn1.legalBalls).toBe(6);
    expect(formatOvers(inn1.legalBalls)).toBe('1.0');
    expect(inn1.bowlerStats[firstBowlerId]!.maidens).toBe(1);
    expect(inn1.bowlerStats[firstBowlerId]!.stamina).toBeLessThan(100);
    expect(inn1.ballShine).toBeLessThan(100);
    expect(getAvailableBowlers(st).some((b) => b.cardId === firstBowlerId)).toBe(false);

    // Select a new bowler & verify stamina recovery on first bowler after next over
    const secondBowlerId = getAvailableBowlers(st)[0]!.cardId;
    st = selectNewBowler(st, secondBowlerId);
    expect(st.phase).toBe('AWAIT_BOWL');
    const tiredStamina = getCurrentInnings(st).bowlerStats[firstBowlerId]!.stamina;
    for (let i = 0; i < 6; i++) {
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 1 }));
    }
    expect(getCurrentInnings(st).bowlerStats[firstBowlerId]!.stamina).toBeGreaterThan(tiredStamina);

    // Force end of innings 1 & transition to innings 2
    st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 0, extraRuns: 0 }));
    while (getCurrentInnings(st).legalBalls < getCurrentInnings(st).maxBalls) {
      if (st.phase === 'SELECT_BOWLER') {
        st = selectNewBowler(st, getAvailableBowlers(st)[0]!.cardId);
      }
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 0 }));
    }
    expect(st.phase).toBe('INNINGS_BREAK');
    const wornPatches = getCurrentInnings(st).roughPatches;

    st = advanceAfterInningsBreak(st);
    const inn2 = getCurrentInnings(st);
    expect(inn2.inningsNumber).toBe(2);
    expect(inn2.ballShine).toBe(100); // reset on innings swap
    expect(inn2.dewActive).toBe(true); // DYNAMIC_DUSK_TO_NIGHT innings 2
    expect(inn2.roughPatches).toEqual(wornPatches); // rough patches persist!
    expect(getRequiredRunRate(inn2)).toBeGreaterThan(0);
    expect(getCurrentRunRate(inn1)).toBeGreaterThanOrEqual(0);
  });

  it('rejects illegal field changes via setActiveField and allows valid changes', () => {
    const st = applyTossDecision(createMatchState(makeConfig({ format: 'T20' })), 'HOME', 'BAT');
    expect(isPowerplayOver(st)).toBe(true);
    const bad = setActiveField(st, 'DEATH_BOUNDARY');
    expect(bad.validation.valid).toBe(false);
    expect(bad.state.turnSeq).toBe(st.turnSeq);

    const good = setActiveField(st, 'OFF_SIDE_RING');
    expect(good.validation.valid).toBe(true);
    expect(good.state.pendingFieldPreset).toBe('OFF_SIDE_RING');
  });
});

describe('DRS state machine reversals & Super Over tie-breaker', () => {
  it('overturns OUT -> NOT_OUT (incl. front-foot No-Ball rollback) and retains review', () => {
    let st = applyTossDecision(createMatchState(makeConfig({ format: 'FIVE_OVER' })), 'HOME', 'BAT');
    const battingSide = getCurrentInnings(st).battingSide;
    const ball = makeBallEvent(st, {
      dismissal: { type: 'LBW' },
      drs: {
        reviewable: true,
        onFieldCall: 'OUT',
        trueOutcome: 'NOT_OUT',
        frontFootNoBall: true,
        ultraEdgeSamples: new Array(64).fill(0.05),
        edgeDetected: false,
        finalDecision: 'NOT_OUT',
        reviewRetained: true,
      },
    });
    st = applyBallOutcome(st, ball, { deferDrs: true, nowMs: 1000 });
    expect(st.phase).toBe('DRS_PROMPT');
    expect(getCurrentInnings(st).wickets).toBe(1);

    st = requestDrsReview(st, ball.ballId, battingSide);
    const inn = getCurrentInnings(st);
    expect(inn.wickets).toBe(0);
    expect(inn.freeHitNextBall).toBe(true);
    expect(inn.legalBalls).toBe(0);
    expect(inn.extras.noBalls).toBe(1);
    expect(inn.drsReviewsRemainingBatting).toBe(1); // retained!
    expect(st.phase).toBe('AWAIT_BOWL');
  });

  it('overturns NOT_OUT -> OUT reverting bat runs, retains review on Umpires Call, and decrements on Upheld', () => {
    let st = applyTossDecision(createMatchState(makeConfig({ format: 'T20' })), 'HOME', 'BAT');
    const bowlingSide = getCurrentInnings(st).bowlingSide;
    const battingSide = getCurrentInnings(st).battingSide;

    // 1. NOT_OUT overturned to OUT
    const overturnBall = makeBallEvent(st, {
      runsOffBat: 4,
      isBoundaryFour: true,
      drs: {
        reviewable: true,
        onFieldCall: 'NOT_OUT',
        trueOutcome: 'OUT',
        frontFootNoBall: false,
        ultraEdgeSamples: new Array(64).fill(0.05),
        edgeDetected: false,
        hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'HITTING', projectedPoints: [] },
        finalDecision: 'OUT',
        reviewRetained: true,
      },
    });
    st = applyBallOutcome(st, overturnBall, { deferDrs: true });
    st = applyDrsDecision(st, overturnBall.ballId, bowlingSide, true);
    expect(getCurrentInnings(st).runs).toBe(0);
    expect(getCurrentInnings(st).wickets).toBe(1);
    expect(getCurrentInnings(st).drsReviewsRemainingBowling).toBe(2); // retained!
    expect(st.phase).toBe('SELECT_BATTER');

    st = selectNewBatter(st, getCurrentInnings(st).battingSide === 'HOME' ? st.config.homeTeam.players[2]!.cardId : st.config.awayTeam.players[2]!.cardId);

    // 2. Umpires Call -> review retained
    const umpCallBall = makeBallEvent(st, {
      dismissal: { type: 'LBW' },
      drs: {
        reviewable: true,
        onFieldCall: 'OUT',
        trueOutcome: 'OUT',
        frontFootNoBall: false,
        ultraEdgeSamples: new Array(64).fill(0.05),
        edgeDetected: false,
        hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'UMPIRES_CALL', projectedPoints: [] },
        finalDecision: 'OUT',
        reviewRetained: true,
      },
    });
    st = applyBallOutcome(st, umpCallBall, { deferDrs: true });
    st = requestDrsReview(st, umpCallBall.ballId, battingSide);
    expect(getCurrentInnings(st).drsReviewsRemainingBatting).toBe(2); // retained!
    st = selectNewBatter(st, st.config.homeTeam.players[3]!.cardId);

    // 3. Upheld -> decrements batting reviews by 1
    const upheldBall = makeBallEvent(st, {
      dismissal: { type: 'LBW' },
      drs: {
        reviewable: true,
        onFieldCall: 'OUT',
        trueOutcome: 'OUT',
        frontFootNoBall: false,
        ultraEdgeSamples: new Array(64).fill(0.05),
        edgeDetected: false,
        hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'HITTING', projectedPoints: [] },
        finalDecision: 'OUT',
        reviewRetained: false,
      },
    });
    st = applyBallOutcome(st, upheldBall, { deferDrs: true });
    st = requestDrsReview(st, upheldBall.ballId, battingSide);
    expect(getCurrentInnings(st).drsReviewsRemainingBatting).toBe(1); // decremented!

    // 4. Decline keeps reviews intact
    st = selectNewBatter(st, st.config.homeTeam.players[4]!.cardId);
    const declBall = makeBallEvent(st, {
      dismissal: { type: 'LBW' },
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
    });
    st = applyBallOutcome(st, declBall, { deferDrs: true });
    st = declineDrsReview(st, declBall.ballId, battingSide);
    expect(getCurrentInnings(st).drsReviewsRemainingBatting).toBe(1);
    expect(st.pendingDrs).toBeNull();
  });

  it('escalates tied match into Super Over tie-breaker and resolves canonical winner + summary', () => {
    let st = applyTossDecision(createMatchState(makeConfig({ format: 'SUPER_OVER' })), 'HOME', 'BAT');
    // Innings 1: 12 runs in 6 balls
    for (let i = 0; i < 6; i++) {
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 2 }));
    }
    expect(st.phase).toBe('INNINGS_BREAK');

    st = advanceAfterInningsBreak(st);
    // Innings 2: tie at 12 runs!
    for (let i = 0; i < 6; i++) {
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 2 }));
    }
    expect(st.phase).toBe('SUPER_OVER_SETUP');
    expect(st.isSuperOverTieBreaker).toBe(true);

    // Super Over Innings 3: 6 runs
    st = advanceAfterInningsBreak(st);
    expect(getCurrentInnings(st).inningsNumber).toBe(3);
    for (let i = 0; i < 6; i++) {
      st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 1 }));
    }
    expect(st.phase).toBe('INNINGS_BREAK');

    // Super Over Innings 4: chase down with 6+4
    st = advanceAfterInningsBreak(st);
    expect(getCurrentInnings(st).inningsNumber).toBe(4);
    st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 6, isBoundarySix: true }));
    st = applyBallOutcome(st, makeBallEvent(st, { runsOffBat: 4, isBoundaryFour: true }));
    expect(isMatchComplete(st)).toBe(true);
    expect(st.winner).toBe('HOME');

    const summary = computeMatchSummary(st, 'HOME');
    expect(summary.wentToSuperOver).toBe(true);
    expect(summary.userWon).toBe(true);
    expect(summary.playerOfMatchId).toBeTruthy();

    // Forfeit also completes cleanly
    const ff = forfeitMatch(applyTossDecision(createMatchState(makeConfig()), 'HOME', 'BAT'), 'HOME');
    expect(isMatchComplete(ff)).toBe(true);
    expect(ff.winner).toBe('AWAY');
  });
});

describe('4-tier adaptive AI (ROOKIE, CLUB, PRO, LEGEND)', () => {
  it('chooses valid toss decisions, legal field presets, eligible bowlers & batters', () => {
    const base = createMatchState(makeConfig({ format: 'T20', pitchType: 'GREEN_SEAMER', timeOfDay: 'DYNAMIC_DUSK_TO_NIGHT' }));
    expect(chooseAiTossDecision(base, 'LEGEND')).toBe('BOWL');
    expect(chooseAiTossDecision(base, 'ROOKIE')).toBe('BAT');

    const live = applyTossDecision(base, 'HOME', 'BAT');
    const stadium = getStadiumById(live.config.stadiumId);
    const striker = getCurrentStriker(live);
    for (const tier of ['ROOKIE', 'CLUB', 'PRO', 'LEGEND'] as const) {
      const preset = chooseAiFieldPreset(live, tier);
      const { validation } = setActiveField(live, preset);
      expect(validation.valid, `${tier} picked illegal preset ${preset} for ${striker.battingHand} @ ${stadium.id}`).toBe(true);
      expect(chooseAiNextBowler(live, tier)).toBeTruthy();
      expect(chooseAiNextBatter(live, tier)).toBeTruthy();
      const bowl = chooseAiBowlInput(live, tier, 100);
      const bat = chooseAiBatInput(live, bowl, tier, 200);
      expect(bat.shotAngleDeg).toBeGreaterThanOrEqual(0);
      expect(bat.shotAngleDeg).toBeLessThan(360);
    }
  });

  it('produces tighter batting timing noise & higher correct DRS review rate on LEGEND vs ROOKIE', () => {
    const live = applyTossDecision(createMatchState(makeConfig({ format: 'T20' })), 'HOME', 'BAT');
    const bowl: BowlInput = {
      deliveryType: 'FAST_STRAIGHT',
      pitchX: 0.05,
      pitchY: 3.4,
      seamOrRevDial: 0.6,
      paceEffort: 0.85,
      releaseTiming: 0,
      aftertouchX: 0,
      fieldPreset: 'POWERPLAY_ATTACK',
    };

    let rookieAbsErr = 0;
    let legendAbsErr = 0;
    for (let i = 0; i < 60; i++) {
      rookieAbsErr += Math.abs(chooseAiBatInput(live, bowl, 'ROOKIE', i + 1).timingDeltaMs);
      legendAbsErr += Math.abs(chooseAiBatInput(live, bowl, 'LEGEND', i + 1).timingDeltaMs);
    }
    expect(legendAbsErr).toBeLessThan(rookieAbsErr);

    // DRS review accuracy on clearly wrong on-field call
    let drsState = applyBallOutcome(
      live,
      makeBallEvent(live, {
        dismissal: { type: 'LBW' },
        drs: {
          reviewable: true,
          onFieldCall: 'OUT',
          trueOutcome: 'NOT_OUT',
          frontFootNoBall: false,
          ultraEdgeSamples: new Array(64).fill(0.05),
          edgeDetected: false,
          hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'MISSING', projectedPoints: [] },
          finalDecision: 'NOT_OUT',
          reviewRetained: true,
        },
      }),
      { deferDrs: true }
    );
    let rookieYes = 0;
    let legendYes = 0;
    for (let i = 0; i < 200; i++) {
      if (chooseAiDrsDecision(drsState, drsState.pendingDrs!, 'ROOKIE', i + 10)) rookieYes += 1;
      if (chooseAiDrsDecision(drsState, drsState.pendingDrs!, 'LEGEND', i + 10)) legendYes += 1;
    }
    expect(legendYes).toBeGreaterThan(rookieYes);
  });
});
