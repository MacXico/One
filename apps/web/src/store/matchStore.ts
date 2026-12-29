import { create } from 'zustand';
import {
  advanceAfterInningsBreak,
  type AiDifficulty,
  type BallEvent,
  type BatInput,
  type BowlInput,
  type DrsData,
  type DrsStage,
  type FairPlayMode,
  type FielderCoord,
  type FieldPresetId,
  type MatchFormat,
  type MatchState,
  type MatchSummary,
  type PendingDrsPrompt,
  type PitchType,
  type PlayMode,
  type RewardBreakdown,
  type StadiumId,
  type TeamSide,
  type TimeOfDay,
  type TossChoice,
} from '@pitchcraft/engine';
import type { BallAnimPhase } from '../canvas/MatchCanvas';
import type { MatchTransport, TransportConnectionStatus, TransportEvent } from '../transport/types';
import { soundEngine } from '../audio/soundEngine';
import { hapticImpact, hapticNotify } from '../lib/haptics';

export type AppScreen =
  | 'HOME'
  | 'SETUP'
  | 'MATCH'
  | 'SQUAD'
  | 'BATS'
  | 'STADIUMS'
  | 'ARENA'
  | 'TOURNAMENT'
  | 'LEADERBOARD';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
}

export interface SetupDefaults {
  format: MatchFormat;
  playMode: PlayMode;
  aiDifficulty: AiDifficulty;
  fairPlayMode: FairPlayMode;
  stadiumId: StadiumId;
  pitchType: PitchType;
  timeOfDay: TimeOfDay;
  drsEnabledForSuperOver: boolean;
}

export interface MatchStoreState {
  matchState: MatchState | null;
  localSide: TeamSide;
  latestBall: BallEvent | null;
  ballHistory: BallEvent[];
  drsStage: DrsStage;
  drsData: DrsData | null;
  pendingDrsPrompt: PendingDrsPrompt | null;
  passDeviceCurtain: {
    visible: boolean;
    nextActorSide: TeamSide;
    role: 'BAT' | 'BOWL' | 'DRS';
    label: string;
  } | null;
  connectionStatus: TransportConnectionStatus;
  opponentDisconnected: { graceMs: number; disconnectedAtMs: number } | null;
  matchSummary: MatchSummary | null;
  lastError: { code: string; message: string } | null;
  activeTransport: MatchTransport | null;

  // Additional UI orchestration state
  activeScreen: AppScreen;
  setupDefaults: SetupDefaults;
  ballAnimPhase: BallAnimPhase;
  jumbotronText: string | null;
  speedGunChip: { value: string; accent: 'CYAN' | 'GOLD' | 'RED' } | null;
  pendingBowlPreview: Partial<BowlInput> | null;
  incomingPitchHint: {
    pitchX: number;
    pitchY: number;
    deliveryLabel: string;
    isPace: boolean;
  } | null;
  timingRingProgress: number | null;
  activeDrsBall: BallEvent | null;
  opponentInfo: { displayName: string; elo: number } | null;
  rewardsClaimedMatchId: string | null;
  lastRewardBreakdown: RewardBreakdown | null;
  toast: ToastItem | null;
  submittingTurn: boolean;
  isAnimatingBall: boolean;

  // Required CTO methods
  attachTransport(transport: MatchTransport): Promise<void>;
  detachTransport(): Promise<void>;
  submitBowl(bowl: BowlInput): Promise<void>;
  submitBat(bat: BatInput): Promise<void>;
  requestDrsReview(ballId: string): Promise<void>;
  declineDrsReview(ballId: string): Promise<void>;
  setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void>;
  selectNewBatter(playerId: string): Promise<void>;
  selectNewBowler(playerId: string): Promise<void>;
  chooseToss(choice: TossChoice): Promise<void>;
  confirmDeviceReady(): Promise<void>;
  forfeitMatch(): Promise<void>;
  setDrsStage(stage: DrsStage): void;
  clearError(): void;
  resetMatch(): Promise<void>;

  // Additional UI methods
  setScreen(screen: AppScreen): void;
  updateSetupDefaults(patch: Partial<SetupDefaults>): void;
  setPendingBowlPreview(preview: Partial<BowlInput> | null): void;
  setTimingRingProgress(progress: number | null): void;
  onBallAnimationComplete(ballId: string): void;
  continueAfterInningsBreak(): void;
  setOpponentInfo(info: { displayName: string; elo: number } | null): void;
  markRewardsClaimed(matchId: string, rewards: RewardBreakdown): void;
  showToast(message: string, tone?: ToastItem['tone']): void;
  clearToast(): void;
}

let unsubscribeTransport: (() => void) | null = null;
let drsTimers: number[] = [];
let chipTimer: number | null = null;
let toastTimer: number | null = null;
let jumbotronTimer: number | null = null;

function clearScheduledTimers(): void {
  for (const id of drsTimers) window.clearTimeout(id);
  drsTimers = [];
}

function scheduleDrsSequence(
  drs: DrsData,
  set: (partial: Partial<MatchStoreState> | ((s: MatchStoreState) => Partial<MatchStoreState>)) => void,
  get: () => MatchStoreState
): void {
  clearScheduledTimers();
  set({ drsStage: 'NO_BALL', drsData: drs, jumbotronText: 'DRS: CHECKING' });
  soundEngine.playDrsBeep();

  // Stage 1 -> Stage 2 (or straight to VERDICT if front-foot No-Ball)
  if (drs.frontFootNoBall) {
    drsTimers.push(
      window.setTimeout(() => {
        set({
          drsStage: 'VERDICT',
          jumbotronText: 'NO BALL • NOT OUT',
        });
        soundEngine.playDrsReveal('NOT_OUT');
        void hapticNotify('SUCCESS');
      }, 2100)
    );
    return;
  }

  drsTimers.push(
    window.setTimeout(() => {
      set({ drsStage: 'ULTRA_EDGE', jumbotronText: 'DRS: ULTRAEDGE' });
      soundEngine.playDrsBeep();
    }, 2000)
  );

  // Stage 2 -> Stage 3 (Hawk-Eye if available, else straight to VERDICT)
  if (drs.hawkEye) {
    drsTimers.push(
      window.setTimeout(() => {
        set({ drsStage: 'HAWK_EYE', jumbotronText: 'DRS: BALL TRACKING' });
        soundEngine.playDrsBeep();
      }, 4500)
    );
    drsTimers.push(
      window.setTimeout(() => {
        const decision = drs.finalDecision;
        set({
          drsStage: 'VERDICT',
          jumbotronText: decision === 'OUT' ? 'OUT' : 'NOT OUT',
        });
        soundEngine.playDrsReveal(decision);
        void hapticNotify(decision === 'OUT' ? 'WARNING' : 'SUCCESS');
      }, 7900)
    );
  } else {
    drsTimers.push(
      window.setTimeout(() => {
        const decision = drs.finalDecision;
        const current = get().drsData;
        if (!current) return;
        set({
          drsStage: 'VERDICT',
          jumbotronText: decision === 'OUT' ? 'OUT' : 'NOT OUT',
        });
        soundEngine.playDrsReveal(decision);
        void hapticNotify(decision === 'OUT' ? 'WARNING' : 'SUCCESS');
      }, 4700)
    );
  }
}

export const useMatchStore = create<MatchStoreState>((set, get) => {
  const triggerBanner = (text: string, durationMs = 2200) => {
    if (jumbotronTimer !== null) window.clearTimeout(jumbotronTimer);
    set({ jumbotronText: text });
    jumbotronTimer = window.setTimeout(() => {
      set({ jumbotronText: null });
      jumbotronTimer = null;
    }, durationMs);
  };

  const triggerSpeedChip = (value: string, accent: 'CYAN' | 'GOLD' | 'RED') => {
    if (chipTimer !== null) window.clearTimeout(chipTimer);
    set({ speedGunChip: { value, accent } });
    chipTimer = window.setTimeout(() => {
      set({ speedGunChip: null });
      chipTimer = null;
    }, 2400);
  };

  const handleTransportEvent = (event: TransportEvent) => {
    switch (event.type) {
      case 'STATE_SYNC': {
        const currentInnings = event.state.innings[event.state.currentInningsIndex];
        set({
          matchState: event.state,
          localSide: event.localSide,
          latestBall: event.state.lastBall ?? null,
          ballHistory: currentInnings ? currentInnings.balls : [],
          pendingDrsPrompt: event.state.pendingDrs ?? null,
          submittingTurn: false,
        });
        break;
      }

      case 'PHASE_CHANGED': {
        const prev = get().matchState;
        if (prev) {
          set({
            matchState: {
              ...prev,
              phase: event.phase,
              turnSeq: event.turnSeq,
            },
            submittingTurn: false,
          });
        }
        break;
      }

      case 'BOWL_COMMITTED': {
        const prev = get().matchState;
        if (prev) {
          const innings = [...prev.innings];
          const cur = innings[prev.currentInningsIndex];
          if (cur) {
            innings[prev.currentInningsIndex] = {
              ...cur,
              activeFieldPreset: event.fieldPreset,
              activeFieldCoords: event.customField ?? cur.activeFieldCoords,
            };
          }
          set({
            matchState: {
              ...prev,
              turnSeq: event.turnSeq,
              pendingFieldPreset: event.fieldPreset,
              pendingCustomField: event.customField,
              innings,
            },
            incomingPitchHint: event.pitchHint ?? null,
            submittingTurn: false,
          });
        }
        break;
      }

      case 'BOWL_REVEALED': {
        // Keep hidden preview cleared once ball is actually executing
        set({ pendingBowlPreview: null });
        break;
      }

      case 'BALL_RESOLVED': {
        const ball = event.ball;
        const currentInnings = event.state.innings[event.state.currentInningsIndex];
        const allBalls = currentInnings ? currentInnings.balls : [...get().ballHistory, ball];

        // Audio & haptics synchronized with outcome
        if (ball.dismissal?.type === 'BOWLED') {
          soundEngine.playTimber();
          soundEngine.playCrowdCheer('WICKET');
          void hapticNotify('ERROR');
        } else if (ball.dismissal) {
          soundEngine.playBatCrack(0.55, ball.timingGrade);
          soundEngine.playCrowdCheer('WICKET');
          void hapticImpact('MEDIUM');
        } else if (ball.isBoundarySix) {
          soundEngine.playBatCrack(1.0, ball.timingGrade);
          soundEngine.playCrowdCheer('SIX');
          void hapticImpact('HEAVY');
        } else if (ball.isBoundaryFour) {
          soundEngine.playBatCrack(0.85, ball.timingGrade);
          soundEngine.playCrowdCheer('FOUR');
          void hapticImpact('MEDIUM');
        } else if (ball.timingGrade === 'MISSED') {
          soundEngine.playPadImpact();
        } else {
          soundEngine.playBatCrack(0.5, ball.timingGrade);
          void hapticImpact('LIGHT');
        }

        const isSpin = ball.rpmSpin >= 800;
        if (isSpin) {
          triggerSpeedChip(`${Math.round(ball.rpmSpin).toLocaleString()} RPM`, 'CYAN');
        } else {
          const isRev = ball.bowl.deliveryType === 'REVERSE_SWING';
          triggerSpeedChip(`${ball.speedKph.toFixed(1)} KPH`, isRev ? 'RED' : 'CYAN');
        }

        if (ball.dismissal) {
          triggerBanner(`OUT! ${ball.dismissal.type.replace('_', ' ')}`, 2400);
        } else if (ball.isBoundarySix) {
          triggerBanner('6! MAXIMUM', 2400);
        } else if (ball.isBoundaryFour) {
          triggerBanner('4! BOUNDARY', 2200);
        } else if (ball.isNoBall) {
          triggerBanner('NO BALL • FREE HIT', 2200);
        } else if (ball.isWide) {
          triggerBanner('WIDE BALL', 1800);
        } else if (ball.shotAnimStyle === 'HELICOPTER_SHOT') {
          triggerBanner('HELICOPTER!', 1900);
        } else if (ball.shotAnimStyle === 'DILSCOOP_RAMP') {
          triggerBanner('DILSCOOP RAMP', 1900);
        }

        set({
          matchState: event.state,
          latestBall: ball,
          ballHistory: allBalls,
          ballAnimPhase: 'FLIGHT',
          isAnimatingBall: true,
          pendingBowlPreview: null,
          incomingPitchHint: null,
          timingRingProgress: null,
          submittingTurn: false,
        });
        break;
      }

      case 'DRS_PROMPT': {
        soundEngine.playCrowdCheer('APPEAL');
        soundEngine.playDrsBeep();
        set({
          matchState: event.state,
          pendingDrsPrompt: event.prompt,
          drsStage: 'PROMPT',
          activeDrsBall: event.state.lastBall ?? get().latestBall,
          jumbotronText: 'DECISION REVIEW?',
        });
        break;
      }

      case 'DRS_RESOLVED': {
        const currentBall =
          event.state.lastBall && event.state.lastBall.ballId === event.ballId
            ? { ...event.state.lastBall, drs: event.drs }
            : get().activeDrsBall;
        set({
          matchState: event.state,
          pendingDrsPrompt: null,
          activeDrsBall: currentBall,
        });
        scheduleDrsSequence(event.drs, set, get);
        break;
      }

      case 'PASS_DEVICE_REQUIRED': {
        set({
          passDeviceCurtain: {
            visible: true,
            nextActorSide: event.nextActorSide,
            role: event.role,
            label: event.label,
          },
          pendingBowlPreview: null,
          incomingPitchHint: null,
        });
        break;
      }

      case 'OPPONENT_DISCONNECTED': {
        set({
          opponentDisconnected: {
            graceMs: event.graceMs,
            disconnectedAtMs: event.disconnectedAtMs,
          },
        });
        get().showToast('Opponent disconnected — 30s grace timer started.', 'WARNING');
        break;
      }

      case 'OPPONENT_RECONNECTED': {
        set({ opponentDisconnected: null });
        get().showToast('Opponent reconnected!', 'SUCCESS');
        break;
      }

      case 'MATCH_ENDED': {
        soundEngine.playUmpireHorn();
        if (event.summary.userWon) {
          soundEngine.playCrowdCheer('MILESTONE');
          void hapticNotify('SUCCESS');
        }
        set({
          matchState: event.state,
          matchSummary: event.summary,
          opponentDisconnected: null,
          pendingDrsPrompt: null,
          passDeviceCurtain: null,
          submittingTurn: false,
        });
        break;
      }

      case 'CONNECTION_STATUS': {
        set({ connectionStatus: event.status });
        break;
      }

      case 'ERROR': {
        set({
          lastError: { code: event.code, message: event.message },
          submittingTurn: false,
        });
        get().showToast(event.message, 'ERROR');
        break;
      }
    }
  };

  return {
    matchState: null,
    localSide: 'HOME',
    latestBall: null,
    ballHistory: [],
    drsStage: 'IDLE',
    drsData: null,
    pendingDrsPrompt: null,
    passDeviceCurtain: null,
    connectionStatus: 'DISCONNECTED',
    opponentDisconnected: null,
    matchSummary: null,
    lastError: null,
    activeTransport: null,

    activeScreen: 'HOME',
    setupDefaults: {
      format: 'SUPER_OVER',
      playMode: 'AI',
      aiDifficulty: 'CLUB',
      fairPlayMode: 'MY_SQUAD',
      stadiumId: 'MUMBAI_BOWL',
      pitchType: 'BALANCED',
      timeOfDay: 'DYNAMIC_DUSK_TO_NIGHT',
      drsEnabledForSuperOver: false,
    },
    ballAnimPhase: 'IDLE',
    jumbotronText: null,
    speedGunChip: null,
    pendingBowlPreview: null,
    incomingPitchHint: null,
    timingRingProgress: null,
    activeDrsBall: null,
    opponentInfo: null,
    rewardsClaimedMatchId: null,
    lastRewardBreakdown: null,
    toast: null,
    submittingTurn: false,
    isAnimatingBall: false,

    async attachTransport(transport: MatchTransport) {
      if (unsubscribeTransport) {
        unsubscribeTransport();
        unsubscribeTransport = null;
      }
      const previous = get().activeTransport;
      if (previous && previous !== transport) {
        try {
          await previous.disconnect();
        } catch {
          // Ignore old disconnect errors
        }
      }

      clearScheduledTimers();
      set({
        activeTransport: transport,
        localSide: transport.localSide,
        matchSummary: null,
        drsStage: 'IDLE',
        drsData: null,
        pendingDrsPrompt: null,
        activeDrsBall: null,
        passDeviceCurtain: null,
        opponentDisconnected: null,
        lastError: null,
        ballAnimPhase: 'IDLE',
        jumbotronText: null,
        speedGunChip: null,
        pendingBowlPreview: null,
        incomingPitchHint: null,
        timingRingProgress: null,
        rewardsClaimedMatchId: null,
        lastRewardBreakdown: null,
        submittingTurn: false,
        isAnimatingBall: false,
      });

      unsubscribeTransport = transport.subscribe(handleTransportEvent);
      await transport.connect();
      soundEngine.playCrowdAmbience(0.32);
    },

    async detachTransport() {
      clearScheduledTimers();
      if (unsubscribeTransport) {
        unsubscribeTransport();
        unsubscribeTransport = null;
      }
      const active = get().activeTransport;
      if (active) {
        try {
          await active.disconnect();
        } catch {
          // Ignore
        }
      }
      soundEngine.stopCrowdAmbience();
      set({
        activeTransport: null,
        connectionStatus: 'DISCONNECTED',
      });
    },

    async submitBowl(bowl: BowlInput) {
      const transport = get().activeTransport;
      if (!transport) return;
      set({ submittingTurn: true });
      try {
        await transport.submitBowl(bowl);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to submit delivery.';
        set({ submittingTurn: false, lastError: { code: 'BOWL_SUBMIT_ERR', message } });
        get().showToast(message, 'ERROR');
      }
    },

    async submitBat(bat: BatInput) {
      const transport = get().activeTransport;
      if (!transport) return;
      set({ submittingTurn: true });
      try {
        await transport.submitBat(bat);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to play shot.';
        set({ submittingTurn: false, lastError: { code: 'BAT_SUBMIT_ERR', message } });
        get().showToast(message, 'ERROR');
      }
    },

    async requestDrsReview(ballId: string) {
      const transport = get().activeTransport;
      if (!transport) return;
      soundEngine.playUiTick();
      await transport.requestDrsReview(ballId);
    },

    async declineDrsReview(ballId: string) {
      const transport = get().activeTransport;
      if (!transport) return;
      soundEngine.playUiTick();
      set({ pendingDrsPrompt: null, drsStage: 'IDLE', drsData: null, jumbotronText: null });
      await transport.declineDrsReview(ballId);
    },

    async setField(preset: FieldPresetId, customField?: FielderCoord[]) {
      const transport = get().activeTransport;
      if (!transport) return;
      await transport.setField(preset, customField);
    },

    async selectNewBatter(playerId: string) {
      const transport = get().activeTransport;
      if (!transport) return;
      soundEngine.playUiTick();
      await transport.selectNewBatter(playerId);
    },

    async selectNewBowler(playerId: string) {
      const transport = get().activeTransport;
      if (!transport) return;
      soundEngine.playUiTick();
      await transport.selectNewBowler(playerId);
    },

    async chooseToss(choice: TossChoice) {
      const transport = get().activeTransport;
      if (!transport) return;
      soundEngine.playUiTick();
      await transport.chooseToss(choice);
    },

    async confirmDeviceReady() {
      const transport = get().activeTransport;
      soundEngine.playUiTick();
      set({ passDeviceCurtain: null });
      if (transport) {
        await transport.confirmDeviceReady();
      }
    },

    async forfeitMatch() {
      const transport = get().activeTransport;
      if (!transport) return;
      await transport.forfeit();
    },

    setDrsStage(stage: DrsStage) {
      if (stage === 'IDLE') {
        clearScheduledTimers();
        set({ drsStage: 'IDLE', drsData: null, activeDrsBall: null });
      } else {
        set({ drsStage: stage });
      }
    },

    clearError() {
      set({ lastError: null });
    },

    async resetMatch() {
      await get().detachTransport();
      clearScheduledTimers();
      set({
        matchState: null,
        latestBall: null,
        ballHistory: [],
        drsStage: 'IDLE',
        drsData: null,
        pendingDrsPrompt: null,
        activeDrsBall: null,
        passDeviceCurtain: null,
        opponentDisconnected: null,
        matchSummary: null,
        lastError: null,
        ballAnimPhase: 'IDLE',
        jumbotronText: null,
        speedGunChip: null,
        pendingBowlPreview: null,
        incomingPitchHint: null,
        timingRingProgress: null,
        opponentInfo: null,
        rewardsClaimedMatchId: null,
        lastRewardBreakdown: null,
        submittingTurn: false,
        isAnimatingBall: false,
      });
    },

    setScreen(screen: AppScreen) {
      soundEngine.playUiTick();
      set({ activeScreen: screen });
    },

    updateSetupDefaults(patch: Partial<SetupDefaults>) {
      set({ setupDefaults: { ...get().setupDefaults, ...patch } });
    },

    setPendingBowlPreview(preview: Partial<BowlInput> | null) {
      set({ pendingBowlPreview: preview });
    },

    setTimingRingProgress(progress: number | null) {
      set({ timingRingProgress: progress });
    },

    onBallAnimationComplete(_ballId: string) {
      set({ ballAnimPhase: 'IDLE', isAnimatingBall: false });
    },

    continueAfterInningsBreak() {
      const current = get().matchState;
      if (!current || current.phase !== 'INNINGS_BREAK') return;
      const nextState = advanceAfterInningsBreak(current, new Date().toISOString());
      set({
        matchState: nextState,
        ballHistory: nextState.innings[nextState.currentInningsIndex]?.balls ?? [],
        jumbotronText: '2ND INNINGS',
      });
    },

    setOpponentInfo(info) {
      set({ opponentInfo: info });
    },

    markRewardsClaimed(matchId: string, rewards: RewardBreakdown) {
      set({ rewardsClaimedMatchId: matchId, lastRewardBreakdown: rewards });
    },

    showToast(message: string, tone: ToastItem['tone'] = 'INFO') {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      set({ toast: { id: `${Date.now()}`, message, tone } });
      toastTimer = window.setTimeout(() => {
        set({ toast: null });
        toastTimer = null;
      }, 3200);
    },

    clearToast() {
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
        toastTimer = null;
      }
      set({ toast: null });
    },
  };
});
