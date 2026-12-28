import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  formatOvers,
  getStadiumById,
  type InningsState,
  type MatchState,
} from '@pitchcraft/engine';
import { STADIUM_PREVIEW_PALETTES, getTeamCode } from '../lib/formatters';

type AnalyticsTab = 'SCORECARD' | 'WAGON' | 'PITCH' | 'MANHATTAN' | 'WORM';

interface AnalyticsModalProps {
  open: boolean;
  matchState: MatchState;
  onClose: () => void;
}

export function AnalyticsModal({ open, matchState, onClose }: AnalyticsModalProps) {
  const [tab, setTab] = useState<AnalyticsTab>('SCORECARD');
  const [selectedInnIdx, setSelectedInnIdx] = useState<number>(matchState.currentInningsIndex);
  const [wagonFilter, setWagonFilter] = useState<'ALL' | 'BOUNDARIES'>('ALL');
  const [pitchViewMode, setPitchViewMode] = useState<'TOP' | 'BEEHIVE'>('TOP');

  useEffect(() => {
    if (open) {
      setSelectedInnIdx(Math.max(0, Math.min(matchState.currentInningsIndex, matchState.innings.length - 1)));
    }
  }, [open, matchState.currentInningsIndex, matchState.innings.length]);

  const safeIdx = Math.max(0, Math.min(selectedInnIdx, matchState.innings.length - 1));
  const innings: InningsState | undefined = matchState.innings[safeIdx] ?? matchState.innings[0];
  const stadium = getStadiumById(matchState.config.stadiumId);
  const palette = STADIUM_PREVIEW_PALETTES[matchState.config.stadiumId];

  const wagonShots = useMemo(() => {
    if (!innings) return [];
    const out: Array<{ angleDeg: number; distanceM: number; runs: number; isBoundary: boolean }> = [];
    for (const stats of Object.values(innings.batterStats)) {
      for (const shot of stats.wagonWheel) {
        if (wagonFilter === 'BOUNDARIES' && !shot.isBoundary) continue;
        out.push(shot);
      }
    }
    return out;
  }, [innings, wagonFilter]);

  if (!open || !innings) return null;

  const inn1 = matchState.innings[0];
  const inn2 = matchState.innings[1];
  const maxOversCount = Math.max(
    1,
    inn1?.overRunsHistory.length ?? 0,
    inn2?.overRunsHistory.length ?? 0,
    Math.ceil(innings.legalBalls / 6)
  );

  const getTeamNameForSide = (side: 'HOME' | 'AWAY') =>
    side === 'HOME' ? matchState.config.homeTeam.name : matchState.config.awayTeam.name;

  const battingRows = Object.values(innings.batterStats).filter((b) => b.balls > 0 || b.isOut || b.playerId === innings.strikerId || b.playerId === innings.nonStrikerId);
  const bowlingRows = Object.values(innings.bowlerStats).filter((b) => b.legalBalls > 0 || b.wides > 0 || b.noBalls > 0);

  return (
    <div
      data-testid="analytics-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Match Analytics and Scorecard"
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#060d12]/88 backdrop-blur-sm"
    >
      <div className="w-full max-w-[440px] h-[88dvh] max-h-[780px] flex flex-col rounded-t-sheet sm:rounded-panel bg-broadcast-950 border border-border-default shadow-stage animate-sheet-enter overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 bg-broadcast-900 border-b border-broadcast-700">
          <div>
            <h2 className="font-display font-extrabold text-[22px] tracking-[0.04em] uppercase text-chalk leading-none">
              MATCH ANALYTICS
            </h2>
            <p className="font-mono text-[10px] text-chalk-muted uppercase mt-0.5">
              {stadium.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Analytics"
            className="btn-detent flex h-9 w-9 items-center justify-center rounded-control text-chalk-muted hover:bg-broadcast-800 hover:text-chalk"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab underlines */}
        <div className="shrink-0 flex overflow-x-auto scrollbar-none bg-broadcast-900 border-b border-border-subtle px-2">
          {(
            [
              ['SCORECARD', 'SCORECARD'],
              ['WAGON', 'WAGON'],
              ['PITCH', 'PITCH MAP'],
              ['MANHATTAN', 'MANHATTAN'],
              ['WORM', 'WORM'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`analytics-tab-${id.toLowerCase()}`}
              onClick={() => setTab(id)}
              className={`shrink-0 px-3 py-2.5 font-display font-bold text-[13px] tracking-[0.06em] uppercase border-b-2 transition-colors ${
                tab === id
                  ? 'border-willow-gold text-chalk'
                  : 'border-transparent text-chalk-dim hover:text-chalk-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Innings switcher (when multiple innings exist) */}
        {matchState.innings.length > 1 && (tab === 'SCORECARD' || tab === 'WAGON' || tab === 'PITCH') && (
          <div className="shrink-0 flex gap-1.5 px-3 pt-2.5">
            {matchState.innings.map((inn, i) => (
              <button
                key={inn.inningsNumber}
                type="button"
                onClick={() => setSelectedInnIdx(i)}
                className={`flex-1 h-8 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                  safeIdx === i
                    ? 'bg-broadcast-700 border-willow-gold text-chalk'
                    : 'bg-broadcast-900 border-border-subtle text-chalk-muted'
                }`}
              >
                {getTeamCode(getTeamNameForSide(inn.battingSide))} {inn.runs}/{inn.wickets}
                {inn.isSuperOver ? ' SO' : ''}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin pb-safe">
          {tab === 'SCORECARD' && (
            <div className="space-y-3">
              {/* Batting table */}
              <div className="rounded-control bg-broadcast-900 border border-border-subtle overflow-hidden">
                <div className="px-3 py-2 border-b border-border-subtle flex items-center justify-between bg-broadcast-800/60">
                  <span className="font-display font-bold text-[14px] tracking-[0.06em] uppercase text-chalk">
                    {getTeamNameForSide(innings.battingSide)} BATTING
                  </span>
                  <span className="font-mono font-bold text-[12px] text-willow-gold tabular-nums">
                    {innings.runs}/{innings.wickets} ({formatOvers(innings.legalBalls)})
                  </span>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle font-mono text-[9px] text-chalk-dim uppercase">
                      <th className="py-1.5 pl-3">BATTER</th>
                      <th className="py-1.5 text-right">R</th>
                      <th className="py-1.5 text-right">B</th>
                      <th className="py-1.5 text-right">4s</th>
                      <th className="py-1.5 text-right">6s</th>
                      <th className="py-1.5 pr-3 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {battingRows.map((b) => (
                      <tr key={b.playerId} className="border-b border-white/5 last:border-b-0">
                        <td className="py-2 pl-3 pr-2">
                          <div className="font-sans text-[12px] font-semibold text-chalk leading-tight">
                            {b.shortName}
                            {!b.isOut && (b.playerId === innings.strikerId || b.playerId === innings.nonStrikerId) ? '*' : ''}
                          </div>
                          <div className="font-mono text-[9px] text-chalk-dim uppercase">
                            {b.isOut ? b.dismissalType?.replace('_', ' ') ?? 'OUT' : 'NOT OUT'}
                          </div>
                        </td>
                        <td className="py-2 text-right font-mono text-[12px] font-bold text-chalk tabular-nums">
                          {b.runs}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-chalk-muted tabular-nums">
                          {b.balls}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-chalk-muted tabular-nums">
                          {b.fours}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-willow-gold tabular-nums">
                          {b.sixes}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-[11px] text-chalk-secondary tabular-nums">
                          {b.strikeRate.toFixed(0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-3 py-1.5 bg-broadcast-950/60 border-t border-border-subtle flex justify-between font-mono text-[10px] text-chalk-muted">
                  <span>EXTRAS</span>
                  <span className="tabular-nums text-chalk">
                    {innings.extras.total} (WD {innings.extras.wides}, NB {innings.extras.noBalls}, B {innings.extras.byes}, LB {innings.extras.legByes})
                  </span>
                </div>
              </div>

              {/* Bowling table */}
              <div className="rounded-control bg-broadcast-900 border border-border-subtle overflow-hidden">
                <div className="px-3 py-2 border-b border-border-subtle bg-broadcast-800/60">
                  <span className="font-display font-bold text-[14px] tracking-[0.06em] uppercase text-chalk">
                    {getTeamNameForSide(innings.bowlingSide)} BOWLING
                  </span>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle font-mono text-[9px] text-chalk-dim uppercase">
                      <th className="py-1.5 pl-3">BOWLER</th>
                      <th className="py-1.5 text-right">O</th>
                      <th className="py-1.5 text-right">M</th>
                      <th className="py-1.5 text-right">R</th>
                      <th className="py-1.5 text-right">W</th>
                      <th className="py-1.5 pr-3 text-right">ECON</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bowlingRows.map((bw) => (
                      <tr key={bw.playerId} className="border-b border-white/5 last:border-b-0">
                        <td className="py-2 pl-3 font-sans text-[12px] font-semibold text-chalk">
                          {bw.shortName}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-chalk-muted tabular-nums">
                          {formatOvers(bw.legalBalls)}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-chalk-muted tabular-nums">
                          {bw.maidens}
                        </td>
                        <td className="py-2 text-right font-mono text-[11px] text-chalk-secondary tabular-nums">
                          {bw.runsConceded}
                        </td>
                        <td className="py-2 text-right font-mono text-[12px] font-bold text-willow-gold tabular-nums">
                          {bw.wickets}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-[11px] text-chalk-secondary tabular-nums">
                          {bw.economy.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {innings.fallOfWickets.length > 0 && (
                <div className="rounded-control bg-broadcast-900 border border-border-subtle p-3">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-chalk-dim mb-2">
                    FALL OF WICKETS
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {innings.fallOfWickets.map((fow) => (
                      <span
                        key={fow.wicket}
                        className="rounded-chip bg-broadcast-800 border border-border-subtle px-2 py-1 font-mono text-[10px] text-chalk tabular-nums"
                      >
                        {fow.wicket}-{fow.runs} ({fow.overLabel})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'WAGON' && (
            <div className="space-y-2.5">
              <div className="flex gap-1.5">
                {(['ALL', 'BOUNDARIES'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setWagonFilter(f)}
                    className={`h-8 px-3 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                      wagonFilter === f
                        ? 'bg-broadcast-700 border-willow-gold text-chalk'
                        : 'bg-broadcast-900 border-border-subtle text-chalk-muted'
                    }`}
                  >
                    {f === 'ALL' ? 'ALL SHOTS' : '4s & 6s ONLY'}
                  </button>
                ))}
              </div>
              <div className="rounded-control bg-broadcast-900 border border-border-subtle p-3 flex flex-col items-center">
                <svg viewBox="0 0 280 280" className="w-full max-w-[280px] aspect-square">
                  <circle cx="140" cy="140" r="126" fill={palette.turfDark} stroke="#f4f7f5" strokeWidth="2" />
                  <circle cx="140" cy="140" r="56" fill="none" stroke="#f4f7f5" strokeOpacity="0.45" strokeDasharray="4 4" />
                  <rect x="136" y="122" width="8" height="36" fill={palette.clay} rx="1" />
                  {wagonShots.map((s, i) => {
                    const rad = (s.angleDeg * Math.PI) / 180;
                    const len = Math.min(122, (s.distanceM / Math.max(stadium.straightBoundaryM, 65)) * 120);
                    const ex = 140 + Math.sin(rad) * len;
                    const ey = 140 - Math.cos(rad) * len;
                    const color = s.runs >= 6 ? '#e0a943' : s.runs === 4 ? '#22b561' : '#c8d3cf';
                    return (
                      <line
                        key={i}
                        x1="140"
                        y1="140"
                        x2={ex}
                        y2={ey}
                        stroke={color}
                        strokeWidth={s.isBoundary ? 2.4 : 1.3}
                        strokeOpacity="0.88"
                      />
                    );
                  })}
                  <circle cx="140" cy="140" r="4" fill="#f4f7f5" />
                </svg>
                <div className="flex items-center gap-4 mt-2.5 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-chalk-secondary">
                    <span className="h-2 w-4 bg-chalk-secondary inline-block rounded-full" /> 1-3s
                  </span>
                  <span className="flex items-center gap-1 text-umpire-green">
                    <span className="h-2 w-4 bg-umpire-green inline-block rounded-full" /> 4s
                  </span>
                  <span className="flex items-center gap-1 text-willow-gold">
                    <span className="h-2 w-4 bg-willow-gold inline-block rounded-full" /> 6s
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'PITCH' && (
            <div className="space-y-2.5">
              <div className="flex gap-1.5">
                {(['TOP', 'BEEHIVE'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPitchViewMode(m)}
                    className={`h-8 px-3 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                      pitchViewMode === m
                        ? 'bg-broadcast-700 border-willow-gold text-chalk'
                        : 'bg-broadcast-900 border-border-subtle text-chalk-muted'
                    }`}
                  >
                    {m === 'TOP' ? '22-YD PITCH MAP' : 'STUMP BEE-HIVE'}
                  </button>
                ))}
              </div>
              <div className="rounded-control bg-broadcast-900 border border-border-subtle p-3 flex flex-col items-center">
                {pitchViewMode === 'TOP' ? (
                  <svg viewBox="0 0 180 280" className="w-full max-w-[200px] h-[270px]">
                    <rect width="180" height="280" fill={palette.turfDark} rx="8" />
                    <rect x="34" y="16" width="112" height="248" fill={palette.clay} rx="3" />
                    <rect x="34" y="16" width="112" height="72" fill="#e03e36" fillOpacity="0.14" />
                    <rect x="34" y="88" width="112" height="84" fill="#f5b942" fillOpacity="0.12" />
                    <rect x="34" y="172" width="112" height="92" fill="#38bdf8" fillOpacity="0.12" />
                    <line x1="34" y1="32" x2="146" y2="32" stroke="#f4f7f5" strokeWidth="1.5" />
                    <line x1="34" y1="248" x2="146" y2="248" stroke="#f4f7f5" strokeWidth="1.5" />
                    {innings.balls.map((b) => {
                      const bx = 90 + (b.bowl.pitchX / 1.35) * 52;
                      const by = 32 + (b.bowl.pitchY / 11.5) * 212;
                      const fill = b.dismissal
                        ? '#e03e36'
                        : b.isBoundarySix || b.isBoundaryFour
                          ? '#e0a943'
                          : b.runsOffBat > 0
                            ? '#38bdf8'
                            : '#9db0ba';
                      return (
                        <circle
                          key={b.ballId}
                          cx={bx}
                          cy={by}
                          r={b.dismissal ? 6 : 4.5}
                          fill={fill}
                          stroke="#0a151c"
                          strokeWidth="1.2"
                        />
                      );
                    })}
                  </svg>
                ) : (
                  <svg viewBox="0 0 260 180" className="w-full max-w-[260px] h-[180px]">
                    <rect width="260" height="180" fill="#071117" rx="8" />
                    <line x1="20" y1="154" x2="240" y2="154" stroke="#31536a" strokeWidth="1.5" />
                    <g stroke="#f4f7f5" strokeWidth="3">
                      <line x1="112" y1="78" x2="112" y2="154" />
                      <line x1="130" y1="78" x2="130" y2="154" />
                      <line x1="148" y1="78" x2="148" y2="154" />
                      <line x1="109" y1="78" x2="151" y2="78" stroke="#e0a943" strokeWidth="2.5" />
                    </g>
                    {innings.balls.map((b) => {
                      const hx = 130 + b.bowl.pitchX * 70;
                      const hy = Math.max(24, Math.min(148, 148 - (b.bowl.pitchY / 11.5) * 95));
                      const fill = b.dismissal
                        ? '#e03e36'
                        : b.isBoundarySix || b.isBoundaryFour
                          ? '#e0a943'
                          : '#38bdf8';
                      return <circle key={b.ballId} cx={hx} cy={hy} r="5" fill={fill} opacity="0.88" />;
                    })}
                  </svg>
                )}
              </div>
            </div>
          )}

          {tab === 'MANHATTAN' && (
            <div className="rounded-control bg-broadcast-900 border border-border-subtle p-3">
              <p className="font-display font-bold text-[14px] tracking-[0.06em] uppercase text-chalk mb-2">
                RUNS PER OVER
              </p>
              <svg viewBox="0 0 320 180" className="w-full h-44">
                <line x1="24" y1="150" x2="310" y2="150" stroke="#31536a" strokeWidth="1" />
                {Array.from({ length: maxOversCount }).map((_, idx) => {
                  const r1 = inn1?.overRunsHistory[idx] ?? 0;
                  const r2 = inn2?.overRunsHistory[idx] ?? 0;
                  const w1 = inn1?.overWicketsHistory[idx] ?? 0;
                  const w2 = inn2?.overWicketsHistory[idx] ?? 0;
                  const maxRun = Math.max(
                    12,
                    ...(inn1?.overRunsHistory ?? [0]),
                    ...(inn2?.overRunsHistory ?? [0])
                  );
                  const groupW = 280 / maxOversCount;
                  const bw = Math.min(14, Math.max(5, groupW * 0.36));
                  const gx = 28 + idx * groupW;
                  const h1 = (r1 / maxRun) * 116;
                  const h2 = (r2 / maxRun) * 116;
                  return (
                    <g key={idx}>
                      <rect x={gx} y={150 - h1} width={bw} height={h1} fill="#38bdf8" rx="1.5" />
                      {w1 > 0 && <circle cx={gx + bw / 2} cy={144 - h1} r="3.5" fill="#e03e36" />}
                      {inn2 && (
                        <>
                          <rect x={gx + bw + 2} y={150 - h2} width={bw} height={h2} fill="#e0a943" rx="1.5" />
                          {w2 > 0 && <circle cx={gx + bw + 2 + bw / 2} cy={144 - h2} r="3.5" fill="#e03e36" />}
                        </>
                      )}
                      <text x={gx + bw} y="166" textAnchor="middle" fill="#7e94a0" fontSize="9" fontFamily="JetBrains Mono">
                        {idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {tab === 'WORM' && (
            <div className="rounded-control bg-broadcast-900 border border-border-subtle p-3">
              <p className="font-display font-bold text-[14px] tracking-[0.06em] uppercase text-chalk mb-2">
                CUMULATIVE WORM PROGRESSION
              </p>
              <svg viewBox="0 0 320 180" className="w-full h-44">
                <line x1="24" y1="150" x2="310" y2="150" stroke="#31536a" strokeWidth="1" />
                {(() => {
                  const buildCum = (arr: number[]) => {
                    const out = [0];
                    let sum = 0;
                    for (const v of arr) {
                      sum += v;
                      out.push(sum);
                    }
                    return out;
                  };
                  const c1 = buildCum(inn1?.overRunsHistory ?? []);
                  const c2 = buildCum(inn2?.overRunsHistory ?? []);
                  const maxScore = Math.max(20, ...c1, ...c2, inn1?.runs ?? 0, inn2?.runs ?? 0);
                  const toPts = (arr: number[]) =>
                    arr
                      .map((v, i) => {
                        const x = 28 + (i / Math.max(1, maxOversCount)) * 276;
                        const y = 150 - (v / maxScore) * 124;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ');
                  return (
                    <>
                      <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={toPts(c1)} />
                      {inn2 && (
                        <polyline fill="none" stroke="#e0a943" strokeWidth="2.5" points={toPts(c2)} />
                      )}
                    </>
                  );
                })()}
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
