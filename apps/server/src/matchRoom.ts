import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  DRS_PROMPT_SECONDS,
  FORMAT_CONFIGS,
  RECONNECT_GRACE_MS,
  advanceAfterInningsBreak,
  applyBallOutcome,
  applyTossDecision,
  canonicalizeBowlInput,
  computeMatchSummary,
  createMatchState,
  declineDrsReview,
  evaluateMilestones,
  forfeitMatch,
  getAvailableBatters,
  getAvailableBowlers,
  getBowlingTeam,
  getCurrentInnings,
  getCurrentStriker,
  getPresetFieldCoords,
  getStadiumById,
  isMatchComplete,
  isPowerplayOver,
  isValidCommitHash,
  redactDrsForClient,
  requestDrsReview,
  resolveBall,
  selectNewBatter,
  selectNewBowler,
  setActiveField,
  validateField,
  verifyBowlReveal,
  type BallEvent,
  type BatInput,
  type DrsData,
  type FielderCoord,
  type FieldPresetId,
  type MatchConfig,
  type MatchState,
  type TeamSide,
  type TossChoice,
} from '@pitchcraft/engine';
import type { PitchCraftDb } from './db.js';
import {
  fieldsMatch,
  isValidBatInput,
  isValidBowlInput,
  isValidFieldPreset,
  isValidFielderCoords,
  normalizeCustomField,
  type ErrorCode,
  type ErrorEventPayload,
  type ServerToClientEvents,
  type TurnBatSubmitPayload,
  type TurnBowlCommitPayload,
  type TurnBowlRevealPayload,
  type TurnSelectPlayerPayload,
  type TurnSetFieldPayload,
  type TurnTossChoosePayload,
  type DrsRequestReviewPayload,
} from './protocol.js';

export interface RoomParticipant {
  side: TeamSide;
  playerId: string;
  displayName: string;
  elo: number;
  socketId: string;
  reconnectToken: string;
  disconnectedAtMs: number | null;
  reconnectTimer: NodeJS.Timeout | null;
}

interface PendingCommit {
  commitHash: string;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
  committedAtTurnSeq: number;
}

export type EmitToSocketFn = <E extends keyof ServerToClientEvents>(
  socketId: string,
  event: E,
  payload: Parameters<ServerToClientEvents[E]>[0]
) => void;

export interface MatchRoomOptions {
  matchId: string;
  roomCode?: string;
  config: MatchConfig;
  home: { playerId: string; displayName: string; elo: number; socketId: string };
  away: { playerId: string; displayName: string; elo: number; socketId: string };
  db: PitchCraftDb;
  emitToSocket: EmitToSocketFn;
  onFinished: (room: MatchRoom) => void;
  drsPromptMs?: number;
  reconnectGraceMs?: number;
}

export class MatchRoom {
  public readonly matchId: string;
  public readonly roomCode?: string;
  public readonly config: MatchConfig;
  private readonly db: PitchCraftDb;
  private readonly emitToSocket: EmitToSocketFn;
  private readonly onFinished: (room: MatchRoom) => void;
  private readonly drsPromptMs: number;
  private readonly reconnectGraceMs: number;

  private readonly players: Record<TeamSide, RoomParticipant>;
  private state: MatchState;
  private pendingCommit: PendingCommit | null = null;
  private pendingBat: BatInput | null = null;
  private pendingFullBall: BallEvent | null = null;
  private drsTimer: NodeJS.Timeout | null = null;
  private drsExpiredWhileDisconnected = false;
  private resolvingReveal = false;
  private ended = false;

  constructor(options: MatchRoomOptions) {
    this.matchId = options.matchId;
    this.roomCode = options.roomCode;
    this.config = options.config;
    this.db = options.db;
    this.emitToSocket = options.emitToSocket;
    this.onFinished = options.onFinished;
    this.drsPromptMs = options.drsPromptMs ?? DRS_PROMPT_SECONDS * 1000;
    this.reconnectGraceMs = options.reconnectGraceMs ?? RECONNECT_GRACE_MS;

    this.players = {
      HOME: {
        side: 'HOME',
        playerId: options.home.playerId,
        displayName: options.home.displayName,
        elo: options.home.elo,
        socketId: options.home.socketId,
        reconnectToken: randomBytes(24).toString('hex'),
        disconnectedAtMs: null,
        reconnectTimer: null,
      },
      AWAY: {
        side: 'AWAY',
        playerId: options.away.playerId,
        displayName: options.away.displayName,
        elo: options.away.elo,
        socketId: options.away.socketId,
        reconnectToken: randomBytes(24).toString('hex'),
        disconnectedAtMs: null,
        reconnectTimer: null,
      },
    };

    this.state = createMatchState(this.config, new Date().toISOString());
  }

  public getState(): MatchState {
    return this.state;
  }

  public isEnded(): boolean {
    return this.ended;
  }

  public getParticipantBySide(side: TeamSide): RoomParticipant {
    return this.players[side];
  }

  public getSideBySocket(socketId: string): TeamSide | null {
    if (this.players.HOME.socketId === socketId) return 'HOME';
    if (this.players.AWAY.socketId === socketId) return 'AWAY';
    return null;
  }

  public getSocketIds(): string[] {
    return [this.players.HOME.socketId, this.players.AWAY.socketId];
  }

  private getOpponentSide(side: TeamSide): TeamSide {
    return side === 'HOME' ? 'AWAY' : 'HOME';
  }

  private getActiveSideForPhase(): TeamSide {
    if (this.state.phase === 'TOSS') {
      return this.state.tossWinner;
    }
    if (this.state.phase === 'MATCH_OVER') {
      return 'HOME';
    }
    const innings = getCurrentInnings(this.state);
    switch (this.state.phase) {
      case 'SELECT_BOWLER':
      case 'AWAIT_BOWL':
      case 'AWAIT_REVEAL':
      case 'INNINGS_BREAK':
      case 'SUPER_OVER_SETUP':
        return innings.bowlingSide;
      case 'AWAIT_BAT':
      case 'SELECT_BATTER':
        return innings.battingSide;
      case 'DRS_PROMPT':
      case 'DRS_REVIEW':
        return this.state.pendingDrs?.reviewingSide ?? innings.battingSide;
    }
  }

  private getRedactedState(): MatchState {
    if (this.state.phase !== 'DRS_PROMPT' || !this.state.pendingDrs) {
      return this.state;
    }

    const pendingBallId = this.state.pendingDrs.ballId;
    const redactedLastBall =
      this.state.lastBall && this.state.lastBall.ballId === pendingBallId
        ? redactDrsForClient(this.state.lastBall)
        : this.state.lastBall;

    const redactedInnings = this.state.innings.map((inn) => {
      if (!inn.balls.some((b) => b.ballId === pendingBallId)) return inn;
      return {
        ...inn,
        balls: inn.balls.map((b) => (b.ballId === pendingBallId ? redactDrsForClient(b) : b)),
      };
    });

    return {
      ...this.state,
      lastBall: redactedLastBall,
      innings: redactedInnings,
    };
  }

  private emitError(socketId: string, code: ErrorCode, message: string): void {
    const payload: ErrorEventPayload = { code, message, matchId: this.matchId };
    this.emitToSocket(socketId, 'error:event', payload);
  }

  private emitBoth<E extends keyof ServerToClientEvents>(
    event: E,
    payload: Parameters<ServerToClientEvents[E]>[0]
  ): void {
    if (this.players.HOME.disconnectedAtMs === null) {
      this.emitToSocket(this.players.HOME.socketId, event, payload);
    }
    if (this.players.AWAY.disconnectedAtMs === null) {
      this.emitToSocket(this.players.AWAY.socketId, event, payload);
    }
  }

  private emitPhase(): void {
    this.emitBoth('turn:phase', {
      matchId: this.matchId,
      phase: this.state.phase,
      turnSeq: this.state.turnSeq,
      activeSide: this.getActiveSideForPhase(),
    });
  }

  private emitStateSyncToBoth(): void {
    const redacted = this.getRedactedState();
    if (this.players.HOME.disconnectedAtMs === null) {
      this.emitToSocket(this.players.HOME.socketId, 'match:state_sync', {
        matchId: this.matchId,
        state: redacted,
        yourSide: 'HOME',
      });
    }
    if (this.players.AWAY.disconnectedAtMs === null) {
      this.emitToSocket(this.players.AWAY.socketId, 'match:state_sync', {
        matchId: this.matchId,
        state: redacted,
        yourSide: 'AWAY',
      });
    }
  }

  public start(): void {
    const redacted = this.getRedactedState();
    this.emitToSocket(this.players.HOME.socketId, 'match:started', {
      matchId: this.matchId,
      roomCode: this.roomCode,
      state: redacted,
      yourSide: 'HOME',
      reconnectToken: this.players.HOME.reconnectToken,
      opponentDisplayName: this.players.AWAY.displayName,
      opponentElo: this.players.AWAY.elo,
    });
    this.emitToSocket(this.players.AWAY.socketId, 'match:started', {
      matchId: this.matchId,
      roomCode: this.roomCode,
      state: redacted,
      yourSide: 'AWAY',
      reconnectToken: this.players.AWAY.reconnectToken,
      opponentDisplayName: this.players.HOME.displayName,
      opponentElo: this.players.HOME.elo,
    });
    this.emitPhase();
  }

  private clearDrsTimer(): void {
    if (this.drsTimer) {
      clearTimeout(this.drsTimer);
      this.drsTimer = null;
    }
    this.drsExpiredWhileDisconnected = false;
  }

  private scheduleDrsTimer(ballId: string, reviewingSide: TeamSide): void {
    this.clearDrsTimer();
    this.drsTimer = setTimeout(() => {
      this.drsTimer = null;
      if (this.ended || this.state.phase !== 'DRS_PROMPT' || this.state.pendingDrs?.ballId !== ballId) {
        return;
      }
      // Risk R-04: if reviewing player disconnected during 15s window, hold within 30s reconnect grace.
      if (this.players[reviewingSide].disconnectedAtMs !== null) {
        this.drsExpiredWhileDisconnected = true;
        return;
      }
      this.resolveDrsInternal(ballId, reviewingSide, false);
    }, this.drsPromptMs);
    this.drsTimer.unref();
  }

  private autoAdvanceIfBreak(nowIso: string): boolean {
    if (this.state.phase !== 'INNINGS_BREAK' && this.state.phase !== 'SUPER_OVER_SETUP') {
      return false;
    }
    this.state = advanceAfterInningsBreak(this.state, nowIso);
    this.pendingCommit = null;
    this.pendingBat = null;
    return true;
  }

  public handleTossChoose(socketId: string, payload: TurnTossChoosePayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    if (this.state.phase !== 'TOSS') {
      this.emitError(socketId, 'INVALID_TURN', `Cannot choose toss during phase ${this.state.phase}.`);
      return;
    }
    if (side !== this.state.tossWinner) {
      this.emitError(socketId, 'INVALID_TURN', 'Only the toss winner may choose BAT or BOWL.');
      return;
    }
    const choice: TossChoice = payload.choice;
    if (choice !== 'BAT' && choice !== 'BOWL') {
      this.emitError(socketId, 'BAD_PAYLOAD', 'Toss choice must be BAT or BOWL.');
      return;
    }

    this.state = applyTossDecision(this.state, side, choice, new Date().toISOString());
    this.emitStateSyncToBoth();
    this.emitPhase();
  }

  public handleSetField(socketId: string, payload: TurnSetFieldPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;

    const innings = getCurrentInnings(this.state);
    if (side !== innings.bowlingSide) {
      this.emitError(socketId, 'INVALID_TURN', 'Only the bowling side may set the field.');
      return;
    }
    if (
      this.state.phase !== 'AWAIT_BOWL' &&
      this.state.phase !== 'SELECT_BOWLER' &&
      this.state.phase !== 'SELECT_BATTER'
    ) {
      this.emitError(socketId, 'INVALID_TURN', `Cannot set field during phase ${this.state.phase}.`);
      return;
    }
    if (!isValidFieldPreset(payload.fieldPreset)) {
      this.emitError(socketId, 'INVALID_FIELD', 'Unknown field preset.');
      return;
    }
    if (payload.customField !== undefined && !isValidFielderCoords(payload.customField)) {
      this.emitError(socketId, 'INVALID_FIELD', 'Malformed customField coordinates.');
      return;
    }

    const striker = getCurrentStriker(this.state);
    const bowlingTeam = getBowlingTeam(this.state);
    const stadium = getStadiumById(this.state.config.stadiumId);
    const candidateCoords =
      payload.customField ??
      getPresetFieldCoords(payload.fieldPreset, striker.battingHand, bowlingTeam.customFields);

    const validation = validateField(
      candidateCoords,
      isPowerplayOver(this.state),
      striker.battingHand,
      stadium
    );
    if (!validation.valid) {
      this.emitError(
        socketId,
        'INVALID_FIELD',
        validation.violations.map((v) => v.message).join(' ')
      );
      return;
    }

    const normalizedCustom = normalizeCustomField(payload.customField);
    const updated = setActiveField(this.state, payload.fieldPreset, normalizedCustom);
    if (!updated.validation.valid) {
      this.emitError(
        socketId,
        'INVALID_FIELD',
        updated.validation.violations.map((v) => v.message).join(' ')
      );
      return;
    }

    this.state = updated.state;
    this.emitStateSyncToBoth();
    this.emitPhase();
  }

  public handleSelectBatter(socketId: string, payload: TurnSelectPlayerPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'SELECT_BATTER' || side !== innings.battingSide) {
      this.emitError(socketId, 'INVALID_TURN', 'Not your turn to select a batter.');
      return;
    }

    const available = getAvailableBatters(this.state);
    if (!available.some((b) => b.cardId === payload.playerId)) {
      this.emitError(socketId, 'BAD_PAYLOAD', `Batter ${payload.playerId} is not available.`);
      return;
    }

    this.state = selectNewBatter(this.state, payload.playerId);
    this.emitStateSyncToBoth();
    this.emitPhase();
  }

  public handleSelectBowler(socketId: string, payload: TurnSelectPlayerPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'SELECT_BOWLER' || side !== innings.bowlingSide) {
      this.emitError(socketId, 'INVALID_TURN', 'Not your turn to select a bowler.');
      return;
    }

    const available = getAvailableBowlers(this.state);
    if (!available.some((b) => b.cardId === payload.playerId)) {
      this.emitError(socketId, 'BAD_PAYLOAD', `Bowler ${payload.playerId} is not available.`);
      return;
    }

    this.state = selectNewBowler(this.state, payload.playerId);
    this.emitStateSyncToBoth();
    this.emitPhase();
  }

  public handleBowlCommit(socketId: string, payload: TurnBowlCommitPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    const innings = getCurrentInnings(this.state);

    if (side !== innings.bowlingSide || this.state.phase !== 'AWAIT_BOWL') {
      this.emitError(socketId, 'INVALID_TURN', `Cannot commit bowl during phase ${this.state.phase}.`);
      return;
    }
    if (payload.turnSeq !== this.state.turnSeq) {
      this.emitError(
        socketId,
        'STALE_TURN_SEQ',
        `Expected turnSeq ${this.state.turnSeq}, received ${payload.turnSeq}.`
      );
      return;
    }
    if (!isValidCommitHash(payload.commitHash)) {
      this.emitError(
        socketId,
        'INVALID_COMMIT_REVEAL',
        'commitHash must be a 64-char lowercase SHA-256 hex digest.'
      );
      return;
    }
    if (!isValidFieldPreset(payload.fieldPreset)) {
      this.emitError(socketId, 'INVALID_FIELD', 'Unknown field preset.');
      return;
    }
    if (payload.customField !== undefined && !isValidFielderCoords(payload.customField)) {
      this.emitError(socketId, 'INVALID_FIELD', 'Invalid customField coordinates.');
      return;
    }

    const striker = getCurrentStriker(this.state);
    const bowlingTeam = getBowlingTeam(this.state);
    const stadium = getStadiumById(this.state.config.stadiumId);
    const candidateCoords =
      payload.customField ??
      getPresetFieldCoords(payload.fieldPreset, striker.battingHand, bowlingTeam.customFields);

    const validation = validateField(
      candidateCoords,
      isPowerplayOver(this.state),
      striker.battingHand,
      stadium
    );
    if (!validation.valid) {
      this.emitError(
        socketId,
        'INVALID_FIELD',
        validation.violations.map((v) => v.message).join(' ')
      );
      return;
    }

    const normalizedCustom = normalizeCustomField(payload.customField);
    const fieldResult = setActiveField(this.state, payload.fieldPreset, normalizedCustom);
    if (!fieldResult.validation.valid) {
      this.emitError(
        socketId,
        'INVALID_FIELD',
        fieldResult.validation.violations.map((v) => v.message).join(' ')
      );
      return;
    }

    const nextSeq = Math.max(fieldResult.state.turnSeq, this.state.turnSeq + 1);
    const nowIso = new Date().toISOString();
    this.state = {
      ...fieldResult.state,
      phase: 'AWAIT_BAT',
      turnSeq: nextSeq,
      updatedAtIso: nowIso,
    };
    this.pendingCommit = {
      commitHash: payload.commitHash,
      fieldPreset: payload.fieldPreset,
      customField: normalizedCustom,
      committedAtTurnSeq: payload.turnSeq,
    };
    this.pendingBat = null;

    this.emitBoth('turn:bowl_committed', {
      matchId: this.matchId,
      turnSeq: this.state.turnSeq,
      fieldPreset: payload.fieldPreset,
      customField: normalizedCustom,
    });
    this.emitPhase();
  }

  public handleBatSubmit(socketId: string, payload: TurnBatSubmitPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    const innings = getCurrentInnings(this.state);

    if (side !== innings.battingSide || this.state.phase !== 'AWAIT_BAT') {
      this.emitError(socketId, 'INVALID_TURN', `Cannot submit bat during phase ${this.state.phase}.`);
      return;
    }
    if (payload.turnSeq !== this.state.turnSeq) {
      this.emitError(
        socketId,
        'STALE_TURN_SEQ',
        `Expected turnSeq ${this.state.turnSeq}, received ${payload.turnSeq}.`
      );
      return;
    }
    if (!isValidBatInput(payload.bat)) {
      this.emitError(socketId, 'BAD_PAYLOAD', 'Invalid bat input payload.');
      return;
    }

    this.pendingBat = {
      shotAngleDeg: ((payload.bat.shotAngleDeg % 360) + 360) % 360,
      footwork: payload.bat.footwork,
      shotPace: payload.bat.shotPace,
      timingDeltaMs: payload.bat.timingDeltaMs,
      attemptedRuns: payload.bat.attemptedRuns,
      triggerDive: payload.bat.triggerDive,
    };

    this.state = {
      ...this.state,
      phase: 'AWAIT_REVEAL',
      turnSeq: this.state.turnSeq + 1,
      updatedAtIso: new Date().toISOString(),
    };
    this.emitPhase();
  }

  public async handleBowlReveal(socketId: string, payload: TurnBowlRevealPayload): Promise<void> {
    if (this.ended || this.resolvingReveal) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    const innings = getCurrentInnings(this.state);

    if (side !== innings.bowlingSide || this.state.phase !== 'AWAIT_REVEAL') {
      this.emitError(socketId, 'INVALID_TURN', `Cannot reveal bowl during phase ${this.state.phase}.`);
      return;
    }
    if (payload.turnSeq !== this.state.turnSeq) {
      this.emitError(
        socketId,
        'STALE_TURN_SEQ',
        `Expected turnSeq ${this.state.turnSeq}, received ${payload.turnSeq}.`
      );
      return;
    }
    if (!this.pendingCommit || !this.pendingBat) {
      this.emitError(socketId, 'INVALID_TURN', 'Missing pending commit or bat submission.');
      return;
    }
    if (!isValidBowlInput(payload.bowl)) {
      this.emitError(socketId, 'BAD_PAYLOAD', 'Invalid bowl input payload.');
      return;
    }
    if (typeof payload.nonce !== 'string' || payload.nonce.length < 16 || payload.nonce.length > 128) {
      this.emitError(
        socketId,
        'INVALID_COMMIT_REVEAL',
        'Nonce must be a string of at least 16 characters.'
      );
      return;
    }
    if (
      !fieldsMatch(
        this.pendingCommit.fieldPreset,
        this.pendingCommit.customField,
        payload.bowl.fieldPreset,
        payload.bowl.customField
      )
    ) {
      this.emitError(
        socketId,
        'INVALID_COMMIT_REVEAL',
        'Revealed fieldPreset/customField does not match committed public field.'
      );
      return;
    }

    const commitSnapshot = this.pendingCommit;
    const batSnapshot = this.pendingBat;
    this.resolvingReveal = true;
    try {
      const valid = await verifyBowlReveal(commitSnapshot.commitHash, {
        bowl: payload.bowl,
        nonce: payload.nonce,
      });

      if (this.ended || this.state.phase !== 'AWAIT_REVEAL' || this.pendingCommit !== commitSnapshot) {
        return;
      }

      if (!valid) {
        this.emitError(
          socketId,
          'INVALID_COMMIT_REVEAL',
          'SHA-256 commit-reveal verification failed (tampered bowl input or nonce).'
        );
        return;
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const canonicalBowl = canonicalizeBowlInput(payload.bowl);
      const rawBall = resolveBall(this.state, canonicalBowl, batSnapshot, { nowIso, nowMs });

      this.pendingCommit = null;
      this.pendingBat = null;

      this.state = applyBallOutcome(this.state, rawBall, {
        deferDrs: true,
        nowMs,
        nowIso,
      });

      if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
        this.pendingFullBall = rawBall;
        const prompt = this.state.pendingDrs;
        this.emitBoth('match:ball_resolved', {
          matchId: this.matchId,
          ball: redactDrsForClient(rawBall),
          state: this.getRedactedState(),
          drsPrompt: prompt,
        });
        this.emitPhase();
        this.scheduleDrsTimer(prompt.ballId, prompt.reviewingSide);
        return;
      }

      this.pendingFullBall = null;
      this.emitBoth('match:ball_resolved', {
        matchId: this.matchId,
        ball: rawBall,
        state: this.getRedactedState(),
      });

      if (this.autoAdvanceIfBreak(nowIso)) {
        this.emitStateSyncToBoth();
      }

      if (isMatchComplete(this.state)) {
        this.finalizeMatch();
      } else {
        this.emitPhase();
      }
    } finally {
      this.resolvingReveal = false;
    }
  }

  public handleDrsRequest(socketId: string, payload: DrsRequestReviewPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    if (this.state.phase !== 'DRS_PROMPT' || !this.state.pendingDrs) {
      this.emitError(socketId, 'INVALID_DRS', 'No DRS prompt is currently active.');
      return;
    }
    if (this.state.pendingDrs.ballId !== payload.ballId) {
      this.emitError(socketId, 'INVALID_DRS', 'DRS ballId does not match pending review prompt.');
      return;
    }
    if (this.state.pendingDrs.reviewingSide !== side) {
      this.emitError(socketId, 'INVALID_DRS', 'Only the disadvantaged side may request this review.');
      return;
    }

    this.resolveDrsInternal(payload.ballId, side, true);
  }

  public handleDrsDecline(socketId: string, payload: DrsRequestReviewPayload): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    if (this.state.phase !== 'DRS_PROMPT' || !this.state.pendingDrs) {
      this.emitError(socketId, 'INVALID_DRS', 'No DRS prompt is currently active.');
      return;
    }
    if (this.state.pendingDrs.ballId !== payload.ballId) {
      this.emitError(socketId, 'INVALID_DRS', 'DRS ballId does not match pending review prompt.');
      return;
    }
    if (this.state.pendingDrs.reviewingSide !== side) {
      this.emitError(socketId, 'INVALID_DRS', 'Only the reviewing side may decline this review.');
      return;
    }

    this.resolveDrsInternal(payload.ballId, side, false);
  }

  private resolveDrsInternal(ballId: string, side: TeamSide, requestReview: boolean): void {
    this.clearDrsTimer();
    const nowIso = new Date().toISOString();
    const priorFullDrs = this.pendingFullBall?.ballId === ballId ? this.pendingFullBall.drs : undefined;

    this.state = requestReview
      ? requestDrsReview(this.state, ballId, side, nowIso)
      : declineDrsReview(this.state, ballId, side, nowIso);

    // Find updated unredacted ball DRS payload inside match state
    let resolvedDrs: DrsData | undefined;
    for (let i = this.state.innings.length - 1; i >= 0; i -= 1) {
      const found = this.state.innings[i].balls.find((b) => b.ballId === ballId);
      if (found?.drs) {
        resolvedDrs = found.drs;
        break;
      }
    }
    if (!resolvedDrs) {
      resolvedDrs = priorFullDrs;
    }
    if (!resolvedDrs) {
      resolvedDrs = {
        reviewable: false,
        onFieldCall: 'NOT_OUT',
        trueOutcome: 'NOT_OUT',
        frontFootNoBall: false,
        ultraEdgeSamples: Array.from({ length: 64 }, () => 0),
        edgeDetected: false,
        finalDecision: 'NOT_OUT',
        reviewRetained: true,
      };
    }

    this.pendingFullBall = null;

    this.emitBoth('drs:resolved', {
      matchId: this.matchId,
      ballId,
      drs: resolvedDrs,
      state: this.getRedactedState(),
    });

    if (this.autoAdvanceIfBreak(nowIso)) {
      this.emitStateSyncToBoth();
    }

    if (isMatchComplete(this.state)) {
      this.finalizeMatch();
    } else {
      this.emitPhase();
    }
  }

  public handleForfeit(socketId: string): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;
    this.clearDrsTimer();
    this.state = forfeitMatch(this.state, side, new Date().toISOString());
    this.finalizeMatch();
  }

  public handleDisconnect(socketId: string): void {
    if (this.ended) return;
    const side = this.getSideBySocket(socketId);
    if (!side) return;

    const participant = this.players[side];
    if (participant.disconnectedAtMs !== null) return;

    const disconnectedAtMs = Date.now();
    participant.disconnectedAtMs = disconnectedAtMs;
    if (participant.reconnectTimer) {
      clearTimeout(participant.reconnectTimer);
    }

    const oppSide = this.getOpponentSide(side);
    if (this.players[oppSide].disconnectedAtMs === null) {
      this.emitToSocket(this.players[oppSide].socketId, 'match:opponent_disconnected', {
        matchId: this.matchId,
        disconnectedSide: side,
        graceMs: this.reconnectGraceMs,
        disconnectedAtMs,
      });
    }

    participant.reconnectTimer = setTimeout(() => {
      participant.reconnectTimer = null;
      if (this.ended || participant.disconnectedAtMs === null) return;
      this.clearDrsTimer();
      this.state = forfeitMatch(this.state, side, new Date().toISOString());
      this.finalizeMatch();
    }, this.reconnectGraceMs);
    participant.reconnectTimer.unref();
  }

  private tokensMatch(expectedHex: string, received: string): boolean {
    const a = Buffer.from(expectedHex, 'utf8');
    const b = Buffer.from(received, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  public handleReconnect(
    newSocketId: string,
    playerId: string,
    reconnectToken: string
  ): { ok: true; side: TeamSide; oldSocketId: string } | { ok: false; message: string } {
    if (this.ended) {
      return { ok: false, message: 'Match has already ended.' };
    }

    let side: TeamSide | null = null;
    if (this.players.HOME.playerId === playerId) side = 'HOME';
    else if (this.players.AWAY.playerId === playerId) side = 'AWAY';

    if (!side) {
      return { ok: false, message: 'Player is not a participant in this match.' };
    }

    const participant = this.players[side];
    if (!this.tokensMatch(participant.reconnectToken, reconnectToken)) {
      return { ok: false, message: 'Invalid reconnect token.' };
    }

    const oldSocketId = participant.socketId;
    const wasDisconnected = participant.disconnectedAtMs !== null;
    participant.socketId = newSocketId;
    participant.disconnectedAtMs = null;

    if (participant.reconnectTimer) {
      clearTimeout(participant.reconnectTimer);
      participant.reconnectTimer = null;
    }

    this.emitToSocket(newSocketId, 'match:state_sync', {
      matchId: this.matchId,
      state: this.getRedactedState(),
      yourSide: side,
    });
    this.emitToSocket(newSocketId, 'turn:phase', {
      matchId: this.matchId,
      phase: this.state.phase,
      turnSeq: this.state.turnSeq,
      activeSide: this.getActiveSideForPhase(),
    });

    const oppSide = this.getOpponentSide(side);
    if (wasDisconnected && this.players[oppSide].disconnectedAtMs === null) {
      this.emitToSocket(this.players[oppSide].socketId, 'match:opponent_reconnected', {
        matchId: this.matchId,
        reconnectedSide: side,
      });
    }

    if (
      this.drsExpiredWhileDisconnected &&
      this.state.phase === 'DRS_PROMPT' &&
      this.state.pendingDrs?.reviewingSide === side
    ) {
      this.drsExpiredWhileDisconnected = false;
      this.resolveDrsInternal(this.state.pendingDrs.ballId, side, false);
    }

    return { ok: true, side, oldSocketId };
  }

  private finalizeMatch(): void {
    if (this.ended) return;
    this.ended = true;
    this.clearDrsTimer();

    for (const side of ['HOME', 'AWAY'] as const) {
      if (this.players[side].reconnectTimer) {
        clearTimeout(this.players[side].reconnectTimer);
        this.players[side].reconnectTimer = null;
      }
    }

    const nowIso = new Date().toISOString();
    const winnerSide = this.state.winner ?? 'TIE';
    const baseHomeSummary = computeMatchSummary(this.state, 'HOME');

    const dbOutcome = this.db.recordMatchOutcome({
      matchId: this.matchId,
      format: this.state.config.format,
      fairPlayMode: this.state.config.fairPlayMode,
      stadiumId: this.state.config.stadiumId,
      homePlayerId: this.players.HOME.playerId,
      homeDisplayName: this.players.HOME.displayName,
      awayPlayerId: this.players.AWAY.playerId,
      awayDisplayName: this.players.AWAY.displayName,
      winnerSide,
      summary: baseHomeSummary,
      completedAtIso: nowIso,
    });

    const formatCfg = FORMAT_CONFIGS[this.state.config.format];
    const redactedState = this.getRedactedState();

    for (const side of ['HOME', 'AWAY'] as const) {
      const ratingUpdate = side === 'HOME' ? dbOutcome.home : dbOutcome.away;
      const won = winnerSide === side;
      const isTie = winnerSide === 'TIE';
      const milestones = evaluateMilestones(this.state, side);
      const baseCoins = won
        ? formatCfg.winCoins
        : isTie
          ? Math.round((formatCfg.winCoins + formatCfg.lossCoins) / 2)
          : formatCfg.lossCoins;
      const coinsEarned = Math.round(baseCoins * (won ? 1.5 : 1));
      const willowTokensEarned = won ? Math.round(formatCfg.winWillowTokens * 1.5) : 0;

      const summary = computeMatchSummary(this.state, side, {
        coinsEarned,
        trophiesDelta: ratingUpdate.trophiesDelta,
        eloDelta: ratingUpdate.eloDelta,
        willowTokensEarned,
        crateEarned: null,
        milestones,
      });

      if (this.players[side].disconnectedAtMs === null) {
        this.emitToSocket(this.players[side].socketId, 'match:ended', {
          matchId: this.matchId,
          summary,
          state: redactedState,
          eloDelta: ratingUpdate.eloDelta,
          newElo: ratingUpdate.eloAfter,
        });
      }
    }

    this.onFinished(this);
  }

  public dispose(): void {
    this.clearDrsTimer();
    for (const side of ['HOME', 'AWAY'] as const) {
      if (this.players[side].reconnectTimer) {
        clearTimeout(this.players[side].reconnectTimer);
        this.players[side].reconnectTimer = null;
      }
    }
  }
}
