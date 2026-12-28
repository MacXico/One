import {
  DRS_PROMPT_SECONDS,
  advanceAfterInningsBreak,
  applyBallOutcome,
  applyTossDecision,
  calculateMatchRewards,
  computeMatchSummary,
  createMatchState,
  createStarterProfile,
  declineDrsReview,
  evaluateMilestones,
  forfeitMatch,
  getCurrentInnings,
  isMatchComplete,
  redactDrsForClient,
  requestDrsReview,
  resolveBall,
  selectNewBatter,
  selectNewBowler,
  setActiveField,
  type BallEvent,
  type BatInput,
  type BowlInput,
  type DrsData,
  type FielderCoord,
  type FieldPresetId,
  type MatchState,
  type TeamSide,
  type TossChoice,
} from '@pitchcraft/engine';
import type {
  LocalTransportOptions,
  MatchTransport,
  TransportEvent,
  TransportListener,
} from './types';

function redactStateForDrs(state: MatchState): MatchState {
  if (state.phase !== 'DRS_PROMPT' || !state.pendingDrs) return state;
  const ballId = state.pendingDrs.ballId;
  return {
    ...state,
    lastBall:
      state.lastBall && state.lastBall.ballId === ballId
        ? redactDrsForClient(state.lastBall)
        : state.lastBall,
    innings: state.innings.map((inn) =>
      inn.balls.some((b) => b.ballId === ballId)
        ? {
            ...inn,
            balls: inn.balls.map((b) => (b.ballId === ballId ? redactDrsForClient(b) : b)),
          }
        : inn
    ),
  };
}

function findBallDrs(state: MatchState, ballId: string): DrsData | undefined {
  for (let i = state.innings.length - 1; i >= 0; i -= 1) {
    const found = state.innings[i].balls.find((b) => b.ballId === ballId);
    if (found?.drs) return found.drs;
  }
  return undefined;
}

class PassAndPlayTransport implements MatchTransport {
  public readonly mode = 'PASS_AND_PLAY' as const;
  public readonly isAuthoritative = true;

  private readonly listeners = new Set<TransportListener>();
  private state: MatchState;
  private activeSide: TeamSide;
  private pendingBowl: BowlInput | null = null;
  private pendingFullBall: BallEvent | null = null;
  private awaitingCurtain = false;
  private curtainRole: 'BAT' | 'BOWL' | 'DRS' | null = null;
  private drsTimer: ReturnType<typeof setTimeout> | null = null;
  private matchEndedEmitted = false;

  constructor(options: LocalTransportOptions) {
    this.state = createMatchState(options.config, new Date().toISOString());
    this.activeSide =
      this.state.phase === 'TOSS'
        ? this.state.tossWinner
        : (options.localSide ?? this.state.tossWinner);
  }

  public get localSide(): TeamSide {
    return this.activeSide;
  }

  private teamName(side: TeamSide): string {
    return side === 'HOME' ? this.state.config.homeTeam.name : this.state.config.awayTeam.name;
  }

  private emit(event: TransportEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private clearDrsTimer(): void {
    if (this.drsTimer !== null) {
      clearTimeout(this.drsTimer);
      this.drsTimer = null;
    }
  }

  private scheduleDrsTimer(ballId: string, reviewingSide: TeamSide): void {
    this.clearDrsTimer();
    this.drsTimer = setTimeout(() => {
      this.drsTimer = null;
      if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs?.ballId === ballId) {
        this.resolveDrs(ballId, reviewingSide, false);
      }
    }, DRS_PROMPT_SECONDS * 1000);
  }

  private requestCurtain(nextSide: TeamSide, role: 'BAT' | 'BOWL' | 'DRS'): void {
    this.awaitingCurtain = true;
    this.curtainRole = role;
    this.activeSide = nextSide;
    const roleLabel =
      role === 'BAT' ? 'Batting' : role === 'BOWL' ? 'Bowling' : 'DRS Review';
    this.emit({
      type: 'PASS_DEVICE_REQUIRED',
      nextActorSide: nextSide,
      role,
      label: `Pass device to ${this.teamName(nextSide)} (${roleLabel})`,
    });
  }

  private emitSyncAndPhase(): void {
    this.emit({
      type: 'STATE_SYNC',
      state: redactStateForDrs(this.state),
      localSide: this.activeSide,
    });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
  }

  private emitMatchEnded(): void {
    if (this.matchEndedEmitted) return;
    this.matchEndedEmitted = true;
    this.clearDrsTimer();
    const winner = this.state.winner ?? 'TIE';
    const homeWon = winner === 'HOME';
    const isTie = winner === 'TIE';
    const milestones = evaluateMilestones(this.state, 'HOME');
    const rewards = calculateMatchRewards(
      createStarterProfile(),
      {
        format: this.state.config.format,
        playMode: 'PASS_AND_PLAY',
        userWon: homeWon,
        wentToSuperOver: this.state.isSuperOverTieBreaker,
        isTournamentMatch: false,
        milestones,
      },
      isTie
    );
    const summary = computeMatchSummary(this.state, 'HOME', {
      coinsEarned: rewards.coins,
      trophiesDelta: 0,
      eloDelta: 0,
      willowTokensEarned: rewards.willowTokens,
      crateEarned: null,
      milestones,
    });
    this.emit({ type: 'MATCH_ENDED', summary, state: this.state });
  }

  private handlePostActionTransition(previousActorSide: TeamSide): void {
    if (isMatchComplete(this.state)) {
      this.emitMatchEnded();
      return;
    }

    if (this.state.phase === 'INNINGS_BREAK' || this.state.phase === 'SUPER_OVER_SETUP') {
      this.state = advanceAfterInningsBreak(this.state, new Date().toISOString());
      this.pendingBowl = null;
    }

    const innings = getCurrentInnings(this.state);
    if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      const reviewer = this.state.pendingDrs.reviewingSide;
      if (reviewer !== previousActorSide) {
        this.requestCurtain(reviewer, 'DRS');
        return;
      }
      this.activeSide = reviewer;
      this.emit({
        type: 'DRS_PROMPT',
        prompt: this.state.pendingDrs,
        state: redactStateForDrs(this.state),
      });
      this.scheduleDrsTimer(this.state.pendingDrs.ballId, reviewer);
      return;
    }

    if (
      this.state.phase === 'AWAIT_BOWL' ||
      this.state.phase === 'SELECT_BOWLER'
    ) {
      if (innings.bowlingSide !== previousActorSide) {
        this.requestCurtain(innings.bowlingSide, 'BOWL');
        return;
      }
      this.activeSide = innings.bowlingSide;
    } else if (this.state.phase === 'SELECT_BATTER') {
      if (innings.battingSide !== previousActorSide) {
        this.requestCurtain(innings.battingSide, 'BAT');
        return;
      }
      this.activeSide = innings.battingSide;
    }

    this.emitSyncAndPhase();
  }

  private resolveDrs(ballId: string, side: TeamSide, requestReview: boolean): void {
    this.clearDrsTimer();
    const nowIso = new Date().toISOString();
    const fallbackDrs = this.pendingFullBall?.ballId === ballId ? this.pendingFullBall.drs : undefined;

    this.state = requestReview
      ? requestDrsReview(this.state, ballId, side, nowIso)
      : declineDrsReview(this.state, ballId, side, nowIso);

    const drs = findBallDrs(this.state, ballId) ?? fallbackDrs;
    this.pendingFullBall = null;

    if (drs) {
      this.emit({ type: 'DRS_RESOLVED', ballId, drs, state: this.state });
    }
    this.handlePostActionTransition(side);
  }

  public async connect(): Promise<void> {
    this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });
    this.emitSyncAndPhase();
  }

  public async disconnect(): Promise<void> {
    this.clearDrsTimer();
    this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
  }

  public subscribe(listener: TransportListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async confirmDeviceReady(): Promise<void> {
    if (!this.awaitingCurtain) return;
    const role = this.curtainRole;
    this.awaitingCurtain = false;
    this.curtainRole = null;

    this.emitSyncAndPhase();
    if (role === 'DRS' && this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      this.emit({
        type: 'DRS_PROMPT',
        prompt: this.state.pendingDrs,
        state: redactStateForDrs(this.state),
      });
      this.scheduleDrsTimer(this.state.pendingDrs.ballId, this.state.pendingDrs.reviewingSide);
    }
  }

  public async submitBowl(bowl: BowlInput): Promise<void> {
    if (this.awaitingCurtain) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Confirm device handoff first.' });
      return;
    }
    if (this.state.phase !== 'AWAIT_BOWL') {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: `Cannot bowl during ${this.state.phase}.` });
      return;
    }

    const fieldRes = setActiveField(this.state, bowl.fieldPreset, bowl.customField);
    if (!fieldRes.validation.valid) {
      this.emit({
        type: 'ERROR',
        code: 'INVALID_FIELD',
        message: fieldRes.validation.violations.map((v) => v.message).join(' '),
      });
      return;
    }

    this.pendingBowl = { ...bowl };
    const innings = getCurrentInnings(this.state);
    this.state = {
      ...fieldRes.state,
      phase: 'AWAIT_BAT',
      turnSeq: Math.max(fieldRes.state.turnSeq, this.state.turnSeq + 1),
      updatedAtIso: new Date().toISOString(),
    };

    // Broadcast only public field — never leak bowl reticle or delivery before batter taps Ready
    this.emit({
      type: 'BOWL_COMMITTED',
      turnSeq: this.state.turnSeq,
      fieldPreset: bowl.fieldPreset,
      customField: bowl.customField,
    });
    this.requestCurtain(innings.battingSide, 'BAT');
  }

  public async submitBat(bat: BatInput): Promise<void> {
    if (this.awaitingCurtain) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Confirm device handoff first.' });
      return;
    }
    if (this.state.phase !== 'AWAIT_BAT' || !this.pendingBowl) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'No committed delivery awaiting bat.' });
      return;
    }

    const innings = getCurrentInnings(this.state);
    const bowl = this.pendingBowl;
    this.pendingBowl = null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const rawBall = resolveBall(this.state, bowl, bat, { nowIso, nowMs });

    this.emit({ type: 'BOWL_REVEALED', turnSeq: this.state.turnSeq, bowl });

    this.state = applyBallOutcome(this.state, rawBall, { deferDrs: true, nowMs, nowIso });

    if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      this.pendingFullBall = rawBall;
      const redactedState = redactStateForDrs(this.state);
      this.emit({ type: 'BALL_RESOLVED', ball: redactDrsForClient(rawBall), state: redactedState });
      this.handlePostActionTransition(innings.battingSide);
      return;
    }

    this.pendingFullBall = null;
    this.emit({ type: 'BALL_RESOLVED', ball: rawBall, state: this.state });
    this.handlePostActionTransition(innings.battingSide);
  }

  public async requestDrsReview(ballId: string): Promise<void> {
    if (this.awaitingCurtain) return;
    if (this.state.phase !== 'DRS_PROMPT' || this.state.pendingDrs?.ballId !== ballId) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'No active matching DRS prompt.' });
      return;
    }
    this.resolveDrs(ballId, this.state.pendingDrs.reviewingSide, true);
  }

  public async declineDrsReview(ballId: string): Promise<void> {
    if (this.awaitingCurtain) return;
    if (this.state.phase !== 'DRS_PROMPT' || this.state.pendingDrs?.ballId !== ballId) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'No active matching DRS prompt.' });
      return;
    }
    this.resolveDrs(ballId, this.state.pendingDrs.reviewingSide, false);
  }

  public async setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void> {
    const res = setActiveField(this.state, preset, customField);
    if (!res.validation.valid) {
      this.emit({
        type: 'ERROR',
        code: 'INVALID_FIELD',
        message: res.validation.violations.map((v) => v.message).join(' '),
      });
      return;
    }
    this.state = res.state;
    this.emitSyncAndPhase();
  }

  public async selectNewBatter(playerId: string): Promise<void> {
    if (this.state.phase !== 'SELECT_BATTER') return;
    const prevSide = getCurrentInnings(this.state).battingSide;
    this.state = selectNewBatter(this.state, playerId);
    this.handlePostActionTransition(prevSide);
  }

  public async selectNewBowler(playerId: string): Promise<void> {
    if (this.state.phase !== 'SELECT_BOWLER') return;
    const prevSide = getCurrentInnings(this.state).bowlingSide;
    this.state = selectNewBowler(this.state, playerId);
    this.handlePostActionTransition(prevSide);
  }

  public async chooseToss(choice: TossChoice): Promise<void> {
    if (this.state.phase !== 'TOSS') return;
    const winner = this.state.tossWinner;
    this.state = applyTossDecision(this.state, winner, choice, new Date().toISOString());
    this.handlePostActionTransition(winner);
  }

  public async requestResync(): Promise<void> {
    this.emitSyncAndPhase();
  }

  public async forfeit(): Promise<void> {
    if (isMatchComplete(this.state)) return;
    this.state = forfeitMatch(this.state, this.activeSide, new Date().toISOString());
    this.emitMatchEnded();
  }
}

export function createPassAndPlayTransport(options: LocalTransportOptions): MatchTransport {
  return new PassAndPlayTransport(options);
}
