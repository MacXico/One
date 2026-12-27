import { io, type Socket } from 'socket.io-client';
import {
  DRS_PROMPT_SECONDS,
  advanceAfterInningsBreak,
  applyBallOutcome,
  applyTossDecision,
  canonicalizeBowlInput,
  computeMatchSummary,
  createBowlCommit,
  createMatchState,
  declineDrsReview,
  forfeitMatch,
  getBowlingTeam,
  getCurrentInnings,
  getCurrentStriker,
  getPresetFieldCoords,
  getStadiumById,
  isMatchComplete,
  isPowerplayOver,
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
  type BowlInput,
  type DrsData,
  type FielderCoord,
  type FieldPresetId,
  type MatchConfig,
  type MatchState,
  type TeamSide,
  type TossChoice,
} from '@pitchcraft/engine';
import type {
  ManualSdpBundle,
  TransportEvent,
  TransportListener,
  WebRtcBootstrapMeta,
  WebRtcMatchTransport,
  WebRtcSignalPayload,
  WebRtcTransportOptions,
} from './types';

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

const COMPRESSED_PREFIX = 'PC1Z.';
const RAW_PREFIX = 'PC1R.';

interface EncodedSdpPayload {
  v: 1;
  type: 'offer' | 'answer';
  sdp: string;
  meta?: WebRtcBootstrapMeta;
}

type PeerMessage =
  | { kind: 'SYNC_CONFIG'; config: MatchConfig }
  | { kind: 'TOSS_CHOOSE'; choice: TossChoice; turnSeq: number }
  | { kind: 'SET_FIELD'; fieldPreset: FieldPresetId; customField?: FielderCoord[] }
  | { kind: 'SELECT_BATTER'; playerId: string }
  | { kind: 'SELECT_BOWLER'; playerId: string }
  | {
      kind: 'BOWL_COMMIT';
      turnSeq: number;
      commitHash: string;
      fieldPreset: FieldPresetId;
      customField?: FielderCoord[];
    }
  | { kind: 'BAT_SUBMIT'; turnSeq: number; bat: BatInput }
  | { kind: 'BOWL_REVEAL'; turnSeq: number; bowl: BowlInput; nonce: string }
  | { kind: 'DRS_REQUEST'; ballId: string }
  | { kind: 'DRS_DECLINE'; ballId: string }
  | { kind: 'FORFEIT'; side: TeamSide }
  | { kind: 'RESYNC_REQUEST' }
  | { kind: 'STATE_SYNC'; state: MatchState };

interface SignalingSocketLike {
  on(event: string, listener: (...args: never[]) => void): unknown;
  off?(event: string, listener?: (...args: never[]) => void): unknown;
  emit(event: string, ...args: unknown[]): unknown;
  disconnect?(): unknown;
  connected?: boolean;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    await writer.write(input as BufferSource);
    await writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is unavailable in this runtime.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(input as BufferSource);
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodeSdpBundle(
  type: 'offer' | 'answer',
  sdp: string,
  meta?: WebRtcBootstrapMeta
): Promise<ManualSdpBundle> {
  const payload: EncodedSdpPayload = { v: 1, type, sdp, ...(meta ? { meta } : {}) };
  const rawBytes = new TextEncoder().encode(JSON.stringify(payload));
  const compressed = await deflateBytes(rawBytes);
  const encoded = compressed
    ? `${COMPRESSED_PREFIX}${bytesToBase64Url(compressed)}`
    : `${RAW_PREFIX}${bytesToBase64Url(rawBytes)}`;
  return { encoded, type };
}

export async function decodeSdpBundle(
  encoded: string
): Promise<{ type: 'offer' | 'answer'; sdp: string; meta?: WebRtcBootstrapMeta }> {
  const trimmed = encoded.trim();
  let jsonBytes: Uint8Array;
  if (trimmed.startsWith(COMPRESSED_PREFIX)) {
    const compressed = base64UrlToBytes(trimmed.slice(COMPRESSED_PREFIX.length));
    jsonBytes = await inflateBytes(compressed);
  } else if (trimmed.startsWith(RAW_PREFIX)) {
    jsonBytes = base64UrlToBytes(trimmed.slice(RAW_PREFIX.length));
  } else {
    throw new Error('Unrecognized PitchCraft SDP bundle prefix.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as Partial<EncodedSdpPayload>;
  if (
    parsed.v !== 1 ||
    (parsed.type !== 'offer' && parsed.type !== 'answer') ||
    typeof parsed.sdp !== 'string' ||
    parsed.sdp.length === 0
  ) {
    throw new Error('Malformed PitchCraft SDP bundle payload.');
  }

  return { type: parsed.type, sdp: parsed.sdp, meta: parsed.meta };
}

function normalizeCustomField(coords?: readonly FielderCoord[]): FielderCoord[] | undefined {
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

function fieldsEqual(
  presetA: FieldPresetId,
  customA: readonly FielderCoord[] | undefined,
  presetB: FieldPresetId,
  customB: readonly FielderCoord[] | undefined
): boolean {
  if (presetA !== presetB) return false;
  const a = normalizeCustomField(customA);
  const b = normalizeCustomField(customB);
  if (!a && !b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].id !== b[i].id || a[i].label !== b[i].label || a[i].x !== b[i].x || a[i].y !== b[i].y) {
      return false;
    }
  }
  return true;
}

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

class WebRtcTransport implements WebRtcMatchTransport {
  public readonly mode = 'WEBRTC' as const;
  public readonly localSide: TeamSide;
  public readonly isAuthoritative = false;

  private readonly options: WebRtcTransportOptions;
  private readonly listeners = new Set<TransportListener>();

  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private signalSocket: SignalingSocketLike | null = null;
  private ownsSignalSocket = false;
  private signalHandler: ((payload: WebRtcSignalPayload) => void) | null = null;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];

  private state: MatchState | null = null;
  private pendingCommit: {
    commitHash: string;
    fieldPreset: FieldPresetId;
    customField?: FielderCoord[];
  } | null = null;
  private localRevealSecret: {
    bowl: BowlInput;
    nonce: string;
  } | null = null;
  private pendingBat: BatInput | null = null;
  private pendingFullBall: BallEvent | null = null;
  private drsTimer: ReturnType<typeof setTimeout> | null = null;
  private matchEndedEmitted = false;
  private disposed = false;

  constructor(options: WebRtcTransportOptions) {
    this.options = options;
    this.localSide = options.localSide ?? (options.role === 'HOST' ? 'HOME' : 'AWAY');
    if (options.config) {
      this.state = createMatchState(options.config, new Date().toISOString());
    }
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
      if (this.state?.phase === 'DRS_PROMPT' && this.state.pendingDrs?.ballId === ballId) {
        this.applyDrsResolution(ballId, reviewingSide, false);
      }
    }, DRS_PROMPT_SECONDS * 1000);
  }

  private ensurePeerConnection(): RTCPeerConnection {
    if (this.pc) return this.pc;

    const pc = new RTCPeerConnection({
      iceServers: this.options.iceServers ?? DEFAULT_ICE_SERVERS,
    });
    this.pc = pc;

    pc.onicecandidate = (event) => {
      if (!event.candidate || !this.signalSocket || !this.options.roomCode) return;
      const payload: WebRtcSignalPayload = {
        roomCode: this.options.roomCode,
        type: 'ice',
        candidate: {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
        },
      };
      this.signalSocket.emit('rtc:signal', payload);
    };

    pc.onconnectionstatechange = () => {
      this.options.onSignalStateChange?.(pc.connectionState);
      if (pc.connectionState === 'connected') {
        this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });
      } else if (pc.connectionState === 'disconnected') {
        this.emit({
          type: 'OPPONENT_DISCONNECTED',
          graceMs: 30_000,
          disconnectedAtMs: Date.now(),
        });
        this.emit({ type: 'CONNECTION_STATUS', status: 'RECONNECTING' });
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
      }
    };

    if (this.options.role === 'HOST') {
      const channel = pc.createDataChannel('pitchcraft-match', { ordered: true });
      this.bindDataChannel(channel);
    } else {
      pc.ondatachannel = (event) => {
        if (event.channel.label === 'pitchcraft-match') {
          this.bindDataChannel(event.channel);
        }
      };
    }

    return pc;
  }

  private bindDataChannel(channel: RTCDataChannel): void {
    this.dc = channel;

    channel.onopen = () => {
      this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });
      this.emit({ type: 'OPPONENT_RECONNECTED' });
      if (this.options.role === 'HOST' && this.state) {
        this.sendPeer({ kind: 'SYNC_CONFIG', config: this.state.config });
        this.sendPeer({ kind: 'STATE_SYNC', state: redactStateForDrs(this.state) });
        this.emitSyncAndPhase();
      } else if (this.options.role === 'GUEST' && !this.state) {
        this.sendPeer({ kind: 'RESYNC_REQUEST' });
      }
    };

    channel.onclose = () => {
      if (!this.disposed) {
        this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
      }
    };

    channel.onerror = () => {
      this.emit({ type: 'ERROR', code: 'WEBRTC_CHANNEL_ERROR', message: 'DataChannel error.' });
    };

    channel.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as PeerMessage;
        void this.handlePeerMessage(msg);
      } catch {
        this.emit({ type: 'ERROR', code: 'BAD_PAYLOAD', message: 'Malformed peer message.' });
      }
    };
  }

  private sendPeer(message: PeerMessage): boolean {
    if (!this.dc || this.dc.readyState !== 'open') return false;
    this.dc.send(JSON.stringify(message));
    return true;
  }

  private async waitForIceGathering(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return;
    const timeoutMs = this.options.iceGatherTimeoutMs ?? 3_500;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      };
      const onState = () => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      const timer = setTimeout(finish, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onState);
    });
  }

  private async flushQueuedIce(pc: RTCPeerConnection): Promise<void> {
    const queued = this.pendingIceCandidates.splice(0, this.pendingIceCandidates.length);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(cand);
      } catch {
        // Ignore stale ICE candidates from superseded network paths
      }
    }
  }

  private emitSyncAndPhase(): void {
    if (!this.state) return;
    this.emit({
      type: 'STATE_SYNC',
      state: redactStateForDrs(this.state),
      localSide: this.localSide,
    });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
  }

  private emitMatchEnded(): void {
    if (!this.state || this.matchEndedEmitted) return;
    this.matchEndedEmitted = true;
    this.clearDrsTimer();
    const summary = computeMatchSummary(this.state, this.localSide);
    this.emit({ type: 'MATCH_ENDED', summary, state: this.state });
  }

  private validateIncomingField(
    preset: FieldPresetId,
    customField?: FielderCoord[]
  ): { ok: true; custom?: FielderCoord[] } | { ok: false; message: string } {
    if (!this.state) return { ok: false, message: 'Match not initialized.' };
    const striker = getCurrentStriker(this.state);
    const bowlingTeam = getBowlingTeam(this.state);
    const stadium = getStadiumById(this.state.config.stadiumId);
    const coords =
      customField ?? getPresetFieldCoords(preset, striker.battingHand, bowlingTeam.customFields);
    const validation = validateField(coords, isPowerplayOver(this.state), striker.battingHand, stadium);
    if (!validation.valid) {
      return { ok: false, message: validation.violations.map((v) => v.message).join(' ') };
    }
    return { ok: true, custom: normalizeCustomField(customField) };
  }

  private autoAdvanceBreakIfNeeded(nowIso: string): void {
    if (!this.state) return;
    if (this.state.phase === 'INNINGS_BREAK' || this.state.phase === 'SUPER_OVER_SETUP') {
      this.state = advanceAfterInningsBreak(this.state, nowIso);
      this.pendingCommit = null;
      this.pendingBat = null;
      this.localRevealSecret = null;
    }
  }

  private applyDrsResolution(ballId: string, side: TeamSide, requestReview: boolean): void {
    if (!this.state || this.state.phase !== 'DRS_PROMPT') return;
    if (this.state.pendingDrs?.ballId !== ballId) return;
    this.clearDrsTimer();

    const nowIso = new Date().toISOString();
    const fallbackDrs = this.pendingFullBall?.ballId === ballId ? this.pendingFullBall.drs : undefined;
    this.state = requestReview
      ? requestDrsReview(this.state, ballId, side, nowIso)
      : declineDrsReview(this.state, ballId, side, nowIso);

    const drs = findBallDrs(this.state, ballId) ?? fallbackDrs;
    this.pendingFullBall = null;

    if (drs) {
      this.emit({ type: 'DRS_RESOLVED', ballId, drs, state: redactStateForDrs(this.state) });
    }
    this.autoAdvanceBreakIfNeeded(nowIso);
    this.emitSyncAndPhase();

    if (isMatchComplete(this.state)) {
      this.emitMatchEnded();
    }
  }

  private async handlePeerMessage(msg: PeerMessage): Promise<void> {
    if (this.disposed) return;

    switch (msg.kind) {
      case 'SYNC_CONFIG': {
        if (!this.state) {
          this.state = createMatchState(msg.config, msg.config.matchId ? new Date().toISOString() : undefined);
          this.emitSyncAndPhase();
        }
        break;
      }

      case 'RESYNC_REQUEST': {
        if (this.state) {
          this.sendPeer({ kind: 'STATE_SYNC', state: redactStateForDrs(this.state) });
        }
        break;
      }

      case 'STATE_SYNC': {
        this.state = msg.state;
        this.emitSyncAndPhase();
        break;
      }

      case 'TOSS_CHOOSE': {
        if (!this.state || this.state.phase !== 'TOSS') return;
        this.state = applyTossDecision(
          this.state,
          this.state.tossWinner,
          msg.choice,
          new Date().toISOString()
        );
        this.emitSyncAndPhase();
        break;
      }

      case 'SET_FIELD': {
        if (!this.state) return;
        const checked = this.validateIncomingField(msg.fieldPreset, msg.customField);
        if (!checked.ok) {
          this.emit({ type: 'ERROR', code: 'INVALID_FIELD', message: checked.message });
          return;
        }
        const res = setActiveField(this.state, msg.fieldPreset, checked.custom);
        if (res.validation.valid) {
          this.state = res.state;
          this.emitSyncAndPhase();
        }
        break;
      }

      case 'SELECT_BATTER': {
        if (!this.state || this.state.phase !== 'SELECT_BATTER') return;
        this.state = selectNewBatter(this.state, msg.playerId);
        this.emitSyncAndPhase();
        break;
      }

      case 'SELECT_BOWLER': {
        if (!this.state || this.state.phase !== 'SELECT_BOWLER') return;
        this.state = selectNewBowler(this.state, msg.playerId);
        this.emitSyncAndPhase();
        break;
      }

      case 'BOWL_COMMIT': {
        if (!this.state || this.state.phase !== 'AWAIT_BOWL') return;
        if (msg.turnSeq !== this.state.turnSeq) return;
        const checked = this.validateIncomingField(msg.fieldPreset, msg.customField);
        if (!checked.ok) {
          this.emit({ type: 'ERROR', code: 'INVALID_FIELD', message: checked.message });
          return;
        }
        const fieldRes = setActiveField(this.state, msg.fieldPreset, checked.custom);
        if (!fieldRes.validation.valid) return;

        this.pendingCommit = {
          commitHash: msg.commitHash,
          fieldPreset: msg.fieldPreset,
          customField: checked.custom,
        };
        this.pendingBat = null;
        this.state = {
          ...fieldRes.state,
          phase: 'AWAIT_BAT',
          turnSeq: Math.max(fieldRes.state.turnSeq, this.state.turnSeq + 1),
          updatedAtIso: new Date().toISOString(),
        };
        this.emit({
          type: 'BOWL_COMMITTED',
          turnSeq: this.state.turnSeq,
          fieldPreset: msg.fieldPreset,
          customField: checked.custom,
        });
        this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
        break;
      }

      case 'BAT_SUBMIT': {
        if (!this.state || this.state.phase !== 'AWAIT_BAT') return;
        if (msg.turnSeq !== this.state.turnSeq) return;
        this.pendingBat = msg.bat;
        this.state = {
          ...this.state,
          phase: 'AWAIT_REVEAL',
          turnSeq: this.state.turnSeq + 1,
          updatedAtIso: new Date().toISOString(),
        };
        this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });

        // If we are the bowler, automatically reveal our committed bowl + nonce!
        const innings = getCurrentInnings(this.state);
        if (innings.bowlingSide === this.localSide && this.localRevealSecret) {
          const reveal = this.localRevealSecret;
          this.localRevealSecret = null;
          this.sendPeer({
            kind: 'BOWL_REVEAL',
            turnSeq: this.state.turnSeq,
            bowl: reveal.bowl,
            nonce: reveal.nonce,
          });
          await this.verifyAndResolveReveal(reveal.bowl, reveal.nonce);
        }
        break;
      }

      case 'BOWL_REVEAL': {
        if (!this.state || this.state.phase !== 'AWAIT_REVEAL') return;
        if (msg.turnSeq !== this.state.turnSeq) return;
        await this.verifyAndResolveReveal(msg.bowl, msg.nonce);
        break;
      }

      case 'DRS_REQUEST': {
        if (!this.state?.pendingDrs) return;
        this.applyDrsResolution(msg.ballId, this.state.pendingDrs.reviewingSide, true);
        break;
      }

      case 'DRS_DECLINE': {
        if (!this.state?.pendingDrs) return;
        this.applyDrsResolution(msg.ballId, this.state.pendingDrs.reviewingSide, false);
        break;
      }

      case 'FORFEIT': {
        if (!this.state || isMatchComplete(this.state)) return;
        this.state = forfeitMatch(this.state, msg.side, new Date().toISOString());
        this.emitMatchEnded();
        break;
      }
    }
  }

  private async verifyAndResolveReveal(bowl: BowlInput, nonce: string): Promise<void> {
    if (!this.state || !this.pendingCommit || !this.pendingBat) return;
    if (!fieldsEqual(this.pendingCommit.fieldPreset, this.pendingCommit.customField, bowl.fieldPreset, bowl.customField)) {
      this.emit({
        type: 'ERROR',
        code: 'INVALID_COMMIT_REVEAL',
        message: 'Peer revealed a different field than committed.',
      });
      return;
    }

    const ok = await verifyBowlReveal(this.pendingCommit.commitHash, { bowl, nonce });
    if (!ok) {
      this.emit({
        type: 'ERROR',
        code: 'INVALID_COMMIT_REVEAL',
        message: 'Peer failed SHA-256 commit-reveal verification.',
      });
      return;
    }

    const canonicalBowl = canonicalizeBowlInput(bowl);
    const bat = this.pendingBat;
    this.pendingCommit = null;
    this.pendingBat = null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const rawBall = resolveBall(this.state, canonicalBowl, bat, { nowIso, nowMs });

    this.emit({ type: 'BOWL_REVEALED', turnSeq: this.state.turnSeq, bowl: canonicalBowl });

    this.state = applyBallOutcome(this.state, rawBall, { deferDrs: true, nowMs, nowIso });

    if (this.state.phase === 'DRS_PROMPT' && this.state.pendingDrs) {
      this.pendingFullBall = rawBall;
      const redactedState = redactStateForDrs(this.state);
      this.emit({ type: 'BALL_RESOLVED', ball: redactDrsForClient(rawBall), state: redactedState });
      this.emit({ type: 'DRS_PROMPT', prompt: this.state.pendingDrs, state: redactedState });
      this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
      this.scheduleDrsTimer(this.state.pendingDrs.ballId, this.state.pendingDrs.reviewingSide);
      return;
    }

    this.pendingFullBall = null;
    this.emit({ type: 'BALL_RESOLVED', ball: rawBall, state: this.state });
    this.autoAdvanceBreakIfNeeded(nowIso);
    this.emitSyncAndPhase();

    if (isMatchComplete(this.state)) {
      this.emitMatchEnded();
    }
  }

  private async handleIncomingSignal(payload: WebRtcSignalPayload): Promise<void> {
    if (this.options.roomCode && payload.roomCode !== this.options.roomCode) return;
    const pc = this.ensurePeerConnection();

    if (payload.type === 'offer' && payload.sdp) {
      await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
      await this.flushQueuedIce(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (this.signalSocket && this.options.roomCode && answer.sdp) {
        this.signalSocket.emit('rtc:signal', {
          roomCode: this.options.roomCode,
          type: 'answer',
          sdp: answer.sdp,
        } satisfies WebRtcSignalPayload);
      }
      return;
    }

    if (payload.type === 'answer' && payload.sdp) {
      await pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
      await this.flushQueuedIce(pc);
      return;
    }

    if (payload.type === 'ice' && payload.candidate) {
      if (pc.remoteDescription) {
        await pc.addIceCandidate(payload.candidate);
      } else {
        this.pendingIceCandidates.push(payload.candidate);
      }
    }
  }

  public async connect(): Promise<void> {
    this.disposed = false;
    this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTING' });
    this.ensurePeerConnection();

    if (this.options.manualMode || !this.options.roomCode) {
      // Zero-server SDP Invite/Reply mode — caller invokes createManualInvite / acceptManualInvite
      return;
    }

    if (this.options.signalingSocket) {
      this.signalSocket = this.options.signalingSocket as SignalingSocketLike;
      this.ownsSignalSocket = false;
    } else {
      const sock: Socket = io(this.options.serverUrl ?? '', {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
      });
      this.signalSocket = sock as unknown as SignalingSocketLike;
      this.ownsSignalSocket = true;
    }

    this.signalHandler = (payload: WebRtcSignalPayload) => {
      void this.handleIncomingSignal(payload).catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'WebRTC signaling error';
        this.emit({ type: 'ERROR', code: 'WEBRTC_SIGNAL_ERROR', message });
      });
    };
    this.signalSocket.on('rtc:signal', this.signalHandler as (...args: never[]) => void);

    if (this.options.role === 'HOST') {
      const pc = this.ensurePeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (offer.sdp) {
        this.signalSocket.emit('rtc:signal', {
          roomCode: this.options.roomCode,
          type: 'offer',
          sdp: offer.sdp,
        } satisfies WebRtcSignalPayload);
      }
    }
  }

  public async createManualInvite(): Promise<ManualSdpBundle> {
    const pc = this.ensurePeerConnection();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitForIceGathering(pc);
    const localSdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
    return encodeSdpBundle('offer', localSdp, {
      matchId: this.state?.config.matchId,
      config: this.state?.config,
      senderDisplayName: this.options.localDisplayName,
      senderLineup: this.options.localLineup,
    });
  }

  public async acceptManualInvite(encoded: string): Promise<ManualSdpBundle> {
    const decoded = await decodeSdpBundle(encoded);
    if (decoded.type !== 'offer') {
      throw new Error('Expected an offer SDP bundle.');
    }
    if (decoded.meta?.config && !this.state) {
      this.state = createMatchState(decoded.meta.config, new Date().toISOString());
    }
    const pc = this.ensurePeerConnection();
    await pc.setRemoteDescription({ type: 'offer', sdp: decoded.sdp });
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitForIceGathering(pc);
    const localSdp = pc.localDescription?.sdp ?? answer.sdp ?? '';
    return encodeSdpBundle('answer', localSdp, {
      senderDisplayName: this.options.localDisplayName,
      senderLineup: this.options.localLineup,
    });
  }

  public async acceptManualReply(encoded: string): Promise<void> {
    const decoded = await decodeSdpBundle(encoded);
    if (decoded.type !== 'answer') {
      throw new Error('Expected an answer SDP bundle.');
    }
    const pc = this.ensurePeerConnection();
    await pc.setRemoteDescription({ type: 'answer', sdp: decoded.sdp });
  }

  public async disconnect(): Promise<void> {
    this.disposed = true;
    this.clearDrsTimer();
    if (this.signalSocket && this.signalHandler && this.signalSocket.off) {
      this.signalSocket.off('rtc:signal', this.signalHandler as (...args: never[]) => void);
    }
    if (this.ownsSignalSocket && this.signalSocket?.disconnect) {
      this.signalSocket.disconnect();
    }
    this.signalSocket = null;
    this.signalHandler = null;
    if (this.dc) {
      this.dc.close();
      this.dc = null;
    }
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
  }

  public subscribe(listener: TransportListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async submitBowl(bowl: BowlInput): Promise<void> {
    if (!this.state || this.state.phase !== 'AWAIT_BOWL') {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not ready to bowl.' });
      return;
    }
    const checked = this.validateIncomingField(bowl.fieldPreset, bowl.customField);
    if (!checked.ok) {
      this.emit({ type: 'ERROR', code: 'INVALID_FIELD', message: checked.message });
      return;
    }

    const { commit, reveal } = await createBowlCommit({
      ...bowl,
      customField: checked.custom,
    });

    const commitTurnSeq = this.state.turnSeq;
    const fieldRes = setActiveField(this.state, commit.fieldPreset, commit.customField);
    if (!fieldRes.validation.valid) return;

    this.pendingCommit = {
      commitHash: commit.commitHash,
      fieldPreset: commit.fieldPreset,
      customField: commit.customField,
    };
    this.localRevealSecret = { bowl: reveal.bowl, nonce: reveal.nonce };
    this.pendingBat = null;

    this.state = {
      ...fieldRes.state,
      phase: 'AWAIT_BAT',
      turnSeq: Math.max(fieldRes.state.turnSeq, this.state.turnSeq + 1),
      updatedAtIso: new Date().toISOString(),
    };

    this.sendPeer({
      kind: 'BOWL_COMMIT',
      turnSeq: commitTurnSeq,
      commitHash: commit.commitHash,
      fieldPreset: commit.fieldPreset,
      customField: commit.customField,
    });
    this.emit({
      type: 'BOWL_COMMITTED',
      turnSeq: this.state.turnSeq,
      fieldPreset: commit.fieldPreset,
      customField: commit.customField,
    });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
  }

  public async submitBat(bat: BatInput): Promise<void> {
    if (!this.state || this.state.phase !== 'AWAIT_BAT') {
      this.emit({ type: 'ERROR', code: 'INVALID_TURN', message: 'Not ready to bat.' });
      return;
    }
    const batTurnSeq = this.state.turnSeq;
    this.pendingBat = bat;
    this.state = {
      ...this.state,
      phase: 'AWAIT_REVEAL',
      turnSeq: this.state.turnSeq + 1,
      updatedAtIso: new Date().toISOString(),
    };
    this.sendPeer({ kind: 'BAT_SUBMIT', turnSeq: batTurnSeq, bat });
    this.emit({ type: 'PHASE_CHANGED', phase: this.state.phase, turnSeq: this.state.turnSeq });
  }

  public async requestDrsReview(ballId: string): Promise<void> {
    if (!this.state?.pendingDrs || this.state.pendingDrs.ballId !== ballId) return;
    if (this.state.pendingDrs.reviewingSide !== this.localSide) return;
    this.sendPeer({ kind: 'DRS_REQUEST', ballId });
    this.applyDrsResolution(ballId, this.localSide, true);
  }

  public async declineDrsReview(ballId: string): Promise<void> {
    if (!this.state?.pendingDrs || this.state.pendingDrs.ballId !== ballId) return;
    if (this.state.pendingDrs.reviewingSide !== this.localSide) return;
    this.sendPeer({ kind: 'DRS_DECLINE', ballId });
    this.applyDrsResolution(ballId, this.localSide, false);
  }

  public async setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void> {
    if (!this.state) return;
    const checked = this.validateIncomingField(preset, customField);
    if (!checked.ok) {
      this.emit({ type: 'ERROR', code: 'INVALID_FIELD', message: checked.message });
      return;
    }
    const res = setActiveField(this.state, preset, checked.custom);
    if (!res.validation.valid) return;
    this.state = res.state;
    this.sendPeer({ kind: 'SET_FIELD', fieldPreset: preset, customField: checked.custom });
    this.emitSyncAndPhase();
  }

  public async selectNewBatter(playerId: string): Promise<void> {
    if (!this.state || this.state.phase !== 'SELECT_BATTER') return;
    this.state = selectNewBatter(this.state, playerId);
    this.sendPeer({ kind: 'SELECT_BATTER', playerId });
    this.emitSyncAndPhase();
  }

  public async selectNewBowler(playerId: string): Promise<void> {
    if (!this.state || this.state.phase !== 'SELECT_BOWLER') return;
    this.state = selectNewBowler(this.state, playerId);
    this.sendPeer({ kind: 'SELECT_BOWLER', playerId });
    this.emitSyncAndPhase();
  }

  public async chooseToss(choice: TossChoice): Promise<void> {
    if (!this.state || this.state.phase !== 'TOSS') return;
    const turnSeq = this.state.turnSeq;
    this.state = applyTossDecision(this.state, this.state.tossWinner, choice, new Date().toISOString());
    this.sendPeer({ kind: 'TOSS_CHOOSE', choice, turnSeq });
    this.emitSyncAndPhase();
  }

  public async confirmDeviceReady(): Promise<void> {
    // Not applicable for WebRTC remote play
  }

  public async requestResync(): Promise<void> {
    this.sendPeer({ kind: 'RESYNC_REQUEST' });
    this.emitSyncAndPhase();
  }

  public async forfeit(): Promise<void> {
    if (!this.state || isMatchComplete(this.state)) return;
    this.sendPeer({ kind: 'FORFEIT', side: this.localSide });
    this.state = forfeitMatch(this.state, this.localSide, new Date().toISOString());
    this.emitMatchEnded();
  }
}

export function createWebRtcTransport(options: WebRtcTransportOptions): WebRtcMatchTransport {
  return new WebRtcTransport(options);
}
