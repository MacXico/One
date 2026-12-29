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
  incomingHint?: {
    pitchX: number;
    pitchY: number;
    deliveryLabel: string;
    isPace: boolean;
  } | null;
  timingProgressRef?: { current: number | null };
  externalSwingTrigger?: number;
  onSubmitBat: (input: BatInput) => void;
}

const FOOTWORK_OPTIONS: ReadonlyArray<{ id: FootworkChoice; label: string }> = [
  { id: 'FRONT_FOOT', label: 'Front' },
  { id: 'BACK_FOOT', label: 'Back' },
  { id: 'STEP_OUT', label: 'Charge' },
];

const PACE_OPTIONS: ReadonlyArray<{
  id: ShotPaceTier;
  label: string;
  accent: string;
}> = [
  { id: 'DEFEND', label: 'Defend', accent: '#9db0ba' },
  { id: 'TIMED_GROUND', label: 'Drive', accent: '#22b561' },
  { id: 'POWER_LOFT', label: 'Loft', accent: '#e34d46' },
  { id: 'UNORTHODOX_SPECIAL', label: 'Special', accent: '#e0a943' },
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
  incomingHint = null,
  timingProgressRef,
  externalSwingTrigger = 0,
  onSubmitBat,
}: BattingProDeckProps) {
  const [shotAngleDeg, setShotAngleDeg] = useState<number>(35);
  const [footwork, setFootwork] = useState<FootworkChoice>('FRONT_FOOT');
  const [shotPace, setShotPace] = useState<ShotPaceTier>('TIMED_GROUND');
  const [attemptedRuns, setAttemptedRuns] = useState<number>(1);
  const [triggerDive, setTriggerDive] = useState<boolean>(false);
  const [runPhaseMode, setRunPhaseMode] = useState<boolean>(false);
  const [timingCursor, setTimingCursor] = useState<number>(0);
  const timingDirRef = useRef<1 | -1>(1);
  const timingCursorRef = useRef<number>(0);
  const lastSwingTriggerRef = useRef<number>(externalSwingTrigger);
  const wheelRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const specialUnlocked = isSpecialShotUnlocked(confidence, striker.activeTraitIds);

  useEffect(() => {
    if (shotPace === 'UNORTHODOX_SPECIAL' && !specialUnlocked) {
      setShotPace('TIMED_GROUND');
    }
  }, [shotPace, specialUnlocked]);

  useEffect(() => {
    if (disabled || submitting) {
      if (timingProgressRef) timingProgressRef.current = null;
      return;
    }
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTimingCursor((prev) => {
        let next = prev + timingDirRef.current * dt * 1.18;
        if (next >= 1) {
          next = 1;
          timingDirRef.current = -1;
        } else if (next <= -1) {
          next = -1;
          timingDirRef.current = 1;
        }
        timingCursorRef.current = next;
        if (timingProgressRef) {
          timingProgressRef.current = clamp(1 - Math.abs(next), 0, 1);
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (timingProgressRef) timingProgressRef.current = null;
    };
  }, [disabled, submitting, timingProgressRef]);

  const fielderAngles = useMemo(
    () =>
      fieldCoords.map((f) => ({
        id: f.id,
        angleDeg: ((Math.atan2(f.x, f.y) * 180) / Math.PI + 360) % 360,
      })),
    [fieldCoords]
  );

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
    const timingDeltaMs = Math.round(timingCursorRef.current * 165);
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

  useEffect(() => {
    if (externalSwingTrigger !== lastSwingTriggerRef.current) {
      lastSwingTriggerRef.current = externalSwingTrigger;
      handlePlayShot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSwingTrigger]);

  const recommendedFootwork: FootworkChoice | null = incomingHint
    ? incomingHint.pitchY <= 4.2
      ? 'FRONT_FOOT'
      : incomingHint.pitchY >= 7.2
        ? 'BACK_FOOT'
        : null
    : null;

  const confPct = clamp(Math.round(confidence), 0, 100);
  const inSweetSpot = Math.abs(timingCursor) <= 0.24;
  const zoneLabel = getShotZoneLabel(shotAngleDeg, striker.battingHand);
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
      ? 'Dilscoop'
      : shotAngleDeg > 225 && shotAngleDeg < 305
        ? striker.battingHand === 'RHB'
          ? 'Rev Sweep'
          : 'Upper Cut'
        : 'Helicopter';

  const footworkRing =
    lastFootworkFeedback === 'SYNERGY'
      ? 'border-umpire-green/80'
      : lastFootworkFeedback === 'MISMATCH'
        ? 'border-out-scarlet/80'
        : 'border-willow-gold/70';

  return (
    <section
      data-testid="batting-pro-deck"
      aria-label="Batting Control Deck"
      className="shrink-0 w-full bg-broadcast-900 border-t border-white/10 px-3 pt-2 pb-safe flex flex-col gap-2 animate-deck-enter select-none"
    >
      {/* Top strip: Shot name + incoming length pill + slim power bar + minimal toggle */}
      <div className="flex items-center justify-between gap-2 h-6">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <span className="font-display font-bold text-[15px] tracking-[0.04em] uppercase text-willow-gold whitespace-nowrap shrink-0">
            {zoneLabel}
          </span>
          {incomingHint && (
            <span
              className="rounded-chip px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase shrink-0"
              style={{
                backgroundColor:
                  incomingHint.pitchY <= 4.2
                    ? 'rgba(224,62,54,0.22)'
                    : incomingHint.pitchY >= 7.2
                      ? 'rgba(56,189,248,0.22)'
                      : 'rgba(245,185,66,0.22)',
                color:
                  incomingHint.pitchY <= 4.2
                    ? '#f06861'
                    : incomingHint.pitchY >= 7.2
                      ? '#38bdf8'
                      : '#f5b942',
              }}
            >
              {incomingHint.deliveryLabel} · {incomingHint.isPace ? 'Pace' : 'Spin'}
            </span>
          )}
          {!minimalHud && !incomingHint && (
            <div
              className="relative flex-1 max-w-[96px] h-[5px] rounded-full bg-broadcast-950 overflow-hidden"
              title={`Batter confidence ${confPct}/100 (65 unlocks Special)`}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${confPct}%`,
                  backgroundColor: confPct >= 65 ? '#e0a943' : '#22b561',
                }}
              />
              <span
                className="absolute inset-y-0 w-[1.5px] bg-chalk/60"
                style={{ left: `${CONFIDENCE_CONSTANTS.specialUnlockThreshold}%` }}
              />
            </div>
          )}
          {isFreeHit && (
            <span className="rounded-chip bg-floodlight text-broadcast-950 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase shrink-0">
              FREE HIT
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="open-run-dive-btn"
            onClick={() => setRunPhaseMode((v) => !v)}
            className="btn-detent h-6 px-2 rounded-chip bg-broadcast-800 border border-border-subtle font-sans text-[10px] font-semibold text-chalk-secondary hover:text-chalk"
          >
            Run{attemptedRuns > 1 ? ` ${attemptedRuns}` : ''}{triggerDive ? ' · Dive' : ''}
          </button>
          <button
            type="button"
            data-testid="toggle-minimal-hud-btn"
            onClick={onToggleMinimalHud}
            aria-label="Toggle minimal HUD"
            className={`btn-detent flex items-center justify-center h-6 w-7 rounded-chip border ${
              minimalHud
                ? 'bg-hawkeye-cyan text-broadcast-950 border-hawkeye-cyan'
                : 'bg-broadcast-800 text-chalk-muted border-border-subtle hover:text-chalk'
            }`}
          >
            {minimalHud ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {runPhaseMode ? (
        <div className="py-1.5 flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="run-dive-stop-btn"
              onClick={() => {
                setAttemptedRuns(0);
                setTriggerDive(false);
                setRunPhaseMode(false);
              }}
              className="btn-detent btn-slate h-16 rounded-panel font-display font-bold text-[17px] uppercase"
            >
              Hold (0)
            </button>
            <button
              type="button"
              data-testid="run-dive-take-run-btn"
              onClick={() => {
                setAttemptedRuns((r) => (r >= 3 ? 1 : r + 1));
                void hapticSelection();
              }}
              className="btn-detent btn-gold h-16 rounded-panel flex flex-col items-center justify-center"
            >
              <span className="font-display font-extrabold text-[20px] leading-none uppercase">
                Call {attemptedRuns}
              </span>
              <span className="font-sans text-[10px] font-semibold mt-0.5">
                Tap for more
              </span>
            </button>
            <button
              type="button"
              data-testid="run-dive-slide-btn"
              onClick={() => {
                setTriggerDive((d) => !d);
                void hapticImpact('MEDIUM');
              }}
              className={`btn-detent h-16 rounded-panel font-display font-extrabold text-[18px] uppercase border ${
                triggerDive
                  ? 'bg-hawkeye-cyan text-broadcast-950 border-chalk'
                  : 'bg-broadcast-800 text-hawkeye-cyan border-hawkeye-cyan/50'
              }`}
            >
              {triggerDive ? 'Dive Ready' : 'Dive!'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setRunPhaseMode(false)}
            className="btn-detent btn-slate h-9 rounded-chip font-sans text-[11px] font-semibold"
          >
            Done
          </button>
        </div>
      ) : (
        <>
          {/* Clean 2-Column Cockpit: Big Shot Pad | Big Swing Button + Timing Bar */}
          <div className="grid grid-cols-[152px_1fr] items-center gap-3">
            {/* Generous 360° Shot Pad */}
            <div className="flex items-center justify-center">
              <svg
                ref={wheelRef}
                viewBox="0 0 150 150"
                width={minimalHud ? 132 : 148}
                height={minimalHud ? 132 : 148}
                data-testid="shot-wheel-360"
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
                className="touch-none cursor-crosshair shrink-0"
                role="slider"
                aria-label="Drag to aim shot direction"
                aria-valuemin={0}
                aria-valuemax={359}
                aria-valuenow={shotAngleDeg}
              >
                {/* Lush radar turf disk */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={ringR + 10}
                  fill="#0b1a23"
                  stroke="#274759"
                  strokeWidth="1.5"
                />
                <circle cx={cx} cy={cy} r={ringR - 4} fill="#143a2b" fillOpacity="0.48" />

                {/* Open green scoring gap arcs */}
                {!minimalHud &&
                  gapArcs.map((arc, i) => (
                    <path
                      key={i}
                      d={describeArc(arc.start, arc.end, ringR)}
                      fill="none"
                      stroke="#22b561"
                      strokeOpacity="0.52"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  ))}

                {/* Opposing fielder dots */}
                {!minimalHud &&
                  fielderAngles.map((f) => {
                    const rad = ((f.angleDeg - 90) * Math.PI) / 180;
                    return (
                      <circle
                        key={f.id}
                        cx={cx + Math.cos(rad) * (ringR + 1)}
                        cy={cy + Math.sin(rad) * (ringR + 1)}
                        r="3.2"
                        fill="#e34d46"
                        stroke="#0a151c"
                        strokeWidth="1"
                      />
                    );
                  })}

                {/* Friendly compass hints */}
                {!minimalHud && (
                  <>
                    <text x={cx} y="12" textAnchor="middle" fill="#b4c6d0" fontSize="8" fontFamily="Inter, sans-serif" fontWeight="700">
                      TOP
                    </text>
                    <text x={cx} y="145" textAnchor="middle" fill="#7e94a0" fontSize="7.5" fontFamily="Inter, sans-serif" fontWeight="600">
                      BACK
                    </text>
                    <text x="144" y={cy + 3} textAnchor="end" fill="#9db0ba" fontSize="7.5" fontFamily="Inter, sans-serif" fontWeight="700">
                      {striker.battingHand === 'RHB' ? 'OFF' : 'LEG'}
                    </text>
                    <text x="6" y={cy + 3} textAnchor="start" fill="#9db0ba" fontSize="7.5" fontFamily="Inter, sans-serif" fontWeight="700">
                      {striker.battingHand === 'RHB' ? 'LEG' : 'OFF'}
                    </text>
                  </>
                )}

                {/* Aim arrow & tactile draggable handle */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={hx}
                  y2={hy}
                  stroke="#e0a943"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx={hx} cy={hy} r="11" fill="#e0a943" stroke="#0a151c" strokeWidth="2.2" />
                <circle cx={hx} cy={hy} r="3.5" fill="#0a151c" />

                {/* Clean center hub */}
                <circle cx={cx} cy={cy} r="17" fill="#0a151c" stroke="#2c4f63" strokeWidth="1.5" />
                <text
                  x={cx}
                  y={cy + 3.5}
                  textAnchor="middle"
                  fill="#f4f7f5"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {shotAngleDeg}°
                </text>
              </svg>
            </div>

            {/* Right Action Cockpit */}
            <div className="flex flex-col gap-2 min-w-0">
              {/* Prominent Timing Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-sans font-semibold px-0.5">
                  <span className={inSweetSpot ? 'text-willow-gold' : 'text-chalk-muted'}>
                    {inSweetSpot ? 'HIT NOW!' : 'Tap on gold'}
                  </span>
                  {lastTimingGrade && (
                    <span className="font-mono text-[9px] text-chalk-dim uppercase">
                      {lastTimingGrade.replace('_', ' ')}
                    </span>
                  )}
                </div>
                <div className="relative h-4 w-full rounded-full bg-broadcast-950 border border-white/10 overflow-hidden">
                  <div className="absolute inset-y-0 left-[32%] right-[32%] bg-umpire-green/55" />
                  <div className="absolute inset-y-0 left-[43%] right-[43%] bg-willow-gold" />
                  <div
                    className="absolute top-0 bottom-0 w-[4px] bg-chalk rounded-full -translate-x-1/2 shadow-sm"
                    style={{ left: `${50 + timingCursor * 48}%` }}
                  />
                </div>
              </div>

              {/* Primary Big SWING Button */}
              <button
                type="button"
                id="play-shot-btn"
                data-testid="play-shot-btn"
                disabled={disabled || submitting}
                onClick={handlePlayShot}
                className={`btn-detent h-[58px] rounded-panel font-display font-extrabold text-[22px] tracking-[0.07em] uppercase flex items-center justify-center gap-1.5 shadow-panel transition-transform ${
                  inSweetSpot ? 'btn-gold scale-[1.01]' : 'btn-gold'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                {submitting ? 'SWINGING…' : 'SWING'}
              </button>

              {/* Compact 1-word Footwork strip */}
              <div className="grid grid-cols-3 gap-1">
                {FOOTWORK_OPTIONS.map((opt) => {
                  const active = footwork === opt.id;
                  const isRec = recommendedFootwork === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`footwork-${opt.id.toLowerCase()}`}
                      onClick={() => {
                        setFootwork(opt.id);
                        void hapticSelection();
                      }}
                      className={`btn-detent relative h-8 rounded-chip font-sans text-[10px] font-bold border transition-colors ${
                        active
                          ? `bg-broadcast-700 text-chalk ${footworkRing}`
                          : isRec
                            ? 'bg-broadcast-950/90 text-umpire-green border-umpire-green/50 hover:text-chalk'
                            : 'bg-broadcast-950/70 text-chalk-dim border-border-subtle hover:text-chalk'
                      }`}
                    >
                      {isRec && (
                        <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-umpire-green" />
                      )}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Shot Style Row */}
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
                  className={`btn-detent relative h-10 rounded-control px-1 flex items-center justify-center gap-1 border font-sans text-[11px] font-bold transition-colors ${
                    locked
                      ? 'bg-broadcast-950/60 border-border-subtle text-chalk-disabled cursor-not-allowed'
                      : active
                        ? isSpecial
                          ? 'bg-willow-gold-muted border-willow-gold text-willow-gold'
                          : 'bg-broadcast-700 border-white/25 text-chalk'
                        : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
                  }`}
                >
                  {active && !locked && (
                    <span
                      className="absolute bottom-0 inset-x-2 h-[2.5px] rounded-full"
                      style={{ backgroundColor: opt.accent }}
                    />
                  )}
                  {locked ? (
                    <Lock className="h-3 w-3 shrink-0" />
                  ) : opt.id === 'DEFEND' ? (
                    <ShieldCheck className="h-3 w-3 shrink-0" />
                  ) : isSpecial ? (
                    <Zap className="h-3 w-3 text-willow-gold shrink-0" />
                  ) : null}
                  <span className="truncate">{isSpecial && !locked ? specialName : opt.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
