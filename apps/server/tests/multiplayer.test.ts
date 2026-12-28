import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import {
  buildEqualizedTeamLineup,
  createBowlCommit,
  getCurrentInnings,
  getPresetFieldCoords,
  type BatInput,
  type BowlInput,
  type FielderCoord,
  type MatchFormat,
  type MatchState,
  type TeamSide,
} from '@pitchcraft/engine';
import { createServerApp, type PitchCraftServerApp } from '../src/index.js';
import type {
  ClientToServerEvents,
  DrsResolvedPayload,
  ErrorEventPayload,
  MatchBallResolvedPayload,
  MatchEndedPayload,
  MatchOpponentDisconnectedPayload,
  MatchStartedPayload,
  MatchStateSyncPayload,
  RoomCreatedPayload,
  ServerToClientEvents,
  TurnBowlCommittedPayload,
  TurnPhasePayload,
  WebRtcSignalPayload,
} from '../src/protocol.js';

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectSocket(url: string): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const socket: TestSocket = createClient(url, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connection timed out'));
    }, 5_000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForEvent<E extends keyof ServerToClientEvents>(
  socket: TestSocket,
  event: E,
  timeoutMs = 5_000
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      reject(new Error(`Timed out waiting for event "${String(event)}"`));
    }, timeoutMs);
    const handler = (payload: Parameters<ServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler as never);
  });
}

function waitForPhase(
  socket: TestSocket,
  phase: TurnPhasePayload['phase'],
  timeoutMs = 5_000
): Promise<TurnPhasePayload> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('turn:phase', handler as never);
      reject(new Error(`Timed out waiting for phase "${phase}"`));
    }, timeoutMs);
    const handler = (payload: TurnPhasePayload) => {
      if (payload.phase === phase) {
        clearTimeout(timer);
        socket.off('turn:phase', handler as never);
        resolve(payload);
      }
    };
    socket.on('turn:phase', handler as never);
  });
}

function makeSetup(params: {
  playerId: string;
  displayName: string;
  elo: number;
  side: TeamSide;
  format?: MatchFormat;
  drsReviewsOverride?: number;
}) {
  return {
    playerId: params.playerId,
    displayName: params.displayName,
    elo: params.elo,
    format: params.format ?? ('SUPER_OVER' as MatchFormat),
    fairPlayMode: 'EQUALIZED_PRO' as const,
    stadiumId: 'MUMBAI_BOWL' as const,
    pitchType: 'BALANCED' as const,
    timeOfDay: 'NIGHT' as const,
    lineup: buildEqualizedTeamLineup(params.side, `team_${params.playerId}`, params.displayName),
    ...(params.drsReviewsOverride !== undefined
      ? { drsReviewsOverride: params.drsReviewsOverride }
      : {}),
  };
}

function makeBowl(overrides?: Partial<BowlInput>): BowlInput {
  return {
    deliveryType: 'FAST_STRAIGHT',
    pitchX: 0.0,
    pitchY: 2.2,
    seamOrRevDial: 0.2,
    paceEffort: 0.85,
    releaseTiming: 0,
    aftertouchX: 0,
    fieldPreset: 'POWERPLAY_ATTACK',
    ...overrides,
  };
}

function makeBat(overrides?: Partial<BatInput>): BatInput {
  return {
    shotAngleDeg: 35,
    footwork: 'FRONT_FOOT',
    shotPace: 'TIMED_GROUND',
    timingDeltaMs: 12,
    attemptedRuns: 1,
    triggerDive: false,
    ...overrides,
  };
}

async function createAndStartPrivateMatch(
  url: string,
  opts: {
    hostId: string;
    guestId: string;
    hostName: string;
    guestName: string;
    format?: MatchFormat;
    drsReviewsOverride?: number;
    hostElo?: number;
    guestElo?: number;
  }
) {
  const host = await connectSocket(url);
  const guest = await connectSocket(url);

  const createdPromise = waitForEvent(host, 'room:created');
  host.emit(
    'room:create',
    makeSetup({
      playerId: opts.hostId,
      displayName: opts.hostName,
      elo: opts.hostElo ?? 1000,
      side: 'HOME',
      format: opts.format,
      drsReviewsOverride: opts.drsReviewsOverride,
    })
  );
  const created: RoomCreatedPayload = await createdPromise;
  expect(created.roomCode).toMatch(/^\d{6}$/);

  const hostStartedPromise = waitForEvent(host, 'match:started');
  const guestStartedPromise = waitForEvent(guest, 'match:started');
  guest.emit('room:join', {
    roomCode: created.roomCode,
    playerId: opts.guestId,
    displayName: opts.guestName,
    elo: opts.guestElo ?? 1000,
    lineup: buildEqualizedTeamLineup('AWAY', `team_${opts.guestId}`, opts.guestName),
  });

  const [hostStarted, guestStarted] = await Promise.all([
    hostStartedPromise,
    guestStartedPromise,
  ]);

  return { host, guest, created, hostStarted, guestStarted };
}

async function playSingleBall(params: {
  sockets: Record<TeamSide, TestSocket>;
  stateRef: { current: MatchState };
  matchId: string;
  bowl: BowlInput;
  bat: BatInput;
}): Promise<{
  ballEvent: MatchBallResolvedPayload;
  drsPrompt?: MatchBallResolvedPayload['drsPrompt'];
}> {
  const { sockets, stateRef, matchId, bowl, bat } = params;
  const innings = getCurrentInnings(stateRef.current);
  const bowlerSocket = sockets[innings.bowlingSide];
  const batterSocket = sockets[innings.battingSide];

  const { commit, reveal } = await createBowlCommit(bowl);

  const committedPromise = waitForEvent(batterSocket, 'turn:bowl_committed');
  bowlerSocket.emit('turn:bowl_commit', {
    matchId,
    turnSeq: stateRef.current.turnSeq,
    commitHash: commit.commitHash,
    fieldPreset: commit.fieldPreset,
    ...(commit.customField ? { customField: commit.customField } : {}),
  });
  const committed: TurnBowlCommittedPayload = await committedPromise;
  stateRef.current = { ...stateRef.current, turnSeq: committed.turnSeq, phase: 'AWAIT_BAT' };

  const revealPhasePromise = waitForPhase(bowlerSocket, 'AWAIT_REVEAL');
  batterSocket.emit('turn:bat_submit', {
    matchId,
    turnSeq: committed.turnSeq,
    bat,
  });
  const revealPhase: TurnPhasePayload = await revealPhasePromise;
  expect(revealPhase.phase).toBe('AWAIT_REVEAL');

  const resolvedPromise = waitForEvent(batterSocket, 'match:ball_resolved');
  const bowlerResolvedPromise = waitForEvent(bowlerSocket, 'match:ball_resolved');
  bowlerSocket.emit('turn:bowl_reveal', {
    matchId,
    turnSeq: revealPhase.turnSeq,
    bowl: reveal.bowl,
    nonce: reveal.nonce,
  });

  const [batterResolved] = await Promise.all([resolvedPromise, bowlerResolvedPromise]);
  stateRef.current = batterResolved.state;
  return { ballEvent: batterResolved, drsPrompt: batterResolved.drsPrompt };
}

describe('PitchCraft Multiplayer Authoritative Server Integration', () => {
  let serverApp: PitchCraftServerApp;
  let serverUrl: string;
  const openSockets: TestSocket[] = [];

  beforeAll(async () => {
    serverApp = createServerApp({
      databasePath: ':memory:',
      corsOrigin: true,
      drsPromptMs: 15_000,
      reconnectGraceMs: 30_000,
      queueSweepIntervalMs: 250,
    });
    const started = await serverApp.start(0, '127.0.0.1');
    serverUrl = started.url;
  });

  afterAll(async () => {
    for (const sock of openSockets) {
      if (sock.connected) sock.disconnect();
    }
    await serverApp.close();
  });

  it('1. plays a full 2-client 6-digit private room Super Over, verifies winner, ELO update & /api/leaderboard', async () => {
    const { host, guest, created, hostStarted, guestStarted } = await createAndStartPrivateMatch(
      serverUrl,
      {
        hostId: 'p_so_home',
        guestId: 'p_so_away',
        hostName: 'Mumbai Captain',
        guestName: 'Chennai Captain',
        format: 'SUPER_OVER',
        hostElo: 1000,
        guestElo: 1000,
      }
    );
    openSockets.push(host, guest);

    expect(hostStarted.yourSide).toBe('HOME');
    expect(guestStarted.yourSide).toBe('AWAY');
    expect(hostStarted.matchId).toBe(guestStarted.matchId);

    // 3rd socket attempting to join occupied 6-digit room receives ROOM_FULL
    const intruder = await connectSocket(serverUrl);
    openSockets.push(intruder);
    const intruderErrPromise = waitForEvent(intruder, 'error:event');
    intruder.emit('room:join', {
      roomCode: created.roomCode,
      playerId: 'p_intruder',
      displayName: 'Intruder',
      elo: 1000,
      lineup: buildEqualizedTeamLineup('AWAY', 'team_intruder', 'Intruder'),
    });
    const intruderErr: ErrorEventPayload = await intruderErrPromise;
    expect(['ROOM_FULL', 'ROOM_NOT_FOUND']).toContain(intruderErr.code);

    const sockets: Record<TeamSide, TestSocket> = { HOME: host, AWAY: guest };
    const stateRef = { current: hostStarted.state };

    // Handle Toss
    if (stateRef.current.phase === 'TOSS') {
      const winnerSocket = sockets[stateRef.current.tossWinner];
      const syncPromise = waitForEvent(host, 'match:state_sync');
      winnerSocket.emit('turn:toss_choose', {
        matchId: hostStarted.matchId,
        choice: 'BAT',
      });
      const synced: MatchStateSyncPayload = await syncPromise;
      stateRef.current = synced.state;
    }

    // BLUEPRINT §4.4: default SUPER_OVER allocates 0 DRS reviews
    expect(getCurrentInnings(stateRef.current).drsReviewsRemainingBatting).toBe(0);
    expect(getCurrentInnings(stateRef.current).drsReviewsRemainingBowling).toBe(0);

    const hostEndedPromise = waitForEvent(host, 'match:ended', 10_000);
    const guestEndedPromise = waitForEvent(guest, 'match:ended', 10_000);

    // Play deliveries until match concludes (including potential Super Over tie-breaker)
    let safetyCounter = 0;
    while (stateRef.current.phase !== 'MATCH_OVER' && safetyCounter < 60) {
      safetyCounter += 1;

      if (stateRef.current.phase === 'SELECT_BATTER') {
        const inn = getCurrentInnings(stateRef.current);
        const batTeam =
          inn.battingSide === 'HOME' ? stateRef.current.config.homeTeam : stateRef.current.config.awayTeam;
        const nextBatter = batTeam.players.find(
          (p) =>
            p.cardId !== inn.strikerId &&
            p.cardId !== inn.nonStrikerId &&
            !inn.batterStats[p.cardId]?.isOut
        );
        if (!nextBatter) throw new Error('No available batter found in test loop');
        const syncPromise = waitForEvent(host, 'match:state_sync');
        sockets[inn.battingSide].emit('turn:select_batter', {
          matchId: hostStarted.matchId,
          playerId: nextBatter.cardId,
        });
        stateRef.current = (await syncPromise).state;
        continue;
      }

      if (stateRef.current.phase === 'SELECT_BOWLER') {
        const inn = getCurrentInnings(stateRef.current);
        const bowlTeam =
          inn.bowlingSide === 'HOME' ? stateRef.current.config.homeTeam : stateRef.current.config.awayTeam;
        const nextBowler = bowlTeam.players.find((p) => p.cardId !== inn.previousBowlerId);
        if (!nextBowler) throw new Error('No available bowler found in test loop');
        const syncPromise = waitForEvent(host, 'match:state_sync');
        sockets[inn.bowlingSide].emit('turn:select_bowler', {
          matchId: hostStarted.matchId,
          playerId: nextBowler.cardId,
        });
        stateRef.current = (await syncPromise).state;
        continue;
      }

      if (stateRef.current.phase === 'AWAIT_BOWL') {
        // Play aggressive batting in innings 1, defensive in innings 2 so a clear winner emerges quickly
        const inn = getCurrentInnings(stateRef.current);
        const bat =
          inn.inningsNumber === 1
            ? makeBat({ shotPace: 'POWER_LOFT', timingDeltaMs: 0, shotAngleDeg: 10 })
            : makeBat({ shotPace: 'DEFEND', timingDeltaMs: 85, attemptedRuns: 0 });
        const { ballEvent } = await playSingleBall({
          sockets,
          stateRef,
          matchId: hostStarted.matchId,
          bowl: makeBowl({ pitchX: 0, pitchY: 2.5 }),
          bat,
        });
        stateRef.current = ballEvent.state;
        // If innings break auto-advanced right after this ball, refresh latest state from server room if needed
        const liveRoom = serverApp.activeMatches.get(hostStarted.matchId);
        if (liveRoom) {
          stateRef.current = liveRoom.getState();
        }
        continue;
      }

      // Give brief tick for server post-ball transition
      await new Promise((r) => setTimeout(r, 15));
      const liveRoom = serverApp.activeMatches.get(hostStarted.matchId);
      if (liveRoom) stateRef.current = liveRoom.getState();
    }

    const [hostEnded, guestEnded]: [MatchEndedPayload, MatchEndedPayload] = await Promise.all([
      hostEndedPromise,
      guestEndedPromise,
    ]);

    expect(hostEnded.summary.winner).toBe(guestEnded.summary.winner);
    expect(['HOME', 'AWAY', 'TIE']).toContain(hostEnded.summary.winner);
    if (hostEnded.summary.winner !== 'TIE') {
      expect(hostEnded.eloDelta).toBe(-guestEnded.eloDelta);
      expect(hostEnded.newElo).not.toBe(guestEnded.newElo);
    }

    // Verify SQLite persistence & REST API endpoints
    const healthRes = await fetch(`${serverUrl}/health`);
    const healthJson = (await healthRes.json()) as { status: string; activeMatches: number };
    expect(healthRes.status).toBe(200);
    expect(healthJson.status).toBe('ok');

    const lbRes = await fetch(`${serverUrl}/api/leaderboard?limit=10`);
    const lbJson = (await lbRes.json()) as { entries: Array<{ playerId: string; elo: number }> };
    expect(lbRes.status).toBe(200);
    expect(lbJson.entries.some((e) => e.playerId === 'p_so_home')).toBe(true);
    expect(lbJson.entries.some((e) => e.playerId === 'p_so_away')).toBe(true);

    const profileRes = await fetch(`${serverUrl}/api/profile/p_so_home`);
    const profileJson = (await profileRes.json()) as { profile: { playerId: string; elo: number } | null };
    expect(profileJson.profile?.playerId).toBe('p_so_home');
    expect(profileJson.profile?.elo).toBe(hostEnded.newElo);
  }, 20_000);

  it('2. executes full DRS review flow over Socket.io with redaction before review and review count update', async () => {
    const { host, guest, hostStarted } = await createAndStartPrivateMatch(serverUrl, {
      hostId: 'p_drs_home',
      guestId: 'p_drs_away',
      hostName: 'DRS Host',
      guestName: 'DRS Guest',
      format: 'SUPER_OVER',
      drsReviewsOverride: 1,
    });
    openSockets.push(host, guest);

    const sockets: Record<TeamSide, TestSocket> = { HOME: host, AWAY: guest };
    const stateRef = { current: hostStarted.state };

    if (stateRef.current.phase === 'TOSS') {
      const syncPromise = waitForEvent(host, 'match:state_sync');
      sockets[stateRef.current.tossWinner].emit('turn:toss_choose', {
        matchId: hostStarted.matchId,
        choice: 'BAT',
      });
      stateRef.current = (await syncPromise).state;
    }

    // Verify drsReviewsOverride enabled 1 review even in SUPER_OVER
    expect(getCurrentInnings(stateRef.current).drsReviewsRemainingBatting).toBe(1);
    expect(getCurrentInnings(stateRef.current).drsReviewsRemainingBowling).toBe(1);

    let triggeredPrompt: MatchBallResolvedPayload['drsPrompt'];
    let triggeredBall: MatchBallResolvedPayload['ball'] | undefined;
    let triggeredState: MatchState | undefined;

    // Bowl wide-of-off seamers against mismatched TOO_LATE POWER_LOFT shots to reliably provoke thin edges (CAUGHT_BEHIND DRS)
    const sweepInputs: Array<{ bowl: BowlInput; bat: BatInput }> = [
      {
        bowl: makeBowl({ deliveryType: 'OUTSWINGER', pitchX: 0.35, pitchY: 2.8, seamOrRevDial: 0.95 }),
        bat: makeBat({ footwork: 'BACK_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: 76, attemptedRuns: 0 }),
      },
      {
        bowl: makeBowl({ deliveryType: 'OUTSWINGER', pitchX: 0.32, pitchY: 8.4, seamOrRevDial: 0.95 }),
        bat: makeBat({ footwork: 'FRONT_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: 72, attemptedRuns: 0 }),
      },
      {
        bowl: makeBowl({ deliveryType: 'INSWINGER', pitchX: 0.28, pitchY: 3.0, seamOrRevDial: 0.95 }),
        bat: makeBat({ footwork: 'BACK_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: -76, attemptedRuns: 0 }),
      },
      {
        bowl: makeBowl({ deliveryType: 'YORKER', pitchX: 0.16, pitchY: 1.8, seamOrRevDial: 0.85 }),
        bat: makeBat({ footwork: 'BACK_FOOT', shotPace: 'POWER_LOFT', timingDeltaMs: 78, attemptedRuns: 0 }),
      },
    ];

    // Use a Five-Over match too if first Super Over didn't hit a close appeal in 6 balls
    let activeMatchId = hostStarted.matchId;
    let activeSockets = sockets;

    const tryFindDrsPrompt = async (matchId: string, sockMap: Record<TeamSide, TestSocket>, maxBalls: number) => {
      for (let i = 0; i < maxBalls; i += 1) {
        if (stateRef.current.phase === 'MATCH_OVER') break;
        if (stateRef.current.phase === 'SELECT_BATTER') {
          const inn = getCurrentInnings(stateRef.current);
          const team =
            inn.battingSide === 'HOME' ? stateRef.current.config.homeTeam : stateRef.current.config.awayTeam;
          const next = team.players.find(
            (p) => p.cardId !== inn.strikerId && p.cardId !== inn.nonStrikerId && !inn.batterStats[p.cardId]?.isOut
          );
          if (!next) break;
          const p = waitForEvent(sockMap.HOME, 'match:state_sync');
          sockMap[inn.battingSide].emit('turn:select_batter', { matchId, playerId: next.cardId });
          stateRef.current = (await p).state;
          continue;
        }
        if (stateRef.current.phase === 'SELECT_BOWLER') {
          const inn = getCurrentInnings(stateRef.current);
          const team =
            inn.bowlingSide === 'HOME' ? stateRef.current.config.homeTeam : stateRef.current.config.awayTeam;
          const next = team.players.find((p) => p.cardId !== inn.previousBowlerId);
          if (!next) break;
          const p = waitForEvent(sockMap.HOME, 'match:state_sync');
          sockMap[inn.bowlingSide].emit('turn:select_bowler', { matchId, playerId: next.cardId });
          stateRef.current = (await p).state;
          continue;
        }
        if (stateRef.current.phase !== 'AWAIT_BOWL') {
          const live = serverApp.activeMatches.get(matchId);
          if (live) stateRef.current = live.getState();
          if (stateRef.current.phase !== 'AWAIT_BOWL') continue;
        }

        const inn = getCurrentInnings(stateRef.current);
        const batTeam =
          inn.battingSide === 'HOME' ? stateRef.current.config.homeTeam : stateRef.current.config.awayTeam;
        const striker = batTeam.players.find((p) => p.cardId === inn.strikerId);
        const handSign = striker?.battingHand === 'LHB' ? -1 : 1;
        const combo = sweepInputs[i % sweepInputs.length];
        const handedBowl: BowlInput = {
          ...combo.bowl,
          pitchX: combo.bowl.pitchX * handSign,
        };
        const { ballEvent, drsPrompt } = await playSingleBall({
          sockets: sockMap,
          stateRef,
          matchId,
          bowl: handedBowl,
          bat: combo.bat,
        });
        if (drsPrompt) {
          triggeredPrompt = drsPrompt;
          triggeredBall = ballEvent.ball;
          triggeredState = ballEvent.state;
          return;
        }
        const live = serverApp.activeMatches.get(matchId);
        if (live) stateRef.current = live.getState();
      }
    };

    await tryFindDrsPrompt(activeMatchId, activeSockets, 12);

    for (let attempt = 0; attempt < 3 && !triggeredPrompt; attempt++) {
      // Fallback to a FIVE_OVER match (native 1 DRS review/innings per BLUEPRINT §4.4)
      const second = await createAndStartPrivateMatch(serverUrl, {
        hostId: `p_drs_home_fb_${attempt}`,
        guestId: `p_drs_away_fb_${attempt}`,
        hostName: `DRS Host FB ${attempt}`,
        guestName: `DRS Guest FB ${attempt}`,
        format: 'FIVE_OVER',
      });
      openSockets.push(second.host, second.guest);
      activeMatchId = second.hostStarted.matchId;
      activeSockets = { HOME: second.host, AWAY: second.guest };
      stateRef.current = second.hostStarted.state;
      if (stateRef.current.phase === 'TOSS') {
        const p = waitForEvent(second.host, 'match:state_sync');
        activeSockets[stateRef.current.tossWinner].emit('turn:toss_choose', {
          matchId: activeMatchId,
          choice: 'BAT',
        });
        stateRef.current = (await p).state;
      }
      await tryFindDrsPrompt(activeMatchId, activeSockets, 40);
    }

    expect(triggeredPrompt).toBeDefined();
    expect(triggeredBall?.drs).toBeDefined();
    // Anti-spoiler check (Risk R-04): hawkEye, ultraEdgeSamples, edgeDetected & trueOutcome must be redacted before review
    const rawDrsBefore = triggeredBall!.drs!;
    expect(rawDrsBefore.hawkEye).toBeUndefined();
    expect(rawDrsBefore.ultraEdgeSamples).toHaveLength(0);
    expect(rawDrsBefore.edgeDetected).toBe(false);
    expect(rawDrsBefore.trueOutcome).toBe(rawDrsBefore.onFieldCall);
    expect(triggeredState?.lastBall?.drs?.hawkEye).toBeUndefined();
    expect(triggeredState?.lastBall?.drs?.ultraEdgeSamples).toHaveLength(0);

    const reviewerSide = triggeredPrompt!.reviewingSide;
    const beforeInnings = getCurrentInnings(triggeredState!);
    const reviewsBefore =
      reviewerSide === beforeInnings.battingSide
        ? beforeInnings.drsReviewsRemainingBatting
        : beforeInnings.drsReviewsRemainingBowling;
    expect(reviewsBefore).toBe(1);

    const hostResolvedPromise = waitForEvent(activeSockets.HOME, 'drs:resolved');
    const guestResolvedPromise = waitForEvent(activeSockets.AWAY, 'drs:resolved');
    activeSockets[reviewerSide].emit('drs:request_review', {
      matchId: activeMatchId,
      ballId: triggeredPrompt!.ballId,
    });

    const [hostDrs, guestDrs]: [DrsResolvedPayload, DrsResolvedPayload] = await Promise.all([
      hostResolvedPromise,
      guestResolvedPromise,
    ]);

    expect(hostDrs.ballId).toBe(triggeredPrompt!.ballId);
    expect(hostDrs.drs.ultraEdgeSamples).toHaveLength(64);
    expect(hostDrs.drs.finalDecision).toBe(guestDrs.drs.finalDecision);

    const afterInnings = getCurrentInnings(hostDrs.state);
    const reviewsAfter =
      reviewerSide === afterInnings.battingSide
        ? afterInnings.drsReviewsRemainingBatting
        : afterInnings.drsReviewsRemainingBowling;
    expect(reviewsAfter).toBe(hostDrs.drs.reviewRetained ? 1 : 0);
  }, 20_000);

  it('3. rejects tampered commit-reveal payloads and illegal ICC custom fields cleanly', async () => {
    const { host, guest, hostStarted } = await createAndStartPrivateMatch(serverUrl, {
      hostId: 'p_tamper_home',
      guestId: 'p_tamper_away',
      hostName: 'Honest',
      guestName: 'Tamperer',
      format: 'SUPER_OVER',
    });
    openSockets.push(host, guest);

    const sockets: Record<TeamSide, TestSocket> = { HOME: host, AWAY: guest };
    let state = hostStarted.state;
    if (state.phase === 'TOSS') {
      const p = waitForEvent(host, 'match:state_sync');
      sockets[state.tossWinner].emit('turn:toss_choose', {
        matchId: hostStarted.matchId,
        choice: 'BAT',
      });
      state = (await p).state;
    }

    const innings = getCurrentInnings(state);
    const bowlerSocket = sockets[innings.bowlingSide];
    const batterSocket = sockets[innings.battingSide];

    // Illegal ICC field: 6 fielders on leg side (RHB negative X) during Powerplay
    const baseField: FielderCoord[] = getPresetFieldCoords('POWERPLAY_ATTACK', 'RHB');
    const illegalField: FielderCoord[] = baseField.map((f, i) =>
      i < 6 ? { ...f, x: -12 - i, y: 5 + i } : { ...f, x: 18, y: 12 }
    );
    const illegalBowl = makeBowl({ fieldPreset: 'CUSTOM_1', customField: illegalField });
    const illegalCommit = await createBowlCommit(illegalBowl);

    const fieldErrPromise = waitForEvent(bowlerSocket, 'error:event');
    bowlerSocket.emit('turn:bowl_commit', {
      matchId: hostStarted.matchId,
      turnSeq: state.turnSeq,
      commitHash: illegalCommit.commit.commitHash,
      fieldPreset: 'CUSTOM_1',
      customField: illegalField,
    });
    const fieldErr = await fieldErrPromise;
    expect(fieldErr.code).toBe('INVALID_FIELD');

    // Valid commit followed by tampered reveal (modified pitchX)
    const honestBowl = makeBowl({ pitchX: 0.25, pitchY: 4.0 });
    const { commit, reveal } = await createBowlCommit(honestBowl);

    const committedPromise = waitForEvent(batterSocket, 'turn:bowl_committed');
    bowlerSocket.emit('turn:bowl_commit', {
      matchId: hostStarted.matchId,
      turnSeq: state.turnSeq,
      commitHash: commit.commitHash,
      fieldPreset: commit.fieldPreset,
    });
    const committed = await committedPromise;

    const revealPhasePromise = waitForPhase(bowlerSocket, 'AWAIT_REVEAL');
    batterSocket.emit('turn:bat_submit', {
      matchId: hostStarted.matchId,
      turnSeq: committed.turnSeq,
      bat: makeBat(),
    });
    const revealPhase = await revealPhasePromise;

    const tamperErrPromise = waitForEvent(bowlerSocket, 'error:event');
    bowlerSocket.emit('turn:bowl_reveal', {
      matchId: hostStarted.matchId,
      turnSeq: revealPhase.turnSeq,
      bowl: { ...reveal.bowl, pitchX: -0.9 }, // tampered!
      nonce: reveal.nonce,
    });
    const tamperErr = await tamperErrPromise;
    expect(tamperErr.code).toBe('INVALID_COMMIT_REVEAL');

    // Wrong nonce also rejected
    const badNonceErrPromise = waitForEvent(bowlerSocket, 'error:event');
    bowlerSocket.emit('turn:bowl_reveal', {
      matchId: hostStarted.matchId,
      turnSeq: revealPhase.turnSeq,
      bowl: reveal.bowl,
      nonce: '0'.repeat(32),
    });
    const badNonceErr = await badNonceErrPromise;
    expect(badNonceErr.code).toBe('INVALID_COMMIT_REVEAL');

    // Honest reveal succeeds without needing to restart the turn!
    const resolvedPromise = waitForEvent(batterSocket, 'match:ball_resolved');
    bowlerSocket.emit('turn:bowl_reveal', {
      matchId: hostStarted.matchId,
      turnSeq: revealPhase.turnSeq,
      bowl: reveal.bowl,
      nonce: reveal.nonce,
    });
    const resolved = await resolvedPromise;
    expect(resolved.state.ballCounter).toBe(1);
  });

  it('4. handles opponent disconnect, 30s reconnect grace notification, bad token rejection & exact state resync', async () => {
    const { host, guest, hostStarted } = await createAndStartPrivateMatch(serverUrl, {
      hostId: 'p_rec_home',
      guestId: 'p_rec_away',
      hostName: 'Dropper',
      guestName: 'Survivor',
      format: 'SUPER_OVER',
    });
    openSockets.push(host, guest);

    const sockets: Record<TeamSide, TestSocket> = { HOME: host, AWAY: guest };
    const stateRef = { current: hostStarted.state };
    if (stateRef.current.phase === 'TOSS') {
      const p = waitForEvent(host, 'match:state_sync');
      sockets[stateRef.current.tossWinner].emit('turn:toss_choose', {
        matchId: hostStarted.matchId,
        choice: 'BAT',
      });
      stateRef.current = (await p).state;
    }

    // Play 1 ball so state has meaningful progress
    await playSingleBall({
      sockets,
      stateRef,
      matchId: hostStarted.matchId,
      bowl: makeBowl(),
      bat: makeBat(),
    });
    const snapshotBeforeDrop = stateRef.current;

    // Disconnect host (HOME)
    const oppDiscPromise = waitForEvent(guest, 'match:opponent_disconnected');
    host.disconnect();
    const oppDisc: MatchOpponentDisconnectedPayload = await oppDiscPromise;
    expect(oppDisc.disconnectedSide).toBe('HOME');
    expect(oppDisc.graceMs).toBe(30_000);

    // Reconnect with a fresh socket — first attempt wrong token (rejected)
    const rejoined = await connectSocket(serverUrl);
    openSockets.push(rejoined);
    const badRecErrPromise = waitForEvent(rejoined, 'error:event');
    rejoined.emit('match:reconnect', {
      matchId: hostStarted.matchId,
      playerId: 'p_rec_home',
      reconnectToken: 'invalid-token',
    });
    const badRecErr = await badRecErrPromise;
    expect(badRecErr.code).toBe('RECONNECT_FAILED');

    // Now valid reconnect token restores exact MatchState
    const stateSyncPromise = waitForEvent(rejoined, 'match:state_sync');
    const oppRecPromise = waitForEvent(guest, 'match:opponent_reconnected');
    rejoined.emit('match:reconnect', {
      matchId: hostStarted.matchId,
      playerId: 'p_rec_home',
      reconnectToken: hostStarted.reconnectToken,
    });

    const [synced, oppRec] = await Promise.all([stateSyncPromise, oppRecPromise]);
    expect(synced.yourSide).toBe('HOME');
    expect(synced.state.turnSeq).toBe(snapshotBeforeDrop.turnSeq);
    expect(synced.state.ballCounter).toBe(snapshotBeforeDrop.ballCounter);
    expect(getCurrentInnings(synced.state).runs).toBe(getCurrentInnings(snapshotBeforeDrop).runs);
    expect(oppRec.reconnectedSide).toBe('HOME');
  });

  it('5. pairs players via ELO matchmaking queue and relays WebRTC rtc:signal messages by 6-digit code', async () => {
    // Queue pairing test
    const q1 = await connectSocket(serverUrl);
    const q2 = await connectSocket(serverUrl);
    const qFar = await connectSocket(serverUrl);
    openSockets.push(q1, q2, qFar);

    qFar.emit(
      'queue:join',
      makeSetup({ playerId: 'p_q_far', displayName: 'High ELO', elo: 1800, side: 'HOME' })
    );
    await new Promise((r) => setTimeout(r, 50));

    const q1StartPromise = waitForEvent(q1, 'match:started');
    const q2StartPromise = waitForEvent(q2, 'match:started');

    q1.emit(
      'queue:join',
      makeSetup({ playerId: 'p_q_1', displayName: 'Queue A', elo: 1050, side: 'HOME' })
    );
    q2.emit(
      'queue:join',
      makeSetup({ playerId: 'p_q_2', displayName: 'Queue B', elo: 1120, side: 'AWAY' })
    );

    const [q1Start, q2Start] = await Promise.all([q1StartPromise, q2StartPromise]);
    expect(q1Start.matchId).toBe(q2Start.matchId);
    expect(q1Start.yourSide).not.toBe(q2Start.yourSide);
    qFar.emit('queue:leave');

    // WebRTC 6-digit signaling relay test
    const peerA = await connectSocket(serverUrl);
    const peerB = await connectSocket(serverUrl);
    const peerC = await connectSocket(serverUrl);
    openSockets.push(peerA, peerB, peerC);

    const signalCode = '654321';
    const offerPayload: WebRtcSignalPayload = {
      roomCode: signalCode,
      type: 'offer',
      sdp: 'v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\ns=-\r\n',
    };
    const answerPayload: WebRtcSignalPayload = {
      roomCode: signalCode,
      type: 'answer',
      sdp: 'v=0\r\no=- 67890 2 IN IP4 127.0.0.1\r\ns=-\r\n',
    };

    const peerBOfferPromise = waitForEvent(peerB, 'rtc:signal');
    peerA.emit('rtc:signal', offerPayload);
    await new Promise((r) => setTimeout(r, 30));
    peerB.emit('rtc:signal', answerPayload);

    const [receivedOffer, receivedAnswer] = await Promise.all([
      peerBOfferPromise,
      waitForEvent(peerA, 'rtc:signal'),
    ]);
    expect(receivedOffer).toEqual(offerPayload);
    expect(receivedAnswer).toEqual(answerPayload);

    const iceErrPromise = waitForEvent(peerC, 'error:event');
    peerC.emit('rtc:signal', {
      roomCode: signalCode,
      type: 'ice',
      candidate: { candidate: 'candidate:1 1 UDP 2122252543 127.0.0.1 54321 typ host' },
    });
    const iceErr = await iceErrPromise;
    expect(iceErr.code).toBe('ROOM_FULL');
  });
});
