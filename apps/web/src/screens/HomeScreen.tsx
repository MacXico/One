import { ChevronRight, Flame, PackageOpen, Play, Trophy, Users, Wifi, Award, ListOrdered } from 'lucide-react';
import { getBatById, getStadiumById } from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { CRATE_META, DIVISION_META, PITCH_LABELS } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { StadiumSilhouetteBanner } from '../components/Icons';

export function HomeScreen() {
  const profile = useProfileStore((s) => s.profile);
  const claimCrate = useProfileStore((s) => s.claimCrate);
  const setScreen = useMatchStore((s) => s.setScreen);
  const updateSetupDefaults = useMatchStore((s) => s.updateSetupDefaults);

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

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="PITCHCRAFT" showMonogram />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* Hero Stadium Preview Card */}
        <section className="relative rounded-panel overflow-hidden border border-broadcast-700 bg-broadcast-950 shadow-panel">
          <div className="h-[154px] w-full relative">
            <StadiumSilhouetteBanner stadiumId={stadium.id} />
            <div className="absolute inset-0 bg-gradient-to-t from-broadcast-950 via-broadcast-950/35 to-transparent" />
            <div className="absolute top-2.5 left-3 flex items-center gap-2">
              <span
                className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                style={{ backgroundColor: divMeta.color, color: '#0a151c' }}
              >
                {divMeta.label}
              </span>
              <span className="rounded-chip bg-broadcast-950/85 border border-border-default px-1.5 py-0.5 font-mono text-[9px] font-semibold text-chalk tabular-nums">
                {profile.trophies.toLocaleString()} TR
              </span>
            </div>
            <div className="absolute top-2.5 right-3 flex items-center gap-1 rounded-chip bg-broadcast-950/85 border border-border-default px-2 py-0.5">
              <Flame className="h-3 w-3 text-willow-gold" />
              <span className="font-mono text-[9px] font-bold text-chalk tabular-nums">
                {profile.currentWinStreak} STREAK
              </span>
            </div>
            <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display font-bold text-[11px] tracking-[0.12em] uppercase text-willow-gold leading-none">
                  HOME VENUE · {pitchMeta.short}
                </p>
                <h2 className="font-display font-extrabold text-[26px] tracking-[0.02em] uppercase text-chalk leading-[0.95] truncate mt-0.5">
                  {stadium.name}
                </h2>
              </div>
              <span className="font-mono text-[10px] font-semibold text-chalk-secondary shrink-0 tabular-nums">
                {stadium.straightBoundaryM}m / {stadium.squareBoundaryM}m
              </span>
            </div>
          </div>

          <div className="p-3 bg-broadcast-950 border-t border-broadcast-700/70 flex items-center gap-2">
            <button
              type="button"
              id="home-play-match-btn"
              data-testid="home-play-match-btn"
              onClick={() => launchMode('AI')}
              className="btn-detent btn-gold flex-1 h-12 rounded-control font-display font-extrabold text-[20px] tracking-[0.06em] uppercase flex items-center justify-center gap-2"
            >
              <Play className="h-4 w-4 fill-current" />
              PLAY MATCH
            </button>
            <button
              type="button"
              data-testid="home-quick-superover-btn"
              onClick={() => {
                updateSetupDefaults({
                  format: 'SUPER_OVER',
                  playMode: 'AI',
                  stadiumId: profile.preferredStadiumId,
                  pitchType: stadium.pitchType,
                });
                setScreen('SETUP');
              }}
              className="btn-detent btn-slate h-12 px-3.5 rounded-control flex flex-col items-center justify-center shrink-0"
            >
              <span className="font-display font-bold text-[13px] tracking-[0.05em] uppercase leading-none">
                SUPER
              </span>
              <span className="font-mono text-[9px] text-willow-gold uppercase leading-none mt-0.5">
                OVER
              </span>
            </button>
          </div>
        </section>

        {/* Unclaimed Victory Crate Banner */}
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
                  {profile.pendingCrates.length} CRATE READY · ZERO TIMER
                </p>
                <p className="font-display font-extrabold text-[19px] uppercase text-chalk leading-tight truncate">
                  {CRATE_META[nextCrate.crateType].label}
                </p>
              </div>
            </div>
            <span className="rounded-chip bg-willow-gold px-2.5 py-1.5 font-display font-bold text-[13px] tracking-[0.05em] uppercase text-broadcast-950 shrink-0">
              OPEN
            </span>
          </button>
        )}

        {/* 2x2 Quick Modes Grid */}
        <section>
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted mb-2">
            GAME MODES
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="mode-btn-ai"
              onClick={() => launchMode('AI')}
              className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-3 text-left hover:bg-broadcast-700"
            >
              <Play className="h-4 w-4 text-willow-gold mb-1.5" />
              <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                ADAPTIVE AI
              </p>
              <p className="font-mono text-[9px] text-chalk-dim uppercase mt-1">
                ROOKIE TO LEGEND
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-local"
              onClick={() => launchMode('PASS_AND_PLAY')}
              className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-3 text-left hover:bg-broadcast-700"
            >
              <Users className="h-4 w-4 text-umpire-green mb-1.5" />
              <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                PASS & PLAY
              </p>
              <p className="font-mono text-[9px] text-chalk-dim uppercase mt-1">
                LOCAL 1V1 PRIVACY
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-webrtc"
              onClick={() => launchMode('WEBRTC')}
              className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-3 text-left hover:bg-broadcast-700"
            >
              <Wifi className="h-4 w-4 text-hawkeye-cyan mb-1.5" />
              <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                WEBRTC P2P
              </p>
              <p className="font-mono text-[9px] text-chalk-dim uppercase mt-1">
                QR & ZERO-SERVER
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-btn-socket"
              onClick={() => launchMode('SOCKET')}
              className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-3 text-left hover:bg-broadcast-700"
            >
              <Trophy className="h-4 w-4 text-floodlight mb-1.5" />
              <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                ONLINE 1V1
              </p>
              <p className="font-mono text-[9px] text-chalk-dim uppercase mt-1">
                ELO & 6-DIGIT ROOM
              </p>
            </button>
          </div>
        </section>

        {/* Knockout Cup & Global Rankings rows */}
        <section className="space-y-2">
          <button
            type="button"
            data-testid="home-tournament-btn"
            onClick={() => setScreen('TOURNAMENT')}
            className="btn-detent w-full rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5 flex items-center justify-between hover:bg-broadcast-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Award className="h-5 w-5 text-willow-gold shrink-0" />
              <div className="text-left min-w-0">
                <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                  4-MATCH KNOCKOUT CUP
                </p>
                <p className="font-mono text-[9px] text-chalk-muted uppercase mt-0.5 truncate">
                  WIN LEGEND MASTER BLADE & CHAMP VAULT
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-chalk-dim shrink-0" />
          </button>

          <button
            type="button"
            data-testid="home-leaderboard-btn"
            onClick={() => setScreen('LEADERBOARD')}
            className="btn-detent w-full rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5 flex items-center justify-between hover:bg-broadcast-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ListOrdered className="h-5 w-5 text-hawkeye-cyan shrink-0" />
              <div className="text-left min-w-0">
                <p className="font-display font-bold text-[16px] uppercase text-chalk leading-none">
                  LEADERBOARD & BACKUP
                </p>
                <p className="font-mono text-[9px] text-chalk-muted uppercase mt-0.5 tabular-nums">
                  {profile.totalWins}W - {profile.totalLosses}L · ELO {profile.elo} · EXPORT JSON
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-chalk-dim shrink-0" />
          </button>
        </section>

        {/* Active Kit compact summary */}
        <section className="rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5 flex items-center justify-between">
          <div>
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-chalk-dim">
              EQUIPPED WILLOW
            </p>
            <p className="font-display font-bold text-[16px] uppercase text-chalk leading-tight">
              {bat.name} <span className="font-mono text-[11px] text-willow-gold">LV {batProg?.level ?? 1}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('BATS')}
            className="btn-detent btn-slate h-8 px-3 rounded-chip font-mono text-[10px] font-semibold uppercase"
          >
            WORKSHOP
          </button>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
