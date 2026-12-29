import type {
  BallEvent,
  BatInput,
  BowlInput,
  DrsData,
  FairPlayMode,
  FielderCoord,
  FieldPresetId,
  MatchConfig,
  MatchFormat,
  MatchPhase,
  MatchState,
  MatchSummary,
  PendingDrsPrompt,
  PitchType,
  PlayMode,
  StadiumId,
  TeamLineup,
  TeamSide,
  TimeOfDay,
  TossChoice,
} from '@pitchcraft/engine';

// ── Exact MatchTransport Contract (CTO §6 verbatim) ──────────────────────────

export type TransportConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'ERROR';

export type TransportEvent =
  | { type: 'STATE_SYNC'; state: MatchState; localSide: TeamSide }
  | { type: 'PHASE_CHANGED'; phase: MatchPhase; turnSeq: number }
  | {
      type: 'BOWL_COMMITTED';
      turnSeq: number;
      fieldPreset: FieldPresetId;
      customField?: FielderCoord[];
      pitchHint?: {
        pitchX: number;
        pitchY: number;
        deliveryLabel: string;
        isPace: boolean;
      };
    }
  | { type: 'BOWL_REVEALED'; turnSeq: number; bowl: BowlInput }
  | { type: 'BALL_RESOLVED'; ball: BallEvent; state: MatchState }
  | { type: 'DRS_PROMPT'; prompt: PendingDrsPrompt; state: MatchState }
  | { type: 'DRS_RESOLVED'; ballId: string; drs: DrsData; state: MatchState }
  | {
      type: 'PASS_DEVICE_REQUIRED';
      nextActorSide: TeamSide;
      role: 'BAT' | 'BOWL' | 'DRS';
      label: string;
    }
  | { type: 'OPPONENT_DISCONNECTED'; graceMs: number; disconnectedAtMs: number }
  | { type: 'OPPONENT_RECONNECTED' }
  | { type: 'MATCH_ENDED'; summary: MatchSummary; state: MatchState }
  | { type: 'CONNECTION_STATUS'; status: TransportConnectionStatus }
  | { type: 'ERROR'; code: string; message: string };

export type TransportListener = (event: TransportEvent) => void;

export interface MatchTransport {
  readonly mode: PlayMode;
  readonly localSide: TeamSide;
  readonly isAuthoritative: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(listener: TransportListener): () => void;

  submitBowl(bowl: BowlInput): Promise<void>;
  submitBat(bat: BatInput): Promise<void>;
  requestDrsReview(ballId: string): Promise<void>;
  declineDrsReview(ballId: string): Promise<void>;
  setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void>;
  selectNewBatter(playerId: string): Promise<void>;
  selectNewBowler(playerId: string): Promise<void>;
  chooseToss(choice: TossChoice): Promise<void>;
  confirmDeviceReady(): Promise<void>;
  requestResync(): Promise<void>;
  forfeit(): Promise<void>;
}

export interface LocalTransportOptions {
  config: MatchConfig;
  localSide?: TeamSide;
  aiActionDelayMs?: number;
}

export interface SocketTransportOptions {
  serverUrl?: string;
  playerId: string;
  displayName: string;
  elo: number;
  lineup: TeamLineup;
  matchId?: string;
  reconnectToken?: string;
  initialState?: MatchState;
  initialSide?: TeamSide;
}

export interface WebRtcSignalPayload {
  roomCode: string;
  type: 'offer' | 'answer' | 'ice';
  sdp?: string;
  candidate?: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

export interface ManualSdpBundle {
  encoded: string;
  type: 'offer' | 'answer';
}

export interface WebRtcBootstrapMeta {
  matchId?: string;
  config?: MatchConfig;
  senderDisplayName?: string;
  senderLineup?: TeamLineup;
}

export interface WebRtcTransportOptions {
  role: 'HOST' | 'GUEST';
  config?: MatchConfig;
  localSide?: TeamSide;
  roomCode?: string;
  serverUrl?: string;
  signalingSocket?: unknown;
  iceServers?: RTCIceServer[];
  iceGatherTimeoutMs?: number;
  manualMode?: boolean;
  localDisplayName?: string;
  localLineup?: TeamLineup;
  onSignalStateChange?: (state: string) => void;
}

export interface WebRtcMatchTransport extends MatchTransport {
  createManualInvite(): Promise<ManualSdpBundle>;
  acceptManualInvite(encoded: string): Promise<ManualSdpBundle>;
  acceptManualReply(encoded: string): Promise<void>;
}

export interface OnlineMatchSetupRequest {
  playerId: string;
  displayName: string;
  elo: number;
  format: MatchFormat;
  fairPlayMode: FairPlayMode;
  stadiumId: StadiumId;
  pitchType: PitchType;
  timeOfDay: TimeOfDay;
  lineup: TeamLineup;
  drsReviewsOverride?: number;
}

// ── Client Mirror of Server Socket.io Event Payloads ─────────────────────────

export interface RoomJoinPayload {
  roomCode: string;
  playerId: string;
  displayName: string;
  elo: number;
  lineup: TeamLineup;
}

export interface RoomCreatedPayload {
  roomCode: string;
  matchId: string;
  hostSide: TeamSide;
}

export interface MatchStartedPayload {
  matchId: string;
  roomCode?: string;
  state: MatchState;
  yourSide: TeamSide;
  reconnectToken: string;
  opponentDisplayName: string;
  opponentElo: number;
}

export interface MatchStateSyncPayload {
  matchId: string;
  state: MatchState;
  yourSide: TeamSide;
}

export interface TurnBowlCommittedPayload {
  matchId: string;
  turnSeq: number;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnPhasePayload {
  matchId: string;
  phase: MatchPhase;
  turnSeq: number;
  activeSide: TeamSide;
}

export interface MatchBallResolvedPayload {
  matchId: string;
  ball: BallEvent;
  state: MatchState;
  drsPrompt?: PendingDrsPrompt;
}

export interface DrsResolvedPayload {
  matchId: string;
  ballId: string;
  drs: DrsData;
  state: MatchState;
}

export interface MatchOpponentDisconnectedPayload {
  matchId: string;
  disconnectedSide: TeamSide;
  graceMs: number;
  disconnectedAtMs: number;
}

export interface MatchEndedPayload {
  matchId: string;
  summary: MatchSummary;
  state: MatchState;
  eloDelta: number;
  newElo: number;
}

export interface ErrorEventPayload {
  code: string;
  message: string;
  matchId?: string;
}

export type TransportFactoryConfig =
  | ({ mode: 'AI' } & LocalTransportOptions)
  | ({ mode: 'PASS_AND_PLAY' } & LocalTransportOptions)
  | ({ mode: 'WEBRTC' } & WebRtcTransportOptions)
  | ({ mode: 'SOCKET'; socket?: unknown } & SocketTransportOptions);
