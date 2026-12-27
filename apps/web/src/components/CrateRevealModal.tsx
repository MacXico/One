import { useEffect } from 'react';
import { PackageOpen, Sparkles, X } from 'lucide-react';
import { getPlayerById, type CrateReward } from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { CRATE_META, RARITY_META, ROLE_LABELS, computeCardDuplicatesNeeded } from '../lib/formatters';
import { soundEngine } from '../audio/soundEngine';
import { hapticNotify } from '../lib/haptics';
import { CoinHexIcon, WillowTokenIcon } from './Icons';

interface CrateRevealModalProps {
  reward: CrateReward | null;
  onClose: () => void;
}

export function CrateRevealModal({ reward, onClose }: CrateRevealModalProps) {
  const ownedPlayers = useProfileStore((s) => s.profile.ownedPlayers);
  const cratesSinceEpic = useProfileStore((s) => s.profile.cratesSinceEpic);
  const cratesSinceLegend = useProfileStore((s) => s.profile.cratesSinceLegend);

  useEffect(() => {
    if (!reward) return;
    const hasLegend = reward.cardDrops.some((d) => d.rarity === 'LEGEND');
    const hasEpic = reward.cardDrops.some((d) => d.rarity === 'EPIC');
    const hasRare = reward.cardDrops.some((d) => d.rarity === 'RARE');
    soundEngine.playCrateOpen(
      hasLegend ? 'LEGEND' : hasEpic ? 'EPIC' : hasRare ? 'RARE' : 'COMMON'
    );
    void hapticNotify('SUCCESS');
  }, [reward]);

  if (!reward) return null;

  const meta = CRATE_META[reward.crateType];

  return (
    <div
      data-testid="crate-reveal-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Victory Crate Reveal"
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#060d12]/92 backdrop-blur-sm"
    >
      <div
        className="w-full max-w-[392px] rounded-panel bg-broadcast-900 border border-border-default shadow-stage overflow-hidden animate-shutter-lift relative"
        style={{
          borderTop: `3px solid ${meta.accent}`,
          backgroundImage: `radial-gradient(360px 160px at 50% 0%, ${meta.accent}24, transparent 70%)`,
        }}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-control bg-broadcast-950 border"
              style={{ borderColor: meta.accent }}
            >
              <PackageOpen className="h-5 w-5" style={{ color: meta.accent }} />
            </div>
            <div>
              <p className="font-display font-bold text-[11px] tracking-[0.12em] uppercase text-chalk-muted leading-none">
                KIT CASE OPENED
              </p>
              <h2 className="font-display font-extrabold text-[22px] tracking-[0.04em] uppercase text-chalk leading-tight">
                {meta.label}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crate reveal"
            className="btn-detent flex h-9 w-9 items-center justify-center rounded-control text-chalk-muted hover:bg-broadcast-800 hover:text-chalk"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[68dvh] overflow-y-auto scrollbar-thin">
          {/* Currency strip */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2.5 rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5">
              <CoinHexIcon className="h-6 w-6 shrink-0" />
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-chalk-dim">
                  COINS
                </p>
                <p className="font-mono font-bold text-[16px] tabular-nums text-chalk">
                  +{reward.coins.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-control bg-broadcast-950 border border-border-subtle px-3 py-2.5">
              <WillowTokenIcon className="h-6 w-6 shrink-0" />
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-chalk-dim">
                  WILLOW TOKENS
                </p>
                <p className="font-mono font-bold text-[16px] tabular-nums text-willow-gold">
                  +{reward.willowTokens}
                </p>
              </div>
            </div>
          </div>

          {(reward.triggeredEpicPity || reward.triggeredLegendPity) && (
            <div className="flex items-center gap-2 rounded-chip bg-willow-gold-muted border border-willow-gold/50 px-2.5 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-willow-gold shrink-0" />
              <span className="font-mono text-[10px] font-bold tracking-[0.05em] text-willow-gold uppercase">
                {reward.triggeredLegendPity
                  ? 'PITY BONUS: GUARANTEED LEGEND DROP!'
                  : 'PITY BONUS: GUARANTEED EPIC DROP!'}
              </span>
            </div>
          )}

          {/* Card drops */}
          <div className="space-y-2">
            <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted">
              PLAYER CARDS ({reward.cardDrops.length})
            </p>
            {reward.cardDrops.map((drop, idx) => {
              const card = getPlayerById(drop.cardId);
              const rMeta = RARITY_META[drop.rarity];
              const owned = ownedPlayers[drop.cardId];
              const level = owned?.level ?? 1;
              const dupes = owned?.duplicates ?? 0;
              const needed = computeCardDuplicatesNeeded(level, drop.rarity);
              const pct = Math.min(100, Math.round((dupes / needed) * 100));
              const readyToUpgrade = dupes >= needed && level < 10;

              return (
                <div
                  key={`${drop.cardId}-${idx}`}
                  className="rounded-control bg-broadcast-800 border border-border-subtle p-2.5 animate-deck-enter"
                  style={{
                    borderTop: `2px solid ${rMeta.hex}`,
                    animationDelay: `${idx * 90}ms`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none uppercase"
                          style={{ backgroundColor: rMeta.hex, color: rMeta.badgeText }}
                        >
                          {rMeta.label}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-chalk-muted uppercase">
                          {card ? ROLE_LABELS[card.role] : ''}
                        </span>
                        {!drop.isDuplicate && (
                          <span className="rounded-chip bg-umpire-green px-1.5 py-0.5 font-mono text-[9px] font-bold text-broadcast-950 leading-none uppercase">
                            NEW
                          </span>
                        )}
                      </div>
                      <p className="font-display font-bold text-[18px] text-chalk leading-tight truncate mt-0.5">
                        {card?.name ?? drop.cardId}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono font-bold text-[13px] text-chalk tabular-nums">
                        +{drop.quantity}
                      </span>
                      <p className="font-mono text-[10px] text-chalk-dim uppercase">LV {level}</p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <div className="flex items-center justify-between font-mono text-[9px] mb-1">
                      <span className={readyToUpgrade ? 'text-umpire-green font-bold' : 'text-chalk-muted'}>
                        {readyToUpgrade ? `LV ${level} → ${level + 1} READY` : `DUPLICATES`}
                      </span>
                      <span className="text-chalk-secondary tabular-nums">
                        {dupes}/{needed}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-broadcast-950 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: readyToUpgrade ? '#22b561' : rMeta.hex,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pity tracker footer */}
          <div className="rounded-control bg-broadcast-950 border border-border-subtle p-2.5 grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between font-mono text-[9px] text-chalk-muted mb-1">
                <span>EPIC PITY</span>
                <span className="tabular-nums text-chalk">{cratesSinceEpic}/5</span>
              </div>
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${
                      i < cratesSinceEpic ? 'bg-rarity-epic' : 'bg-broadcast-800'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between font-mono text-[9px] text-chalk-muted mb-1">
                <span>LEGEND PITY</span>
                <span className="tabular-nums text-chalk">{cratesSinceLegend}/15</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-broadcast-800 overflow-hidden">
                <div
                  className="h-full bg-rarity-legend transition-all duration-300"
                  style={{ width: `${Math.min(100, (cratesSinceLegend / 15) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 pb-4 pt-2 border-t border-border-subtle">
          <button
            type="button"
            data-testid="crate-reveal-close-btn"
            onClick={onClose}
            className="btn-detent btn-gold w-full h-11 rounded-control font-display font-bold text-[16px] tracking-[0.06em] uppercase"
          >
            COLLECT REWARDS
          </button>
        </div>
      </div>
    </div>
  );
}
