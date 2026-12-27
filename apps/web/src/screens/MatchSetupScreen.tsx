import { useState } from 'react';
import { Lock, Play, ShieldCheck, Sun, Sunset, Moon, Clock } from 'lucide-react';
import {
  FORMAT_CONFIGS,
  STADIUM_CATALOG,
  hashStringToSeed,
  isStadiumUnlocked,
  type AiDifficulty,
  type FairPlayMode,
  type MatchConfig,
  type MatchFormat,
  type PlayMode,
  type TimeOfDay,
} from '@pitchcraft/engine';
import { createLocalAiTransport } from '../transport/localAiTransport';
import { createPassAndPlayTransport } from '../transport/passAndPlayTransport';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { PITCH_LABELS, buildAiTeamLineup, buildUserTeamLineup } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { StadiumSilhouetteBanner } from '../components/Icons';

const FORMATS: readonly MatchFormat[] = ['SUPER_OVER', 'FIVE_OVER', 'T20'];
const DIFFICULTIES: readonly AiDifficulty[] = ['ROOKIE', 'CLUB', 'PRO', 'LEGEND'];
const PLAY_MODES: ReadonlyArray<{ id: PlayMode; label: string }> = [
  { id: 'AI', label: 'VS AI' },
  { id: 'PASS_AND_PLAY', label: 'PASS & PLAY' },
  { id: 'WEBRTC', label: 'WEBRTC' },
  { id: 'SOCKET', label: 'ONLINE' },
];
const TIMES: ReadonlyArray<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'DAY', label: 'DAY', icon: Sun },
  { id: 'DUSK', label: 'DUSK', icon: Sunset },
  { id: 'NIGHT', label: 'NIGHT', icon: Moon },
  { id: 'DYNAMIC_DUSK_TO_NIGHT', label: 'DYNAMIC', icon: Clock },
];

export function MatchSetupScreen() {
  const profile = useProfileStore((s) => s.profile);
  const setupDefaults = useMatchStore((s) => s.setupDefaults);
  const updateSetupDefaults = useMatchStore((s) => s.updateSetupDefaults);
  const setScreen = useMatchStore((s) => s.setScreen);
  const attachTransport = useMatchStore((s) => s.attachTransport);
  const showToast = useMatchStore((s) => s.showToast);

  const [launching, setLaunching] = useState(false);

  const selectedStadium =
    STADIUM_CATALOG.find((s) => s.id === setupDefaults.stadiumId) ?? STADIUM_CATALOG[0]!;

  const handleLaunch = async () => {
    if (setupDefaults.playMode === 'WEBRTC' || setupDefaults.playMode === 'SOCKET') {
      setScreen('ARENA');
      return;
    }

    setLaunching(true);
    try {
      const equalized = setupDefaults.fairPlayMode === 'EQUALIZED_PRO';
      const nowIso = new Date().toISOString();
      const matchId = `m-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const seed = hashStringToSeed(`${matchId}:${profile.playerId}:${nowIso}`);

      const homeTeam = buildUserTeamLineup(profile, 'HOME', equalized);
      const awayTeam =
        setupDefaults.playMode === 'PASS_AND_PLAY'
          ? buildAiTeamLineup('AWAY', 'CLUB', equalized, 'Player 2 XI')
          : buildAiTeamLineup('AWAY', setupDefaults.aiDifficulty, equalized);

      const config: MatchConfig = {
        matchId,
        seed,
        format: setupDefaults.format,
        playMode: setupDefaults.playMode,
        fairPlayMode: setupDefaults.fairPlayMode,
        aiDifficulty: setupDefaults.playMode === 'AI' ? setupDefaults.aiDifficulty : undefined,
        stadiumId: selectedStadium.id,
        pitchType: selectedStadium.pitchType,
        timeOfDay: setupDefaults.timeOfDay,
        homeTeam,
        awayTeam,
        drsReviewsOverride:
          setupDefaults.format === 'SUPER_OVER' && setupDefaults.drsEnabledForSuperOver
            ? 1
            : undefined,
      };

      const transport =
        setupDefaults.playMode === 'PASS_AND_PLAY'
          ? createPassAndPlayTransport({ config, localSide: 'HOME' })
          : createLocalAiTransport({ config, localSide: 'HOME' });

      await attachTransport(transport);
      setScreen('MATCH');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start match.', 'ERROR');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="MATCH SETUP" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5 scrollbar-thin">
        {/* Format */}
        <section>
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-1.5">
            MATCH FORMAT
          </p>
          <div className="grid grid-cols-3 gap-2">
            {FORMATS.map((fmt) => {
              const cfg = FORMAT_CONFIGS[fmt];
              const active = setupDefaults.format === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  data-testid={`setup-format-${fmt.toLowerCase()}`}
                  onClick={() => updateSetupDefaults({ format: fmt })}
                  className={`btn-detent rounded-control p-2.5 border text-left ${
                    active
                      ? 'bg-broadcast-700 border-willow-gold text-chalk'
                      : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
                  }`}
                >
                  <p className="font-display font-bold text-[15px] uppercase leading-tight">
                    {cfg.label}
                  </p>
                  <p className="font-mono text-[9px] text-willow-gold mt-0.5 tabular-nums">
                    +{cfg.winCoins} C · +{cfg.winTrophies} TR
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Play Mode */}
        <section>
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-1.5">
            PLAY MODE
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {PLAY_MODES.map((m) => {
              const active = setupDefaults.playMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`setup-mode-${m.id.toLowerCase()}`}
                  onClick={() => updateSetupDefaults({ playMode: m.id })}
                  className={`btn-detent h-10 rounded-control px-1 font-mono text-[10px] font-bold uppercase border ${
                    active
                      ? 'bg-broadcast-700 border-willow-gold text-chalk'
                      : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* AI Difficulty */}
        {setupDefaults.playMode === 'AI' && (
          <section>
            <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-1.5">
              AI DIFFICULTY
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {DIFFICULTIES.map((diff) => {
                const active = setupDefaults.aiDifficulty === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    data-testid={`setup-ai-${diff.toLowerCase()}`}
                    onClick={() => updateSetupDefaults({ aiDifficulty: diff })}
                    className={`btn-detent h-9 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                      active
                        ? 'bg-broadcast-700 border-hawkeye-cyan text-chalk'
                        : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                    }`}
                  >
                    {diff}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Fair-Play Toggle */}
        <section>
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-1.5">
            COMPETITIVE FAIR-PLAY
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(['MY_SQUAD', 'EQUALIZED_PRO'] as FairPlayMode[]).map((fp) => {
              const active = setupDefaults.fairPlayMode === fp;
              return (
                <button
                  key={fp}
                  type="button"
                  data-testid={`setup-fairplay-${fp.toLowerCase()}`}
                  onClick={() => updateSetupDefaults({ fairPlayMode: fp })}
                  className={`btn-detent rounded-control p-2.5 border text-left flex items-center gap-2 ${
                    active
                      ? 'bg-broadcast-700 border-umpire-green text-chalk'
                      : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                  }`}
                >
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${active ? 'text-umpire-green' : 'text-chalk-dim'}`}
                  />
                  <div>
                    <p className="font-display font-bold text-[14px] uppercase leading-none">
                      {fp === 'MY_SQUAD' ? 'MY SQUAD' : 'EQUALIZED PRO'}
                    </p>
                    <p className="font-mono text-[8px] text-chalk-dim uppercase mt-0.5">
                      {fp === 'MY_SQUAD' ? 'YOUR LEVELS & BAT' : 'ALL STATS LOCKED LV 5'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Stadium selector strip */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted">
              VENUE
            </p>
            <span
              className="font-mono text-[10px] font-bold uppercase"
              style={{ color: PITCH_LABELS[selectedStadium.pitchType].color }}
            >
              {PITCH_LABELS[selectedStadium.pitchType].short}
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
            {STADIUM_CATALOG.map((st) => {
              const unlocked = isStadiumUnlocked(st.id, profile);
              const active = setupDefaults.stadiumId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!unlocked}
                  data-testid={`setup-stadium-${st.id.toLowerCase()}`}
                  onClick={() => updateSetupDefaults({ stadiumId: st.id, pitchType: st.pitchType })}
                  className={`btn-detent relative shrink-0 w-[148px] rounded-control overflow-hidden border text-left ${
                    !unlocked
                      ? 'opacity-50 border-border-subtle cursor-not-allowed'
                      : active
                        ? 'border-willow-gold bg-broadcast-800'
                        : 'border-border-subtle bg-broadcast-950'
                  }`}
                >
                  <div className="h-[62px] w-full relative">
                    <StadiumSilhouetteBanner stadiumId={st.id} />
                    {!unlocked && (
                      <div className="absolute inset-0 bg-broadcast-950/75 flex items-center justify-center">
                        <Lock className="h-4 w-4 text-chalk-muted" />
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="font-display font-bold text-[13px] uppercase text-chalk leading-none truncate">
                      {st.name}
                    </p>
                    <p className="font-mono text-[9px] text-chalk-dim mt-0.5 tabular-nums">
                      {st.straightBoundaryM}m / {st.squareBoundaryM}m
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Time of Day */}
        <section>
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-1.5">
            LIGHTING & DEW
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {TIMES.map(({ id, label, icon: Icon }) => {
              const active = setupDefaults.timeOfDay === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`setup-time-${id.toLowerCase()}`}
                  onClick={() => updateSetupDefaults({ timeOfDay: id })}
                  className={`btn-detent h-11 rounded-control flex flex-col items-center justify-center gap-0.5 border ${
                    active
                      ? 'bg-broadcast-700 border-willow-gold text-willow-gold'
                      : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="font-mono text-[9px] font-bold uppercase leading-none">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Super Over DRS Friendly Toggle */}
        {setupDefaults.format === 'SUPER_OVER' && (
          <label className="flex items-center justify-between rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5 cursor-pointer">
            <div>
              <p className="font-sans text-[12px] font-semibold text-chalk">
                Enable DRS in Super Over (1 Review)
              </p>
              <p className="font-mono text-[9px] text-chalk-dim uppercase">
                Standard Super Over uses 0 reviews
              </p>
            </div>
            <input
              type="checkbox"
              data-testid="setup-superover-drs-toggle"
              checked={setupDefaults.drsEnabledForSuperOver}
              onChange={(e) => updateSetupDefaults({ drsEnabledForSuperOver: e.target.checked })}
              className="h-4 w-4 accent-willow-gold"
            />
          </label>
        )}
      </main>

      <footer className="shrink-0 p-3 bg-broadcast-950 border-t border-broadcast-700 pb-safe">
        <button
          type="button"
          id="setup-start-match-btn"
          data-testid="setup-start-match-btn"
          disabled={launching}
          onClick={() => void handleLaunch()}
          className="btn-detent btn-gold w-full h-13 rounded-control font-display font-extrabold text-[20px] tracking-[0.06em] uppercase flex items-center justify-center gap-2"
        >
          <Play className="h-4 w-4 fill-current" />
          {launching
            ? 'LOADING STADIUM…'
            : setupDefaults.playMode === 'WEBRTC' || setupDefaults.playMode === 'SOCKET'
              ? 'ENTER MULTIPLAYER LOBBY'
              : 'START MATCH'}
        </button>
      </footer>
    </div>
  );
}
