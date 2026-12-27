import { randomInt, randomUUID } from 'node:crypto';
import type { TeamSide } from '@pitchcraft/engine';
import type { OnlineMatchSetupRequest, RoomJoinPayload } from './protocol.js';

export interface QueueEntry {
  socketId: string;
  request: OnlineMatchSetupRequest;
  elo: number;
  joinedAtMs: number;
  bucketKey: string;
}

export interface MatchPair {
  matchId: string;
  home: { socketId: string; request: OnlineMatchSetupRequest; elo: number };
  away: { socketId: string; request: OnlineMatchSetupRequest; elo: number };
}

export interface PrivateRoom {
  roomCode: string;
  matchId: string;
  hostSocketId: string;
  hostRequest: OnlineMatchSetupRequest;
  hostElo: number;
  guestSocketId?: string;
  guestPayload?: RoomJoinPayload;
  guestElo?: number;
  filled: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

export type JoinRoomResult =
  | { ok: true; room: PrivateRoom }
  | { ok: false; code: 'ROOM_NOT_FOUND' | 'ROOM_FULL'; message: string };

const INITIAL_ELO_WINDOW = 150;
const ELO_WINDOW_STEP = 100;
const ELO_WINDOW_INTERVAL_MS = 5_000;
const PRIVATE_ROOM_TTL_MS = 10 * 60 * 1000;

export class MatchmakingService {
  private readonly queue = new Map<string, QueueEntry>();
  private readonly rooms = new Map<string, PrivateRoom>();
  private readonly sweepTimer: NodeJS.Timeout;
  private readonly onPairFound?: (pair: MatchPair) => void;
  private readonly roomTtlMs: number;
  private readonly sweepIntervalMs: number;

  constructor(options?: {
    onPairFound?: (pair: MatchPair) => void;
    roomTtlMs?: number;
    sweepIntervalMs?: number;
  }) {
    this.onPairFound = options?.onPairFound;
    this.roomTtlMs = options?.roomTtlMs ?? PRIVATE_ROOM_TTL_MS;
    this.sweepIntervalMs = options?.sweepIntervalMs ?? 1_000;

    this.sweepTimer = setInterval(() => {
      this.cleanupExpiredRooms();
      const pairs = this.findAndDequeuePairs();
      for (const pair of pairs) {
        this.onPairFound?.(pair);
      }
    }, this.sweepIntervalMs);
    this.sweepTimer.unref();
  }

  private bucketKeyFor(request: OnlineMatchSetupRequest): string {
    return `${request.format}|${request.fairPlayMode}|${request.drsReviewsOverride ?? 'std'}`;
  }

  public getWindowFor(entry: QueueEntry, nowMs: number): number {
    const waitedMs = Math.max(0, nowMs - entry.joinedAtMs);
    const steps = Math.floor(waitedMs / ELO_WINDOW_INTERVAL_MS);
    return INITIAL_ELO_WINDOW + steps * ELO_WINDOW_STEP;
  }

  public enqueue(socketId: string, request: OnlineMatchSetupRequest, authoritativeElo: number, nowMs = Date.now()): MatchPair | null {
    // Prevent duplicate entries for same playerId or socketId
    for (const [existingSocketId, existing] of this.queue) {
      if (existingSocketId === socketId || existing.request.playerId === request.playerId) {
        this.queue.delete(existingSocketId);
      }
    }

    const entry: QueueEntry = {
      socketId,
      request,
      elo: authoritativeElo,
      joinedAtMs: nowMs,
      bucketKey: this.bucketKeyFor(request),
    };
    this.queue.set(socketId, entry);

    const pairs = this.findAndDequeuePairs(nowMs);
    if (pairs.length === 0) return null;
    // If multiple pairs somehow opened simultaneously, notify callback for others
    const first = pairs[0];
    for (let i = 1; i < pairs.length; i += 1) {
      this.onPairFound?.(pairs[i]);
    }
    return first;
  }

  public dequeue(socketId: string): boolean {
    return this.queue.delete(socketId);
  }

  public findAndDequeuePairs(nowMs = Date.now()): MatchPair[] {
    const pairs: MatchPair[] = [];
    const entries = [...this.queue.values()].sort((a, b) => a.joinedAtMs - b.joinedAtMs);
    const matchedSockets = new Set<string>();

    for (let i = 0; i < entries.length; i += 1) {
      const a = entries[i];
      if (matchedSockets.has(a.socketId)) continue;
      const windowA = this.getWindowFor(a, nowMs);

      let bestMatch: QueueEntry | null = null;
      let bestDiff = Number.POSITIVE_INFINITY;

      for (let j = i + 1; j < entries.length; j += 1) {
        const b = entries[j];
        if (matchedSockets.has(b.socketId)) continue;
        if (a.bucketKey !== b.bucketKey) continue;
        if (a.request.playerId === b.request.playerId) continue;

        const windowB = this.getWindowFor(b, nowMs);
        const allowedDiff = Math.max(windowA, windowB);
        const eloDiff = Math.abs(a.elo - b.elo);

        if (eloDiff <= allowedDiff && eloDiff < bestDiff) {
          bestMatch = b;
          bestDiff = eloDiff;
        }
      }

      if (bestMatch) {
        matchedSockets.add(a.socketId);
        matchedSockets.add(bestMatch.socketId);
        this.queue.delete(a.socketId);
        this.queue.delete(bestMatch.socketId);
        pairs.push({
          matchId: `m_${randomUUID()}`,
          home: { socketId: a.socketId, request: a.request, elo: a.elo },
          away: { socketId: bestMatch.socketId, request: bestMatch.request, elo: bestMatch.elo },
        });
      }
    }

    return pairs;
  }

  public getQueueSize(): number {
    return this.queue.size;
  }

  public generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const code = String(randomInt(100_000, 1_000_000));
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    // Fallback deterministic linear probe if map is densely populated
    for (let c = 100_000; c < 1_000_000; c += 1) {
      const code = String(c);
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new Error('Unable to allocate unique 6-digit room code');
  }

  public createPrivateRoom(
    hostSocketId: string,
    hostRequest: OnlineMatchSetupRequest,
    hostElo: number,
    nowMs = Date.now()
  ): { roomCode: string; matchId: string; hostSide: TeamSide } {
    this.cleanupExpiredRooms(nowMs);
    this.removeUnfilledRoomsByHost(hostSocketId);

    const roomCode = this.generateRoomCode();
    const matchId = `m_${randomUUID()}`;
    const room: PrivateRoom = {
      roomCode,
      matchId,
      hostSocketId,
      hostRequest,
      hostElo,
      filled: false,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + this.roomTtlMs,
    };
    this.rooms.set(roomCode, room);

    return { roomCode, matchId, hostSide: 'HOME' };
  }

  public joinPrivateRoom(
    roomCode: string,
    guestSocketId: string,
    guestPayload: RoomJoinPayload,
    guestElo: number,
    nowMs = Date.now()
  ): JoinRoomResult {
    this.cleanupExpiredRooms(nowMs);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: `Room ${roomCode} was not found or expired.` };
    }
    if (room.filled) {
      return { ok: false, code: 'ROOM_FULL', message: `Room ${roomCode} is already full.` };
    }
    if (room.hostSocketId === guestSocketId) {
      return { ok: false, code: 'ROOM_FULL', message: 'Cannot join your own room from the same socket.' };
    }

    room.guestSocketId = guestSocketId;
    room.guestPayload = guestPayload;
    room.guestElo = guestElo;
    room.filled = true;
    return { ok: true, room };
  }

  public getRoom(roomCode: string): PrivateRoom | undefined {
    this.cleanupExpiredRooms();
    return this.rooms.get(roomCode);
  }

  public deleteRoom(roomCode: string): void {
    this.rooms.delete(roomCode);
  }

  public removeUnfilledRoomsByHost(socketId: string): string[] {
    const removed: string[] = [];
    for (const [code, room] of this.rooms) {
      if (!room.filled && room.hostSocketId === socketId) {
        this.rooms.delete(code);
        removed.push(code);
      }
    }
    return removed;
  }

  public cleanupExpiredRooms(nowMs = Date.now()): void {
    for (const [code, room] of this.rooms) {
      if (!room.filled && nowMs >= room.expiresAtMs) {
        this.rooms.delete(code);
      }
    }
  }

  public dispose(): void {
    clearInterval(this.sweepTimer);
    this.queue.clear();
    this.rooms.clear();
  }
}
