import { useMemo, useState } from 'react';
import { ArrowUpCircle, Crown, Repeat, Shield } from 'lucide-react';
import {
  PLAYER_CATALOG,
  canUpgradePlayer,
  getEffectivePlayerStats,
  getPlayerUpgradeCost,
  getTraitById,
  type PlayerCard,
  type PlayerRarity,
  type PlayerRole,
} from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import {
  RARITY_META,
  ROLE_LABELS,
  computeCardDuplicatesNeeded,
  getPlayerOverallRating,
} from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { CoinHexIcon } from '../components/Icons';
import { soundEngine } from '../audio/soundEngine';
import { hapticNotify } from '../lib/haptics';

type RoleFilter = 'ALL' | 'BAT' | 'BOWL' | 'AR' | 'WK';

export function SquadScreen() {
  const profile = useProfileStore((s) => s.profile);
  const upgradePlayerCard = useProfileStore((s) => s.upgradePlayerCard);
  const setSquadXI = useProfileStore((s) => s.setSquadXI);
  const setScreen = useMatchStore((s) => s.setScreen);
  const showToast = useMatchStore((s) => s.showToast);

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [rarityFilter, setRarityFilter] = useState<PlayerRarity | 'ALL'>('ALL');
  const [swapOutIndex, setSwapOutIndex] = useState<number | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const xiIds = useMemo(() => new Set(profile.squad.map((s) => s.playerId)), [profile.squad]);

  const filteredRoster = useMemo(() => {
    return PLAYER_CATALOG.filter((card) => {
      if (rarityFilter !== 'ALL' && card.rarity !== rarityFilter) return false;
      if (roleFilter === 'BAT' && !['OPENER', 'ANCHOR', 'FINISHER'].includes(card.role)) return false;
      if (roleFilter === 'BOWL' && !['PACE', 'SPIN'].includes(card.role)) return false;
      if (roleFilter === 'AR' && card.role !== 'ALL_ROUNDER') return false;
      if (roleFilter === 'WK' && card.role !== 'KEEPER') return false;
      return true;
    });
  }, [roleFilter, rarityFilter]);

  const handleUpgrade = async (cardId: string) => {
    const ok = await upgradePlayerCard(cardId);
    if (ok) {
      soundEngine.playUiTick();
      void hapticNotify('SUCCESS');
      showToast('Player upgraded!', 'SUCCESS');
    } else {
      showToast('Not enough coins or duplicate cards.', 'WARNING');
    }
  };

  const handleSwapIntoXI = async (card: PlayerCard) => {
    if (swapOutIndex === null) return;
    if (!profile.ownedPlayers[card.id]) {
      showToast('Win crates to unlock this player first.', 'WARNING');
      return;
    }
    if (xiIds.has(card.id)) {
      showToast('Already in Starting XI.', 'INFO');
      return;
    }
    const nextSquad = profile.squad.map((slot, idx) =>
      idx === swapOutIndex ? { ...slot, playerId: card.id } : slot
    );
    await setSquadXI(nextSquad);
    setSwapOutIndex(null);
    soundEngine.playUiTick();
    showToast(`${card.shortName} moved to Starting XI.`, 'SUCCESS');
  };

  const handleSetCaptain = async (idx: number) => {
    const nextSquad = profile.squad.map((s, i) => ({ ...s, isCaptain: i === idx }));
    await setSquadXI(nextSquad);
    soundEngine.playUiTick();
  };

  const selectedCard = selectedCardId
    ? PLAYER_CATALOG.find((p) => p.id === selectedCardId) ?? null
    : null;

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="SQUAD & ROSTER" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* Starting XI Section */}
        <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-2.5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display font-bold text-[14px] tracking-[0.08em] uppercase text-willow-gold">
              STARTING XI ({profile.squad.length}/11)
            </h2>
            {swapOutIndex !== null && (
              <button
                type="button"
                onClick={() => setSwapOutIndex(null)}
                className="font-mono text-[9px] font-bold uppercase text-out-scarlet-text"
              >
                CANCEL SWAP
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5 max-h-[228px] overflow-y-auto scrollbar-thin pr-0.5">
            {profile.squad.map((slot, idx) => {
              const card = PLAYER_CATALOG.find((c) => c.id === slot.playerId);
              if (!card) return null;
              const prog = profile.ownedPlayers[card.id];
              const level = prog?.level ?? 1;
              const stats = getEffectivePlayerStats(card, level);
              const ovr = getPlayerOverallRating(stats, card.role);
              const rMeta = RARITY_META[card.rarity];
              const isSwapping = swapOutIndex === idx;

              return (
                <div
                  key={slot.playerId}
                  className={`flex items-center justify-between gap-2 rounded-control px-2.5 py-1.5 border ${
                    isSwapping
                      ? 'bg-willow-gold-muted border-willow-gold'
                      : 'bg-broadcast-900 border-border-subtle'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span className="font-mono text-[10px] text-chalk-dim w-4 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className="h-6 w-1 rounded-full shrink-0"
                      style={{ backgroundColor: rMeta.hex }}
                    />
                    <div className="min-w-0">
                      <p className="font-sans text-[12px] font-semibold text-chalk truncate leading-tight">
                        {card.shortName}
                        {slot.isCaptain && (
                          <span className="ml-1 text-[9px] font-mono text-willow-gold font-bold">
                            (C)
                          </span>
                        )}
                        {slot.isWicketKeeper && (
                          <span className="ml-1 text-[9px] font-mono text-hawkeye-cyan font-bold">
                            (WK)
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[9px] text-chalk-dim uppercase leading-none">
                        {ROLE_LABELS[card.role]} · LV {level} · OVR {ovr}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Make Captain"
                      onClick={() => void handleSetCaptain(idx)}
                      className={`h-7 w-7 rounded-chip flex items-center justify-center border ${
                        slot.isCaptain
                          ? 'bg-willow-gold text-broadcast-950 border-willow-gold'
                          : 'bg-broadcast-800 text-chalk-dim border-border-subtle'
                      }`}
                    >
                      <Crown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Swap Player"
                      onClick={() => setSwapOutIndex(isSwapping ? null : idx)}
                      className={`h-7 w-7 rounded-chip flex items-center justify-center border ${
                        isSwapping
                          ? 'bg-hawkeye-cyan text-broadcast-950 border-hawkeye-cyan'
                          : 'bg-broadcast-800 text-chalk-muted border-border-subtle'
                      }`}
                    >
                      <Repeat className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Filters */}
        <div className="space-y-1.5">
          <div className="flex gap-1 overflow-x-auto scrollbar-none">
            {(['ALL', 'BAT', 'BOWL', 'AR', 'WK'] as RoleFilter[]).map((rf) => (
              <button
                key={rf}
                type="button"
                onClick={() => setRoleFilter(rf)}
                className={`shrink-0 h-8 px-3 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                  roleFilter === rf
                    ? 'bg-broadcast-700 border-willow-gold text-chalk'
                    : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                }`}
              >
                {rf}
              </button>
            ))}
          </div>
          <div className="flex gap-1 overflow-x-auto scrollbar-none">
            {(['ALL', 'COMMON', 'RARE', 'EPIC', 'LEGEND'] as const).map((rar) => (
              <button
                key={rar}
                type="button"
                onClick={() => setRarityFilter(rar)}
                className={`shrink-0 h-7 px-2.5 rounded-chip font-mono text-[9px] font-bold uppercase border ${
                  rarityFilter === rar
                    ? 'bg-broadcast-700 border-hawkeye-cyan text-chalk'
                    : 'bg-broadcast-950 border-border-subtle text-chalk-dim'
                }`}
              >
                {rar}
              </button>
            ))}
          </div>
        </div>

        {/* 36-Card Roster Grid */}
        <section className="grid grid-cols-2 gap-2">
          {filteredRoster.map((card) => {
            const prog = profile.ownedPlayers[card.id];
            const owned = Boolean(prog);
            const level = prog?.level ?? 1;
            const dupes = prog?.duplicates ?? 0;
            const needed = computeCardDuplicatesNeeded(level, card.rarity);
            const cost = getPlayerUpgradeCost(card.rarity, level);
            const upgradeable = canUpgradePlayer(profile, card.id);
            const rMeta = RARITY_META[card.rarity];
            const inXI = xiIds.has(card.id);

            return (
              <article
                key={card.id}
                data-testid={`player-card-${card.id}`}
                className={`rounded-control bg-broadcast-800 border border-border-subtle overflow-hidden flex flex-col ${
                  !owned ? 'opacity-60' : ''
                }`}
                style={{ borderTop: `2px solid ${rMeta.hex}` }}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCardId(card.id)}
                  className="p-2.5 text-left flex-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="rounded-chip px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase leading-none"
                      style={{ backgroundColor: rMeta.hex, color: rMeta.badgeText }}
                    >
                      {rMeta.label}
                    </span>
                    <span className="font-mono text-[9px] text-chalk-muted tabular-nums">
                      {owned ? `LV ${level}` : 'LOCKED'}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-[17px] uppercase text-chalk leading-tight truncate mt-1">
                    {card.shortName}
                  </h3>
                  <p className="font-mono text-[9px] text-chalk-dim uppercase">
                    {ROLE_LABELS[card.role]} · {card.battingHand}
                  </p>
                  {owned && (
                    <div className="mt-2">
                      <div className="flex justify-between font-mono text-[8px] text-chalk-muted mb-0.5 tabular-nums">
                        <span>{inXI ? 'IN XI' : 'RESERVE'}</span>
                        <span>
                          {dupes}/{needed}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-broadcast-950 overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.round((dupes / needed) * 100))}%`,
                            backgroundColor: upgradeable ? '#22b561' : rMeta.hex,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </button>

                {owned && (
                  <div className="px-2 pb-2 flex gap-1">
                    {swapOutIndex !== null && !inXI ? (
                      <button
                        type="button"
                        onClick={() => void handleSwapIntoXI(card)}
                        className="btn-detent btn-gold w-full h-7 rounded-chip font-mono text-[9px] font-bold uppercase"
                      >
                        SWAP IN
                      </button>
                    ) : level < 10 ? (
                      <button
                        type="button"
                        data-testid={`upgrade-player-${card.id}`}
                        disabled={!upgradeable}
                        onClick={() => void handleUpgrade(card.id)}
                        className={`btn-detent w-full h-7 rounded-chip font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1 ${
                          upgradeable
                            ? 'bg-umpire-green text-broadcast-950'
                            : 'bg-broadcast-950 text-chalk-dim border border-border-subtle cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpCircle className="h-3 w-3" />
                        <CoinHexIcon className="h-2.5 w-2.5" />
                        {cost.coins}
                      </button>
                    ) : (
                      <div className="w-full h-7 rounded-chip bg-willow-gold-muted flex items-center justify-center font-mono text-[9px] font-bold text-willow-gold">
                        MAX LV 10
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </main>

      {/* Card detail modal */}
      {selectedCard && (() => {
        const prog = profile.ownedPlayers[selectedCard.id];
        const level = prog?.level ?? 1;
        const stats = getEffectivePlayerStats(selectedCard, level);
        const trait4 = getTraitById(selectedCard.traitLv4Id);
        const trait8 = getTraitById(selectedCard.traitLv8Id);
        const upgradeable = canUpgradePlayer(profile, selectedCard.id);
        const cost = getPlayerUpgradeCost(selectedCard.rarity, level);

        return (
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#060d12]/85 p-3">
            <div className="w-full max-w-[392px] rounded-panel bg-broadcast-950 border border-broadcast-600 p-4 space-y-3 animate-sheet-enter">
              <div className="flex items-start justify-between">
                <div>
                  <span
                    className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                    style={{
                      backgroundColor: RARITY_META[selectedCard.rarity].hex,
                      color: '#0a151c',
                    }}
                  >
                    {selectedCard.rarity} · LV {level}
                  </span>
                  <h3 className="font-display font-extrabold text-[26px] uppercase text-chalk leading-tight mt-1">
                    {selectedCard.name}
                  </h3>
                  <p className="font-mono text-[10px] text-chalk-muted uppercase">
                    {ROLE_LABELS[selectedCard.role as PlayerRole]} · {selectedCard.battingHand} ·{' '}
                    {selectedCard.bowlerStyle.replace('_', ' ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCardId(null)}
                  className="btn-detent btn-slate h-8 px-2.5 rounded-chip font-mono text-[10px] uppercase"
                >
                  CLOSE
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  ['TIMING', stats.timing],
                  ['POWER', stats.power],
                  ['LOFT CTRL', stats.loftControl],
                  ['PACE/FLT', stats.paceOrFlight],
                  ['MOVEMENT', stats.movement],
                  ['CONTROL', stats.control],
                ].map(([label, val]) => (
                  <div key={label as string} className="rounded-chip bg-broadcast-900 p-2 border border-border-subtle">
                    <p className="font-mono text-[8px] text-chalk-dim">{label}</p>
                    <p className="font-mono font-bold text-[15px] text-chalk tabular-nums">{val}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {[
                  { lv: 4, trait: trait4 },
                  { lv: 8, trait: trait8 },
                ].map(({ lv, trait }) => {
                  const unlocked = Boolean(prog && level >= lv);
                  return (
                    <div
                      key={lv}
                      className={`rounded-chip px-2.5 py-2 border flex items-start gap-2 ${
                        unlocked
                          ? 'bg-willow-gold-muted/60 border-willow-gold/60'
                          : 'bg-broadcast-900 border-border-subtle opacity-75'
                      }`}
                    >
                      <Shield className={`h-4 w-4 shrink-0 mt-0.5 ${unlocked ? 'text-willow-gold' : 'text-chalk-dim'}`} />
                      <div>
                        <p className="font-mono text-[10px] font-bold text-chalk uppercase">
                          LV {lv} TRAIT · {trait?.name ?? 'Signature'}
                        </p>
                        <p className="text-[11px] text-chalk-muted leading-snug">
                          {trait?.description ?? 'Unlocks bonus modifier in match physics.'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {prog && level < 10 && (
                <button
                  type="button"
                  disabled={!upgradeable}
                  onClick={() => void handleUpgrade(selectedCard.id)}
                  className="btn-detent btn-gold w-full h-11 rounded-control font-display font-extrabold text-[17px] tracking-[0.06em] uppercase"
                >
                  UPGRADE TO LV {level + 1} · {cost.coins} COINS
                </button>
              )}
            </div>
          </div>
        );
      })()}

      <BottomNav />
    </div>
  );
}
