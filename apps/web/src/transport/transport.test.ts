import { describe, expect, it } from 'vitest';
import {
  buildEqualizedTeamLineup,
  type BowlInput,
  type MatchConfig,
} from '@pitchcraft/engine';
import {
  createLocalAiTransport,
  createPassAndPlayTransport,
  createSocketTransport,
  createTransport,
  decodeSdpBundle,
  encodeSdpBundle,
  type TransportEvent,
} from './index';
import { verifyBowlReveal } from '@pitchcraft/engine';

function makeTestConfig(playMode: MatchConfig['playMode']): MatchConfig {
  return {
    matchId: `t_${playMode}`,
    seed: 123456,
    format: 'SUPER_OVER',
    playMode,
    fairPlayMode: 'EQUALIZED_PRO',
    aiDifficulty: 'CLUB',
    stadiumId: 'MUMBAI_BOWL',
    pitchType: 'BALANCED',
    timeOfDay: 'NIGHT',
    homeTeam: buildEqualizedTeamLineup('HOME', 'h', 'Home XI'),
    awayTeam: buildEqualizedTeamLineup('AWAY', 'a', 'Away XI'),
  };
}

const sampleBowl: BowlInput = {
  deliveryType: 'FAST_STRAIGHT',
  pitchX: 0.05,
  pitchY: 3.2,
  seamOrRevDial: 0.25,
  paceEffort: 0.85,
  releaseTiming: 0,
  aftertouchX: 0,
  fieldPreset: 'POWERPLAY_ATTACK',
};

describe('Transport Layer', () => {
  it('round-trips compressed zero-server Base64 SDP Invite/Reply bundles cleanly', async () => {
    const fakeSdp = 'v=0\r\no=- 42 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\n'.repeat(12);
    const config = makeTestConfig('WEBRTC');
    const bundle = await encodeSdpBundle('offer', fakeSdp, {
      matchId: config.matchId,
      config,
      senderDisplayName: 'Host',
    });

    expect(bundle.type).toBe('offer');
    expect(bundle.encoded.startsWith('PC1Z.') || bundle.encoded.startsWith('PC1R.')).toBe(true);

    const decoded = await decodeSdpBundle(bundle.encoded);
    expect(decoded.type).toBe('offer');
    expect(decoded.sdp).toBe(fakeSdp);
    expect(decoded.meta?.matchId).toBe(config.matchId);
    expect(decoded.meta?.senderDisplayName).toBe('Host');
  });

  it('hides bowler delivery until batter confirms PassDeviceCurtain in Pass-and-Play', async () => {
    const transport = createPassAndPlayTransport({
      config: makeTestConfig('PASS_AND_PLAY'),
    });
    const events: TransportEvent[] = [];
    transport.subscribe((e) => events.push(e));
    await transport.connect();

    const initialSync = events.find((e) => e.type === 'STATE_SYNC');
    expect(initialSync?.type).toBe('STATE_SYNC');
    if (initialSync?.type === 'STATE_SYNC' && initialSync.state.phase === 'TOSS') {
      await transport.chooseToss('BOWL');
      await transport.confirmDeviceReady();
    }

    await transport.submitBowl(sampleBowl);
    const committed = events.find((e) => e.type === 'BOWL_COMMITTED');
    const curtain = events.find((e) => e.type === 'PASS_DEVICE_REQUIRED');
    const revealedBeforeReady = events.find((e) => e.type === 'BOWL_REVEALED');

    expect(committed).toBeDefined();
    expect(curtain).toBeDefined();
    if (curtain?.type === 'PASS_DEVICE_REQUIRED') {
      expect(curtain.role).toBe('BAT');
    }
    expect(revealedBeforeReady).toBeUndefined();

    await transport.confirmDeviceReady();
    await transport.submitBat({
      shotAngleDeg: 40,
      footwork: 'FRONT_FOOT',
      shotPace: 'TIMED_GROUND',
      timingDeltaMs: 10,
      attemptedRuns: 1,
      triggerDive: false,
    });

    expect(events.some((e) => e.type === 'BOWL_REVEALED')).toBe(true);
    expect(events.some((e) => e.type === 'BALL_RESOLVED')).toBe(true);
    await transport.disconnect();
  });

  it('creates and connects LocalAiTransport through createTransport factory', async () => {
    const transport = createTransport({
      mode: 'AI',
      config: makeTestConfig('AI'),
      localSide: 'HOME',
      aiActionDelayMs: 10,
    });
    const events: TransportEvent[] = [];
    transport.subscribe((e) => events.push(e));
    await transport.connect();
    expect(transport.mode).toBe('AI');
    expect(events.some((e) => e.type === 'STATE_SYNC')).toBe(true);
    await transport.forfeit();
    expect(events.some((e) => e.type === 'MATCH_ENDED')).toBe(true);
    await transport.disconnect();

    const directAi = createLocalAiTransport({
      config: makeTestConfig('AI'),
      aiActionDelayMs: 10,
    });
    await directAi.connect();
    await directAi.disconnect();
  });

  it('auto-generates verifiable commit-reveal and emits match:reconnect on SocketMatchTransport', async () => {
    const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    const emitted: Array<{ event: string; payload: unknown }> = [];
    const mockSocket = {
      connected: true,
      on(event: string, fn: (...args: unknown[]) => void) {
        const list = listeners.get(event) ?? [];
        list.push(fn);
        listeners.set(event, list);
      },
      off(event: string, fn?: (...args: unknown[]) => void) {
        if (!fn) {
          listeners.delete(event);
          return;
        }
        listeners.set(
          event,
          (listeners.get(event) ?? []).filter((item) => item !== fn)
        );
      },
      emit(event: string, payload?: unknown) {
        emitted.push({ event, payload });
      },
      trigger(event: string, payload?: unknown) {
        for (const fn of listeners.get(event) ?? []) {
          fn(payload);
        }
      },
    };

    const transport = createSocketTransport({
      socket: mockSocket,
      playerId: 'p1',
      displayName: 'Player 1',
      elo: 1000,
      lineup: buildEqualizedTeamLineup('HOME', 't1', 'Team 1'),
      matchId: 'm_test_1',
      reconnectToken: 'tok_abc',
      initialSide: 'HOME',
    });

    await transport.connect();
    await transport.submitBowl(sampleBowl);

    const commitMsg = emitted.find((e) => e.event === 'turn:bowl_commit');
    expect(commitMsg).toBeDefined();
    const commitPayload = commitMsg!.payload as { commitHash: string };
    expect(commitPayload.commitHash).toMatch(/^[0-9a-f]{64}$/);

    // Simulate server advancing to AWAIT_REVEAL for HOME
    mockSocket.trigger('turn:phase', {
      matchId: 'm_test_1',
      phase: 'AWAIT_REVEAL',
      turnSeq: 3,
      activeSide: 'HOME',
    });

    const revealMsg = emitted.find((e) => e.event === 'turn:bowl_reveal');
    expect(revealMsg).toBeDefined();
    const revealPayload = revealMsg!.payload as { bowl: BowlInput; nonce: string };
    const verified = await verifyBowlReveal(commitPayload.commitHash, {
      bowl: revealPayload.bowl,
      nonce: revealPayload.nonce,
    });
    expect(verified).toBe(true);

    // Simulate reconnect
    mockSocket.trigger('disconnect');
    mockSocket.trigger('connect');
    const reconnectMsg = emitted.filter((e) => e.event === 'match:reconnect');
    expect(reconnectMsg.length).toBeGreaterThanOrEqual(1);

    await transport.disconnect();
  });
});
