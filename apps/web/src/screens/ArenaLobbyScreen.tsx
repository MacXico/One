import { useRef, useState } from 'react';
import { Award, Check, Copy, ListOrdered, QrCode, Radio, ShieldCheck, Users, Wifi } from 'lucide-react';
import {
  FORMAT_CONFIGS,
  STADIUM_CATALOG,
  hashStringToSeed,
  isStadiumUnlocked,
  type FairPlayMode,
  type MatchConfig,
  type MatchFormat,
  type MatchState,
} from '@pitchcraft/engine';
import {
  createOnlineSocket,
  createPrivateRoom,
  createSocketTransport,
  createWebRtcTransport,
  joinMatchmakingQueue,
  joinPrivateRoom,
  leaveMatchmakingQueue,
  type OnlineMatchSetupRequest,
  type WebRtcMatchTransport,
} from '../transport';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { DIVISION_META, buildUserTeamLineup } from '../lib/formatters';
import { buildQrSvgPath } from '../lib/qr';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { soundEngine } from '../audio/soundEngine';

type LobbyMode = 'SOCKET' | 'WEBRTC';
type WebRtcSubMode = 'RELAY' | 'MANUAL';

export function ArenaLobbyScreen() {
  const profile = useProfileStore((s) => s.profile);
  const setupDefaults = useMatchStore((s) => s.setupDefaults);
  const setScreen = useMatchStore((s) => s.setScreen);
  const attachTransport = useMatchStore((s) => s.attachTransport);
  const setOpponentInfo = useMatchStore((s) => s.setOpponentInfo);
  const showToast = useMatchStore((s) => s.showToast);

  const [tab, setTab] = useState<LobbyMode>(
    setupDefaults.playMode === 'WEBRTC' ? 'WEBRTC' : 'SOCKET'
  );
  const [format, setFormat] = useState<MatchFormat>(setupDefaults.format);
  const [fairPlayMode, setFairPlayMode] = useState<FairPlayMode>(setupDefaults.fairPlayMode);
  const [stadiumId, setStadiumId] = useState(profile.preferredStadiumId);

  // Socket lobby states
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [hostedRoomCode, setHostedRoomCode] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);
  const [queueActive, setQueueActive] = useState(false);
  const activeSocketRef = useRef<ReturnType<typeof createOnlineSocket> | null>(null);

  // WebRTC states
  const [rtcSubMode, setRtcSubMode] = useState<WebRtcSubMode>('MANUAL');
  const [rtcRoomCode, setRtcRoomCode] = useState('');
  const [manualInviteCode, setManualInviteCode] = useState('');
  const [manualRemoteInput, setManualRemoteInput] = useState('');
  const [manualReplyCode, setManualReplyCode] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const rtcTransportRef = useRef<WebRtcMatchTransport | null>(null);

  const divMeta = DIVISION_META[profile.division];
  const unlockedStadiums = STADIUM_CATALOG.filter((st) => isStadiumUnlocked(st.id, profile));

  const buildRequest = (): OnlineMatchSetupRequest => {
    const stadium = STADIUM_CATALOG.find((s) => s.id === stadiumId) ?? STADIUM_CATALOG[0]!;
    return {
      playerId: profile.playerId,
      displayName: profile.displayName,
      elo: profile.elo,
      format,
      fairPlayMode,
      stadiumId: stadium.id,
      pitchType: stadium.pitchType,
      timeOfDay: stadium.defaultTimeOfDay,
      lineup: buildUserTeamLineup(profile, 'HOME', fairPlayMode === 'EQUALIZED_PRO'),
    };
  };

  const cleanupSocketLobby = () => {
    if (activeSocketRef.current) {
      if (queueActive) {
        leaveMatchmakingQueue(activeSocketRef.current);
      }
      activeSocketRef.current.disconnect();
      activeSocketRef.current = null;
    }
    setQueueActive(false);
    setHostedRoomCode(null);
    setBusyStatus(null);
  };

  const handleMatchStarted = async (
    socket: ReturnType<typeof createOnlineSocket>,
    started: {
      matchId: string;
      state: MatchState;
      yourSide: 'HOME' | 'AWAY';
      reconnectToken: string;
      opponentDisplayName: string;
      opponentElo: number;
    }
  ) => {
    setBusyStatus(null);
    setQueueActive(false);
    setOpponentInfo({
      displayName: started.opponentDisplayName,
      elo: started.opponentElo,
    });

    const transport = createSocketTransport({
      socket,
      playerId: profile.playerId,
      displayName: profile.displayName,
      elo: profile.elo,
      lineup: buildUserTeamLineup(profile, started.yourSide, fairPlayMode === 'EQUALIZED_PRO'),
      matchId: started.matchId,
      reconnectToken: started.reconnectToken,
      initialState: started.state,
      initialSide: started.yourSide,
    });
    activeSocketRef.current = null;
    await attachTransport(transport);
    setScreen('MATCH');
  };

  const handleQuickQueue = async () => {
    if (queueActive) {
      cleanupSocketLobby();
      return;
    }
    try {
      setQueueActive(true);
      setBusyStatus('Searching ELO ladder…');
      const socket = createOnlineSocket();
      activeSocketRef.current = socket;
      const { started } = await joinMatchmakingQueue(socket, buildRequest());
      await handleMatchStarted(socket, started);
    } catch (err) {
      cleanupSocketLobby();
      showToast(err instanceof Error ? err.message : 'Matchmaking failed.', 'ERROR');
    }
  };

  const handleCreateRoom = async () => {
    cleanupSocketLobby();
    try {
      setBusyStatus('Creating 6-digit room…');
      const socket = createOnlineSocket();
      activeSocketRef.current = socket;

      socket.once('match:started', (started) => {
        void handleMatchStarted(socket, started);
      });

      const { room } = await createPrivateRoom(socket, buildRequest());
      setHostedRoomCode(room.roomCode);
      setBusyStatus(`Waiting for opponent in room ${room.roomCode}…`);
      soundEngine.playUiTick();
    } catch (err) {
      cleanupSocketLobby();
      showToast(err instanceof Error ? err.message : 'Could not create room.', 'ERROR');
    }
  };

  const handleJoinRoom = async () => {
    const code = roomCodeInput.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      showToast('Enter a valid 6-digit room code.', 'WARNING');
      return;
    }
    cleanupSocketLobby();
    try {
      setBusyStatus(`Joining room ${code}…`);
      const socket = createOnlineSocket();
      activeSocketRef.current = socket;
      const { started } = await joinPrivateRoom(socket, {
        roomCode: code,
        playerId: profile.playerId,
        displayName: profile.displayName,
        elo: profile.elo,
        lineup: buildUserTeamLineup(profile, 'AWAY', fairPlayMode === 'EQUALIZED_PRO'),
      });
      await handleMatchStarted(socket, started);
    } catch (err) {
      cleanupSocketLobby();
      showToast(err instanceof Error ? err.message : 'Room join failed.', 'ERROR');
    }
  };

  // WebRTC Zero-Server Manual Invite
  const handleCreateManualInvite = async () => {
    try {
      setBusyStatus('Gathering ICE candidates…');
      const stadium = STADIUM_CATALOG.find((s) => s.id === stadiumId) ?? STADIUM_CATALOG[0]!;
      const matchId = `rtc-${Date.now()}`;
      const lineup = buildUserTeamLineup(profile, 'HOME', fairPlayMode === 'EQUALIZED_PRO');
      const config: MatchConfig = {
        matchId,
        seed: hashStringToSeed(`${matchId}:${profile.playerId}`),
        format,
        playMode: 'WEBRTC',
        fairPlayMode,
        stadiumId: stadium.id,
        pitchType: stadium.pitchType,
        timeOfDay: stadium.defaultTimeOfDay,
        homeTeam: lineup,
        awayTeam: buildUserTeamLineup(profile, 'AWAY', true),
      };
      const rtc = createWebRtcTransport({
        role: 'HOST',
        manualMode: true,
        localSide: 'HOME',
        config,
        localDisplayName: profile.displayName,
        localLineup: lineup,
      });
      rtcTransportRef.current = rtc;
      const bundle = await rtc.createManualInvite();
      setManualInviteCode(bundle.encoded);
      setBusyStatus('Share invite code/QR, then paste guest reply.');
      soundEngine.playUiTick();
    } catch (err) {
      setBusyStatus(null);
      showToast(err instanceof Error ? err.message : 'WebRTC invite failed.', 'ERROR');
    }
  };

  const handleAcceptManualInvite = async () => {
    if (!manualRemoteInput.trim()) return;
    try {
      setBusyStatus('Generating P2P reply…');
      const lineup = buildUserTeamLineup(profile, 'AWAY', fairPlayMode === 'EQUALIZED_PRO');
      const rtc = createWebRtcTransport({
        role: 'GUEST',
        manualMode: true,
        localSide: 'AWAY',
        localDisplayName: profile.displayName,
        localLineup: lineup,
      });
      rtcTransportRef.current = rtc;
      const reply = await rtc.acceptManualInvite(manualRemoteInput.trim());
      setManualReplyCode(reply.encoded);
      setBusyStatus('Send Reply QR/code back to Host — waiting for connection…');
      await attachTransport(rtc);
      const unsub = rtc.subscribe((evt) => {
        if (evt.type === 'CONNECTION_STATUS' && evt.status === 'CONNECTED') {
          unsub();
          setScreen('MATCH');
        }
      });
    } catch (err) {
      setBusyStatus(null);
      showToast(err instanceof Error ? err.message : 'Invalid invite bundle.', 'ERROR');
    }
  };

  const handleAcceptManualReply = async () => {
    if (!rtcTransportRef.current || !manualRemoteInput.trim()) return;
    try {
      setBusyStatus('Completing P2P handshake…');
      await rtcTransportRef.current.acceptManualReply(manualRemoteInput.trim());
      await attachTransport(rtcTransportRef.current);
      setScreen('MATCH');
    } catch (err) {
      setBusyStatus(null);
      showToast(err instanceof Error ? err.message : 'Invalid reply bundle.', 'ERROR');
    }
  };

  const handleWebRtcRelay = async (role: 'HOST' | 'GUEST') => {
    const code = (rtcRoomCode || String(100000 + Math.floor(Math.random() * 899999))).slice(0, 6);
    if (role === 'GUEST' && rtcRoomCode.replace(/\D/g, '').length !== 6) {
      showToast('Enter the 6-digit relay room code.', 'WARNING');
      return;
    }
    try {
      setRtcRoomCode(code);
      setBusyStatus(role === 'HOST' ? `Hosting WebRTC relay room ${code}…` : `Joining relay room ${code}…`);
      const stadium = STADIUM_CATALOG.find((s) => s.id === stadiumId) ?? STADIUM_CATALOG[0]!;
      const lineup = buildUserTeamLineup(
        profile,
        role === 'HOST' ? 'HOME' : 'AWAY',
        fairPlayMode === 'EQUALIZED_PRO'
      );
      const config: MatchConfig | undefined =
        role === 'HOST'
          ? {
              matchId: `rtc-relay-${code}-${Date.now()}`,
              seed: hashStringToSeed(`rtc:${code}:${Date.now()}`),
              format,
              playMode: 'WEBRTC',
              fairPlayMode,
              stadiumId: stadium.id,
              pitchType: stadium.pitchType,
              timeOfDay: stadium.defaultTimeOfDay,
              homeTeam: lineup,
              awayTeam: buildUserTeamLineup(profile, 'AWAY', true),
            }
          : undefined;
      const rtc = createWebRtcTransport({
        role,
        roomCode: code,
        localSide: role === 'HOST' ? 'HOME' : 'AWAY',
        config,
        localDisplayName: profile.displayName,
        localLineup: lineup,
      });
      await attachTransport(rtc);
      setScreen('MATCH');
    } catch (err) {
      setBusyStatus(null);
      showToast(err instanceof Error ? err.message : 'WebRTC relay failed.', 'ERROR');
    }
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
      showToast('Copied to clipboard!', 'SUCCESS');
    } catch {
      showToast('Copy failed — select text manually.', 'WARNING');
    }
  };

  const qrData = manualInviteCode
    ? buildQrSvgPath(manualInviteCode, 2)
    : manualReplyCode
      ? buildQrSvgPath(manualReplyCode, 2)
      : null;

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="1V1 ARENA LOBBY" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* ELO Badge + Quick Links */}
        <div className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 flex items-center justify-between">
          <div>
            <span
              className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold text-broadcast-950 uppercase"
              style={{ backgroundColor: divMeta.color }}
            >
              {divMeta.label}
            </span>
            <p className="font-display font-extrabold text-[22px] text-chalk leading-tight tabular-nums mt-0.5">
              {profile.elo} ELO
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setScreen('TOURNAMENT')}
              className="btn-detent btn-slate h-9 px-2.5 rounded-chip font-mono text-[9px] font-bold uppercase flex items-center gap-1"
            >
              <Award className="h-3.5 w-3.5 text-willow-gold" />
              CUP
            </button>
            <button
              type="button"
              onClick={() => setScreen('LEADERBOARD')}
              className="btn-detent btn-slate h-9 px-2.5 rounded-chip font-mono text-[9px] font-bold uppercase flex items-center gap-1"
            >
              <ListOrdered className="h-3.5 w-3.5 text-hawkeye-cyan" />
              TOP 50
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-control bg-broadcast-950 border border-border-subtle">
          <button
            type="button"
            data-testid="arena-tab-socket"
            onClick={() => setTab('SOCKET')}
            className={`btn-detent h-9 rounded-chip font-display font-bold text-[15px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 ${
              tab === 'SOCKET' ? 'bg-broadcast-700 text-chalk' : 'text-chalk-muted'
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-willow-gold" />
            ONLINE SERVER
          </button>
          <button
            type="button"
            data-testid="arena-tab-webrtc"
            onClick={() => setTab('WEBRTC')}
            className={`btn-detent h-9 rounded-chip font-display font-bold text-[15px] tracking-[0.04em] uppercase flex items-center justify-center gap-1.5 ${
              tab === 'WEBRTC' ? 'bg-broadcast-700 text-chalk' : 'text-chalk-muted'
            }`}
          >
            <Wifi className="h-3.5 w-3.5 text-hawkeye-cyan" />
            WEBRTC P2P
          </button>
        </div>

        {/* Shared Format & Fair-Play settings */}
        <div className="rounded-control bg-broadcast-950 border border-border-subtle p-2.5 space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            {(['SUPER_OVER', 'FIVE_OVER', 'T20'] as MatchFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`h-8 rounded-chip font-mono text-[9px] font-bold uppercase border ${
                  format === fmt
                    ? 'bg-broadcast-700 border-willow-gold text-chalk'
                    : 'bg-broadcast-900 border-border-subtle text-chalk-muted'
                }`}
              >
                {FORMAT_CONFIGS[fmt].label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              data-testid="arena-fairplay-toggle"
              onClick={() =>
                setFairPlayMode((m) => (m === 'EQUALIZED_PRO' ? 'MY_SQUAD' : 'EQUALIZED_PRO'))
              }
              className="btn-detent flex-1 h-8 rounded-chip bg-broadcast-800 border border-border-subtle px-2 flex items-center justify-center gap-1.5 font-mono text-[9px] font-bold uppercase text-chalk"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-umpire-green" />
              {fairPlayMode === 'EQUALIZED_PRO' ? 'EQUALIZED PRO (FAIR)' : 'MY SQUAD LEVELS'}
            </button>
            <select
              value={stadiumId}
              onChange={(e) => setStadiumId(e.target.value as typeof stadiumId)}
              className="h-8 rounded-chip bg-broadcast-800 border border-border-subtle px-2 font-mono text-[9px] font-bold text-chalk uppercase focus:outline-none"
              aria-label="Select stadium"
            >
              {unlockedStadiums.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.city}
                </option>
              ))}
            </select>
          </div>
        </div>

        {busyStatus && (
          <div className="rounded-control bg-broadcast-800 border border-hawkeye-cyan/50 px-3 py-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold text-hawkeye-cyan">
              {busyStatus}
            </span>
            <button
              type="button"
              onClick={cleanupSocketLobby}
              className="font-mono text-[9px] font-bold text-out-scarlet-text uppercase shrink-0"
            >
              CANCEL
            </button>
          </div>
        )}

        {tab === 'SOCKET' ? (
          <div className="space-y-3">
            {/* Quick Queue */}
            <button
              type="button"
              data-testid="arena-quick-queue-btn"
              onClick={() => void handleQuickQueue()}
              className={`btn-detent w-full h-13 rounded-control font-display font-extrabold text-[19px] tracking-[0.06em] uppercase flex items-center justify-center gap-2 ${
                queueActive ? 'btn-danger' : 'btn-gold'
              }`}
            >
              <Users className="h-4 w-4" />
              {queueActive ? 'LEAVE ELO QUEUE' : 'QUICK RANKED MATCH (1.5× REWARDS)'}
            </button>

            {/* 6-Digit Private Room Create / Join */}
            <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-[16px] uppercase text-chalk tracking-[0.05em]">
                  6-DIGIT PRIVATE ROOM
                </h2>
                <button
                  type="button"
                  id="arena-create-room-btn"
                  data-testid="arena-create-room-btn"
                  onClick={() => void handleCreateRoom()}
                  className="btn-detent btn-slate h-8 px-3 rounded-chip font-mono text-[10px] font-bold uppercase text-willow-gold"
                >
                  CREATE ROOM
                </button>
              </div>

              {hostedRoomCode && (
                <div
                  data-testid="arena-hosted-room-code"
                  className="rounded-control bg-broadcast-900 border border-willow-gold/60 p-3 text-center"
                >
                  <p className="font-mono text-[9px] text-chalk-dim uppercase mb-1">
                    SHARE CODE WITH OPPONENT
                  </p>
                  <div className="flex items-center justify-center gap-1.5">
                    {hostedRoomCode.split('').map((digit, i) => (
                      <span
                        key={i}
                        className="inline-flex h-10 w-8 items-center justify-center rounded-chip bg-broadcast-950 border border-broadcast-600 font-mono font-bold text-[20px] text-willow-gold tabular-nums"
                      >
                        {digit}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(hostedRoomCode, 'room')}
                    className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-hawkeye-cyan uppercase"
                  >
                    {copiedKey === 'room' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === 'room' ? 'COPIED' : 'COPY CODE'}
                  </button>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={roomCodeInput}
                  data-testid="arena-join-room-input"
                  onChange={(e) => setRoomCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="flex-1 h-11 px-3 rounded-control bg-broadcast-900 border border-broadcast-600 font-mono font-bold text-[16px] tracking-[0.25em] text-center text-chalk tabular-nums focus:outline-none focus:border-willow-gold"
                />
                <button
                  type="button"
                  id="arena-join-room-btn"
                  data-testid="arena-join-room-btn"
                  onClick={() => void handleJoinRoom()}
                  className="btn-detent btn-success h-11 px-4 rounded-control font-display font-extrabold text-[17px] tracking-[0.05em] uppercase"
                >
                  JOIN
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* WebRTC P2P Section */
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setRtcSubMode('MANUAL')}
                className={`h-8 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                  rtcSubMode === 'MANUAL'
                    ? 'bg-broadcast-700 border-hawkeye-cyan text-chalk'
                    : 'bg-broadcast-950 border-border-subtle text-chalk-muted'
                }`}
              >
                ZERO-SERVER QR/SDP
              </button>
              <button
                type="button"
                onClick={() => setRtcSubMode('RELAY')}
                className={`h-8 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                  rtcSubMode === 'RELAY'
                    ? 'bg-broadcast-700 border-hawkeye-cyan text-chalk'
                    : 'bg-broadcast-950 border-border-subtle text-chalk-muted'
                }`}
              >
                6-DIGIT RELAY
              </button>
            </div>

            {rtcSubMode === 'MANUAL' ? (
              <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-hawkeye-cyan" />
                  <h2 className="font-display font-bold text-[16px] uppercase text-chalk">
                    MANUAL SDP INVITE & QR CODE
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="webrtc-create-invite-btn"
                  onClick={() => void handleCreateManualInvite()}
                  className="btn-detent btn-gold w-full h-10 rounded-control font-display font-bold text-[16px] uppercase"
                >
                  1. GENERATE HOST INVITE + QR
                </button>

                {qrData && (
                  <div className="flex flex-col items-center rounded-control bg-broadcast-900 border border-border-subtle p-3 gap-2">
                    <div className="rounded-control bg-chalk p-2 shadow-panel">
                      <svg
                        viewBox={qrData.viewBox}
                        className="w-[148px] h-[148px]"
                        data-testid="webrtc-qr-svg"
                        shapeRendering="crispEdges"
                      >
                        <rect width="100%" height="100%" fill="#f4f7f5" />
                        <path d={qrData.path} fill="#0a151c" />
                      </svg>
                    </div>
                    {qrData.truncated && (
                      <p className="font-mono text-[8px] text-floodlight uppercase text-center">
                        SDP exceeds QR v20 capacity — copy compressed text below for full handshake.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(manualInviteCode || manualReplyCode, 'sdp')
                      }
                      className="btn-detent btn-slate h-8 px-3 rounded-chip font-mono text-[10px] font-bold uppercase flex items-center gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      COPY {manualInviteCode ? 'INVITE' : 'REPLY'} CODE
                    </button>
                  </div>
                )}

                <textarea
                  value={manualRemoteInput}
                  onChange={(e) => setManualRemoteInput(e.target.value)}
                  rows={2}
                  placeholder="Paste peer Invite or Reply code (PC1Z.…)"
                  className="w-full rounded-control bg-broadcast-900 border border-broadcast-600 p-2 font-mono text-[10px] text-chalk focus:outline-none focus:border-hawkeye-cyan"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!manualRemoteInput.trim()}
                    onClick={() => void handleAcceptManualInvite()}
                    className="btn-detent btn-slate h-9 rounded-control font-mono text-[10px] font-bold uppercase"
                  >
                    JOIN AS GUEST
                  </button>
                  <button
                    type="button"
                    disabled={!manualRemoteInput.trim() || !rtcTransportRef.current}
                    onClick={() => void handleAcceptManualReply()}
                    className="btn-detent btn-success h-9 rounded-control font-mono text-[10px] font-bold uppercase"
                  >
                    APPLY REPLY
                  </button>
                </div>
              </section>
            ) : (
              <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 space-y-2.5">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={rtcRoomCode}
                  onChange={(e) => setRtcRoomCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit relay code"
                  className="w-full h-11 px-3 rounded-control bg-broadcast-900 border border-broadcast-600 font-mono font-bold text-[16px] tracking-[0.25em] text-center text-chalk"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleWebRtcRelay('HOST')}
                    className="btn-detent btn-gold h-10 rounded-control font-display font-bold text-[16px] uppercase"
                  >
                    HOST P2P
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleWebRtcRelay('GUEST')}
                    className="btn-detent btn-success h-10 rounded-control font-display font-bold text-[16px] uppercase"
                  >
                    JOIN P2P
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
