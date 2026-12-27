import type {
  BallEvent,
  BatInput,
  BowlInput,
  DeliveryType,
  DrsData,
  FairPlayMode,
  FielderCoord,
  FieldPresetId,
  FootworkChoice,
  MatchFormat,
  MatchPhase,
  MatchState,
  MatchSummary,
  PendingDrsPrompt,
  PitchType,
  ShotPaceTier,
  StadiumId,
  TeamLineup,
  TeamSide,
  TimeOfDay,
  TossChoice,
} from '@pitchcraft/engine';
import { ALL_DELIVERIES } from '@pitchcraft/engine';

// ── Shared Multiplayer Setup & WebRTC Signal Types (CTO §6) ──────────────────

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

// ── Socket.io Event Payloads (CTO §7.1 verbatim) ─────────────────────────────

export interface QueueJoinPayload extends OnlineMatchSetupRequest {}
export interface RoomCreatePayload extends OnlineMatchSetupRequest {}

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

export interface TurnBowlCommitPayload {
  matchId: string;
  turnSeq: number;
  commitHash: string;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnBowlCommittedPayload {
  matchId: string;
  turnSeq: number;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnBatSubmitPayload {
  matchId: string;
  turnSeq: number;
  bat: BatInput;
}

export interface TurnBowlRevealPayload {
  matchId: string;
  turnSeq: number;
  bowl: BowlInput;
  nonce: string;
}

export interface TurnPhasePayload {
  matchId: string;
  phase: MatchPhase;
  turnSeq: number;
  activeSide: TeamSide;
}

export interface TurnSetFieldPayload {
  matchId: string;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnSelectPlayerPayload {
  matchId: string;
  playerId: string;
}

export interface TurnTossChoosePayload {
  matchId: string;
  choice: TossChoice;
}

export interface DrsRequestReviewPayload {
  matchId: string;
  ballId: string;
}

export interface DrsResolvedPayload {
  matchId: string;
  ballId: string;
  drs: DrsData;
  state: MatchState;
}

export interface MatchBallResolvedPayload {
  matchId: string;
  ball: BallEvent;
  state: MatchState;
  drsPrompt?: PendingDrsPrompt;
}

export interface MatchOpponentDisconnectedPayload {
  matchId: string;
  disconnectedSide: TeamSide;
  graceMs: number;
  disconnectedAtMs: number;
}

export interface MatchReconnectPayload {
  matchId: string;
  playerId: string;
  reconnectToken: string;
}

export interface MatchEndedPayload {
  matchId: string;
  summary: MatchSummary;
  state: MatchState;
  eloDelta: number;
  newElo: number;
}

export type ErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'INVALID_TURN'
  | 'STALE_TURN_SEQ'
  | 'INVALID_COMMIT_REVEAL'
  | 'INVALID_FIELD'
  | 'INVALID_DRS'
  | 'RECONNECT_FAILED'
  | 'BAD_PAYLOAD'
  | 'INTERNAL_ERROR';

export interface ErrorEventPayload {
  code: ErrorCode;
  message: string;
  matchId?: string;
}

export interface ClientToServerEvents {
  'queue:join': (payload: QueueJoinPayload) => void;
  'queue:leave': () => void;
  'room:create': (payload: RoomCreatePayload) => void;
  'room:join': (payload: RoomJoinPayload) => void;
  'turn:toss_choose': (payload: TurnTossChoosePayload) => void;
  'turn:bowl_commit': (payload: TurnBowlCommitPayload) => void;
  'turn:bowl_reveal': (payload: TurnBowlRevealPayload) => void;
  'turn:bat_submit': (payload: TurnBatSubmitPayload) => void;
  'turn:set_field': (payload: TurnSetFieldPayload) => void;
  'turn:select_batter': (payload: TurnSelectPlayerPayload) => void;
  'turn:select_bowler': (payload: TurnSelectPlayerPayload) => void;
  'drs:request_review': (payload: DrsRequestReviewPayload) => void;
  'drs:decline_review': (payload: DrsRequestReviewPayload) => void;
  'match:reconnect': (payload: MatchReconnectPayload) => void;
  'match:forfeit': (payload: { matchId: string }) => void;
  'rtc:signal': (payload: WebRtcSignalPayload) => void;
}

export interface ServerToClientEvents {
  'room:created': (payload: RoomCreatedPayload) => void;
  'match:started': (payload: MatchStartedPayload) => void;
  'match:state_sync': (payload: MatchStateSyncPayload) => void;
  'turn:bowl_committed': (payload: TurnBowlCommittedPayload) => void;
  'turn:phase': (payload: TurnPhasePayload) => void;
  'match:ball_resolved': (payload: MatchBallResolvedPayload) => void;
  'drs:resolved': (payload: DrsResolvedPayload) => void;
  'match:opponent_disconnected': (payload: MatchOpponentDisconnectedPayload) => void;
  'match:opponent_reconnected': (payload: { matchId: string; reconnectedSide: TeamSide }) => void;
  'match:ended': (payload: MatchEndedPayload) => void;
  'rtc:signal': (payload: WebRtcSignalPayload) => void;
  'error:event': (payload: ErrorEventPayload) => void;
}

// ── Runtime Payload Validators ───────────────────────────────────────────────

const VALID_FORMATS = new Set<MatchFormat>(['SUPER_OVER', 'FIVE_OVER', 'T20']);
const VALID_FAIR_PLAY = new Set<FairPlayMode>(['MY_SQUAD', 'EQUALIZED_PRO']);
const VALID_STADIUMS = new Set<StadiumId>([
  'MUMBAI_BOWL',
  'MELBOURNE_COLOSSEUM',
  'LONDON_PAVILION',
  'CHENNAI_FORTRESS',
  'HIMALAYAN_ARENA',
  'WORLD_XI_DOME',
]);
const VALID_PITCHES = new Set<PitchType>(['FLAT', 'GREEN_SEAMER', 'DRY_TURNER', 'BALANCED']);
const VALID_TIME_OF_DAY = new Set<TimeOfDay>(['DAY', 'DUSK', 'NIGHT', 'DYNAMIC_DUSK_TO_NIGHT']);
const VALID_FOOTWORK = new Set<FootworkChoice>(['FRONT_FOOT', 'BACK_FOOT', 'STEP_OUT']);
const VALID_SHOT_PACE = new Set<ShotPaceTier>([
  'DEFEND',
  'TIMED_GROUND',
  'POWER_LOFT',
  'UNORTHODOX_SPECIAL',
]);
const VALID_FIELD_PRESETS = new Set<FieldPresetId>([
  'POWERPLAY_ATTACK',
  'BALANCED',
  'DEATH_BOUNDARY',
  'SPIN_TRAP',
  'OFF_SIDE_RING',
  'ALL_OUT_ATTACK',
  'TEST_THREE_SLIPS',
  'BODYLINE_LEG_TRAP',
  'YORKER_STRAIGHT_SCREEN',
  'LEFT_HANDER_SPIN_CAGE',
  'SINGLE_SAVER_RING',
  'CUSTOM_1',
  'CUSTOM_2',
  'CUSTOM_3',
]);
const VALID_DELIVERIES = new Set<DeliveryType>(ALL_DELIVERIES);
const ROOM_CODE_REGEX = /^\d{6}$/;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isNonEmptyString(value: unknown, maxLen = 128): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

export function isValidRoomCode(value: unknown): value is string {
  return typeof value === 'string' && ROOM_CODE_REGEX.test(value);
}

export function isValidFieldPreset(value: unknown): value is FieldPresetId {
  return typeof value === 'string' && VALID_FIELD_PRESETS.has(value as FieldPresetId);
}

export function isValidFielderCoords(value: unknown): value is FielderCoord[] {
  if (!Array.isArray(value)) return false;
  for (const item of value) {
    if (!isRecord(item)) return false;
    if (!isNonEmptyString(item.id, 64) || !isNonEmptyString(item.label, 64)) return false;
    if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y)) return false;
    if (Math.abs(item.x) > 100 || Math.abs(item.y) > 120) return false;
  }
  return true;
}

export function normalizeCustomField(
  coords?: readonly FielderCoord[]
): FielderCoord[] | undefined {
  if (!coords) return undefined;
  return [...coords]
    .map((f) => ({
      id: f.id,
      label: f.label,
      x: Number(f.x.toFixed(6)),
      y: Number(f.y.toFixed(6)),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function fieldsMatch(
  presetA: FieldPresetId,
  customA: readonly FielderCoord[] | undefined,
  presetB: FieldPresetId,
  customB: readonly FielderCoord[] | undefined
): boolean {
  if (presetA !== presetB) return false;
  const normA = normalizeCustomField(customA);
  const normB = normalizeCustomField(customB);
  if (!normA && !normB) return true;
  if (!normA || !normB || normA.length !== normB.length) return false;
  for (let i = 0; i < normA.length; i += 1) {
    const a = normA[i];
    const b = normB[i];
    if (a.id !== b.id || a.label !== b.label || a.x !== b.x || a.y !== b.y) {
      return false;
    }
  }
  return true;
}

export function isValidBowlInput(value: unknown): value is BowlInput {
  if (!isRecord(value)) return false;
  if (typeof value.deliveryType !== 'string' || !VALID_DELIVERIES.has(value.deliveryType as DeliveryType)) {
    return false;
  }
  if (!isFiniteNumber(value.pitchX) || value.pitchX < -2.0 || value.pitchX > 2.0) return false;
  if (!isFiniteNumber(value.pitchY) || value.pitchY < -0.5 || value.pitchY > 15.0) return false;
  if (!isFiniteNumber(value.seamOrRevDial) || value.seamOrRevDial < 0 || value.seamOrRevDial > 1) return false;
  if (!isFiniteNumber(value.paceEffort) || value.paceEffort < 0 || value.paceEffort > 1) return false;
  if (!isFiniteNumber(value.releaseTiming) || value.releaseTiming < -1 || value.releaseTiming > 1) return false;
  if (!isFiniteNumber(value.aftertouchX) || value.aftertouchX < -1 || value.aftertouchX > 1) return false;
  if (!isValidFieldPreset(value.fieldPreset)) return false;
  if (value.customField !== undefined && !isValidFielderCoords(value.customField)) return false;
  return true;
}

export function isValidBatInput(value: unknown): value is BatInput {
  if (!isRecord(value)) return false;
  if (!isFiniteNumber(value.shotAngleDeg) || value.shotAngleDeg < -360 || value.shotAngleDeg > 720) {
    return false;
  }
  if (typeof value.footwork !== 'string' || !VALID_FOOTWORK.has(value.footwork as FootworkChoice)) {
    return false;
  }
  if (typeof value.shotPace !== 'string' || !VALID_SHOT_PACE.has(value.shotPace as ShotPaceTier)) {
    return false;
  }
  if (!isFiniteNumber(value.timingDeltaMs) || Math.abs(value.timingDeltaMs) > 2000) return false;
  if (!isFiniteNumber(value.attemptedRuns) || !Number.isInteger(value.attemptedRuns) || value.attemptedRuns < 0 || value.attemptedRuns > 3) {
    return false;
  }
  if (typeof value.triggerDive !== 'boolean') return false;
  return true;
}

export function isValidTeamLineup(value: unknown): value is TeamLineup {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.teamId, 128) || !isNonEmptyString(value.name, 64)) return false;
  if (!Array.isArray(value.players) || value.players.length !== 11) return false;
  for (const player of value.players) {
    if (!isRecord(player)) return false;
    if (!isNonEmptyString(player.cardId, 64) || !isNonEmptyString(player.name, 64)) return false;
    if (!isRecord(player.stats)) return false;
  }
  if (!isNonEmptyString(value.equippedBatId, 64)) return false;
  if (!isFiniteNumber(value.equippedBatLevel) || value.equippedBatLevel < 1 || value.equippedBatLevel > 10) {
    return false;
  }
  return true;
}

export function isValidOnlineMatchSetupRequest(value: unknown): value is OnlineMatchSetupRequest {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.playerId, 128) || !isNonEmptyString(value.displayName, 48)) {
    return false;
  }
  if (!isFiniteNumber(value.elo)) return false;
  if (typeof value.format !== 'string' || !VALID_FORMATS.has(value.format as MatchFormat)) {
    return false;
  }
  if (typeof value.fairPlayMode !== 'string' || !VALID_FAIR_PLAY.has(value.fairPlayMode as FairPlayMode)) {
    return false;
  }
  if (typeof value.stadiumId !== 'string' || !VALID_STADIUMS.has(value.stadiumId as StadiumId)) {
    return false;
  }
  if (typeof value.pitchType !== 'string' || !VALID_PITCHES.has(value.pitchType as PitchType)) {
    return false;
  }
  if (typeof value.timeOfDay !== 'string' || !VALID_TIME_OF_DAY.has(value.timeOfDay as TimeOfDay)) {
    return false;
  }
  if (!isValidTeamLineup(value.lineup)) return false;
  if (value.drsReviewsOverride !== undefined) {
    if (
      !isFiniteNumber(value.drsReviewsOverride) ||
      !Number.isInteger(value.drsReviewsOverride) ||
      value.drsReviewsOverride < 0 ||
      value.drsReviewsOverride > 3
    ) {
      return false;
    }
  }
  return true;
}

export function isValidRoomJoinPayload(value: unknown): value is RoomJoinPayload {
  if (!isRecord(value)) return false;
  if (!isValidRoomCode(value.roomCode)) return false;
  if (!isNonEmptyString(value.playerId, 128) || !isNonEmptyString(value.displayName, 48)) {
    return false;
  }
  if (!isFiniteNumber(value.elo)) return false;
  if (!isValidTeamLineup(value.lineup)) return false;
  return true;
}

export function isValidWebRtcSignalPayload(value: unknown): value is WebRtcSignalPayload {
  if (!isRecord(value)) return false;
  if (!isValidRoomCode(value.roomCode)) return false;
  if (value.type !== 'offer' && value.type !== 'answer' && value.type !== 'ice') return false;
  if ((value.type === 'offer' || value.type === 'answer') && !isNonEmptyString(value.sdp, 65536)) {
    return false;
  }
  if (value.type === 'ice') {
    if (!isRecord(value.candidate) || typeof value.candidate.candidate !== 'string') return false;
  }
  return true;
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 32) : 'Player';
}
