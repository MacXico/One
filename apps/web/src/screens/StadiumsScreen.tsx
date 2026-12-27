import { Check, Droplets, Lock, Mountain } from 'lucide-react';
import { STADIUM_CATALOG, isStadiumUnlocked, type StadiumDefinition } from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { PITCH_LABELS } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { StadiumSilhouetteBanner } from '../components/Icons';
import { soundEngine } from '../audio/soundEngine';

function getUnlockProgress(
  stadium: StadiumDefinition,
  trophies: number,
  wins: number,
  cups: number
): { current: number; target: number; label: string } | null {
  const req = stadium.unlockRequirement;
  if (req.minTrophies) {
    return { current: trophies, target: req.minTrophies, label: `${trophies}/${req.minTrophies} TR` };
  }
  if (req.minWins) {
    return { current: wins, target: req.minWins, label: `${wins}/${req.minWins} WINS` };
  }
  if (req.requiresChampionshipCup) {
    return { current: cups, target: 1, label: `${cups}/1 CUP` };
  }
  return null;
}

export function StadiumsScreen() {
  const profile = useProfileStore((s) => s.profile);
  const setPreferredStadium = useProfileStore((s) => s.setPreferredStadium);
  const setScreen = useMatchStore((s) => s.setScreen);
  const updateSetupDefaults = useMatchStore((s) => s.updateSetupDefaults);

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="WORLD STADIUMS" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        <p className="font-mono text-[10px] text-chalk-muted uppercase tracking-[0.06em]">
          {profile.unlockedStadiums.length} / {STADIUM_CATALOG.length} VENUES UNLOCKED · 100% FREE
        </p>

        {STADIUM_CATALOG.map((stadium) => {
          const unlocked = isStadiumUnlocked(stadium.id, profile);
          const equipped = profile.preferredStadiumId === stadium.id;
          const pitch = PITCH_LABELS[stadium.pitchType];
          const progress = getUnlockProgress(
            stadium,
            profile.trophies,
            profile.totalWins,
            profile.championshipCupsWon
          );

          return (
            <article
              key={stadium.id}
              data-testid={`stadium-card-${stadium.id.toLowerCase()}`}
              className={`rounded-panel overflow-hidden border bg-broadcast-950 shadow-panel ${
                equipped ? 'border-willow-gold' : 'border-broadcast-700'
              }`}
            >
              <div className="h-[118px] relative w-full">
                <StadiumSilhouetteBanner stadiumId={stadium.id} />
                <div className="absolute inset-0 bg-gradient-to-t from-broadcast-950 via-transparent to-broadcast-950/35" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-broadcast-950"
                    style={{ backgroundColor: pitch.color }}
                  >
                    {pitch.short}
                  </span>
                  {stadium.dewFactorSecondInnings >= 0.6 && (
                    <span className="rounded-chip bg-broadcast-950/85 border border-hawkeye-cyan/50 px-1.5 py-0.5 font-mono text-[8px] font-bold text-hawkeye-cyan flex items-center gap-0.5">
                      <Droplets className="h-2.5 w-2.5" /> DEW
                    </span>
                  )}
                  {stadium.altitudeCarryPct > 0 && (
                    <span className="rounded-chip bg-broadcast-950/85 border border-chalk/30 px-1.5 py-0.5 font-mono text-[8px] font-bold text-chalk flex items-center gap-0.5">
                      <Mountain className="h-2.5 w-2.5" /> +{stadium.altitudeCarryPct}% CARRY
                    </span>
                  )}
                </div>
                {!unlocked && (
                  <div className="absolute top-2.5 right-2.5 h-7 w-7 rounded-chip bg-broadcast-950/85 border border-border-default flex items-center justify-center">
                    <Lock className="h-3.5 w-3.5 text-chalk-muted" />
                  </div>
                )}
                <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                  <div>
                    <p className="font-mono text-[9px] text-chalk-secondary uppercase leading-none">
                      {stadium.city}
                    </p>
                    <h2 className="font-display font-extrabold text-[22px] uppercase text-chalk leading-tight">
                      {stadium.name}
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-chalk-secondary tabular-nums">
                    {stadium.straightBoundaryM}m / {stadium.squareBoundaryM}m
                  </span>
                </div>
              </div>

              <div className="p-3 bg-broadcast-950 border-t border-border-subtle flex items-center justify-between gap-3">
                {unlocked ? (
                  <>
                    <div className="flex items-center gap-3 font-mono text-[10px] text-chalk-muted tabular-nums">
                      <span>SWING +{stadium.humiditySwingPct}%</span>
                      <span>WEAR {stadium.roughWearRate.toFixed(1)}×</span>
                    </div>
                    <button
                      type="button"
                      disabled={equipped}
                      data-testid={`equip-stadium-${stadium.id.toLowerCase()}`}
                      onClick={() => {
                        void setPreferredStadium(stadium.id);
                        updateSetupDefaults({
                          stadiumId: stadium.id,
                          pitchType: stadium.pitchType,
                        });
                        soundEngine.playUiTick();
                      }}
                      className={`btn-detent h-9 px-3 rounded-control font-display font-bold text-[14px] tracking-[0.05em] uppercase flex items-center gap-1 ${
                        equipped ? 'bg-umpire-green text-broadcast-950' : 'btn-gold'
                      }`}
                    >
                      {equipped && <Check className="h-3.5 w-3.5" />}
                      {equipped ? 'HOME VENUE' : 'EQUIP'}
                    </button>
                  </>
                ) : (
                  <div className="w-full space-y-1.5">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-chalk-muted uppercase">{stadium.unlockDescription}</span>
                      {progress && (
                        <span className="text-willow-gold font-bold tabular-nums">
                          {progress.label}
                        </span>
                      )}
                    </div>
                    {progress && (
                      <div className="h-1.5 w-full rounded-full bg-broadcast-800 overflow-hidden">
                        <div
                          className="h-full bg-willow-gold transition-all"
                          style={{
                            width: `${Math.min(100, Math.round((progress.current / progress.target) * 100))}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </main>

      <BottomNav />
    </div>
  );
}
