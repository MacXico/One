import { io, type Socket } from 'socket.io-client';
import {
  createBowlCommit,
  type BatInput,
  type BowlInput,
  type FielderCoord,
  type FieldPresetId,
  type MatchState,
  type TeamSide,
  type TossChoice,
} from '@pitchcraft/engine';
import type {
  DrsResolvedPayload,
  ErrorEventPayload,
  MatchBallResolvedPayload,
  MatchEndedPayload,
  MatchOpponentDisconnectedPayload,
  MatchStartedPayload,
  MatchStateSyncPayload,
  MatchTransport,
  OnlineMatchSetupRequest,
  RoomCreatedPayload,
  RoomJoinPayload,
  SocketTransportOptions,
  TransportEvent,
  TransportListener,
  TurnBowlCommittedPayload,
  TurnPhasePayload,
} from './types';

interface SocketLike {
  readonly connected?: boolean;
  on(event: string, listener: (...args: never[]) => void): unknown;
  off?(event: string, listener?: (...args: never[]) => void): unknown;
  once?(event: string, listener: (...args: never[]) => void): unknown;
  emit(event: string, ...args: unknown[]): unknown;
  connect?(): unknown;
  disconnect?(): unknown;
}

export function createOnlineSocket(serverUrl?: string): Socket {
  const envUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SERVER_URL;
  const candidate =
    serverUrl && serverUrl.trim().length > 0
      ? serverUrl.trim()
      : envUrl && envUrl.trim().length > 0
        ? envUrl.trim()
        : undefined;
  return io(candidate, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    timeout: 20_000,
  });
}

function asSocket(socketOrUrl?: SocketLike | string): { socket: SocketLike; owned: boolean } {
  if (typeof socketOrUrl === 'string' || socketOrUrl === undefined) {
    return { socket: createOnlineSocket(socketOrUrl) as unknown as SocketLike, owned: true };
  }
  return { socket: socketOrUrl, owned: false };
}

export function createPrivateRoom(
  socketOrUrl: SocketLike | string | undefined,
  request: OnlineMatchSetupRequest,
  timeoutMs = 20_000
): Promise<{ room: RoomCreatedPayload; socket: SocketLike }> {
  const { socket } = asSocket(socketOrUrl);
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      socket.off?.('room:created', onCreated as (...args: never[]) => void);
      socket.off?.('error:event', onError as (...args: never[]) => void);
    };
    const onCreated = (payload: RoomCreatedPayload) => {
      cleanup();
      resolve({ room: payload, socket });
    };
    const onError = (payload: ErrorEventPayload) => {
      cleanup();
      reject(new Error(`${payload.code}: ${payload.message}`));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out creating private room.'));
    }, timeoutMs);

    socket.on('room:created', onCreated as (...args: never[]) => void);
    socket.on('error:event', onError as (...args: never[]) => void);
    socket.emit('room:create', request);
  });
}

export function joinPrivateRoom(
  socketOrUrl: SocketLike | string | undefined,
  payload: RoomJoinPayload,
  timeoutMs = 20_000
): Promise<{ started: MatchStartedPayload; socket: SocketLike }> {
  const { socket } = asSocket(socketOrUrl);
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      socket.off?.('match:started', onStarted as (...args: never[]) => void);
      socket.off?.('error:event', onError as (...args: never[]) => void);
    };
    const onStarted = (started: MatchStartedPayload) => {
      cleanup();
      resolve({ started, socket });
    };
    const onError = (err: ErrorEventPayload) => {
      cleanup();
      reject(new Error(`${err.code}: ${err.message}`));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out joining private room.'));
    }, timeoutMs);

    socket.on('match:started', onStarted as (...args: never[]) => void);
    socket.on('error:event', onError as (...args: never[]) => void);
    socket.emit('room:join', payload);
  });
}

export function joinMatchmakingQueue(
  socketOrUrl: SocketLike | string | undefined,
  request: OnlineMatchSetupRequest,
  timeoutMs = 60_000
): Promise<{ started: MatchStartedPayload; socket: SocketLike }> {
  const { socket } = asSocket(socketOrUrl);
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      socket.off?.('match:started', onStarted as (...args: never[]) => void);
      socket.off?.('error:event', onError as (...args: never[]) => void);
    };
    const onStarted = (started: MatchStartedPayload) => {
      cleanup();
      resolve({ started, socket });
    };
    const onError = (err: ErrorEventPayload) => {
      cleanup();
      reject(new Error(`${err.code}: ${err.message}`));
    };
    const timer = setTimeout(() => {
      cleanup();
      socket.emit('queue:leave');
      reject(new Error('Timed out waiting in matchmaking queue.'));
    }, timeoutMs);

    socket.on('match:started', onStarted as (...args: never[]) => void);
    socket.on('error:event', onError as (...args: never[]) => void);
    socket.emit('queue:join', request);
  });
}

export function leaveMatchmakingQueue(socket: SocketLike): void {
  socket.emit('queue:leave');
}

class SocketMatchTransport implements MatchTransport {
  public readonly mode = 'SOCKET' as const;
  public readonly isAuthoritative = false;

  private readonly options: SocketTransportOptions & { socket?: unknown };
  private readonly listeners = new Set<TransportListener>();

  private socket: SocketLike | null = null;
  private ownsSocket = false;
  private boundHandlers: Array<[string, (...args: never[]) => void]> = [];

  private side: TeamSide;
  private matchId: string | undefined;
  private reconnectToken: string | undefined;
  private latestState: MatchState | null = null;
  private turnSeq = 0;
  private hasConnectedOnce = false;
  private pendingReveal: {
    bowl: BowlInput;
    nonce: string;
    commitHash: string;
  } | null = null;

  constructor(options: SocketTransportOptions & { socket?: unknown }) {
    this.options = options;
    this.side = options.initialSide ?? 'HOME';
    this.matchId = options.matchId;
    this.reconnectToken = options.reconnectToken;
    this.latestState = options.initialState ?? null;
    if (options.initialState) {
      this.turnSeq = options.initialState.turnSeq;
    }
  }

  public get localSide(): TeamSide {
    return this.side;
  }

  private emit(event: TransportEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private bind(socket: SocketLike, event: string, handler: (...args: never[]) => void): void {
    this.boundHandlers.push([event, handler]);
    socket.on(event, handler);
  }

  private unbindAll(): void {
    if (this.socket?.off) {
      for (const [event, handler] of this.boundHandlers) {
        this.socket.off(event, handler);
      }
    }
    this.boundHandlers = [];
  }

  public async connect(): Promise<void> {
    if (this.socket) return;
    this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTING' });

    if (this.options.socket) {
      this.socket = this.options.socket as SocketLike;
      this.ownsSocket = false;
    } else {
      this.socket = createOnlineSocket(this.options.serverUrl) as unknown as SocketLike;
      this.ownsSocket = true;
    }

    const socket = this.socket;

    this.bind(socket, 'connect', (() => {
      const isReconnect = this.hasConnectedOnce;
      this.hasConnectedOnce = true;
      this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });

      if (this.matchId && this.reconnectToken && (isReconnect || !this.latestState)) {
        socket.emit('match:reconnect', {
          matchId: this.matchId,
          playerId: this.options.playerId,
          reconnectToken: this.reconnectToken,
        });
      }
    }) as (...args: never[]) => void);

    this.bind(socket, 'disconnect', (() => {
      this.emit({ type: 'CONNECTION_STATUS', status: 'RECONNECTING' });
    }) as (...args: never[]) => void);

    this.bind(socket, 'connect_error', ((err: Error) => {
      this.emit({ type: 'CONNECTION_STATUS', status: 'ERROR' });
      this.emit({
        type: 'ERROR',
        code: 'CONNECTION_ERROR',
        message: err?.message ?? 'Unable to connect to PitchCraft server.',
      });
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:started', ((payload: MatchStartedPayload) => {
      this.matchId = payload.matchId;
      this.reconnectToken = payload.reconnectToken;
      this.side = payload.yourSide;
      this.latestState = payload.state;
      this.turnSeq = payload.state.turnSeq;
      this.emit({ type: 'STATE_SYNC', state: payload.state, localSide: payload.yourSide });
      this.emit({ type: 'PHASE_CHANGED', phase: payload.state.phase, turnSeq: payload.state.turnSeq });
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:state_sync', ((payload: MatchStateSyncPayload) => {
      this.matchId = payload.matchId;
      this.side = payload.yourSide;
      this.latestState = payload.state;
      this.turnSeq = payload.state.turnSeq;
      this.emit({ type: 'STATE_SYNC', state: payload.state, localSide: payload.yourSide });
    }) as (...args: never[]) => void);

    this.bind(socket, 'turn:bowl_committed', ((payload: TurnBowlCommittedPayload) => {
      this.turnSeq = payload.turnSeq;
      this.emit({
        type: 'BOWL_COMMITTED',
        turnSeq: payload.turnSeq,
        fieldPreset: payload.fieldPreset,
        customField: payload.customField,
      });
    }) as (...args: never[]) => void);

    this.bind(socket, 'turn:phase', ((payload: TurnPhasePayload) => {
      this.turnSeq = payload.turnSeq;
      this.emit({ type: 'PHASE_CHANGED', phase: payload.phase, turnSeq: payload.turnSeq });

      // Automatic commit-reveal completion when server prompts bowler reveal
      if (
        payload.phase === 'AWAIT_REVEAL' &&
        payload.activeSide === this.side &&
        this.pendingReveal &&
        this.matchId
      ) {
        const reveal = this.pendingReveal;
        this.pendingReveal = null;
        socket.emit('turn:bowl_reveal', {
          matchId: this.matchId,
          turnSeq: payload.turnSeq,
          bowl: reveal.bowl,
          nonce: reveal.nonce,
        });
      }
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:ball_resolved', ((payload: MatchBallResolvedPayload) => {
      this.latestState = payload.state;
      this.turnSeq = payload.state.turnSeq;
      this.emit({ type: 'BALL_RESOLVED', ball: payload.ball, state: payload.state });
      if (payload.drsPrompt) {
        this.emit({ type: 'DRS_PROMPT', prompt: payload.drsPrompt, state: payload.state });
      }
    }) as (...args: never[]) => void);

    this.bind(socket, 'drs:resolved', ((payload: DrsResolvedPayload) => {
      this.latestState = payload.state;
      this.turnSeq = payload.state.turnSeq;
      this.emit({
        type: 'DRS_RESOLVED',
        ballId: payload.ballId,
        drs: payload.drs,
        state: payload.state,
      });
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:opponent_disconnected', ((payload: MatchOpponentDisconnectedPayload) => {
      this.emit({
        type: 'OPPONENT_DISCONNECTED',
        graceMs: payload.graceMs,
        disconnectedAtMs: payload.disconnectedAtMs,
      });
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:opponent_reconnected', (() => {
      this.emit({ type: 'OPPONENT_RECONNECTED' });
    }) as (...args: never[]) => void);

    this.bind(socket, 'match:ended', ((payload: MatchEndedPayload) => {
      this.latestState = payload.state;
      this.pendingReveal = null;
      this.emit({ type: 'MATCH_ENDED', summary: payload.summary, state: payload.state });
    }) as (...args: never[]) => void);

    this.bind(socket, 'error:event', ((payload: ErrorEventPayload) => {
      if (payload.code === 'INVALID_COMMIT_REVEAL' || payload.code === 'INVALID_FIELD') {
        this.pendingReveal = null;
      }
      this.emit({ type: 'ERROR', code: payload.code, message: payload.message });
    }) as (...args: never[]) => void);

    if (socket.connected) {
      this.hasConnectedOnce = true;
      this.emit({ type: 'CONNECTION_STATUS', status: 'CONNECTED' });
      if (this.latestState) {
        this.emit({ type: 'STATE_SYNC', state: this.latestState, localSide: this.side });
        this.emit({ type: 'PHASE_CHANGED', phase: this.latestState.phase, turnSeq: this.latestState.turnSeq });
      } else if (this.matchId && this.reconnectToken) {
        await this.requestResync();
      }
    }
  }

  public async disconnect(): Promise<void> {
    this.unbindAll();
    if (this.ownsSocket && this.socket?.disconnect) {
      this.socket.disconnect();
    }
    this.socket = null;
    this.pendingReveal = null;
    this.emit({ type: 'CONNECTION_STATUS', status: 'DISCONNECTED' });
  }

  public subscribe(listener: TransportListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async submitBowl(bowl: BowlInput): Promise<void> {
    if (!this.socket || !this.matchId) {
      this.emit({ type: 'ERROR', code: 'NOT_CONNECTED', message: 'Not connected to active match.' });
      return;
    }
    const { commit, reveal } = await createBowlCommit(bowl);
    this.pendingReveal = {
      bowl: reveal.bowl,
      nonce: reveal.nonce,
      commitHash: commit.commitHash,
    };
    this.socket.emit('turn:bowl_commit', {
      matchId: this.matchId,
      turnSeq: this.turnSeq,
      commitHash: commit.commitHash,
      fieldPreset: commit.fieldPreset,
      customField: commit.customField,
    });
  }

  public async submitBat(bat: BatInput): Promise<void> {
    if (!this.socket || !this.matchId) {
      this.emit({ type: 'ERROR', code: 'NOT_CONNECTED', message: 'Not connected to active match.' });
      return;
    }
    this.socket.emit('turn:bat_submit', {
      matchId: this.matchId,
      turnSeq: this.turnSeq,
      bat,
    });
  }

  public async requestDrsReview(ballId: string): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('drs:request_review', { matchId: this.matchId, ballId });
  }

  public async declineDrsReview(ballId: string): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('drs:decline_review', { matchId: this.matchId, ballId });
  }

  public async setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('turn:set_field', {
      matchId: this.matchId,
      fieldPreset: preset,
      customField,
    });
  }

  public async selectNewBatter(playerId: string): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('turn:select_batter', { matchId: this.matchId, playerId });
  }

  public async selectNewBowler(playerId: string): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('turn:select_bowler', { matchId: this.matchId, playerId });
  }

  public async chooseToss(choice: TossChoice): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('turn:toss_choose', { matchId: this.matchId, choice });
  }

  public async confirmDeviceReady(): Promise<void> {
    // Not applicable for online socket matches
  }

  public async requestResync(): Promise<void> {
    if (!this.socket || !this.matchId || !this.reconnectToken) return;
    this.socket.emit('match:reconnect', {
      matchId: this.matchId,
      playerId: this.options.playerId,
      reconnectToken: this.reconnectToken,
    });
  }

  public async forfeit(): Promise<void> {
    if (!this.socket || !this.matchId) return;
    this.socket.emit('match:forfeit', { matchId: this.matchId });
  }
}

export function createSocketTransport(
  options: SocketTransportOptions & { socket?: unknown }
): MatchTransport {
  return new SocketMatchTransport(options);
}
