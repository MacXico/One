import { useState } from 'react';
import { ChevronRight, Flame, PackageOpen, Play, Trophy, Users, Award, ListOrdered, Wifi } from 'lucide-react';
import {
  getBatById,
  getStadiumById,
  hashStringToSeed,
  type MatchConfig,
} from '@pitchcraft/engine';
import { createLocalAiTransport } from '../transport/localAiTransport';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import {
  CRATE_META,
  DIVISION_META,
  PITCH_LABELS,
  buildAiTeamLineup,
  buildUserTeamLineup,
} from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { StadiumSilhouetteBanner } from '../components/Icons';

export function HomeScreen() {
  const profile = useProfileStore((s) => s.profile);
  const claimCrate = useProfileStore((s) => s.claimCrate);
  const setScreen = useMatchStore((s) => s.setScreen);
  const updateSetupDefaults = useMatchStore((s) => s.updateSetupDefaults);
  const attachTransport = useMatchStore((s) => s.attachTransport);
  const showToast = useMatchStore((s) => s.showToast);
  const [instantLaunching, setInstantLaunching] = useState(false);

  const stadium = getStadiumById(profile.preferredStadiumId);
  const bat = getBatById(profile.equippedBatId);
  const batProg = profile.ownedBats[profile.equippedBatId];
  const divMeta = DIVISION_META[profile.division];
  const pitchMeta = PITCH_LABELS[stadium.pitchType];
  const nextCrate = profile.pendingCrates[0] ?? null;

  const launchMode = (playMode: 'AI' | 'PASS_AND_PLAY' | 'WEBRTC' | 'SOCKET') => {
    if (playMode === 'WEBRTC' || playMode === 'SOCKET') {
      updateSetupDefaults({ playMode, stadiumId: profile.preferredStadiumId });
      setScreen('ARENA');
      return;
    }
    updateSetupDefaults({
      playMode,
      stadiumId: profile.preferredStadiumId,
      pitchType: stadium.pitchType,
    });
    setScreen('SETUP');
  };

  const launchInstantSuperOver = async () => {
    if (instantLaunching) return;
    setInstantLaunching(true);
    try {
      const nowIso = new Date().toISOString();
      const matchId = `m-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const seed = hashStringToSeed(`${matchId}:${profile.playerId}:${nowIso}`);
      const config: MatchConfig = {
        matchId,
        seed,
        format: 'SUPER_OVER',
        playMode: 'AI',
        fairPlayMode: 'MY_SQUAD',
        aiDifficulty: 'ROOKIE',
        stadiumId: stadium.id,
        pitchType: stadium.pitchType,
        timeOfDay: 'DYNAMIC_DUSK_TO_NIGHT',
        homeTeam: buildUserTeamLineup(profile, 'HOME', false),
        awayTeam: buildAiTeamLineup('AWAY', 'ROOKIE', false),
      };
      updateSetupDefaults({
        format: 'SUPER_OVER',
        playMode: 'AI',
        aiDifficulty: 'ROOKIE',
        stadiumId: stadium.id,
        pitchType: stadium.pitchType,
      });
      await attachTransport(createLocalAiTransport({ config, localSide: 'HOME' }));
      setScreen('MATCH');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start match.', 'ERROR');
    } finally {
      setInstantLaunching(false);
    }
  };

  const quickFormat = (format: 'SUPER_OVER' | 'FIVE_OVER' | 'T20') => {
    if (format === 'SUPER_OVER') {
      void launchInstantSuperOver();
      return;
    }
    updateSetupDefaults({
      format,
      playMode: 'AI',
      stadiumId: profile.preferredStadiumId,
      pitchType: stadium.pitchType,
    });
    setScreen('SETUP');
  };

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="PITCHCRAFT" showMonogram />

      <main className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3.5 scrollbar-thin">
        {/* Clean Hero Venue Card — ONE clear focal CTA + 1-tap format pills */}
        <section className="relative rounded-panel overflow-hidden border border-broadcast-700 bg-broadcast-950 shadow-stage">
          <div className="h-[180px] w-full relative">
            <StadiumSilhouetteBanner stadiumId={stadium.id} />
            <div className="absolute inset-0 bg-gradient-to-t from-broadcast-950 via-broadcast-950/35 to-broadcast-950/15" />

            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <span
                className="rounded-chip px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.04em]"
                style={{ backgroundColor: divMeta.color, color: '#0a151c' }}
              >
                {divMeta.label}
              </span>
              <span className="rounded-chip bg-broadcast-950/80 border border-white/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-chalk tabular-nums">
                {profile.trophies.toLocaleString()} TR
              </span>
            </div>

            {profile.currentWinStreak > 0 && (
              <div className="absolute top-3 right-3 flex items-center gap-1 rounded-chip bg-broadcast-950/85 border border-willow-gold/40 px-2 py-0.5">
                <Flame className="h-3 w-3 text-willow-gold" />
                <span className="font-mono text-[9px] font-bold text-willow-gold tabular-nums">
                  {profile.currentWinStreak} WIN STREAK
                </span>
              </div>
            )}

            <div className="absolute bottom-3 left-3.5 right-3.5">
              <p className="font-mono text-[9px] font-semibold tracking-[0.1em] uppercase text-willow-gold leading-none">
                {stadium.city} · {pitchMeta.short} Pitch
              </p>
              <h2 className="font-display font-extrabold text-[22px] sm:text-[24px] tracking-[0.015em] uppercase text-chalk leading-tight mt-0.5">
                {stadium.name}
              </h2>
            </div>
          </div>

          <div className="p-3 bg-broadcast-950 border-t border-white/6 space-y-2.5">
            <button
              type="button"
              id="home-play-match-btn"
              data-testid="home-play-match-btn"
              onClick={() => launchMode('AI')}
              className="btn-detent btn-gold w-full h-13 rounded-control font-display font-extrabold text-[22px] tracking-[0.07em] uppercase flex items-center justify-center gap-2 shadow-panel"
            >
              <Play className="h-5 w-5 fill-current" />
              PLAY MATCH
            </button>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="home-quick-superover-btn"
                disabled={instantLaunching}
                onClick={() => quickFormat('SUPER_OVER')}
                className="btn-detent h-9 rounded-chip bg-broadcast-800 border border-willow-gold/55 font-sans text-[11px] font-semibold text-willow-gold hover:bg-broadcast-700"
              >
                {instantLaunching ? 'Starting…' : '1-Tap Over'}
              </button>
              <button
                type="button"
                onClick={() => quickFormat('FIVE_OVER')}
                className="btn-detent h-9 rounded-chip bg-broadcast-800 border border-border-subtle font-sans text-[11px] font-semibold text-chalk-secondary hover:text-chalk hover:border-willow-gold/60"
              >
                5 Overs
              </button>
              <button
                type="button"
                onClick={() => quickFormat('T20')}
                className="btn-detent h-9 rounded-chip bg-broadcast-800 border border-border-subtle font-sans text-[11px] font-semibold text-chalk-secondary hover:text-chalk hover:border-willow-gold/60"
              >
                Full T20
              </button>
            </div>
          </div>
        </section>

        {/* Unclaimed Victory Crate Banner (shown only when a crate is waiting) */}
        {nextCrate && (
          <button
            type="button"
            id="home-claim-crate-btn"
            data-testid="home-claim-crate-btn"
            onClick={() => void claimCrate(nextCrate.crateId)}
            className="btn-detent w-full rounded-panel bg-broadcast-800 border border-willow-gold/70 p-3 flex items-center justify-between gap-3 text-left shadow-panel"
            style={{
              borderLeftWidth: '4px',
              borderLeftColor: CRATE_META[nextCrate.crateType].accent,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-control bg-broadcast-950 border border-willow-gold/40 shrink-0">
                <PackageOpen className="h-5 w-5 text-willow-gold" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-willow-gold leading-none">
                  {profile.pendingCrates.length} REWARD READY
                </p>
                <p className="font-display font-extrabold text-[19px] uppercase text-chalk leading-tight truncate">
                  {CRATE_META[nextCrate.crateType].label}
                </p>
              </div>
            </div>
            <span className="rounded-chip bg-willow-gold px-3 py-1.5 font-display font-bold text-[13px] tracking-[0.05em] uppercase text-broadcast-950 shrink-0">
              OPEN
            </span>
          </button>
        )}

        {/* Friendly Play Modes — Clear Plain-English Labels */}
        <section>
          <p className="font-sans text-[11px] font-semibold tracking-[0.06em] uppercase text-chalk-dim mb-2 px-0.5">
            Play with Friends or Solo
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="mode-btn-local"
              onClick={() => launchMode('PASS_AND_PLAY')}
              className="btn-detent rounded-panel bg-broadcast-800/90 border border-border-subtle p-3.5 text-left hover:bg-broadcast-700"
            >
              <Users className="h-5 w-5 text-umpire-green mb-2" />
              <p className="font-display font-bold text-[18px] uppercase text-chalk leading-none">
                Same Phone
              </p>
              <p className="font-sans text-[11px] text-chalk-muted mt-1">
                Pass &amp; play 1v1
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-socket"
              onClick={() => launchMode('SOCKET')}
              className="btn-detent rounded-panel bg-broadcast-800/90 border border-border-subtle p-3.5 text-left hover:bg-broadcast-700"
            >
              <Trophy className="h-5 w-5 text-floodlight mb-2" />
              <p className="font-display font-bold text-[18px] uppercase text-chalk leading-none">
                Online 1v1
              </p>
              <p className="font-sans text-[11px] text-chalk-muted mt-1">
                Room code &amp; ranked
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-ai"
              onClick={() => launchMode('AI')}
              className="btn-detent rounded-panel bg-broadcast-800/90 border border-border-subtle p-3.5 text-left hover:bg-broadcast-700"
            >
              <Play className="h-5 w-5 text-willow-gold mb-2" />
              <p className="font-display font-bold text-[18px] uppercase text-chalk leading-none">
                Quick AI
              </p>
              <p className="font-sans text-[11px] text-chalk-muted mt-1">
                Rookie to Legend
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-webrtc"
              onClick={() => launchMode('WEBRTC')}
              className="btn-detent rounded-panel bg-broadcast-800/90 border border-border-subtle p-3.5 text-left hover:bg-broadcast-700"
            >
              <Wifi className="h-5 w-5 text-hawkeye-cyan mb-2" />
              <p className="font-display font-bold text-[18px] uppercase text-chalk leading-none">
                Direct Duel
              </p>
              <p className="font-sans text-[11px] text-chalk-muted mt-1">
                Share invite or QR
              </p>
            </button>
          </div>
        </section>

        {/* Knockout Cup + Compact Rankings & Gear row */}
        <section className="space-y-2 pb-1">
          <button
            type="button"
            data-testid="home-tournament-btn"
            onClick={() => setScreen('TOURNAMENT')}
            className="btn-detent w-full rounded-panel bg-broadcast-950 border border-willow-gold/30 px-3.5 py-3 flex items-center justify-between hover:bg-broadcast-800"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-control bg-willow-gold-muted flex items-center justify-center shrink-0">
                <Award className="h-5 w-5 text-willow-gold" />
              </div>
              <div className="text-left min-w-0">
                <p className="font-display font-bold text-[17px] uppercase text-chalk leading-none">
                  Knockout Cup
                </p>
                <p className="font-sans text-[11px] text-chalk-muted mt-0.5 truncate">
                  4-match trophy run · Win Legend Blade
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-chalk-dim shrink-0" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="home-leaderboard-btn"
              onClick={() => setScreen('LEADERBOARD')}
              className="btn-detent rounded-panel bg-broadcast-950 border border-border-subtle px-3 py-2.5 flex items-center gap-2 text-left hover:bg-broadcast-800"
            >
              <ListOrdered className="h-4 w-4 text-hawkeye-cyan shrink-0" />
              <div className="min-w-0">
                <p className="font-display font-bold text-[15px] uppercase text-chalk leading-none">
                  Rankings
                </p>
                <p className="font-mono text-[9px] text-chalk-dim mt-0.5 tabular-nums">
                  {profile.totalWins}W – {profile.totalLosses}L
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setScreen('BATS')}
              className="btn-detent rounded-panel bg-broadcast-950 border border-border-subtle px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-broadcast-800"
            >
              <div className="min-w-0">
                <p className="font-display font-bold text-[15px] uppercase text-chalk leading-none">
                  Bat Gear
                </p>
                <p className="font-mono text-[9px] text-willow-gold mt-0.5 truncate">
                  LV {batProg?.level ?? 1} · {(bat.name.replace('Classic ', '').split(' ')[0] ?? 'BAT').toUpperCase()}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-chalk-dim shrink-0" />
            </button>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
