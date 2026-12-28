import { useState } from 'react';
import { BarChart3, Radar, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import {
  formatOvers,
  getBattingTeam,
  getCurrentBowler,
  getCurrentInnings,
  getCurrentRunRate,
  getRequiredRunRate,
  type MatchState,
} from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { getBallChipStyle, getTeamCode } from '../lib/formatters';
import { CricketBallShineDot } from './Icons';

interface BroadcastScorebarProps {
  matchState: MatchState;
  localSide: 'HOME' | 'AWAY';
  onOpenFieldEditor: () => void;
  onOpenAnalytics: () => void;
  onOpenMenu: () => void;
}

export function BroadcastScorebar({
  matchState,
  localSide,
  onOpenFieldEditor,
  onOpenAnalytics,
  onOpenMenu,
}: BroadcastScorebarProps) {
  const sfxEnabled = useProfileStore((s) => s.profile.settings.sfxEnabled);
  const updateSettings = useProfileStore((s) => s.updateSettings);
  const [showShineTooltip, setShowShineTooltip] = useState(false);

  if (matchState.innings.length === 0) {
    const homeCode = getTeamCode(matchState.config.homeTeam.name);
    const awayCode = getTeamCode(matchState.config.awayTeam.name);
    const formatLabel =
      matchState.config.format === 'SUPER_OVER'
        ? 'SUPER OVER'
        : matchState.config.format === 'FIVE_OVER'
          ? '5-OVER MATCH'
          : 'T20 MATCH';
    return (
      <header
        data-testid="broadcast-scorebar"
        className="shrink-0 w-full bg-scrim-scorebar backdrop-blur-md border-b border-broadcast-700 shadow-scorebug pt-safe z-30 relative"
      >
        <div className="h-[46px] flex items-center justify-between pr-1.5 gap-2">
          <div className="flex items-center gap-2 min-w-0 h-full">
            <div className="w-1.5 h-full shrink-0 bg-willow-gold" />
            <div className="flex flex-col justify-center min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-bold text-[19px] tracking-[0.04em] text-chalk uppercase leading-none">
                  {homeCode} <span className="text-chalk-dim text-[13px]">VS</span> {awayCode}
                </span>
                <span className="rounded-chip bg-willow-gold-muted border border-willow-gold/60 px-1.5 py-0.5 font-mono text-[9px] font-bold text-willow-gold uppercase leading-none">
                  TOSS
                </span>
              </div>
              <span className="font-mono font-semibold text-[9px] tracking-[0.06em] text-chalk-dim uppercase leading-none mt-0.5">
                {formatLabel}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void updateSettings({ sfxEnabled: !sfxEnabled })}
              data-testid="btn-toggle-audio"
              aria-label={sfxEnabled ? 'Mute Audio' : 'Unmute Audio'}
              className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
            >
              {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-out-scarlet-text" />}
            </button>
            <button
              type="button"
              onClick={onOpenMenu}
              data-testid="btn-match-menu"
              aria-label="Match Menu"
              className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="h-[30px] px-2.5 flex items-center justify-between gap-2 bg-[#0d1b24] border-t border-white/5">
          <span className="font-mono text-[9px] font-semibold text-chalk-muted uppercase tracking-[0.06em]">
            PRE-MATCH COIN TOSS
          </span>
          <span className="font-mono text-[9px] text-willow-gold uppercase font-bold">
            {matchState.config.timeOfDay.replace(/_/g, ' ')}
          </span>
        </div>
      </header>
    );
  }

  const innings = getCurrentInnings(matchState);
  const battingTeam = getBattingTeam(matchState);
  const bowler = getCurrentBowler(matchState);
  const bowlerStats = innings.bowlerStats[bowler.cardId];
  const teamCode = getTeamCode(battingTeam.name);
  const crr = getCurrentRunRate(innings);
  const rrr = getRequiredRunRate(innings);
  const ballsLeft = Math.max(0, innings.maxBalls - innings.legalBalls);
  const runsNeeded =
    innings.targetRuns !== null ? Math.max(0, innings.targetRuns - innings.runs) : null;

  const isHomeBatting = innings.battingSide === 'HOME';
  const kitBarColor = isHomeBatting ? 'bg-kit-a-primary' : 'bg-kit-b-primary';
  const drsTotalDots =
    localSide === innings.battingSide
      ? innings.drsReviewsRemainingBatting
      : innings.drsReviewsRemainingBowling;
  const maxDrsInMatch = Math.max(
    innings.drsReviewsRemainingBatting,
    innings.drsReviewsRemainingBowling,
    matchState.config.drsReviewsOverride ?? (matchState.config.format === 'T20' ? 2 : matchState.config.format === 'FIVE_OVER' ? 1 : 0)
  );

  const stamina = Math.round(bowlerStats?.stamina ?? 100);
  const staminaColor =
    stamina >= 60 ? 'bg-umpire-green' : stamina >= 40 ? 'bg-floodlight' : 'bg-out-scarlet';

  const currentOverBalls = innings.balls
    .filter((b) => b.overNumber === Math.floor(innings.legalBalls / 6) || innings.balls.slice(-6).includes(b))
    .slice(-6);

  const shine = Math.round(innings.ballShine);
  const shineText =
    shine < 35
      ? `SHINE ${shine}% • REV SWING READY`
      : shine < 65
        ? `SHINE ${shine}% • CUTTERS & GRIP`
        : `SHINE ${shine}% • SWING ACTIVE`;

  return (
    <header
      data-testid="broadcast-scorebar"
      className="shrink-0 w-full bg-scrim-scorebar backdrop-blur-md border-b border-broadcast-700 shadow-scorebug pt-safe z-30 relative"
    >
      {/* Top strip ~48px */}
      <div className="h-[46px] flex items-center justify-between pr-1.5 gap-2">
        <div className="flex items-center gap-2 min-w-0 h-full">
          <div className={`w-1.5 h-full shrink-0 ${kitBarColor}`} />
          <div className="flex flex-col justify-center min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display font-bold text-[15px] tracking-[0.06em] text-chalk-secondary uppercase leading-none">
                {teamCode}
              </span>
              <span
                data-testid="scorebar-total"
                className="font-display font-bold text-[26px] leading-none tracking-[0.01em] text-chalk tabular-nums"
              >
                {innings.runs}/{innings.wickets}
              </span>
              <span
                data-testid="scorebar-overs"
                className="font-mono font-semibold text-[11px] text-chalk-muted tabular-nums leading-none"
              >
                ({formatOvers(innings.legalBalls)})
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 whitespace-nowrap overflow-hidden">
              <span className="font-mono font-semibold text-[9px] tracking-[0.02em] text-chalk-dim tabular-nums leading-none shrink-0">
                CRR {crr.toFixed(2)}
              </span>
              {runsNeeded !== null && innings.targetRuns !== null ? (
                <span className="font-mono font-semibold text-[9px] tracking-[0.02em] text-willow-gold tabular-nums leading-none truncate">
                  T{innings.targetRuns}·N{runsNeeded}/{ballsLeft}
                  {rrr !== null ? ` (${rrr.toFixed(1)})` : ''}
                </span>
              ) : (
                <span className="font-mono font-semibold text-[9px] tracking-[0.04em] text-chalk-dim uppercase leading-none shrink-0">
                  {innings.isSuperOver ? 'SUPER OV' : `${Math.round(innings.maxBalls / 6)} OV`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right telemetry + actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowShineTooltip((v) => !v)}
            data-testid="scorebar-ball-shine"
            aria-label={shineText}
            className="flex items-center justify-center h-8 px-1 rounded-chip hover:bg-broadcast-800/80"
          >
            <CricketBallShineDot shine={shine} />
          </button>

          {maxDrsInMatch > 0 && (
            <div
              className="flex items-center gap-1 px-1"
              title={`DRS Reviews Remaining: Bat ${drsTotalDots} / Bowl ${innings.drsReviewsRemainingBowling}`}
              data-testid="scorebar-drs-dots"
            >
              {Array.from({ length: Math.min(2, maxDrsInMatch) }).map((_, i) => {
                const avail = i < drsTotalDots;
                return (
                  <span
                    key={i}
                    className={`h-[7px] w-[7px] rotate-45 inline-block border ${
                      avail
                        ? 'bg-floodlight border-floodlight'
                        : 'bg-transparent border-chalk-disabled'
                    }`}
                  />
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenFieldEditor}
            data-testid="btn-open-field-editor"
            aria-label="Open Field Editor"
            className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
          >
            <Radar className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenAnalytics}
            data-testid="btn-open-analytics"
            aria-label="Open Match Analytics"
            className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
          >
            <BarChart3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void updateSettings({ sfxEnabled: !sfxEnabled })}
            data-testid="btn-toggle-audio"
            aria-label={sfxEnabled ? 'Mute Audio' : 'Unmute Audio'}
            className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
          >
            {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-out-scarlet-text" />}
          </button>
          <button
            type="button"
            onClick={onOpenMenu}
            data-testid="btn-match-menu"
            aria-label="Match Menu"
            className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-secondary hover:bg-broadcast-800 hover:text-chalk"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-strip ~30px */}
      <div className="h-[30px] px-2.5 flex items-center justify-between gap-2 bg-[#0d1b24] border-t border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10px] font-semibold text-chalk-secondary uppercase truncate">
            {bowler.shortName}{' '}
            <span className="text-chalk-muted tabular-nums">
              {formatOvers(bowlerStats?.legalBalls ?? 0)}-{bowlerStats?.maidens ?? 0}-
              {bowlerStats?.runsConceded ?? 0}-{bowlerStats?.wickets ?? 0}
            </span>
          </span>
          <div className="flex items-center gap-1 shrink-0" title={`Bowler Stamina ${stamina}%`}>
            <div className="w-9 h-[4px] rounded-full bg-broadcast-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${staminaColor}`}
                style={{ width: `${Math.max(4, stamina)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" data-testid="scorebar-last-balls">
          {currentOverBalls.length === 0 ? (
            <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-chalk-dim">
              READY
            </span>
          ) : (
            currentOverBalls.map((ball) => {
              const chip = getBallChipStyle(ball);
              return (
                <span
                  key={ball.ballId}
                  className={`inline-flex h-[19px] min-w-[19px] px-1 items-center justify-center rounded-chip font-mono text-[10px] tabular-nums leading-none ${chip.className}`}
                >
                  {chip.label}
                </span>
              );
            })
          )}
        </div>
      </div>

      {showShineTooltip && (
        <button
          type="button"
          onClick={() => setShowShineTooltip(false)}
          className="absolute right-2 top-[44px] z-40 rounded-chip bg-broadcast-950 border border-hawkeye-cyan/60 px-2.5 py-1 font-mono text-[10px] font-semibold text-chalk shadow-panel"
        >
          {shineText}
        </button>
      )}
    </header>
  );
}
