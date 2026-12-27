import {
  getEffectiveBatBonus,
  getPitchConfig,
  getStadiumById,
  getTraitById,
  isPaceBowler,
} from './catalog.js';
import {
  BALL_AGING_CONSTANTS,
  CONFIDENCE_CONSTANTS,
  DEFAULT_ROUGH_PATCHES,
  DEFAULT_TIMESTAMP_ISO,
  DRS_PROMPT_SECONDS,
  FORMAT_CONFIGS,
  STAMINA_CONSTANTS,
} from './constants.js';
import { buildDrsData } from './drs.js';
import {
  getPresetFieldCoords,
  solveFieldIntercept,
  validateField,
} from './fielding.js';
import {
  computeRoughPatchWear,
  simulateBallPhysics,
} from './physics.js';
import { createRng, deriveBallSeed, hashStringToSeed } from './rng.js';
import type {
  BallEvent,
  BatInput,
  BatterInningsStats,
  BowlInput,
  BowlerInningsStats,
  CrateType,
  DismissalType,
  FieldPresetId,
  FieldValidationResult,
  FielderCoord,
  InningsState,
  MatchConfig,
  MatchPlayerSnapshot,
  MatchState,
  MatchSummary,
  RoughPatch,
  TeamLineup,
  TeamSide,
  TossChoice,
} from './types.js';

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function getTeamBySide(config: MatchConfig, side: TeamSide): TeamLineup {
  return side === 'HOME' ? config.homeTeam : config.awayTeam;
}

function getOtherSide(side: TeamSide): TeamSide {
  return side === 'HOME' ? 'AWAY' : 'HOME';
}

function sumTraitModifier(traitIds: readonly string[], key: 'catchRadiusPct' | 'throwSpeedPct'): number {
  let total = 0;
  for (const id of traitIds) {
    const val = getTraitById(id)?.modifiers[key];
    if (typeof val === 'number') total += val;
  }
  return total;
}

function initBatterStats(player: MatchPlayerSnapshot): BatterInningsStats {
  return {
    playerId: player.cardId,
    name: player.name,
    shortName: player.shortName,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    isOut: false,
    confidence: CONFIDENCE_CONSTANTS.initial,
    ballsFacedInMatchZones: [],
    wagonWheel: [],
  };
}

function initBowlerStats(player: MatchPlayerSnapshot): BowlerInningsStats {
  return {
    playerId: player.cardId,
    name: player.name,
    shortName: player.shortName,
    style: player.bowlerStyle,
    legalBalls: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
    dotBalls: 0,
    economy: 0,
    stamina: STAMINA_CONSTANTS.initial,
    currentRunBalls: 0,
    consecutiveHatTrickWickets: 0,
  };
}

function pickOpeningBowler(team: TeamLineup): MatchPlayerSnapshot {
  const specialist = team.players.find((p) => p.role === 'PACE')
    ?? team.players.find((p) => p.role === 'ALL_ROUNDER')
    ?? team.players.find((p) => p.role === 'SPIN')
    ?? team.players[team.players.length - 1]!;
  return specialist;
}

function computeDewActive(config: MatchConfig, inningsNumber: 1 | 2 | 3 | 4): boolean {
  if (inningsNumber === 1) return false;
  return config.timeOfDay === 'DYNAMIC_DUSK_TO_NIGHT' || config.timeOfDay === 'NIGHT';
}

function createInningsState(
  config: MatchConfig,
  inningsNumber: 1 | 2 | 3 | 4,
  battingSide: TeamSide,
  targetRuns: number | null,
  isSuperOver: boolean,
  carriedRoughPatches: readonly RoughPatch[]
): InningsState {
  const battingTeam = getTeamBySide(config, battingSide);
  const bowlingSide = getOtherSide(battingSide);
  const bowlingTeam = getTeamBySide(config, bowlingSide);
  const formatCfg = FORMAT_CONFIGS[config.format];
  const reviews =
    config.drsReviewsOverride !== undefined
      ? Math.max(0, Math.floor(config.drsReviewsOverride))
      : isSuperOver
        ? FORMAT_CONFIGS.SUPER_OVER.drsReviewsPerInnings
        : formatCfg.drsReviewsPerInnings;

  const opener1 = battingTeam.players[0]!;
  const opener2 = battingTeam.players[1]!;
  const openingBowler = pickOpeningBowler(bowlingTeam);

  const batterStats: Record<string, BatterInningsStats> = {};
  for (const p of battingTeam.players) {
    batterStats[p.cardId] = initBatterStats(p);
  }
  const bowlerStats: Record<string, BowlerInningsStats> = {};
  for (const p of bowlingTeam.players) {
    bowlerStats[p.cardId] = initBowlerStats(p);
  }

  const preset: FieldPresetId = 'POWERPLAY_ATTACK';
  const activeFieldCoords = getPresetFieldCoords(
    preset,
    opener1.battingHand,
    bowlingTeam.customFields
  );

  return {
    inningsNumber,
    isSuperOver,
    battingSide,
    bowlingSide,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    maxBalls: isSuperOver ? 6 : formatCfg.maxLegalBalls,
    maxWickets: isSuperOver ? 2 : formatCfg.maxWickets,
    targetRuns,
    ballShine: BALL_AGING_CONSTANTS.initialShine,
    dewActive: computeDewActive(config, inningsNumber),
    drsReviewsRemainingBatting: reviews,
    drsReviewsRemainingBowling: reviews,
    strikerId: opener1.cardId,
    nonStrikerId: opener2.cardId,
    currentBowlerId: openingBowler.cardId,
    previousBowlerId: null,
    freeHitNextBall: false,
    activeFieldPreset: preset,
    activeFieldCoords,
    batterStats,
    bowlerStats,
    roughPatches: carriedRoughPatches.map((p) => ({ ...p })),
    balls: [],
    overRunsHistory: [],
    overWicketsHistory: [],
    fallOfWickets: [],
    extras: {
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
      total: 0,
    },
    ended: false,
  };
}

export function createMatchState(
  config: MatchConfig,
  nowIso = DEFAULT_TIMESTAMP_ISO
): MatchState {
  const tossWinner: TeamSide =
    hashStringToSeed(`${config.matchId}|toss|${config.seed}`) % 2 === 0 ? 'HOME' : 'AWAY';

  return {
    config: cloneData(config),
    phase: 'TOSS',
    tossWinner,
    tossChoice: null,
    currentInningsIndex: 0,
    innings: [],
    isSuperOverTieBreaker: false,
    turnSeq: 0,
    ballCounter: 0,
    pendingFieldPreset: 'POWERPLAY_ATTACK',
    pendingDrs: null,
    lastBall: null,
    winner: null,
    resultText: null,
    startedAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export function applyTossDecision(
  state: MatchState,
  winner: TeamSide,
  choice: TossChoice,
  nowIso = state.updatedAtIso
): MatchState {
  const next = cloneData(state);
  const battingFirst: TeamSide = choice === 'BAT' ? winner : getOtherSide(winner);
  const isSuperOver = next.config.format === 'SUPER_OVER';
  const innings1 = createInningsState(
    next.config,
    1,
    battingFirst,
    null,
    isSuperOver,
    DEFAULT_ROUGH_PATCHES
  );

  next.tossWinner = winner;
  next.tossChoice = choice;
  next.innings = [innings1];
  next.currentInningsIndex = 0;
  next.phase = 'AWAIT_BOWL';
  next.pendingFieldPreset = innings1.activeFieldPreset;
  next.pendingCustomField = undefined;
  next.turnSeq += 1;
  next.updatedAtIso = nowIso;
  return next;
}

export function getCurrentInnings(state: MatchState): InningsState {
  const inn = state.innings[state.currentInningsIndex];
  if (!inn) {
    throw new Error('Match has no active innings (applyTossDecision has not run yet)');
  }
  return inn;
}

export function getBattingTeam(state: MatchState): TeamLineup {
  return getTeamBySide(state.config, getCurrentInnings(state).battingSide);
}

export function getBowlingTeam(state: MatchState): TeamLineup {
  return getTeamBySide(state.config, getCurrentInnings(state).bowlingSide);
}

export function getCurrentStriker(state: MatchState): MatchPlayerSnapshot {
  const inn = getCurrentInnings(state);
  const team = getBattingTeam(state);
  return team.players.find((p) => p.cardId === inn.strikerId) ?? team.players[0]!;
}

export function getCurrentNonStriker(state: MatchState): MatchPlayerSnapshot {
  const inn = getCurrentInnings(state);
  const team = getBattingTeam(state);
  return team.players.find((p) => p.cardId === inn.nonStrikerId) ?? team.players[1]!;
}

export function getCurrentBowler(state: MatchState): MatchPlayerSnapshot {
  const inn = getCurrentInnings(state);
  const team = getBowlingTeam(state);
  return team.players.find((p) => p.cardId === inn.currentBowlerId) ?? team.players[team.players.length - 1]!;
}

export function getAvailableBatters(state: MatchState): MatchPlayerSnapshot[] {
  const inn = getCurrentInnings(state);
  const team = getBattingTeam(state);
  return team.players.filter((p) => {
    if (p.cardId === inn.strikerId || p.cardId === inn.nonStrikerId) return false;
    return !inn.batterStats[p.cardId]?.isOut;
  });
}

export function getAvailableBowlers(state: MatchState): MatchPlayerSnapshot[] {
  const inn = getCurrentInnings(state);
  const team = getBowlingTeam(state);
  const maxOvers = inn.isSuperOver ? 1 : FORMAT_CONFIGS[state.config.format].maxOversPerBowler;
  const maxBalls = maxOvers * 6;

  const eligible = team.players.filter((p) => {
    if (p.isWicketKeeper) return false;
    if (p.cardId === inn.previousBowlerId) return false;
    const stats = inn.bowlerStats[p.cardId];
    return (stats?.legalBalls ?? 0) < maxBalls;
  });

  if (eligible.length > 0) return eligible;
  // Fallback if squad exhausted constraints (never deadlock match state)
  return team.players.filter((p) => p.cardId !== inn.previousBowlerId && !p.isWicketKeeper);
}

export function isPowerplayOver(state: MatchState): boolean {
  const inn = getCurrentInnings(state);
  if (inn.isSuperOver) return true;
  const ppOvers = FORMAT_CONFIGS[state.config.format].powerplayOvers;
  return Math.floor(inn.legalBalls / 6) < ppOvers;
}

export function formatOvers(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function getCurrentRunRate(innings: InningsState): number {
  if (innings.legalBalls <= 0) return 0;
  return Number(((innings.runs / innings.legalBalls) * 6).toFixed(2));
}

export function getRequiredRunRate(innings: InningsState): number | null {
  if (innings.targetRuns === null) return null;
  const remainingRuns = Math.max(0, innings.targetRuns - innings.runs);
  const remainingBalls = Math.max(0, innings.maxBalls - innings.legalBalls);
  if (remainingRuns === 0) return 0;
  if (remainingBalls === 0) return null;
  return Number(((remainingRuns / remainingBalls) * 6).toFixed(2));
}

export function setActiveField(
  state: MatchState,
  presetId: FieldPresetId,
  customField?: FielderCoord[]
): { state: MatchState; validation: FieldValidationResult } {
  const inn = getCurrentInnings(state);
  const striker = getCurrentStriker(state);
  const bowlingTeam = getBowlingTeam(state);
  const stadium = getStadiumById(state.config.stadiumId);

  const coords =
    customField && customField.length > 0
      ? customField.map((f) => ({ ...f }))
      : getPresetFieldCoords(presetId, striker.battingHand, bowlingTeam.customFields);

  const validation = validateField(coords, isPowerplayOver(state), striker.battingHand, stadium);
  if (!validation.valid) {
    return { state, validation };
  }

  const next = cloneData(state);
  const nextInn = getCurrentInnings(next);
  nextInn.activeFieldPreset = presetId;
  nextInn.activeFieldCoords = coords;
  next.pendingFieldPreset = presetId;
  next.pendingCustomField = customField ? coords : undefined;
  next.turnSeq += 1;
  return { state: next, validation };
}

export function selectNewBowler(state: MatchState, bowlerId: string): MatchState {
  const next = cloneData(state);
  const inn = getCurrentInnings(next);
  const bowlingTeam = getBowlingTeam(next);
  const exists = bowlingTeam.players.find((p) => p.cardId === bowlerId);
  if (!exists) {
    throw new Error(`Bowler ${bowlerId} is not in the bowling lineup`);
  }
  const available = getAvailableBowlers(state);
  if (available.length > 0 && !available.some((b) => b.cardId === bowlerId)) {
    throw new Error(`Bowler ${bowlerId} is ineligible to bowl this over`);
  }

  inn.currentBowlerId = bowlerId;
  if (!inn.bowlerStats[bowlerId]) {
    inn.bowlerStats[bowlerId] = initBowlerStats(exists);
  }
  next.phase = 'AWAIT_BOWL';
  next.turnSeq += 1;
  return next;
}

export function selectNewBatter(state: MatchState, batterId: string): MatchState {
  const next = cloneData(state);
  const inn = getCurrentInnings(next);
  const battingTeam = getBattingTeam(next);
  const batter = battingTeam.players.find((p) => p.cardId === batterId);
  if (!batter) {
    throw new Error(`Batter ${batterId} is not in the batting lineup`);
  }
  if (inn.batterStats[batterId]?.isOut) {
    throw new Error(`Batter ${batterId} is already out`);
  }

  if (inn.batterStats[inn.strikerId]?.isOut) {
    inn.strikerId = batterId;
  } else {
    inn.nonStrikerId = batterId;
  }

  // Re-mirror preset field if striker handedness changed
  if (
    inn.activeFieldPreset !== 'CUSTOM_1' &&
    inn.activeFieldPreset !== 'CUSTOM_2' &&
    inn.activeFieldPreset !== 'CUSTOM_3'
  ) {
    const bowlingTeam = getBowlingTeam(next);
    inn.activeFieldCoords = getPresetFieldCoords(
      inn.activeFieldPreset,
      batter.battingHand,
      bowlingTeam.customFields
    );
  }

  // Wait: if the wicket fell on the last ball of an over, bowler selection comes next
  if (inn.legalBalls > 0 && inn.legalBalls % 6 === 0 && !inn.ended) {
    next.phase = 'SELECT_BOWLER';
  } else {
    next.phase = 'AWAIT_BOWL';
  }
  next.turnSeq += 1;
  return next;
}

function buildCommentary(
  batterName: string,
  bowlerName: string,
  runsOffBat: number,
  isBoundaryFour: boolean,
  isBoundarySix: boolean,
  isWide: boolean,
  isNoBall: boolean,
  extraType: BallEvent['extraType'],
  extraRuns: number,
  dismissalType: DismissalType | undefined,
  shotAnimStyle: BallEvent['shotAnimStyle'],
  reverseSwingActive: boolean,
  isFreeHit: boolean
): string {
  const prefix = isFreeHit ? 'FREE HIT! ' : '';
  if (dismissalType === 'BOWLED') {
    return `${prefix}TIMBER! ${bowlerName} castles ${batterName}${reverseSwingActive ? ' with roaring reverse swing!' : '!'}`;
  }
  if (dismissalType === 'LBW') {
    return `${prefix}Trapped in front! ${bowlerName} gets the nod against ${batterName} — LBW!`;
  }
  if (dismissalType === 'CAUGHT') {
    return `${prefix}In the air and TAKEN! ${batterName} departs off ${bowlerName}!`;
  }
  if (dismissalType === 'STUMPED') {
    return `${prefix}Lightning glovework! ${batterName} stranded down the track — STUMPED!`;
  }
  if (dismissalType === 'RUN_OUT') {
    return `${prefix}Direct hit panic! ${batterName} is caught short — RUN OUT!`;
  }
  if (isNoBall) {
    return `${prefix}NO BALL from ${bowlerName}!${runsOffBat > 0 ? ` ${batterName} still puts it away for ${runsOffBat}!` : ''} Free Hit coming up!`;
  }
  if (isWide) {
    return `${prefix}Wide down the tramline by ${bowlerName}. Extra run added.`;
  }
  if (extraType === 'LB') {
    return `${prefix}Off the pads, they pinch ${extraRuns} leg-bye${extraRuns > 1 ? 's' : ''}.`;
  }
  if (extraType === 'B') {
    return `${prefix}Past the bat and keeper — ${extraRuns} bye${extraRuns > 1 ? 's' : ''} taken.`;
  }
  if (isBoundarySix) {
    return `${prefix}MAXIMUM! ${batterName} launches a huge ${shotAnimStyle.replace(/_/g, ' ').toLowerCase()} into the stands!`;
  }
  if (isBoundaryFour) {
    return `${prefix}FOUR! Crisp ${shotAnimStyle.replace(/_/g, ' ').toLowerCase()} racing to the rope!`;
  }
  if (runsOffBat > 0) {
    return `${prefix}${batterName} works it away for ${runsOffBat} run${runsOffBat > 1 ? 's' : ''}.`;
  }
  return `${prefix}Dot ball. ${bowlerName} keeps ${batterName} quiet.`;
}

export function resolveBall(
  state: MatchState,
  bowl: BowlInput,
  bat: BatInput,
  options?: { nowIso?: string; nowMs?: number; ballSeed?: number }
): BallEvent {
  const inn = getCurrentInnings(state);
  const battingTeam = getBattingTeam(state);
  const bowlingTeam = getBowlingTeam(state);
  const striker = getCurrentStriker(state);
  const bowler = getCurrentBowler(state);
  const stadium = getStadiumById(state.config.stadiumId);
  const pitch = getPitchConfig(state.config.pitchType);
  const batBonus = getEffectiveBatBonus(battingTeam.equippedBatId, battingTeam.equippedBatLevel);
  const strikerStats = inn.batterStats[striker.cardId]!;
  const bowlerStats = inn.bowlerStats[bowler.cardId]!;

  const seed =
    options?.ballSeed !== undefined
      ? options.ballSeed >>> 0
      : deriveBallSeed(state.config.seed, inn.inningsNumber, state.ballCounter);
  const rng = createRng(seed);
  const ballId = `${state.config.matchId}-i${inn.inningsNumber}-b${state.ballCounter + 1}`;
  const isFreeHit = inn.freeHitNextBall;

  // Use submitted field if valid, otherwise active field
  let activeField = inn.activeFieldCoords;
  if (bowl.customField && bowl.customField.length === 9) {
    const check = validateField(bowl.customField, isPowerplayOver(state), striker.battingHand, stadium);
    if (check.valid) activeField = bowl.customField;
  } else if (bowl.fieldPreset !== inn.activeFieldPreset) {
    const presetCoords = getPresetFieldCoords(bowl.fieldPreset, striker.battingHand, bowlingTeam.customFields);
    const check = validateField(presetCoords, isPowerplayOver(state), striker.battingHand, stadium);
    if (check.valid) activeField = presetCoords;
  }

  const physics = simulateBallPhysics(
    {
      bowl,
      bat,
      batter: striker,
      bowler,
      batBonus,
      stadium,
      pitch,
      ballShine: inn.ballShine,
      dewActive: inn.dewActive,
      bowlerStamina: bowlerStats.stamina,
      batterConfidence: strikerStats.confidence,
      roughPatches: inn.roughPatches,
      isFreeHit,
      overNumber: Math.floor(inn.legalBalls / 6),
      ballId,
      seed,
    },
    rng
  );

  // Team fielding trait aggregation (best specialist bonuses scaled conservatively)
  const avgFielding =
    bowlingTeam.players.reduce((sum, p) => sum + p.stats.fielding, 0) / bowlingTeam.players.length;
  const maxCatchRadiusBonus = Math.max(
    0,
    ...bowlingTeam.players.map((p) => sumTraitModifier(p.activeTraitIds, 'catchRadiusPct'))
  );
  const maxThrowSpeedBonus = Math.max(
    0,
    ...bowlingTeam.players.map((p) => sumTraitModifier(p.activeTraitIds, 'throwSpeedPct'))
  );

  let runsOffBat = 0;
  let extraRuns = 0;
  let extraType: BallEvent['extraType'];
  let isBoundaryFour = false;
  let isBoundarySix = false;
  let dismissal: BallEvent['dismissal'];
  let drs: BallEvent['drs'];

  if (physics.isNoBall) {
    extraType = 'NB';
    extraRuns = 1;
  } else if (physics.isWide) {
    extraType = 'WD';
    extraRuns = 1;
  }

  // Handle contact shots & field intercept
  if (physics.ballContactMade && !physics.isThinEdge && !physics.isWide) {
    const intercept = solveFieldIntercept({
      hitTrajectory: physics.hitTrajectory,
      landingPoint: physics.landingPoint,
      fielders: activeField,
      stadium,
      pitch,
      attemptedRuns: bat.attemptedRuns,
      triggerDive: bat.triggerDive,
      isLofted: physics.isLofted,
      isThickEdge: physics.isThickEdge,
      isThinEdge: physics.isThinEdge,
      batterRunningSpeed: striker.stats.runningSpeed,
      fieldingRating: avgFielding,
      catchRadiusBonusPct: maxCatchRadiusBonus,
      throwSpeedBonusPct: maxThrowSpeedBonus,
      isFreeHit,
      rng,
    });

    if (intercept.caught && !isFreeHit && !physics.isNoBall) {
      dismissal = { type: 'CAUGHT', fielderId: intercept.fielderId };
    } else if (intercept.runOut) {
      // RUN_OUT is valid even on a Free Hit or No-Ball!
      runsOffBat = intercept.runsCompleted;
      dismissal = { type: 'RUN_OUT', fielderId: intercept.fielderId };
    } else {
      runsOffBat = intercept.runsCompleted;
      isBoundaryFour = intercept.isBoundaryFour;
      isBoundarySix = intercept.isBoundarySix;
    }
  } else if (physics.caughtBehindCandidate && !physics.isWide) {
    const drsResult = buildDrsData({
      physics,
      bowl,
      strikerHand: striker.battingHand,
      appealType: 'CAUGHT_BEHIND',
      isFreeHit: isFreeHit || physics.isNoBall,
      rng,
    });
    drs = drsResult;
    if (drsResult.onFieldCall === 'OUT' && !isFreeHit && !physics.isNoBall) {
      const keeper = bowlingTeam.players.find((p) => p.isWicketKeeper);
      dismissal = { type: 'CAUGHT', fielderId: keeper?.cardId };
    }
  } else if (physics.hitsStumpsUnplayed && !isFreeHit && !physics.isNoBall) {
    dismissal = { type: 'BOWLED' };
  } else if (physics.lbwCandidate && !physics.isWide) {
    const drsResult = buildDrsData({
      physics,
      bowl,
      strikerHand: striker.battingHand,
      appealType: 'LBW',
      isFreeHit: isFreeHit || physics.isNoBall,
      rng,
    });
    drs = drsResult;
    if (drsResult.onFieldCall === 'OUT' && !isFreeHit && !physics.isNoBall) {
      dismissal = { type: 'LBW' };
    } else if (bat.attemptedRuns > 0 && !physics.isNoBall) {
      extraType = 'LB';
      extraRuns = Math.max(1, Math.min(2, Math.round(bat.attemptedRuns)));
    }
  } else if (physics.stumpingCandidate && !isFreeHit && !physics.isNoBall) {
    const keeper = bowlingTeam.players.find((p) => p.isWicketKeeper);
    const stumpProb = Math.min(0.82, 0.42 + ((keeper?.stats.fielding ?? 70) - 50) * 0.006);
    if (rng.chance(stumpProb)) {
      dismissal = { type: 'STUMPED', fielderId: keeper?.cardId };
    }
  } else if (!physics.ballContactMade && !physics.isWide && !physics.isNoBall && bat.attemptedRuns > 0 && bat.shotPace !== 'DEFEND') {
    const byeRuns = Math.max(1, Math.min(2, Math.round(bat.attemptedRuns)));
    extraType = 'B';
    extraRuns = byeRuns;
  }

  const isLegalDelivery = !physics.isNoBall && !physics.isWide;
  const overNumber = Math.floor(inn.legalBalls / 6);
  const ballInOver = isLegalDelivery ? (inn.legalBalls % 6) + 1 : (inn.legalBalls % 6) + 1;
  const totalRunsAdded = runsOffBat + extraRuns;

  const trajectoryPoints =
    physics.hitTrajectory.length > 0
      ? [...physics.deliveryTrajectory.slice(0, -3), ...physics.hitTrajectory]
      : physics.deliveryTrajectory;

  return {
    ballId,
    seed,
    bowl: cloneData(bowl),
    bat: cloneData(bat),
    shotAnimStyle: physics.shotAnimStyle,
    speedKph: physics.speedKph,
    rpmSpin: physics.rpmSpin,
    swingDeg: physics.swingDeg,
    spinDeg: physics.spinDeg,
    footworkMatch: physics.footworkMatch,
    timingGrade: physics.timingGrade,
    isNoBall: physics.isNoBall,
    isWide: physics.isWide,
    isFreeHit,
    runsOffBat,
    extraRuns,
    ...(extraType ? { extraType } : {}),
    isBoundaryFour,
    isBoundarySix,
    ...(dismissal ? { dismissal } : {}),
    ...(drs ? { drs } : {}),
    trajectoryPoints,
    landingPoint: physics.landingPoint,
    commentary: buildCommentary(
      striker.shortName,
      bowler.shortName,
      runsOffBat,
      isBoundaryFour,
      isBoundarySix,
      physics.isWide,
      physics.isNoBall,
      extraType,
      extraRuns,
      dismissal?.type,
      physics.shotAnimStyle,
      physics.reverseSwingActive,
      isFreeHit
    ),
    inningsNumber: inn.inningsNumber,
    isSuperOver: inn.isSuperOver,
    overNumber,
    ballInOver,
    isLegalDelivery,
    batterId: striker.cardId,
    bowlerId: bowler.cardId,
    teamScoreAfter: inn.runs + totalRunsAdded,
    wicketsAfter: inn.wickets + (dismissal ? 1 : 0),
    drsRequested: false,
    timestampIso: options?.nowIso ?? state.updatedAtIso,
  };
}

function updateRates(batter: BatterInningsStats, bowler: BowlerInningsStats): void {
  batter.strikeRate =
    batter.balls > 0 ? Number(((batter.runs / batter.balls) * 100).toFixed(1)) : 0;
  bowler.economy =
    bowler.legalBalls > 0 ? Number(((bowler.runsConceded / bowler.legalBalls) * 6).toFixed(2)) : 0;
}

function finalizeBallTransition(next: MatchState, ball: BallEvent, nowIso: string): MatchState {
  const inn = getCurrentInnings(next);
  const completedOver = ball.isLegalDelivery && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  const bowlerStats = inn.bowlerStats[ball.bowlerId]!;

  // Maiden & rest-over recovery at end of over
  if (completedOver) {
    if (bowlerStats.currentRunBalls === 0) {
      bowlerStats.maidens += 1;
    }
    const overIdx = Math.floor(inn.legalBalls / 6) - 1;
    const overBalls = inn.balls.filter((b) => b.overNumber === overIdx);
    inn.overRunsHistory.push(overBalls.reduce((s, b) => s + b.runsOffBat + b.extraRuns, 0));
    inn.overWicketsHistory.push(overBalls.filter((b) => b.dismissal !== undefined).length);

    bowlerStats.currentRunBalls = 0;
    inn.previousBowlerId = inn.currentBowlerId;

    // Rested bowlers recover stamina
    for (const [id, st] of Object.entries(inn.bowlerStats)) {
      if (id !== inn.currentBowlerId) {
        st.stamina = Math.min(STAMINA_CONSTANTS.initial, st.stamina + STAMINA_CONSTANTS.recoveryPerRestOver);
      }
    }
  }

  // Rotate strike on odd runs (bat or byes/leg-byes) and at over completion
  const ranOdd = (ball.runsOffBat + (ball.extraType === 'B' || ball.extraType === 'LB' ? ball.extraRuns : 0)) % 2 === 1;
  if (ranOdd && !ball.dismissal) {
    const tmp = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = tmp;
  }
  if (completedOver) {
    const tmp = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = tmp;
  }

  // Check innings end conditions
  if (inn.targetRuns !== null && inn.runs >= inn.targetRuns) {
    inn.ended = true;
    inn.endReason = 'TARGET_REACHED';
  } else if (inn.wickets >= inn.maxWickets) {
    inn.ended = true;
    inn.endReason = 'ALL_OUT';
  } else if (inn.legalBalls >= inn.maxBalls) {
    inn.ended = true;
    inn.endReason = 'OVERS_COMPLETE';
  }

  if (inn.ended) {
    if (inn.inningsNumber === 1) {
      next.phase = 'INNINGS_BREAK';
    } else if (inn.inningsNumber === 2) {
      const inn1 = next.innings[0]!;
      if (inn.runs > inn1.runs) {
        next.winner = inn.battingSide;
        next.resultText = `${getTeamBySide(next.config, inn.battingSide).name} won by ${inn.maxWickets - inn.wickets} wicket(s)`;
        next.phase = 'MATCH_OVER';
      } else if (inn.runs < inn1.runs) {
        next.winner = inn.bowlingSide;
        next.resultText = `${getTeamBySide(next.config, inn.bowlingSide).name} won by ${inn1.runs - inn.runs} run(s)`;
        next.phase = 'MATCH_OVER';
      } else {
        // Tie -> escalate to Super Over tie-breaker!
        next.isSuperOverTieBreaker = true;
        next.phase = 'SUPER_OVER_SETUP';
        next.resultText = 'Scores level! Super Over Tie-Breaker!';
      }
    } else if (inn.inningsNumber === 3) {
      next.phase = 'INNINGS_BREAK';
    } else {
      const inn3 = next.innings[2]!;
      if (inn.runs > inn3.runs) {
        next.winner = inn.battingSide;
        next.resultText = `${getTeamBySide(next.config, inn.battingSide).name} won the Super Over!`;
      } else if (inn.runs < inn3.runs) {
        next.winner = inn.bowlingSide;
        next.resultText = `${getTeamBySide(next.config, inn.bowlingSide).name} won the Super Over!`;
      } else {
        next.winner = 'TIE';
        next.resultText = 'Match Tied after Super Over!';
      }
      next.phase = 'MATCH_OVER';
    }
  } else if (ball.dismissal) {
    next.phase = 'SELECT_BATTER';
  } else if (completedOver) {
    next.phase = 'SELECT_BOWLER';
  } else {
    next.phase = 'AWAIT_BOWL';
  }

  next.updatedAtIso = nowIso;
  return next;
}

export function applyBallOutcome(
  state: MatchState,
  outcome: BallEvent,
  options?: { deferDrs?: boolean; nowMs?: number; nowIso?: string }
): MatchState {
  const next = cloneData(state);
  const inn = getCurrentInnings(next);
  const ball = cloneData(outcome);
  const nowIso = options?.nowIso ?? ball.timestampIso ?? next.updatedAtIso;
  const nowMs = options?.nowMs ?? 0;

  const batterStats = inn.batterStats[ball.batterId]!;
  const bowlerStats = inn.bowlerStats[ball.bowlerId]!;
  const stadium = getStadiumById(next.config.stadiumId);
  const pitch = getPitchConfig(next.config.pitchType);
  const striker = getCurrentStriker(next);
  const bowler = getCurrentBowler(next);

  // Scoring & extras
  inn.runs += ball.runsOffBat + ball.extraRuns;
  if (!ball.isWide) {
    batterStats.balls += 1;
  }
  batterStats.runs += ball.runsOffBat;
  if (ball.isBoundaryFour) batterStats.fours += 1;
  if (ball.isBoundarySix) batterStats.sixes += 1;

  if (ball.extraType === 'WD') {
    inn.extras.wides += ball.extraRuns;
    inn.extras.total += ball.extraRuns;
    bowlerStats.wides += 1;
    bowlerStats.runsConceded += ball.extraRuns;
    bowlerStats.currentRunBalls += ball.extraRuns;
  } else if (ball.extraType === 'NB') {
    inn.extras.noBalls += ball.extraRuns;
    inn.extras.total += ball.extraRuns;
    bowlerStats.noBalls += 1;
    bowlerStats.runsConceded += ball.extraRuns + ball.runsOffBat;
    bowlerStats.currentRunBalls += ball.extraRuns + ball.runsOffBat;
  } else if (ball.extraType === 'B') {
    inn.extras.byes += ball.extraRuns;
    inn.extras.total += ball.extraRuns;
  } else if (ball.extraType === 'LB') {
    inn.extras.legByes += ball.extraRuns;
    inn.extras.total += ball.extraRuns;
  } else {
    bowlerStats.runsConceded += ball.runsOffBat;
    bowlerStats.currentRunBalls += ball.runsOffBat;
  }

  if (ball.isLegalDelivery) {
    inn.legalBalls += 1;
    bowlerStats.legalBalls += 1;
    if (ball.runsOffBat === 0 && ball.extraRuns === 0 && !ball.dismissal) {
      bowlerStats.dotBalls += 1;
    }
  }

  // Free Hit carry-over law (R-15)
  if (ball.isNoBall) {
    inn.freeHitNextBall = true;
  } else if (ball.isWide && ball.isFreeHit) {
    inn.freeHitNextBall = true;
  } else if (ball.isLegalDelivery) {
    inn.freeHitNextBall = false;
  }

  // Confidence update
  let confDelta = 0;
  if (ball.isBoundarySix) confDelta = 12;
  else if (ball.isBoundaryFour) confDelta = 9;
  else if (ball.isWide) confDelta = 2;
  else if (ball.timingGrade === 'MISSED') confDelta = -5;
  else if (ball.bat.shotPace === 'DEFEND') confDelta = CONFIDENCE_CONSTANTS.defendGain;
  else if (ball.runsOffBat > 0) confDelta = CONFIDENCE_CONSTANTS.timedGain;
  else confDelta = -2;

  if (confDelta > 0 && striker.activeTraitIds.includes('trait_ice_veins')) {
    confDelta = Math.round(confDelta * 1.25);
  }
  batterStats.confidence = Math.max(0, Math.min(100, batterStats.confidence + confDelta));

  // Batter analytics (wagon wheel + pitch map)
  batterStats.ballsFacedInMatchZones.push({
    pitchX: ball.bowl.pitchX,
    pitchY: ball.bowl.pitchY,
    runs: ball.runsOffBat,
    isWicket: ball.dismissal !== undefined,
  });
  if (ball.runsOffBat > 0 || ball.timingGrade !== 'MISSED') {
    const dist = Math.hypot(ball.landingPoint.x, ball.landingPoint.y);
    batterStats.wagonWheel.push({
      angleDeg: ball.bat.shotAngleDeg,
      distanceM: Number(dist.toFixed(1)),
      runs: ball.runsOffBat,
      isBoundary: ball.isBoundaryFour || ball.isBoundarySix,
    });
  }

  // Ball shine aging & rough patch wear
  const isPacer = isPaceBowler(bowler.bowlerStyle);
  const shineWear = isPacer ? 0.95 + ball.bowl.seamOrRevDial * 0.25 : 0.68;
  inn.ballShine = Number(Math.max(0, inn.ballShine - shineWear).toFixed(2));
  inn.roughPatches = computeRoughPatchWear(
    inn.roughPatches,
    ball.bowl.pitchX,
    ball.bowl.pitchY,
    stadium.roughWearRate * pitch.roughWearMultiplier
  );

  // Bowler stamina drain
  const baseDrain = STAMINA_CONSTANTS.drainPerOver / 6;
  const bouncerExtra = ball.bowl.deliveryType === 'BOUNCER' && ball.bowl.paceEffort > 0.85 ? 1.4 : 0;
  const ironMult = bowler.activeTraitIds.includes('trait_iron_engine') ? 0.78 : 1;
  bowlerStats.stamina = Number(
    Math.max(0, bowlerStats.stamina - (baseDrain + bouncerExtra) * ironMult).toFixed(2)
  );

  // Provisional dismissal handling
  if (ball.dismissal) {
    inn.wickets += 1;
    batterStats.isOut = true;
    batterStats.dismissalType = ball.dismissal.type;
    batterStats.dismissedByBowlerId = ball.dismissal.type === 'RUN_OUT' ? undefined : ball.bowlerId;
    batterStats.dismissedByFielderId = ball.dismissal.fielderId;
    inn.fallOfWickets.push({
      wicket: inn.wickets,
      runs: inn.runs,
      overLabel: formatOvers(inn.legalBalls),
      batterId: ball.batterId,
    });
    if (ball.dismissal.type !== 'RUN_OUT') {
      bowlerStats.wickets += 1;
      bowlerStats.consecutiveHatTrickWickets += 1;
    } else {
      bowlerStats.consecutiveHatTrickWickets = 0;
    }
  } else if (ball.isLegalDelivery) {
    bowlerStats.consecutiveHatTrickWickets = 0;
  }

  updateRates(batterStats, bowlerStats);

  ball.teamScoreAfter = inn.runs;
  ball.wicketsAfter = inn.wickets;
  inn.balls.push(ball);
  next.lastBall = ball;
  next.ballCounter += 1;
  next.turnSeq += 1;

  // DRS prompt gating (deferDrs holds innings-end / wicket-select transitions!)
  if (options?.deferDrs && ball.drs?.reviewable) {
    const reviewingSide =
      ball.drs.onFieldCall === 'OUT' ? inn.battingSide : inn.bowlingSide;
    const reviewsRemaining =
      reviewingSide === inn.battingSide
        ? inn.drsReviewsRemainingBatting
        : inn.drsReviewsRemainingBowling;

    if (reviewsRemaining > 0) {
      next.pendingDrs = {
        ballId: ball.ballId,
        reviewingSide,
        onFieldCall: ball.drs.onFieldCall,
        dismissalType: ball.dismissal?.type,
        appealReason: ball.drs.hawkEye ? 'LBW' : 'CAUGHT_BEHIND',
        reviewsRemaining,
        expiresAtMs: nowMs + DRS_PROMPT_SECONDS * 1000,
      };
      next.phase = 'DRS_PROMPT';
      next.updatedAtIso = nowIso;
      return next;
    }
  }

  return finalizeBallTransition(next, ball, nowIso);
}

export function requestDrsReview(
  state: MatchState,
  ballId: string,
  side: TeamSide,
  nowIso = state.updatedAtIso
): MatchState {
  if (state.phase !== 'DRS_PROMPT' || !state.pendingDrs || state.pendingDrs.ballId !== ballId) {
    throw new Error('No matching DRS review prompt is pending');
  }
  if (state.pendingDrs.reviewingSide !== side) {
    throw new Error(`Team ${side} cannot review this decision`);
  }

  const next = cloneData(state);
  const inn = getCurrentInnings(next);
  const ballIdx = inn.balls.findIndex((b) => b.ballId === ballId);
  const ball = ballIdx >= 0 ? inn.balls[ballIdx] : next.lastBall;
  if (!ball || !ball.drs) {
    throw new Error('Ball DRS payload missing');
  }

  const drs = ball.drs;
  ball.drsRequested = true;
  ball.drsRequestedBy = side;

  // Decrement reviews only when NOT retained (retained on Overturned OR Umpire's Call)
  if (!drs.reviewRetained) {
    if (side === inn.battingSide) {
      inn.drsReviewsRemainingBatting = Math.max(0, inn.drsReviewsRemainingBatting - 1);
    } else {
      inn.drsReviewsRemainingBowling = Math.max(0, inn.drsReviewsRemainingBowling - 1);
    }
  }

  const batterStats = inn.batterStats[ball.batterId]!;
  const bowlerStats = inn.bowlerStats[ball.bowlerId]!;

  // Flip OUT -> NOT_OUT
  if (drs.onFieldCall === 'OUT' && drs.finalDecision === 'NOT_OUT') {
    inn.wickets = Math.max(0, inn.wickets - 1);
    batterStats.isOut = false;
    batterStats.dismissalType = undefined;
    batterStats.dismissedByBowlerId = undefined;
    batterStats.dismissedByFielderId = undefined;
    // Remove matching fall-of-wicket record
    const fowIdx = inn.fallOfWickets.findIndex((f) => f.batterId === ball.batterId);
    if (fowIdx >= 0) {
      inn.fallOfWickets.splice(fowIdx, 1);
    }
    if (ball.dismissal && ball.dismissal.type !== 'RUN_OUT') {
      bowlerStats.wickets = Math.max(0, bowlerStats.wickets - 1);
      bowlerStats.consecutiveHatTrickWickets = Math.max(0, bowlerStats.consecutiveHatTrickWickets - 1);
    }
    ball.dismissal = undefined;

    if (drs.frontFootNoBall && !ball.isNoBall) {
      inn.legalBalls = Math.max(0, inn.legalBalls - 1);
      bowlerStats.legalBalls = Math.max(0, bowlerStats.legalBalls - 1);
      ball.isNoBall = true;
      ball.isLegalDelivery = false;
      ball.extraType = 'NB';
      ball.extraRuns = Math.max(1, ball.extraRuns + 1);
      inn.runs += 1;
      inn.extras.noBalls += 1;
      inn.extras.total += 1;
      bowlerStats.noBalls += 1;
      bowlerStats.runsConceded += 1;
      bowlerStats.currentRunBalls += 1;
      inn.freeHitNextBall = true;
    }

    ball.commentary = `DRS OVERTURNED! ${batterStats.shortName} survives — NOT OUT!${drs.frontFootNoBall ? ' Front-foot NO BALL & Free Hit!' : ''}`;
  } else if (drs.onFieldCall === 'NOT_OUT' && drs.finalDecision === 'OUT') {
    // Flip NOT_OUT -> OUT (revert any runs scored off that dead ball)
    if (ball.runsOffBat > 0) {
      inn.runs = Math.max(0, inn.runs - ball.runsOffBat);
      batterStats.runs = Math.max(0, batterStats.runs - ball.runsOffBat);
      if (ball.isBoundaryFour) batterStats.fours = Math.max(0, batterStats.fours - 1);
      if (ball.isBoundarySix) batterStats.sixes = Math.max(0, batterStats.sixes - 1);
      bowlerStats.runsConceded = Math.max(0, bowlerStats.runsConceded - ball.runsOffBat);
      bowlerStats.currentRunBalls = Math.max(0, bowlerStats.currentRunBalls - ball.runsOffBat);
      ball.runsOffBat = 0;
      ball.isBoundaryFour = false;
      ball.isBoundarySix = false;
    }
    const appealType: DismissalType =
      state.pendingDrs.appealReason === 'LBW' ? 'LBW' : 'CAUGHT';
    inn.wickets += 1;
    batterStats.isOut = true;
    batterStats.dismissalType = appealType;
    batterStats.dismissedByBowlerId = ball.bowlerId;
    inn.fallOfWickets.push({
      wicket: inn.wickets,
      runs: inn.runs,
      overLabel: formatOvers(inn.legalBalls),
      batterId: ball.batterId,
    });
    bowlerStats.wickets += 1;
    bowlerStats.consecutiveHatTrickWickets += 1;
    const keeper = getBowlingTeam(next).players.find((p) => p.isWicketKeeper);
    ball.dismissal =
      appealType === 'CAUGHT'
        ? { type: 'CAUGHT', fielderId: keeper?.cardId }
        : { type: 'LBW' };
    ball.commentary = `DRS OVERTURNED! Big screen lights up RED — ${batterStats.shortName} is OUT (${appealType})!`;
  } else {
    ball.commentary = drs.reviewRetained
      ? `UMPIRE'S CALL! On-field ${drs.onFieldCall} stands — review retained!`
      : `REVIEW LOST! On-field ${drs.onFieldCall} is upheld.`;
  }

  updateRates(batterStats, bowlerStats);
  ball.teamScoreAfter = inn.runs;
  ball.wicketsAfter = inn.wickets;
  next.lastBall = ball;
  if (ballIdx >= 0) {
    inn.balls[ballIdx] = ball;
  }
  next.pendingDrs = null;
  next.turnSeq += 1;

  return finalizeBallTransition(next, ball, nowIso);
}

export function declineDrsReview(
  state: MatchState,
  ballId: string,
  _side: TeamSide,
  nowIso = state.updatedAtIso
): MatchState {
  if (state.phase !== 'DRS_PROMPT' || !state.pendingDrs || state.pendingDrs.ballId !== ballId) {
    throw new Error('No matching DRS review prompt is pending');
  }
  const next = cloneData(state);
  const inn = getCurrentInnings(next);
  const ball = next.lastBall ?? inn.balls[inn.balls.length - 1];
  next.pendingDrs = null;
  next.turnSeq += 1;
  if (!ball) {
    next.phase = 'AWAIT_BOWL';
    next.updatedAtIso = nowIso;
    return next;
  }
  return finalizeBallTransition(next, ball, nowIso);
}

/**
 * Unified helper resolving a pending DRS prompt (either accepted or declined).
 */
export function applyDrsDecision(
  state: MatchState,
  ballId: string,
  side: TeamSide,
  requestReview: boolean,
  nowIso = state.updatedAtIso
): MatchState {
  return requestReview
    ? requestDrsReview(state, ballId, side, nowIso)
    : declineDrsReview(state, ballId, side, nowIso);
}

export function advanceAfterInningsBreak(
  state: MatchState,
  nowIso = state.updatedAtIso
): MatchState {
  const next = cloneData(state);
  const prevInn = getCurrentInnings(next);

  if (next.phase === 'INNINGS_BREAK' && prevInn.inningsNumber === 1) {
    const inn2 = createInningsState(
      next.config,
      2,
      prevInn.bowlingSide,
      prevInn.runs + 1,
      next.config.format === 'SUPER_OVER',
      prevInn.roughPatches
    );
    next.innings.push(inn2);
    next.currentInningsIndex = 1;
    next.phase = 'AWAIT_BOWL';
    next.pendingFieldPreset = inn2.activeFieldPreset;
    next.turnSeq += 1;
    next.updatedAtIso = nowIso;
    return next;
  }

  if (next.phase === 'SUPER_OVER_SETUP') {
    const inn3 = createInningsState(
      next.config,
      3,
      prevInn.battingSide, // team chasing second bats first in Super Over (ICC rule)
      null,
      true,
      prevInn.roughPatches
    );
    next.innings.push(inn3);
    next.currentInningsIndex = 2;
    next.phase = 'AWAIT_BOWL';
    next.pendingFieldPreset = inn3.activeFieldPreset;
    next.turnSeq += 1;
    next.updatedAtIso = nowIso;
    return next;
  }

  if (next.phase === 'INNINGS_BREAK' && prevInn.inningsNumber === 3) {
    const inn4 = createInningsState(
      next.config,
      4,
      prevInn.bowlingSide,
      prevInn.runs + 1,
      true,
      prevInn.roughPatches
    );
    next.innings.push(inn4);
    next.currentInningsIndex = 3;
    next.phase = 'AWAIT_BOWL';
    next.pendingFieldPreset = inn4.activeFieldPreset;
    next.turnSeq += 1;
    next.updatedAtIso = nowIso;
    return next;
  }

  throw new Error(`Cannot advance innings break from phase ${next.phase}`);
}

export function forfeitMatch(
  state: MatchState,
  forfeitingSide: TeamSide,
  nowIso = state.updatedAtIso
): MatchState {
  const next = cloneData(state);
  const inn = next.innings[next.currentInningsIndex];
  if (inn) {
    inn.ended = true;
    inn.endReason = 'FORFEIT';
  }
  const winner = getOtherSide(forfeitingSide);
  next.winner = winner;
  next.resultText = `${getTeamBySide(next.config, winner).name} won by forfeit`;
  next.phase = 'MATCH_OVER';
  next.pendingDrs = null;
  next.turnSeq += 1;
  next.updatedAtIso = nowIso;
  return next;
}

export function isMatchComplete(state: MatchState): boolean {
  return state.phase === 'MATCH_OVER';
}

export function computeMatchSummary(
  state: MatchState,
  userSide: TeamSide,
  rewards?: {
    coinsEarned: number;
    trophiesDelta: number;
    eloDelta: number;
    willowTokensEarned: number;
    crateEarned: CrateType | null;
    milestones: string[];
  }
): MatchSummary {
  const homeInn = state.innings.find((i) => i.battingSide === 'HOME' && !i.isSuperOver)
    ?? state.innings.find((i) => i.battingSide === 'HOME');
  const awayInn = state.innings.find((i) => i.battingSide === 'AWAY' && !i.isSuperOver)
    ?? state.innings.find((i) => i.battingSide === 'AWAY');

  const homeRuns = homeInn?.runs ?? 0;
  const homeWickets = homeInn?.wickets ?? 0;
  const awayRuns = awayInn?.runs ?? 0;
  const awayWickets = awayInn?.wickets ?? 0;

  // Player of the match heuristic (runs + 22*wickets + 5*boundaries)
  const scores: Record<string, { name: string; pts: number }> = {};
  for (const inn of state.innings) {
    for (const b of Object.values(inn.batterStats)) {
      const cur = scores[b.playerId] ?? { name: b.name, pts: 0 };
      cur.pts += b.runs + b.sixes * 4 + b.fours * 2;
      scores[b.playerId] = cur;
    }
    for (const bo of Object.values(inn.bowlerStats)) {
      const cur = scores[bo.playerId] ?? { name: bo.name, pts: 0 };
      cur.pts += bo.wickets * 24 + bo.maidens * 12 + bo.dotBalls * 1.5;
      scores[bo.playerId] = cur;
    }
  }

  let pomId = state.config.homeTeam.players[0]!.cardId;
  let pomName = state.config.homeTeam.players[0]!.name;
  let bestPts = -1;
  for (const [id, entry] of Object.entries(scores)) {
    if (entry.pts > bestPts) {
      bestPts = entry.pts;
      pomId = id;
      pomName = entry.name;
    }
  }

  const winner = state.winner ?? 'TIE';
  return {
    matchId: state.config.matchId,
    completedAtIso: state.updatedAtIso,
    format: state.config.format,
    playMode: state.config.playMode,
    fairPlayMode: state.config.fairPlayMode,
    stadiumId: state.config.stadiumId,
    homeTeamName: state.config.homeTeam.name,
    awayTeamName: state.config.awayTeam.name,
    homeScore: `${homeRuns}/${homeWickets} (${formatOvers(homeInn?.legalBalls ?? 0)})`,
    awayScore: `${awayRuns}/${awayWickets} (${formatOvers(awayInn?.legalBalls ?? 0)})`,
    homeRuns,
    homeWickets,
    awayRuns,
    awayWickets,
    winner,
    userSide,
    userWon: winner === userSide,
    wentToSuperOver: state.isSuperOverTieBreaker || state.innings.some((i) => i.inningsNumber >= 3),
    playerOfMatchId: pomId,
    playerOfMatchName: pomName,
    milestones: rewards?.milestones ?? [],
    coinsEarned: rewards?.coinsEarned ?? 0,
    trophiesDelta: rewards?.trophiesDelta ?? 0,
    eloDelta: rewards?.eloDelta ?? 0,
    willowTokensEarned: rewards?.willowTokensEarned ?? 0,
    crateEarned: rewards?.crateEarned ?? null,
    isTournamentMatch: state.config.isTournamentMatch === true,
  };
}

/**
 * Strips spoilers (trueOutcome, edgeDetected, ultraEdgeSamples, hawkEye, finalDecision, reviewRetained)
 * while DRS_PROMPT is pending so network inspection cannot cheat review decisions (R-04).
 */
export function redactDrsForClient(ball: BallEvent): BallEvent {
  const copy = cloneData(ball);
  if (copy.drs) {
    copy.drs = {
      reviewable: copy.drs.reviewable,
      onFieldCall: copy.drs.onFieldCall,
      trueOutcome: copy.drs.onFieldCall,
      frontFootNoBall: false,
      ultraEdgeSamples: [],
      edgeDetected: false,
      finalDecision: copy.drs.onFieldCall,
      reviewRetained: false,
    };
  }
  return copy;
}
