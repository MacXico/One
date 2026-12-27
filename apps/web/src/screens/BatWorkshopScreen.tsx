import { useState } from 'react';
import { Check, Lock, Sparkles } from 'lucide-react';
import {
  BAT_CATALOG,
  canUpgradeBat,
  getBatUpgradeCost,
  getEffectiveBatBonus,
  type BatTierId,
} from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { BAT_VISUAL_SPECS } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { CoinHexIcon, WillowTokenIcon } from '../components/Icons';
import { soundEngine } from '../audio/soundEngine';
import { hapticNotify } from '../lib/haptics';

export function BatWorkshopScreen() {
  const profile = useProfileStore((s) => s.profile);
  const equipBat = useProfileStore((s) => s.equipBat);
  const upgradeBatTier = useProfileStore((s) => s.upgradeBatTier);
  const setScreen = useMatchStore((s) => s.setScreen);
  const showToast = useMatchStore((s) => s.showToast);

  const [selectedBatId, setSelectedBatId] = useState<BatTierId>(profile.equippedBatId);

  const batDef = BAT_CATALOG.find((b) => b.id === selectedBatId) ?? BAT_CATALOG[0]!;
  const batProg = profile.ownedBats[batDef.id];
  const unlocked = batProg?.unlocked ?? false;
  const level = batProg?.level ?? 1;
  const equipped = profile.equippedBatId === batDef.id;
  const bonus = getEffectiveBatBonus(batDef.id, level);
  const cost = getBatUpgradeCost(batDef.id, level);
  const canUpgrade = canUpgradeBat(profile, batDef.id);
  const visual = BAT_VISUAL_SPECS[batDef.id];

  const handleUpgrade = async () => {
    const ok = await upgradeBatTier(batDef.id);
    if (ok) {
      soundEngine.playUiTick();
      void hapticNotify('SUCCESS');
      showToast(`${batDef.name} upgraded to LV ${level + 1}!`, 'SUCCESS');
    } else {
      showToast('Need more Coins or Willow Tokens.', 'WARNING');
    }
  };

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="BAT WORKSHOP" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* Hero Willow Blade Showcase */}
        <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-4 flex items-center gap-4 shadow-panel">
          <div className="w-[104px] h-[200px] shrink-0 rounded-control bg-broadcast-900 border border-border-subtle flex items-center justify-center relative overflow-hidden">
            {/* Lv 10 trail halo */}
            {level >= 10 && (
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  background: `radial-gradient(circle at 50% 62%, ${visual.trailLv10}, transparent 68%)`,
                }}
              />
            )}
            <svg viewBox="0 0 90 190" className="h-[180px] w-[84px] relative z-10">
              {/* Handle grip */}
              <rect
                x="39"
                y="10"
                width="12"
                height="48"
                rx="3"
                fill={level >= 5 ? visual.gripLv5 : '#1a303f'}
                stroke="#0a151c"
                strokeWidth="1.5"
              />
              {/* Grip bands */}
              {[18, 26, 34, 42, 50].map((y) => (
                <line key={y} x1="39" y1={y} x2="51" y2={y} stroke="#0a151c" strokeWidth="1" opacity="0.55" />
              ))}
              {/* Bat shoulders & blade */}
              <path
                d="M36 56 L54 56 L62 66 L62 172 Q62 180 45 180 Q28 180 28 172 L28 66 Z"
                fill={visual.blade}
                stroke={visual.edge}
                strokeWidth="3"
              />
              {/* Willow wood grains */}
              {[35, 41, 49, 55].map((x) => (
                <line key={x} x1={x} y1="62" x2={x} y2="174" stroke={visual.grainLines} strokeWidth="1" />
              ))}
              {/* Center spine ridge */}
              <line x1="45" y1="58" x2="45" y2="178" stroke={visual.edge} strokeWidth="1.5" opacity="0.8" />
              {/* Sticker emblem */}
              <rect x="32" y="88" width="26" height="32" rx="3" fill={visual.sticker} />
              <polygon points="45,94 53,104 45,114 37,104" fill={visual.edge} />
            </svg>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div>
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-willow-gold">
                TIER {batDef.tierIndex + 1} · {unlocked ? `LV ${level} / 10` : 'LOCKED'}
              </p>
              <h2 className="font-display font-extrabold text-[26px] uppercase text-chalk leading-[0.95] mt-0.5">
                {batDef.name}
              </h2>
              {!unlocked && (
                <p className="font-mono text-[10px] text-out-scarlet-text mt-1">
                  {batDef.unlockDescription}
                </p>
              )}
            </div>

            {/* Unlock badges */}
            <div className="flex flex-wrap gap-1.5">
              <span
                className={`rounded-chip px-2 py-0.5 font-mono text-[9px] font-bold uppercase border ${
                  level >= 5
                    ? 'bg-umpire-green text-broadcast-950 border-umpire-green'
                    : 'bg-broadcast-900 text-chalk-dim border-border-subtle'
                }`}
              >
                LV 5 GRIP SKIN
              </span>
              <span
                className={`rounded-chip px-2 py-0.5 font-mono text-[9px] font-bold uppercase border flex items-center gap-1 ${
                  level >= 10
                    ? 'bg-willow-gold text-broadcast-950 border-willow-gold'
                    : 'bg-broadcast-900 text-chalk-dim border-border-subtle'
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />
                LV 10 TRAIL
              </span>
            </div>

            {/* 4 Stat Bars */}
            <div className="space-y-1.5 pt-1">
              {[
                { label: 'SWEET SPOT', value: bonus.sweetSpotPct, max: 35, color: '#22b561' },
                { label: 'POWER', value: bonus.powerPct, max: 35, color: '#e0a943' },
                { label: 'LOFT CTRL', value: bonus.loftControlPct, max: 30, color: '#38bdf8' },
                { label: 'EDGE PROT', value: bonus.edgeProtectionPct, max: 30, color: '#e8703a' },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="flex justify-between font-mono text-[9px] mb-0.5">
                    <span className="text-chalk-muted">{stat.label}</span>
                    <span className="font-bold text-chalk tabular-nums">+{stat.value.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-broadcast-800 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (stat.value / stat.max) * 100)}%`,
                        backgroundColor: stat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Action buttons */}
        {unlocked && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={equipped}
              data-testid={`equip-bat-${batDef.id}`}
              onClick={() => {
                void equipBat(batDef.id);
                soundEngine.playUiTick();
              }}
              className="btn-detent btn-slate h-12 rounded-control font-display font-bold text-[17px] tracking-[0.06em] uppercase flex items-center justify-center gap-1.5"
            >
              {equipped && <Check className="h-4 w-4 text-umpire-green" />}
              {equipped ? 'EQUIPPED' : 'EQUIP BAT'}
            </button>

            <button
              type="button"
              id="bat-upgrade-btn"
              data-testid={`upgrade-bat-${batDef.id}`}
              disabled={!canUpgrade || level >= 10}
              onClick={() => void handleUpgrade()}
              className="btn-detent btn-gold h-12 rounded-control flex flex-col items-center justify-center leading-none"
            >
              <span className="font-display font-extrabold text-[16px] tracking-[0.05em] uppercase">
                {level >= 10 ? 'MAX LEVEL' : `UPGRADE LV ${level + 1}`}
              </span>
              {level < 10 && (
                <span className="flex items-center gap-2 font-mono text-[10px] font-bold mt-0.5 tabular-nums">
                  <span className="flex items-center gap-0.5">
                    <CoinHexIcon className="h-3 w-3" /> {cost.coins}
                  </span>
                  <span className="flex items-center gap-0.5">
                    <WillowTokenIcon className="h-3 w-3" /> {cost.willowTokens}
                  </span>
                </span>
              )}
            </button>
          </div>
        )}

        {/* All 5 Bat Tiers List */}
        <section className="space-y-2">
          <p className="font-display font-bold text-[12px] tracking-[0.1em] uppercase text-chalk-muted">
            ALL WILLOW TIERS (100% FREE)
          </p>
          {BAT_CATALOG.map((bat) => {
            const prog = profile.ownedBats[bat.id];
            const isUnlocked = prog?.unlocked ?? false;
            const isSelected = bat.id === selectedBatId;
            const isEquipped = profile.equippedBatId === bat.id;
            const spec = BAT_VISUAL_SPECS[bat.id];

            return (
              <button
                key={bat.id}
                type="button"
                data-testid={`select-bat-${bat.id}`}
                onClick={() => setSelectedBatId(bat.id)}
                className={`btn-detent w-full rounded-control p-3 border flex items-center justify-between gap-3 text-left ${
                  isSelected
                    ? 'bg-broadcast-700 border-willow-gold'
                    : 'bg-broadcast-800 border-border-subtle hover:bg-broadcast-700/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-10 w-3 rounded-chip border border-broadcast-950 shrink-0"
                    style={{ backgroundColor: spec.blade, borderColor: spec.edge }}
                  />
                  <div className="min-w-0">
                    <p className="font-display font-bold text-[18px] uppercase text-chalk leading-none truncate">
                      {bat.name}
                    </p>
                    <p className="font-mono text-[9px] text-chalk-muted uppercase mt-1 truncate">
                      {isUnlocked ? `LEVEL ${prog?.level ?? 1} / 10` : bat.unlockDescription}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {!isUnlocked ? (
                    <Lock className="h-4 w-4 text-chalk-dim" />
                  ) : isEquipped ? (
                    <span className="rounded-chip bg-umpire-green px-2 py-0.5 font-mono text-[9px] font-bold text-broadcast-950 uppercase">
                      EQUIPPED
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] font-bold text-willow-gold tabular-nums">
                      LV {prog?.level ?? 1}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
