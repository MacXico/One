import http from 'node:http';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Express } from 'express';
import { Server, type Socket } from 'socket.io';
import {
  buildEqualizedTeamLineup,
  type MatchConfig,
  type TeamLineup,
} from '@pitchcraft/engine';
import { PitchCraftDb } from './db.js';
import { MatchmakingService, type MatchPair, type PrivateRoom } from './matchmaking.js';
import { MatchRoom, type EmitToSocketFn } from './matchRoom.js';
import { SignalingRelay } from './signaling.js';
import {
  isNonEmptyString,
  isRecord,
  isValidOnlineMatchSetupRequest,
  isValidRoomJoinPayload,
  isValidWebRtcSignalPayload,
  sanitizeDisplayName,
  type ClientToServerEvents,
  type OnlineMatchSetupRequest,
  type ServerToClientEvents,
} from './protocol.js';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export interface CreateServerAppOptions {
  databasePath?: string;
  corsOrigin?: string | boolean | string[];
  drsPromptMs?: number;
  reconnectGraceMs?: number;
  queueSweepIntervalMs?: number;
}

export interface PitchCraftServerApp {
  app: Express;
  httpServer: http.Server;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  db: PitchCraftDb;
  matchmaking: MatchmakingService;
  signaling: SignalingRelay;
  activeMatches: Map<string, MatchRoom>;
  start(port?: number, host?: string): Promise<{ port: number; url: string }>;
  close(): Promise<void>;
  getStats(): { activeMatches: number; queueSize: number };
}

function parseCorsOrigin(raw?: string | boolean | string[]): string | boolean | string[] {
  if (raw !== undefined) return raw;
  const envOrigin = process.env.CLIENT_ORIGIN?.trim();
  if (!envOrigin || envOrigin === '*') return true;
  const list = envOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length === 1 ? list[0] : list;
}

function buildAuthoritativeLineup(
  requestLineup: TeamLineup,
  side: 'HOME' | 'AWAY',
  fairPlayMode: MatchConfig['fairPlayMode']
): TeamLineup {
  if (fairPlayMode === 'EQUALIZED_PRO') {
    const cardIds = requestLineup.players.map((p) => p.cardId);
    return buildEqualizedTeamLineup(
      side,
      requestLineup.teamId,
      requestLineup.name,
      cardIds
    );
  }
  return {
    ...requestLineup,
    side,
    players: requestLineup.players.map((p) => ({ ...p, stats: { ...p.stats }, activeTraitIds: [...p.activeTraitIds] })),
  };
}

export function createServerApp(options: CreateServerAppOptions = {}): PitchCraftServerApp {
  const startedAtMs = Date.now();
  const db = new PitchCraftDb(options.databasePath);
  const activeMatches = new Map<string, MatchRoom>();
  const socketToMatchId = new Map<string, string>();
  const socketToRoomCode = new Map<string, string>();

  const app = express();
  app.use(
    cors({
      origin: parseCorsOrigin(options.corsOrigin),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '256kb' }));

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: parseCorsOrigin(options.corsOrigin),
      credentials: true,
    },
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  const emitToSocket: EmitToSocketFn = (socketId, event, payload) => {
    const target = io.sockets.sockets.get(socketId);
    if (!target) return;
    target.emit(event, ...([payload] as never));
  };

  const signaling = new SignalingRelay((targetSocketId, signalPayload) => {
    emitToSocket(targetSocketId, 'rtc:signal', signalPayload);
  });

  const launchMatch = (params: {
    matchId: string;
    roomCode?: string;
    setup: OnlineMatchSetupRequest;
    home: { playerId: string; displayName: string; elo: number; socketId: string; lineup: TeamLineup };
    away: { playerId: string; displayName: string; elo: number; socketId: string; lineup: TeamLineup };
  }): MatchRoom => {
    const seed = randomInt(1, 2_147_483_647);
    const config: MatchConfig = {
      matchId: params.matchId,
      seed,
      format: params.setup.format,
      playMode: 'SOCKET',
      fairPlayMode: params.setup.fairPlayMode,
      stadiumId: params.setup.stadiumId,
      pitchType: params.setup.pitchType,
      timeOfDay: params.setup.timeOfDay,
      homeTeam: buildAuthoritativeLineup(params.home.lineup, 'HOME', params.setup.fairPlayMode),
      awayTeam: buildAuthoritativeLineup(params.away.lineup, 'AWAY', params.setup.fairPlayMode),
      ...(params.setup.drsReviewsOverride !== undefined
        ? { drsReviewsOverride: params.setup.drsReviewsOverride }
        : {}),
    };

    const room = new MatchRoom({
      matchId: params.matchId,
      roomCode: params.roomCode,
      config,
      home: {
        playerId: params.home.playerId,
        displayName: params.home.displayName,
        elo: params.home.elo,
        socketId: params.home.socketId,
      },
      away: {
        playerId: params.away.playerId,
        displayName: params.away.displayName,
        elo: params.away.elo,
        socketId: params.away.socketId,
      },
      db,
      emitToSocket,
      drsPromptMs: options.drsPromptMs,
      reconnectGraceMs: options.reconnectGraceMs,
      onFinished: (finishedRoom) => {
        activeMatches.delete(finishedRoom.matchId);
        for (const sid of finishedRoom.getSocketIds()) {
          if (socketToMatchId.get(sid) === finishedRoom.matchId) {
            socketToMatchId.delete(sid);
          }
        }
        if (finishedRoom.roomCode) {
          matchmaking.deleteRoom(finishedRoom.roomCode);
          signaling.releaseRoom(finishedRoom.roomCode);
        }
      },
    });

    activeMatches.set(params.matchId, room);
    socketToMatchId.set(params.home.socketId, params.matchId);
    socketToMatchId.set(params.away.socketId, params.matchId);
    room.start();
    return room;
  };

  const launchMatchFromPair = (pair: MatchPair): void => {
    launchMatch({
      matchId: pair.matchId,
      setup: pair.home.request,
      home: {
        playerId: pair.home.request.playerId,
        displayName: sanitizeDisplayName(pair.home.request.displayName),
        elo: pair.home.elo,
        socketId: pair.home.socketId,
        lineup: pair.home.request.lineup,
      },
      away: {
        playerId: pair.away.request.playerId,
        displayName: sanitizeDisplayName(pair.away.request.displayName),
        elo: pair.away.elo,
        socketId: pair.away.socketId,
        lineup: pair.away.request.lineup,
      },
    });
  };

  const launchMatchFromPrivateRoom = (room: PrivateRoom): void => {
    if (!room.guestSocketId || !room.guestPayload || room.guestElo === undefined) return;
    socketToRoomCode.delete(room.hostSocketId);
    socketToRoomCode.delete(room.guestSocketId);

    launchMatch({
      matchId: room.matchId,
      roomCode: room.roomCode,
      setup: room.hostRequest,
      home: {
        playerId: room.hostRequest.playerId,
        displayName: sanitizeDisplayName(room.hostRequest.displayName),
        elo: room.hostElo,
        socketId: room.hostSocketId,
        lineup: room.hostRequest.lineup,
      },
      away: {
        playerId: room.guestPayload.playerId,
        displayName: sanitizeDisplayName(room.guestPayload.displayName),
        elo: room.guestElo,
        socketId: room.guestSocketId,
        lineup: room.guestPayload.lineup,
      },
    });
  };

  const matchmaking = new MatchmakingService({
    onPairFound: launchMatchFromPair,
    sweepIntervalMs: options.queueSweepIntervalMs,
  });

  // ── REST Endpoints (CTO §7.3) ──────────────────────────────────────────────

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      uptimeSec: Math.floor((Date.now() - startedAtMs) / 1000),
      activeMatches: activeMatches.size,
      queueSize: matchmaking.getQueueSize(),
    });
  });

  app.get('/api/leaderboard', (req, res) => {
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 50;
    const entries = db.getLeaderboard(limit);
    res.json({ entries });
  });

  app.get('/api/profile/:playerId', (req, res) => {
    const playerId = req.params.playerId;
    if (!isNonEmptyString(playerId, 128)) {
      res.status(400).json({ error: 'Invalid playerId' });
      return;
    }
    const profile = db.getProfile(playerId);
    res.json({ profile });
  });

  app.get('/api/matches/:playerId', (req, res) => {
    const playerId = req.params.playerId;
    if (!isNonEmptyString(playerId, 128)) {
      res.status(400).json({ error: 'Invalid playerId' });
      return;
    }
    const rawLimit = Number(req.query.limit ?? 20);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.floor(rawLimit))) : 20;
    res.json({ matches: db.getMatchHistory(playerId, limit) });
  });

  // ── Socket.io Event Wiring (CTO §7.1) ──────────────────────────────────────

  const resolveMatch = (socket: TypedSocket, matchId: unknown): MatchRoom | null => {
    if (!isNonEmptyString(matchId, 128)) {
      socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Missing or invalid matchId.' });
      return null;
    }
    const room = activeMatches.get(matchId);
    if (!room) {
      socket.emit('error:event', {
        code: 'ROOM_NOT_FOUND',
        message: `Active match ${matchId} not found.`,
        matchId,
      });
      return null;
    }
    return room;
  };

  io.on('connection', (socket: TypedSocket) => {
    socket.on('queue:join', (payload) => {
      if (!isValidOnlineMatchSetupRequest(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid queue:join payload.' });
        return;
      }
      const profile = db.upsertProfile({
        playerId: payload.playerId,
        displayName: payload.displayName,
        initialElo: payload.elo,
      });
      const pair = matchmaking.enqueue(socket.id, payload, profile.elo);
      if (pair) {
        launchMatchFromPair(pair);
      }
    });

    socket.on('queue:leave', () => {
      matchmaking.dequeue(socket.id);
    });

    socket.on('room:create', (payload) => {
      if (!isValidOnlineMatchSetupRequest(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid room:create payload.' });
        return;
      }
      matchmaking.dequeue(socket.id);
      const profile = db.upsertProfile({
        playerId: payload.playerId,
        displayName: payload.displayName,
        initialElo: payload.elo,
      });
      const created = matchmaking.createPrivateRoom(socket.id, payload, profile.elo);
      socketToRoomCode.set(socket.id, created.roomCode);
      signaling.registerPeer(created.roomCode, socket.id);
      socket.emit('room:created', created);
    });

    socket.on('room:join', (payload) => {
      if (!isValidRoomJoinPayload(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid room:join payload.' });
        return;
      }
      matchmaking.dequeue(socket.id);
      const profile = db.upsertProfile({
        playerId: payload.playerId,
        displayName: payload.displayName,
        initialElo: payload.elo,
      });
      const result = matchmaking.joinPrivateRoom(payload.roomCode, socket.id, payload, profile.elo);
      if (!result.ok) {
        socket.emit('error:event', { code: result.code, message: result.message });
        return;
      }
      signaling.registerPeer(payload.roomCode, socket.id);
      launchMatchFromPrivateRoom(result.room);
    });

    socket.on('turn:toss_choose', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:toss_choose payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleTossChoose(socket.id, payload as unknown as Parameters<typeof room.handleTossChoose>[1]);
    });

    socket.on('turn:bowl_commit', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:bowl_commit payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleBowlCommit(socket.id, payload as unknown as Parameters<typeof room.handleBowlCommit>[1]);
    });

    socket.on('turn:bat_submit', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:bat_submit payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleBatSubmit(socket.id, payload as unknown as Parameters<typeof room.handleBatSubmit>[1]);
    });

    socket.on('turn:bowl_reveal', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:bowl_reveal payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      void room
        .handleBowlReveal(socket.id, payload as unknown as Parameters<typeof room.handleBowlReveal>[1])
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : 'Internal reveal error';
          socket.emit('error:event', { code: 'INTERNAL_ERROR', message, matchId: room.matchId });
        });
    });

    socket.on('turn:set_field', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:set_field payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleSetField(socket.id, payload as unknown as Parameters<typeof room.handleSetField>[1]);
    });

    socket.on('turn:select_batter', (payload) => {
      if (!isRecord(payload) || !isNonEmptyString(payload.playerId, 128)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:select_batter payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleSelectBatter(socket.id, { matchId: room.matchId, playerId: payload.playerId });
    });

    socket.on('turn:select_bowler', (payload) => {
      if (!isRecord(payload) || !isNonEmptyString(payload.playerId, 128)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid turn:select_bowler payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleSelectBowler(socket.id, { matchId: room.matchId, playerId: payload.playerId });
    });

    socket.on('drs:request_review', (payload) => {
      if (!isRecord(payload) || !isNonEmptyString(payload.ballId, 128)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid drs:request_review payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleDrsRequest(socket.id, { matchId: room.matchId, ballId: payload.ballId });
    });

    socket.on('drs:decline_review', (payload) => {
      if (!isRecord(payload) || !isNonEmptyString(payload.ballId, 128)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid drs:decline_review payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleDrsDecline(socket.id, { matchId: room.matchId, ballId: payload.ballId });
    });

    socket.on('match:reconnect', (payload) => {
      if (
        !isRecord(payload) ||
        !isNonEmptyString(payload.matchId, 128) ||
        !isNonEmptyString(payload.playerId, 128) ||
        !isNonEmptyString(payload.reconnectToken, 256)
      ) {
        socket.emit('error:event', { code: 'RECONNECT_FAILED', message: 'Malformed reconnect payload.' });
        return;
      }
      const room = activeMatches.get(payload.matchId);
      if (!room) {
        socket.emit('error:event', {
          code: 'RECONNECT_FAILED',
          message: 'Match is no longer active.',
          matchId: payload.matchId,
        });
        return;
      }
      const res = room.handleReconnect(socket.id, payload.playerId, payload.reconnectToken);
      if (!res.ok) {
        socket.emit('error:event', {
          code: 'RECONNECT_FAILED',
          message: res.message,
          matchId: payload.matchId,
        });
        return;
      }
      if (socketToMatchId.get(res.oldSocketId) === room.matchId) {
        socketToMatchId.delete(res.oldSocketId);
      }
      socketToMatchId.set(socket.id, room.matchId);
    });

    socket.on('match:forfeit', (payload) => {
      if (!isRecord(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid match:forfeit payload.' });
        return;
      }
      const room = resolveMatch(socket, payload.matchId);
      if (!room) return;
      room.handleForfeit(socket.id);
    });

    socket.on('rtc:signal', (payload) => {
      if (!isValidWebRtcSignalPayload(payload)) {
        socket.emit('error:event', { code: 'BAD_PAYLOAD', message: 'Invalid rtc:signal payload.' });
        return;
      }
      const res = signaling.relay(socket.id, payload);
      if (!res.ok) {
        socket.emit('error:event', { code: res.code, message: res.message });
      }
    });

    socket.on('disconnect', () => {
      matchmaking.dequeue(socket.id);
      const unfilledCodes = matchmaking.removeUnfilledRoomsByHost(socket.id);
      for (const code of unfilledCodes) {
        signaling.releaseRoom(code);
      }
      socketToRoomCode.delete(socket.id);
      signaling.removeSocket(socket.id);

      const matchId = socketToMatchId.get(socket.id);
      if (matchId) {
        const room = activeMatches.get(matchId);
        if (room && !room.isEnded()) {
          room.handleDisconnect(socket.id);
        }
      }
    });
  });

  const start = (port = Number(process.env.PORT ?? 4000), host = '0.0.0.0') =>
    new Promise<{ port: number; url: string }>((resolve, reject) => {
      const onError = (err: Error) => {
        httpServer.off('listening', onListening);
        reject(err);
      };
      const onListening = () => {
        httpServer.off('error', onError);
        const addr = httpServer.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : port;
        resolve({ port: actualPort, url: `http://127.0.0.1:${actualPort}` });
      };
      httpServer.once('error', onError);
      httpServer.once('listening', onListening);
      httpServer.listen(port, host);
    });

  const close = async (): Promise<void> => {
    for (const room of activeMatches.values()) {
      room.dispose();
    }
    activeMatches.clear();
    socketToMatchId.clear();
    socketToRoomCode.clear();
    matchmaking.dispose();
    signaling.dispose();

    await new Promise<void>((resolve) => {
      io.close(() => {
        if (httpServer.listening) {
          httpServer.close(() => resolve());
        } else {
          resolve();
        }
      });
    });

    db.close();
  };

  return {
    app,
    httpServer,
    io,
    db,
    matchmaking,
    signaling,
    activeMatches,
    start,
    close,
    getStats: () => ({
      activeMatches: activeMatches.size,
      queueSize: matchmaking.getQueueSize(),
    }),
  };
}

// Start server only when executed directly as entrypoint
const isDirectEntry =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectEntry) {
  const serverApp = createServerApp();
  const port = Number(process.env.PORT ?? 4000);
  serverApp
    .start(port)
    .then(({ url }) => {
      console.log(`[pitchcraft-server] listening on ${url}`);
    })
    .catch((err) => {
      console.error('[pitchcraft-server] failed to start:', err);
      process.exit(1);
    });

  const shutdown = () => {
    void serverApp.close().finally(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
