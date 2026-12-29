import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { useProfileStore } from './store/profileStore';
import { useMatchStore } from './store/matchStore';
import { StickCricketGame } from './stick/StickCricketGame';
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

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class StageErrorBoundary extends Component<{ children: ReactNode; onRecover: () => void }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected render error.' };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[PitchCraft ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onRecover();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          data-testid="error-boundary-fallback"
          className="flex-1 flex flex-col items-center justify-center bg-broadcast-950 p-6 text-center gap-4"
        >
          <PitchCraftMonogram className="h-12 w-12" />
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-out-scarlet-text">
            BROADCAST INTERRUPTED
          </p>
          <h1 className="font-display font-extrabold text-[26px] uppercase text-chalk leading-none">
            SOMETHING WENT WRONG
          </h1>
          <p className="font-sans text-[12px] text-chalk-muted max-w-[300px]">
            {this.state.message}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="btn-detent btn-gold h-11 px-5 rounded-control font-display font-bold text-[15px] uppercase"
            >
              RETURN HOME
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-detent btn-slate h-11 px-5 rounded-control font-display font-bold text-[15px] uppercase"
            >
              RELOAD APP
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [showClassic, setShowClassic] = useState(false);
  const hydrated = useProfileStore((s) => s.hydrated);
  const hydrate = useProfileStore((s) => s.hydrate);
  const lastCrateReward = useProfileStore((s) => s.lastCrateReward);
  const clearLastCrateReward = useProfileStore((s) => s.clearLastCrateReward);
  const activeScreen = useMatchStore((s) => s.activeScreen);
  const setScreen = useMatchStore((s) => s.setScreen);
  const resetMatch = useMatchStore((s) => s.resetMatch);

  useEffect(() => {
    if (showClassic) {
      void hydrate();
    }
  }, [showClassic, hydrate]);

  // Unlock Web Audio cleanly on first user gesture when classic mode is open
  useEffect(() => {
    if (!showClassic) return;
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
  }, [showClassic]);

  const handleRecover = () => {
    void resetMatch();
    setScreen('HOME');
  };

  if (!showClassic) {
    return (
      <div className="stage-backdrop min-h-[100dvh] w-full flex items-center justify-center">
        <div className="app-stage" data-testid="app-stage">
          <StageErrorBoundary onRecover={() => window.location.reload()}>
            <StickCricketGame onOpenClassic={() => setShowClassic(true)} />
          </StageErrorBoundary>
        </div>
      </div>
    );
  }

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
          <p>Reverse swing unlocks under 35% ball shine after Over 13 at 140+ kph.</p>
          <p className="font-mono text-[9px] text-umpire-green pt-1">
            100% FREE · EARN BY WINNING
          </p>
        </div>
      </aside>

      {/* Main Mobile-First 390x844 / max-w-[440px] Stage */}
      <div className="app-stage" data-testid="app-stage">
        <StageErrorBoundary onRecover={handleRecover}>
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
        </StageErrorBoundary>

        <CrateRevealModal reward={lastCrateReward} onClose={clearLastCrateReward} />
        <StatusToast />
        {activeScreen === 'HOME' && (
          <button
            type="button"
            onClick={() => setShowClassic(false)}
            className="fixed bottom-16 right-3 z-50 rounded-full bg-[#f5b942] px-3 py-1.5 font-mono text-[10px] font-extrabold uppercase text-[#0a151c] shadow-lg"
          >
            ← Stick Cricket
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
