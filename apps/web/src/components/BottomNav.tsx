import { Hammer, Home, MapPin, Swords, Users } from 'lucide-react';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore, type AppScreen } from '../store/matchStore';

interface NavTab {
  screen: AppScreen;
  label: string;
  icon: typeof Home;
  testId: string;
}

const NAV_TABS: readonly NavTab[] = [
  { screen: 'HOME', label: 'HOME', icon: Home, testId: 'nav-home' },
  { screen: 'SQUAD', label: 'SQUAD', icon: Users, testId: 'nav-squad' },
  { screen: 'BATS', label: 'BATS', icon: Hammer, testId: 'nav-bats' },
  { screen: 'STADIUMS', label: 'STADIUMS', icon: MapPin, testId: 'nav-stadiums' },
  { screen: 'ARENA', label: 'ARENA', icon: Swords, testId: 'nav-arena' },
];

export function BottomNav() {
  const activeScreen = useMatchStore((s) => s.activeScreen);
  const setScreen = useMatchStore((s) => s.setScreen);
  const pendingCratesCount = useProfileStore((s) => s.profile.pendingCrates.length);

  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 grid grid-cols-5 bg-broadcast-950 border-t border-broadcast-700 pb-safe z-20"
    >
      {NAV_TABS.map(({ screen, label, icon: Icon, testId }) => {
        const isActive =
          activeScreen === screen ||
          (screen === 'ARENA' && (activeScreen === 'TOURNAMENT' || activeScreen === 'LEADERBOARD'));

        return (
          <button
            key={screen}
            type="button"
            data-testid={testId}
            onClick={() => setScreen(screen)}
            className={`relative flex flex-col items-center justify-center gap-1 h-[58px] transition-colors focus-visible:outline-2 focus-visible:outline-hawkeye-cyan focus-visible:outline-offset-[-2px] ${
              isActive ? 'text-chalk' : 'text-chalk-dim hover:text-chalk-muted'
            }`}
          >
            {isActive && (
              <span className="absolute top-0 inset-x-3 h-[2px] bg-willow-gold" />
            )}
            <span className="relative">
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.8} />
              {screen === 'HOME' && pendingCratesCount > 0 && (
                <span
                  data-testid="nav-crate-badge"
                  className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-willow-gold text-broadcast-950 font-mono text-[9px] font-bold flex items-center justify-center leading-none"
                >
                  {pendingCratesCount}
                </span>
              )}
            </span>
            <span className="font-sans text-[10px] font-semibold tracking-[0.06em] uppercase leading-none">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
