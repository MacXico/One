import type { WebRtcSignalPayload } from './protocol.js';

interface SignalRoom {
  peers: string[]; // up to 2 socket IDs
  pendingForNextPeer: Array<{ fromSocketId: string; payload: WebRtcSignalPayload }>;
  updatedAtMs: number;
}

const SIGNAL_ROOM_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_SIGNALS = 32;

export class SignalingRelay {
  private readonly rooms = new Map<string, SignalRoom>();
  private readonly socketRooms = new Map<string, Set<string>>();
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor(private readonly emitToSocket: (socketId: string, payload: WebRtcSignalPayload) => void) {
    this.cleanupTimer = setInterval(() => this.cleanup(), 60_000);
    this.cleanupTimer.unref();
  }

  public registerPeer(roomCode: string, socketId: string, nowMs = Date.now()): boolean {
    let room = this.rooms.get(roomCode);
    if (!room) {
      room = { peers: [], pendingForNextPeer: [], updatedAtMs: nowMs };
      this.rooms.set(roomCode, room);
    }

    if (room.peers.includes(socketId)) {
      room.updatedAtMs = nowMs;
      return true;
    }

    if (room.peers.length >= 2) {
      return false;
    }

    room.peers.push(socketId);
    room.updatedAtMs = nowMs;

    let codes = this.socketRooms.get(socketId);
    if (!codes) {
      codes = new Set<string>();
      this.socketRooms.set(socketId, codes);
    }
    codes.add(roomCode);

    // Flush any buffered signals sent before the second peer joined
    if (room.peers.length === 2 && room.pendingForNextPeer.length > 0) {
      const toFlush = room.pendingForNextPeer.splice(0, room.pendingForNextPeer.length);
      for (const queued of toFlush) {
        if (queued.fromSocketId !== socketId) {
          this.emitToSocket(socketId, queued.payload);
        }
      }
    }

    return true;
  }

  public relay(
    fromSocketId: string,
    payload: WebRtcSignalPayload,
    nowMs = Date.now()
  ): { ok: true; forwarded: boolean; buffered: boolean } | { ok: false; code: 'ROOM_FULL'; message: string } {
    const joined = this.registerPeer(payload.roomCode, fromSocketId, nowMs);
    if (!joined) {
      return {
        ok: false,
        code: 'ROOM_FULL',
        message: `Signaling room ${payload.roomCode} already has 2 peers.`,
      };
    }

    const room = this.rooms.get(payload.roomCode);
    if (!room) {
      return { ok: true, forwarded: false, buffered: false };
    }

    room.updatedAtMs = nowMs;
    const targets = room.peers.filter((id) => id !== fromSocketId);
    if (targets.length === 0) {
      if (room.pendingForNextPeer.length < MAX_PENDING_SIGNALS) {
        room.pendingForNextPeer.push({ fromSocketId, payload });
      }
      return { ok: true, forwarded: false, buffered: true };
    }

    for (const targetSocketId of targets) {
      this.emitToSocket(targetSocketId, payload);
    }
    return { ok: true, forwarded: true, buffered: false };
  }

  public removeSocket(socketId: string): void {
    const codes = this.socketRooms.get(socketId);
    if (!codes) return;

    for (const code of codes) {
      const room = this.rooms.get(code);
      if (!room) continue;
      room.peers = room.peers.filter((id) => id !== socketId);
      room.pendingForNextPeer = room.pendingForNextPeer.filter((q) => q.fromSocketId !== socketId);
      if (room.peers.length === 0) {
        this.rooms.delete(code);
      }
    }
    this.socketRooms.delete(socketId);
  }

  public releaseRoom(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    for (const peer of room.peers) {
      const codes = this.socketRooms.get(peer);
      if (codes) {
        codes.delete(roomCode);
        if (codes.size === 0) this.socketRooms.delete(peer);
      }
    }
    this.rooms.delete(roomCode);
  }

  public cleanup(nowMs = Date.now()): void {
    for (const [code, room] of this.rooms) {
      if (nowMs - room.updatedAtMs > SIGNAL_ROOM_TTL_MS) {
        this.releaseRoom(code);
      }
    }
  }

  public dispose(): void {
    clearInterval(this.cleanupTimer);
    this.rooms.clear();
    this.socketRooms.clear();
  }
}
