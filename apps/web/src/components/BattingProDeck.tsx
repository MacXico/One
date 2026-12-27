import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Play, ShieldCheck, Zap } from 'lucide-react';
import {
  CONFIDENCE_CONSTANTS,
  isSpecialShotUnlocked,
  type BatInput,
  type FielderCoord,
  type FootworkChoice,
  type MatchPlayerSnapshot,
  type ShotPaceTier,
} from '@pitchcraft/engine';
import { getShotZoneLabel, clamp } from '../lib/formatters';
import { hapticImpact, hapticSelection } from '../lib/haptics';
import { soundEngine } from '../audio/soundEngine';

interface BattingProDeckProps {
  striker: MatchPlayerSnapshot;
  confidence: number;
  fieldCoords: FielderCoord[];
  minimalHud: boolean;
  onToggleMinimalHud: () => void;
  disabled?: boolean;
  submitting?: boolean;
  lastFootworkFeedback?: 'SYNERGY' | 'NEUTRAL' | 'MISMATCH' | null;
  lastTimingGrade?: string | null;
  isFreeHit?: boolean;
  onSubmitBat: (input: BatInput) => void;
}

const FOOTWORK_OPTIONS: ReadonlyArray<{ id: FootworkChoice; label: string; short: string }> = [
  { id: 'STEP_OUT', label: 'STEP OUT', short: 'STEP' },
  { id: 'FRONT_FOOT', label: 'FRONT FOOT', short: 'FRONT' },
  { id: 'BACK_FOOT', label: 'BACK FOOT', short: 'BACK' },
];

const PACE_OPTIONS: ReadonlyArray<{
  id: ShotPaceTier;
  label: string;
  accent: string;
}> = [
  { id: 'DEFEND', label: 'DEFEND', accent: '#9db0ba' },
  { id: 'TIMED_GROUND', label: 'GROUND', accent: '#22b561' },
  { id: 'POWER_LOFT', label: 'LOFT', accent: '#e34d46' },
  { id: 'UNORTHODOX_SPECIAL', label: 'SPECIAL', accent: '#e0a943' },
];

export function BattingProDeck({
  striker,
  confidence,
  fieldCoords,
  minimalHud,
  onToggleMinimalHud,
  disabled = false,
  submitting = false,
  lastFootworkFeedback = null,
  lastTimingGrade = null,
  isFreeHit = false,
  onSubmitBat,
}: BattingProDeckProps) {
  const [shotAngleDeg, setShotAngleDeg] = useState<number>(35);
  const [footwork, setFootwork] = useState<FootworkChoice>('FRONT_FOOT');
  const [shotPace, setShotPace] = useState<ShotPaceTier>('TIMED_GROUND');
  const [attemptedRuns, setAttemptedRuns] = useState<number>(1);
  const [triggerDive, setTriggerDive] = useState<boolean>(false);
  const [runPhaseMode, setRunPhaseMode] = useState<boolean>(false);
  const [timingCursor, setTimingCursor] = useState<number>(0); // -1..1 oscillating
  const timingDirRef = useRef<1 | -1>(1);
  const wheelRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const specialUnlocked = isSpecialShotUnlocked(confidence, striker.activeTraitIds);

  // If special gets locked again after confidence drop, revert smoothly
  useEffect(() => {
    if (shotPace === 'UNORTHODOX_SPECIAL' && !specialUnlocked) {
      setShotPace('TIMED_GROUND');
    }
  }, [shotPace, specialUnlocked]);

  // Smooth oscillating timing needle simulating ball arrival meter
  useEffect(() => {
    if (disabled || submitting) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTimingCursor((prev) => {
        let next = prev + timingDirRef.current * dt * 1.45;
        if (next >= 1) {
          next = 1;
          timingDirRef.current = -1;
        } else if (next <= -1) {
          next = -1;
          timingDirRef.current = 1;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [disabled, submitting]);

  const fielderAngles = useMemo(() => {
    return fieldCoords.map((f) => ({
      id: f.id,
      label: f.label,
      angleDeg: ((Math.atan2(f.x, f.y) * 180) / Math.PI + 360) % 360,
    }));
  }, [fieldCoords]);

  const gapArcs = useMemo(() => {
    if (fielderAngles.length < 2) return [];
    const sorted = [...fielderAngles].map((f) => f.angleDeg).sort((a, b) => a - b);
    const arcs: Array<{ start: number; end: number }> = [];
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i]!;
      const b = i === sorted.length - 1 ? sorted[0]! + 360 : sorted[i + 1]!;
      if (b - a >= 38) {
        arcs.push({ start: a + 7, end: b - 7 });
      }
    }
    return arcs;
  }, [fielderAngles]);

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const svg = wheelRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    // Match broadcast wheel where 0° (straight down ground) is TOP (-y screen)
    const angle = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    setShotAngleDeg(Math.round(angle));
  };

  const handleWheelPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || submitting) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateAngleFromPointer(e.clientX, e.clientY);
    void hapticSelection();
  };

  const handleWheelPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || disabled || submitting) return;
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handleWheelPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handlePlayShot = () => {
    if (disabled || submitting) return;
    const timingDeltaMs = Math.round(timingCursor * 165);
    soundEngine.playUiTick();
    void hapticImpact(shotPace === 'POWER_LOFT' ? 'MEDIUM' : 'LIGHT');
    onSubmitBat({
      shotAngleDeg,
      footwork,
      shotPace,
      timingDeltaMs,
      attemptedRuns,
      triggerDive,
    });
    setTriggerDive(false);
    setRunPhaseMode(false);
  };

  const confPct = clamp(Math.round(confidence), 0, 100);
  const confBarColor =
    confPct >= 75
      ? '#f5b942'
      : confPct >= 65
        ? '#e0a943'
        : confPct >= 40
          ? '#22b561'
          : '#38bdf8';

  const zoneLabel = getShotZoneLabel(shotAngleDeg, striker.battingHand);
  const wheelSize = minimalHud ? 124 : 138;
  const cx = 75;
  const cy = 75;
  const ringR = 54;
  const handleRad = ((shotAngleDeg - 90) * Math.PI) / 180;
  const hx = cx + Math.cos(handleRad) * ringR;
  const hy = cy + Math.sin(handleRad) * ringR;

  const describeArc = (startDeg: number, endDeg: number, radius: number) => {
    const sRad = ((startDeg - 90) * Math.PI) / 180;
    const eRad = ((endDeg - 90) * Math.PI) / 180;
    const sx = cx + Math.cos(sRad) * radius;
    const sy = cy + Math.sin(sRad) * radius;
    const ex = cx + Math.cos(eRad) * radius;
    const ey = cy + Math.sin(eRad) * radius;
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  };

  const specialName =
    shotAngleDeg >= 135 && shotAngleDeg <= 225
      ? 'DILSCOOP'
      : shotAngleDeg > 225 && shotAngleDeg < 305
        ? striker.battingHand === 'RHB'
          ? 'REV SWEEP'
          : 'UPPER CUT'
        : 'HELICOPTER';

  const footworkFeedbackColor =
    lastFootworkFeedback === 'SYNERGY'
      ? 'border-l-umpire-green'
      : lastFootworkFeedback === 'MISMATCH'
        ? 'border-l-out-scarlet'
        : 'border-l-hawkeye-cyan';

  return (
    <section
      data-testid="batting-pro-deck"
      aria-label="Batting Pro Control Deck"
      className="shrink-0 w-full bg-broadcast-900 border-t border-broadcast-700 px-3 pt-2 pb-safe flex flex-col gap-1.5 animate-deck-enter select-none"
    >
      {/* Top Confidence & Minimal HUD strip */}
      <div className="flex items-center justify-between gap-2 h-6">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-chalk-muted uppercase shrink-0">
            CONF {confPct}
          </span>
          <div className="relative flex-1 h-[6px] rounded-full bg-broadcast-950 overflow-hidden border border-white/5">
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${confPct}%`, backgroundColor: confBarColor }}
            />
            <span
              className="absolute inset-y-0 w-[1.5px] bg-chalk/60"
              style={{ left: `${CONFIDENCE_CONSTANTS.specialUnlockThreshold}%` }}
              title="65: Special Shot Unlock"
            />
            <span
              className="absolute inset-y-0 w-[1.5px] bg-willow-gold"
              style={{ left: `${CONFIDENCE_CONSTANTS.perfectBoostThreshold}%` }}
              title="75: +15% Perfect Window"
            />
          </div>
          {specialUnlocked ? (
            <span className="font-mono text-[9px] font-bold text-willow-gold uppercase shrink-0">
              SP READY
            </span>
          ) : isFreeHit ? (
            <span className="font-mono text-[9px] font-bold text-floodlight uppercase shrink-0">
              FREE HIT
            </span>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="toggle-minimal-hud-btn"
          onClick={onToggleMinimalHud}
          className={`btn-detent flex items-center gap-1 h-6 px-2 rounded-chip font-mono text-[9px] font-semibold uppercase tracking-[0.05em] border ${
            minimalHud
              ? 'bg-hawkeye-cyan text-broadcast-950 border-hawkeye-cyan'
              : 'bg-broadcast-800 text-chalk-muted border-border-subtle hover:text-chalk'
          }`}
        >
          {minimalHud ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          MIN
        </button>
      </div>

      {/* Main controls OR Run & Dive quick bar */}
      {runPhaseMode ? (
        <div className="py-2 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-chalk-muted">
            <span>RUNNING CALL & DIVE TRIGGER</span>
            <span className="text-willow-gold font-bold">TARGET: {attemptedRuns} RUN(S)</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="run-dive-stop-btn"
              onClick={() => {
                setAttemptedRuns(0);
                setTriggerDive(false);
                setRunPhaseMode(false);
              }}
              className="btn-detent btn-slate h-16 rounded-control font-display font-bold text-[16px] uppercase tracking-[0.04em]"
            >
              STOP (0)
            </button>
            <button
              type="button"
              data-testid="run-dive-take-run-btn"
              onClick={() => {
                setAttemptedRuns((r) => (r >= 3 ? 1 : r + 1));
                void hapticSelection();
              }}
              className="btn-detent btn-gold h-16 rounded-control flex flex-col items-center justify-center"
            >
              <span className="font-display font-extrabold text-[19px] leading-none uppercase">
                RUN {attemptedRuns} → {attemptedRuns >= 3 ? 1 : attemptedRuns + 1}
              </span>
              <span className="font-mono text-[9px] font-bold uppercase mt-0.5">
                TAP TO CALL
              </span>
            </button>
            <button
              type="button"
              data-testid="run-dive-slide-btn"
              onClick={() => {
                setTriggerDive((d) => !d);
                void hapticImpact('MEDIUM');
              }}
              className={`btn-detent h-16 rounded-control font-display font-extrabold text-[18px] uppercase tracking-[0.04em] border ${
                triggerDive
                  ? 'bg-hawkeye-cyan text-broadcast-950 border-chalk'
                  : 'bg-broadcast-800 text-hawkeye-cyan border-hawkeye-cyan/50'
              }`}
            >
              {triggerDive ? 'DIVE ARMED' : 'DIVE!'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setRunPhaseMode(false)}
            className="btn-detent btn-slate h-9 rounded-control font-mono text-[11px] font-semibold uppercase"
          >
            BACK TO SHOT WHEEL
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[92px_1fr_92px] items-center gap-1.5">
            {/* Footwork vertical stack */}
            <div className="flex flex-col gap-1.5">
              {!minimalHud && (
                <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-chalk-dim leading-none">
                  FOOTWORK
                </span>
              )}
              {FOOTWORK_OPTIONS.map((opt) => {
                const active = footwork === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`footwork-${opt.id.toLowerCase()}`}
                    onClick={() => {
                      setFootwork(opt.id);
                      void hapticSelection();
                    }}
                    className={`btn-detent h-[36px] rounded-control px-2 text-left flex items-center justify-between font-sans text-[10px] font-bold tracking-[0.04em] uppercase border border-l-[3px] ${
                      active
                        ? `bg-broadcast-700 text-chalk border-broadcast-600 ${footworkFeedbackColor}`
                        : 'bg-broadcast-800/80 text-chalk-muted border-border-subtle border-l-transparent hover:text-chalk'
                    }`}
                  >
                    <span>{minimalHud ? opt.short : opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 360° Continuous Shot Wheel */}
            <div className="flex items-center justify-center">
              <svg
                ref={wheelRef}
                viewBox="0 0 150 150"
                width={wheelSize}
                height={wheelSize}
                data-testid="shot-wheel-360"
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
                className="touch-none cursor-crosshair shrink-0"
                role="slider"
                aria-label="360 degree continuous shot direction wheel"
                aria-valuemin={0}
                aria-valuemax={359}
                aria-valuenow={shotAngleDeg}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={ringR + 8}
                  fill="#0a151c"
                  fillOpacity={minimalHud ? 0.55 : 0.92}
                  stroke={minimalHud ? 'rgba(49,83,106,0.4)' : '#31536a'}
                  strokeWidth="1.5"
                />
                <circle cx={cx} cy={cy} r={ringR - 8} fill="#11222d" stroke="rgba(244,247,245,0.08)" strokeWidth="1" />

                {/* Open gap arcs */}
                {!minimalHud &&
                  gapArcs.map((arc, i) => (
                    <path
                      key={i}
                      d={describeArc(arc.start, arc.end, ringR)}
                      fill="none"
                      stroke="#22b561"
                      strokeOpacity="0.34"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  ))}

                {/* 15° Compass ticks */}
                {!minimalHud &&
                  Array.from({ length: 24 }).map((_, idx) => {
                    const a = (idx * 15 - 90) * (Math.PI / 180);
                    const r0 = idx % 6 === 0 ? ringR - 14 : ringR - 10;
                    const r1 = ringR - 8;
                    return (
                      <line
                        key={idx}
                        x1={cx + Math.cos(a) * r0}
                        y1={cy + Math.sin(a) * r0}
                        x2={cx + Math.cos(a) * r1}
                        y2={cy + Math.sin(a) * r1}
                        stroke={idx % 6 === 0 ? '#9db0ba' : '#31536a'}
                        strokeWidth={idx % 6 === 0 ? 1.5 : 1}
                      />
                    );
                  })}

                {/* Live opposing fielder dots */}
                {!minimalHud &&
                  fielderAngles.map((f) => {
                    const rad = ((f.angleDeg - 90) * Math.PI) / 180;
                    return (
                      <circle
                        key={f.id}
                        cx={cx + Math.cos(rad) * (ringR + 1)}
                        cy={cy + Math.sin(rad) * (ringR + 1)}
                        r="3"
                        fill="#e34d46"
                        stroke="#0a151c"
                        strokeWidth="0.8"
                      />
                    );
                  })}

                {/* Cardinal labels */}
                {!minimalHud && (
                  <>
                    <text x={cx} y="11" textAnchor="middle" fill="#9db0ba" fontSize="8" fontFamily="JetBrains Mono" fontWeight="600">
                      0° STR
                    </text>
                    <text x={cx} y="146" textAnchor="middle" fill="#7e94a0" fontSize="7.5" fontFamily="JetBrains Mono">
                      180°
                    </text>
                    <text x="142" y={cy + 3} textAnchor="end" fill="#7e94a0" fontSize="7.5" fontFamily="JetBrains Mono">
                      {striker.battingHand === 'RHB' ? 'OFF' : 'LEG'}
                    </text>
                    <text x="8" y={cy + 3} textAnchor="start" fill="#7e94a0" fontSize="7.5" fontFamily="JetBrains Mono">
                      {striker.battingHand === 'RHB' ? 'LEG' : 'OFF'}
                    </text>
                  </>
                )}

                {/* Aim directional line & draggable puck */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={hx}
                  y2={hy}
                  stroke="#e0a943"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx={hx} cy={hy} r="10" fill="#e0a943" stroke="#0a151c" strokeWidth="2" />
                <circle cx={hx} cy={hy} r="3" fill="#0a151c" />

                {/* Center degree readout */}
                <circle cx={cx} cy={cy} r="22" fill="#0a151c" stroke="#244052" strokeWidth="1.5" />
                <text
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  fill="#f4f7f5"
                  fontSize="11"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  {String(shotAngleDeg).padStart(3, '0')}°
                </text>
              </svg>
            </div>

            {/* Right telemetry & Play Shot trigger */}
            <div className="flex flex-col gap-1.5 items-stretch">
              {!minimalHud && (
                <div className="rounded-chip bg-broadcast-950 border border-border-subtle px-2 py-1 text-center">
                  <p className="font-mono text-[9px] text-chalk-dim uppercase leading-none">
                    {striker.battingHand} • GAP
                  </p>
                  <p className="font-display font-bold text-[14px] text-willow-gold uppercase leading-tight truncate">
                    {zoneLabel}
                  </p>
                </div>
              )}

              {/* Timing bar */}
              <div className="rounded-chip bg-broadcast-950 border border-border-subtle p-1.5">
                <div className="relative h-2.5 w-full rounded-full bg-broadcast-800 overflow-hidden">
                  <div className="absolute inset-y-0 left-[38%] right-[38%] bg-umpire-green/60" />
                  <div className="absolute inset-y-0 left-[46%] right-[46%] bg-willow-gold" />
                  <div
                    className="absolute top-0 bottom-0 w-[3px] bg-chalk rounded-full -translate-x-1/2"
                    style={{ left: `${50 + timingCursor * 48}%` }}
                  />
                </div>
                {lastTimingGrade && !minimalHud && (
                  <p className="mt-1 font-mono text-[8px] font-bold text-center text-chalk-muted uppercase truncate">
                    {lastTimingGrade.replace('_', ' ')}
                  </p>
                )}
              </div>

              <button
                type="button"
                id="play-shot-btn"
                data-testid="play-shot-btn"
                disabled={disabled || submitting}
                onClick={handlePlayShot}
                className="btn-detent btn-gold h-[48px] rounded-control font-display font-extrabold text-[16px] tracking-[0.06em] uppercase flex items-center justify-center gap-1"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {submitting ? 'LOCK…' : 'PLAY'}
              </button>

              <button
                type="button"
                data-testid="open-run-dive-btn"
                onClick={() => setRunPhaseMode(true)}
                className="btn-detent btn-slate h-7 rounded-chip font-mono text-[9px] font-semibold uppercase tracking-[0.04em]"
              >
                RUN:{attemptedRuns}{triggerDive ? '+DIVE' : ''}
              </button>
            </div>
          </div>

          {/* Bottom 4 Shot-Pace Tiers */}
          <div className="grid grid-cols-4 gap-1.5">
            {PACE_OPTIONS.map((opt) => {
              const isSpecial = opt.id === 'UNORTHODOX_SPECIAL';
              const locked = isSpecial && !specialUnlocked;
              const active = shotPace === opt.id;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={locked}
                  data-testid={`shot-pace-${opt.id.toLowerCase()}`}
                  onClick={() => {
                    if (locked) return;
                    setShotPace(opt.id);
                    void hapticSelection();
                  }}
                  className={`btn-detent relative h-[40px] rounded-control px-1 flex flex-col items-center justify-center border transition-colors ${
                    locked
                      ? 'bg-broadcast-950/70 border-border-subtle text-chalk-disabled cursor-not-allowed'
                      : active
                        ? isSpecial
                          ? 'bg-willow-gold-muted border-willow-gold text-willow-gold'
                          : 'bg-broadcast-700 border-chalk/30 text-chalk'
                        : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
                  }`}
                >
                  {active && !locked && (
                    <span
                      className="absolute bottom-0 inset-x-1.5 h-[2px] rounded-full"
                      style={{ backgroundColor: opt.accent }}
                    />
                  )}
                  <span className="flex items-center gap-0.5 font-sans text-[10px] font-bold tracking-[0.03em] uppercase leading-none">
                    {locked ? (
                      <Lock className="h-2.5 w-2.5" />
                    ) : opt.id === 'DEFEND' ? (
                      <ShieldCheck className="h-2.5 w-2.5" />
                    ) : isSpecial ? (
                      <Zap className="h-2.5 w-2.5 text-willow-gold" />
                    ) : null}
                    {isSpecial && !locked ? specialName.slice(0, 8) : opt.label}
                  </span>
                  {locked && (
                    <span className="font-mono text-[8px] text-chalk-dim mt-0.5 leading-none">
                      65+ CONF
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
