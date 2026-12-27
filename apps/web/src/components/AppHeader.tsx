import { ChevronLeft } from 'lucide-react';
import { useProfileStore } from '../store/profileStore';
import { CoinHexIcon, PitchCraftMonogram, WillowTokenIcon } from './Icons';

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  showMonogram?: boolean;
  rightSlot?: React.ReactNode;
}

export function AppHeader({ title, onBack, showMonogram = false, rightSlot }: AppHeaderProps) {
  const coins = useProfileStore((s) => s.profile.coins);
  const willowTokens = useProfileStore((s) => s.profile.willowTokens);

  return (
    <header className="shrink-0 h-14 px-3 flex items-center justify-between gap-2 bg-broadcast-950 border-b border-broadcast-700 pt-safe z-20">
      <div className="flex items-center gap-2 min-w-0">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            data-testid="header-back-btn"
            aria-label="Go back"
            className="btn-detent -ml-1.5 flex h-10 w-10 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk focus-visible:outline-2 focus-visible:outline-hawkeye-cyan"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : showMonogram ? (
          <PitchCraftMonogram className="h-8 w-8 shrink-0" />
        ) : null}
        <h1 className="font-display font-bold text-[22px] tracking-[0.04em] uppercase text-chalk leading-none truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <div
          className="flex items-center gap-1 rounded-chip bg-broadcast-900 border border-border-subtle px-2 py-1"
          title="Coins (Earned by winning)"
          data-testid="header-coins"
        >
          <CoinHexIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono font-semibold text-[11px] tabular-nums text-chalk">
            {coins.toLocaleString()}
          </span>
        </div>
        <div
          className="flex items-center gap-1 rounded-chip bg-broadcast-900 border border-border-subtle px-2 py-1"
          title="Willow Tokens (Bat Upgrades)"
          data-testid="header-tokens"
        >
          <WillowTokenIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono font-semibold text-[11px] tabular-nums text-willow-gold">
            {willowTokens.toLocaleString()}
          </span>
        </div>
      </div>
    </header>
  );
}
