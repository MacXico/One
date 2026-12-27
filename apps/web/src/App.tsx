import { useEffect } from 'react';
import { useProfileStore } from './store/profileStore';
import { useMatchStore } from './store/matchStore';
import { HomeScreen } from './screens/HomeScreen';
import { MatchSetupScreen } from './screens/MatchSetupScreen';
import { LiveMatchScreen } from './screens/LiveMatchScreen';
import { SquadScreen } from './screens/SquadScreen';
import { BatWorkshopScreen } from './screens/BatWorkshopScreen';
import { StadiumsScreen } from './screens/StadiumsScreen';
import { ArenaLobbyScreen } from './screens/ArenaLobbyScreen';
import { TournamentScreen } from './screens/TournamentScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { CrateRevealModal } from './components/CrateRevealModal';
import { StatusToast } from './components/StatusToast';
import { PitchCraftMonogram } from './components/Icons';
import { soundEngine } from './audio/soundEngine';

export function App() {
  const hydrated = useProfileStore((s) => s.hydrated);
  const hydrate = useProfileStore((s) => s.hydrate);
  const lastCrateReward = useProfileStore((s) => s.lastCrateReward);
  const clearLastCrateReward = useProfileStore((s) => s.clearLastCrateReward);
  const activeScreen = useMatchStore((s) => s.activeScreen);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Unlock Web Audio cleanly on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      void soundEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  return (
    <div className="stage-backdrop min-h-[100dvh] w-full flex items-center justify-center">
      {/* Quiet desktop side shortcut rail (>= 1180px) */}
      <aside className="hidden xl:flex flex-col gap-3 w-[220px] mr-8 rounded-panel bg-broadcast-950/75 border border-border-subtle p-4 self-center">
        <div className="flex items-center gap-2.5">
          <PitchCraftMonogram className="h-8 w-8" />
          <div>
            <p className="font-display font-extrabold text-[18px] uppercase text-chalk leading-none">
              PITCHCRAFT
            </p>
            <p className="font-mono text-[9px] uppercase text-willow-gold mt-0.5">
              BROADCAST EDITION
            </p>
          </div>
        </div>
        <div className="border-t border-border-subtle pt-3 space-y-2 text-[11px] text-chalk-muted">
          <p className="font-mono text-[9px] font-bold uppercase text-chalk-secondary tracking-[0.08em]">
            PRO CONTROLS
          </p>
          <p>Drag 360° shot wheel to thread exact gaps between fielders.</p>
          <p>Pair Front/Back/Step-Out footwork with pitch length for +22% timing window.</p>
          <p>Reverse swing unlocks under 35% ball shine or after Over 13.</p>
          <p className="font-mono text-[9px] text-umpire-green pt-1">
            100% FREE · EARN BY WINNING
          </p>
        </div>
      </aside>

      {/* Main Mobile-First 390x844 / max-w-[440px] Stage */}
      <div className="app-stage" data-testid="app-stage">
        {!hydrated ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-broadcast-950">
            <PitchCraftMonogram className="h-14 w-14" />
            <p className="font-display font-bold text-[18px] tracking-[0.1em] uppercase text-chalk">
              PITCHCRAFT CRICKET
            </p>
            <p className="font-mono text-[10px] uppercase text-chalk-dim">
              Loading IndexedDB Profile…
            </p>
          </div>
        ) : activeScreen === 'HOME' ? (
          <HomeScreen />
        ) : activeScreen === 'SETUP' ? (
          <MatchSetupScreen />
        ) : activeScreen === 'MATCH' ? (
          <LiveMatchScreen />
        ) : activeScreen === 'SQUAD' ? (
          <SquadScreen />
        ) : activeScreen === 'BATS' ? (
          <BatWorkshopScreen />
        ) : activeScreen === 'STADIUMS' ? (
          <StadiumsScreen />
        ) : activeScreen === 'ARENA' ? (
          <ArenaLobbyScreen />
        ) : activeScreen === 'TOURNAMENT' ? (
          <TournamentScreen />
        ) : (
          <LeaderboardScreen />
        )}

        <CrateRevealModal reward={lastCrateReward} onClose={clearLastCrateReward} />
        <StatusToast />
      </div>
    </div>
  );
}

export default App;
