import {
  DRS_PROMPT_SECONDS,
  advanceAfterInningsBreak,
  applyBallOutcome,
  applyTossDecision,
  calculateMatchRewards,
  chooseAiBatInput,
  chooseAiBowlInput,
  chooseAiDrsDecision,
  chooseAiFieldPreset,
  chooseAiNextBatter,
  chooseAiNextBowler,
  chooseAiTossDecision,
  computeMatchSummary,
  createMatchState,
  createStarterProfile,
  declineDrsReview,
  deriveBallSeed,
  evaluateMilestones,
  forfeitMatch,
  getCurrentBowler,
  getCurrentInnings,
  isMatchComplete,
  isPaceBowler,
  redactDrsForClient,
  requestDrsReview,
  resolveBall,
  selectNewBatter,
  selectNewBowler,
  setActiveField,
  type AiDifficulty,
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

class LocalAiTransport implements MatchTransport {
  public readonly mode = 'AI' as const;
  public readonly localSide: TeamSide;
  public readonly isAuthoritative = true;

  private readonly difficulty: AiDifficulty;
  private readonly aiDelayMs: number;
  private readonly listeners = new Set<TransportListener>();

  private state: MatchState;
  private connected = false;
  private pendingAiBowl: BowlInput | null = null;
  private pendingFullBall: BallEvent | null = null;
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private drsTimer: ReturnType<typeof setTimeout> | null = null;
  private matchEndedEmitted = false;

  constructor(options: LocalTransportOptions) {
    this.localSide = options.localSide ?? 'HOME';
    this.difficulty = options.config.aiDifficulty ?? 'CLUB';
    this.aiDelayMs = options.aiActionDelayMs ?? 120;
    this.state = createMatchState(options.config, new Date().toISOString());
  }

  private get aiSide(): TeamSide {
    return this.localSide === 'HOME' ? 'AWAY' : 'HOME';
  }

  private emit(event: TransportEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private clearTimers(): void {
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    if (this.drsTimer !== null) {
      clearTimeout(this.drsTimer);
      this.drsTimer = null;
    }
  }

  private scheduleAi(action: () => void, delayMs = this.aiDelayMs): void {
    if (!this.connected) return;
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
    }
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      if (!this.connected) return;
      action();
    }, delayMs);
  }

  private scheduleDrsTimeout(ballId: string, side: TeamSide): void {
    if (this.drsTimer !== null) {
      clearTimeout(this.drsTimer);
    }
    this.drsTimer = setTimeout(() => {
      this.drsTimer = null;
      if (!this.connected || this.state.phase !== 'DRS_PROMPT') return;
      if (this.state.pendingDrs?.ballId === ballId) {
        this.resolveDrs(ballId, side, false);
      }
    }, DRS_PROMPT_SECONDS * 1000);
  }

  private emitSyncAndPhase(): void {
    this.emit({ type: 'STATE_SYNC', state: redactStateForDrs(this.state), localSide: this.localSide });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
  }

  private emitMatchEnded(): void {
    if (this.matchEndedEmitted) return;
    this.matchEndedEmitted = true;
    this.clearTimers();

    const winner = this.state.winner ?? 'TIE';
    const userWon = winner === this.localSide;
    const isTie = winner === 'TIE';
    const milestones = evaluateMilestones(this.state, this.localSide);
    const rewards = calculateMatchRewards(
      createStarterProfile(),
      {
        format: this.state.config.format,
        playMode: 'AI',
        userWon,
        wentToSuperOver: this.state.isSuperOverTieBreaker,
        isTournamentMatch: Boolean(this.state.config.isTournamentMatch),
        milestones,
      },
      isTie
    );

    const summary = computeMatchSummary(this.state, this.localSide, {
      coinsEarned: rewards.coins,
      trophiesDelta: rewards.trophiesDelta,
      eloDelta: rewards.eloDelta,
      willowTokensEarned: rewards.willowTokens,
      crateEarned: rewards.crateEarned,
      milestones,
    });

    this.emit({ type: 'MATCH_ENDED', summary, state: this.state });
  }

  private nextSeed(): number {
    const innings = getCurrentInnings(this.state);
    return deriveBallSeed(this.state.config.seed, innings.inningsNumber, this.state.ballCounter + 1);
  }

  private pumpAiIfNeeded(): void {
    if (!this.connected) return;
    if (isMatchComplete(this.state)) {
      this.emitMatchEnded();
      return;
    }

    if (this.state.phase === 'INNINGS_BREAK' || this.state.phase === 'SUPER_OVER_SETUP') {
      this.scheduleAi(() => {
        this.state = advanceAfterInningsBreak(this.state, new Date().toISOString());
        this.pendingAiBowl = null;
        this.emitSyncAndPhase();
        this.pumpAiIfNeeded();
      });
      return;
    }

    if (this.state.phase === 'TOSS') {
      if (this.state.tossWinner === this.aiSide) {
        this.scheduleAi(() => {
          const choice = chooseAiTossDecision(this.state, this.difficulty);
          this.state = applyTossDecision(this.state, this.aiSide, choice, new Date().toISOString());
          this.emitSyncAndPhase();
          this.pumpAiIfNeeded();
        });
      }
      return;
    }

    const innings = getCurrentInnings(this.state);

    if (this.state.phase === 'SELECT_BOWLER' && innings.bowlingSide === this.aiSide) {
      this.scheduleAi(() => {
        const bowlerId = chooseAiNextBowler(this.state, this.difficulty);
        this.state = selectNewBowler(this.state, bowlerId);
        this.emitSyncAndPhase();
        this.pumpAiIfNeeded();
      });
      return;
    }

    if (this.state.phase === 'SELECT_BATTER' && innings.battingSide === this.aiSide) {
      this.scheduleAi(() => {
        const batterId = chooseAiNextBatter(this.state, this.difficulty);
        this.state = selectNewBatter(this.state, batterId);
        this.emitSyncAndPhase();
        this.pumpAiIfNeeded();
      });
      return;
    }

    if (this.state.phase === 'AWAIT_BOWL' && innings.bowlingSide === this.aiSide) {
      this.scheduleAi(() => {
        const preset = chooseAiFieldPreset(this.state, this.difficulty);
        const fieldUpdate = setActiveField(this.state, preset);
        if (fieldUpdate.validation.valid) {
          this.state = fieldUpdate.state;
        }
        const aiBowl = chooseAiBowlInput(this.state, this.difficulty, this.nextSeed());
        const normalizedBowl: BowlInput = { ...aiBowl, fieldPreset: this.state.pendingFieldPreset };
        this.pendingAiBowl = normalizedBowl;
        this.state = {
          ...this.state,
          phase: 'AWAIT_BAT',
          turnSeq: this.state.turnSeq + 1,
          updatedAtIso: new Date().toISOString(),
        };
        const currentBowler = getCurrentBowler(this.state);
        const isPace = isPaceBowler(currentBowler.bowlerStyle);
        const scatter =
          this.difficulty === 'LEGEND'
            ? { x: 0.28, y: 0.85 }
            : this.difficulty === 'PRO'
              ? { x: 0.16, y: 0.45 }
              : { x: 0, y: 0 };
        const hintSeed = Math.sin(this.nextSeed() * 0.0173);
        const hintSeed2 = Math.cos(this.nextSeed() * 0.0291);
        const hintX = Math.max(-1.35, Math.min(1.35, normalizedBowl.pitchX + hintSeed * scatter.x));
        const hintY = Math.max(0, Math.min(11.5, normalizedBowl.pitchY + hintSeed2 * scatter.y));
        const deliveryLabel =
          normalizedBowl.pitchY <= 1.8
            ? 'Yorker'
            : normalizedBowl.pitchY <= 4.2
              ? 'Full'
              : normalizedBowl.pitchY <= 7.2
                ? 'Good'
                : 'Short';
        this.emit({
          type: 'BOWL_COMMITTED',
          turnSeq: this.state.turnSeq,
          fieldPreset: normalizedBowl.fieldPreset,
          customField: normalizedBowl.customField,
          pitchHint: {
            pitchX: hintX,
            pitchY: hintY,
            deliveryLabel,
            isPace,
          },
        });
        this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
      });
      return;
    }

    if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      const prompt = this.state.pendingDrs;
      if (prompt.reviewingSide === this.aiSide) {
        this.scheduleAi(() => {
          const shouldReview = chooseAiDrsDecision(this.state, prompt, this.difficulty, this.nextSeed());
          this.resolveDrs(prompt.ballId, this.aiSide, shouldReview);
        }, Math.max(this.aiDelayMs, 250));
      } else {
        this.scheduleDrsTimeout(prompt.ballId, prompt.reviewingSide);
      }
    }
  }

  private resolveDelivery(bowl: BowlInput, bat: BatInput): void {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const rawBall = resolveBall(this.state, bowl, bat, { nowIso, nowMs });

    this.emit({ type: 'BOWL_REVEALED', turnSeq: this.state.turnSeq, bowl });

    this.state = applyBallOutcome(this.state, rawBall, {
      deferDrs: true,
      nowMs,
      nowIso,
    });

    if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      this.pendingFullBall = rawBall;
      const redactedState = redactStateForDrs(this.state);
      this.emit({ type: 'BALL_RESOLVED', ball: redactDrsForClient(rawBall), state: redactedState });
      this.emit({ type: 'DRS_PROMPT', prompt: this.state.pendingDrs, state: redactedState });
      this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
      this.pumpAiIfNeeded();
      return;
    }

    this.pendingFullBall = null;
    this.emit({ type: 'BALL_RESOLVED', ball: rawBall, state: this.state });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
    this.pumpAiIfNeeded();
  }

  private resolveDrs(ballId: string, side: TeamSide, requestReview: boolean): void {
    if (this.drsTimer !== null) {
      clearTimeout(this.drsTimer);
      this.drsTimer = null;
    }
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
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
    this.pumpAiIfNeeded();
  }

  public async connect(): Promise<void> {
    this.connected = true;
    this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });
    this.emitSyncAndPhase();
    this.pumpAiIfNeeded();
  }

  public async disconnect(): Promise<void> {
    this.connected = false;
    this.clearTimers();
    this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
  }

  public subscribe(listener: TransportListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async submitBowl(bowl: BowlInput): Promise<void> {
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'AWAIT_BOWL' || innings.bowlingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not your turn to bowl.' });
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

    this.state = {
      ...fieldRes.state,
      phase: 'AWAIT_BAT',
      turnSeq: Math.max(fieldRes.state.turnSeq, this.state.turnSeq + 1),
      updatedAtIso: new Date().toISOString(),
    };
    this.emit({
      type: 'BOWL_COMMITTED',
      turnSeq: this.state.turnSeq,
      fieldPreset: bowl.fieldPreset,
      customField: bowl.customField,
    });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });

    this.scheduleAi(() => {
      const aiBat = chooseAiBatInput(this.state, bowl, this.difficulty, this.nextSeed());
      this.resolveDelivery(bowl, aiBat);
    });
  }

  public async submitBat(bat: BatInput): Promise<void> {
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'AWAIT_BAT' || innings.battingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not your turn to bat.' });
      return;
    }
    if (!this.pendingAiBowl) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'No committed delivery to hit.' });
      return;
    }

    const bowl = this.pendingAiBowl;
    this.pendingAiBowl = null;
    this.resolveDelivery(bowl, bat);
  }

  public async requestDrsReview(ballId: string): Promise<void> {
    if (this.state.phase !== 'DRS_PROMPT' || this.state.pendingDrs?.ballId !== ballId) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'No matching DRS prompt.' });
      return;
    }
    if (this.state.pendingDrs.reviewingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'Not your team review.' });
      return;
    }
    this.resolveDrs(ballId, this.localSide, true);
  }

  public async declineDrsReview(ballId: string): Promise<void> {
    if (this.state.phase !== 'DRS_PROMPT' || this.state.pendingDrs?.ballId !== ballId) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'No matching DRS prompt.' });
      return;
    }
    if (this.state.pendingDrs.reviewingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_DRS', message: 'Not your team review.' });
      return;
    }
    this.resolveDrs(ballId, this.localSide, false);
  }

  public async setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void> {
    const innings = getCurrentInnings(this.state);
    if (innings.bowlingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Only bowling side sets the field.' });
      return;
    }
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
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'SELECT_BATTER' || innings.battingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not your turn to select a batter.' });
      return;
    }
    this.state = selectNewBatter(this.state, playerId);
    this.emitSyncAndPhase();
    this.pumpAiIfNeeded();
  }

  public async selectNewBowler(playerId: string): Promise<void> {
    const innings = getCurrentInnings(this.state);
    if (this.state.phase !== 'SELECT_BOWLER' || innings.bowlingSide !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not your turn to select a bowler.' });
      return;
    }
    this.state = selectNewBowler(this.state, playerId);
    this.emitSyncAndPhase();
    this.pumpAiIfNeeded();
  }

  public async chooseToss(choice: TossChoice): Promise<void> {
    if (this.state.phase !== 'TOSS' || this.state.tossWinner !== this.localSide) {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not your turn to choose the toss.' });
      return;
    }
    this.state = applyTossDecision(this.state, this.localSide, choice, new Date().toISOString());
    this.emitSyncAndPhase();
    this.pumpAiIfNeeded();
  }

  public async confirmDeviceReady(): Promise<void> {
    // No privacy curtain needed in single-player AI mode
  }

  public async requestResync(): Promise<void> {
    this.emitSyncAndPhase();
  }

  public async forfeit(): Promise<void> {
    if (isMatchComplete(this.state)) return;
    this.state = forfeitMatch(this.state, this.localSide, new Date().toISOString());
    this.emitMatchEnded();
  }
}

export function createLocalAiTransport(options: LocalTransportOptions): MatchTransport {
  return new LocalAiTransport(options);
}
