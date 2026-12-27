import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Radar } from 'lucide-react';
import {
  BALL_AGING_CONSTANTS,
  STAMINA_CONSTANTS,
  getDeliveriesForStyle,
  isPaceBowler,
  type BatterInningsStats,
  type BowlInput,
  type DeliveryType,
  type FieldPresetId,
  type FielderCoord,
  type MatchPlayerSnapshot,
  type RoughPatch,
} from '@pitchcraft/engine';
import { DELIVERY_SHORT_LABELS, STADIUM_PREVIEW_PALETTES, clamp } from '../lib/formatters';
import { hapticImpact, hapticSelection } from '../lib/haptics';
import { soundEngine } from '../audio/soundEngine';

interface BowlingProDeckProps {
  bowler: MatchPlayerSnapshot;
  bowlerStamina: number;
  ballShine: number;
  overNumber: number;
  stadiumId: string;
  roughPatches: RoughPatch[];
  strikerStats: BatterInningsStats | undefined;
  activeFieldPreset: FieldPresetId;
  activeFieldCoords?: FielderCoord[];
  disabled?: boolean;
  submitting?: boolean;
  onOpenFieldEditor: () => void;
  onPreviewChange?: (preview: Partial<BowlInput>) => void;
  onSubmitBowl: (input: BowlInput) => void;
}

type BowlStep = 'AIM' | 'PACE_ARC' | 'RELEASE_ARC';

export function BowlingProDeck({
  bowler,
  bowlerStamina,
  ballShine,
  overNumber,
  stadiumId,
  roughPatches,
  strikerStats,
  activeFieldPreset,
  activeFieldCoords,
  disabled = false,
  submitting = false,
  onOpenFieldEditor,
  onPreviewChange,
  onSubmitBowl,
}: BowlingProDeckProps) {
  const isPace = isPaceBowler(bowler.bowlerStyle);
  const deliveries = useMemo(() => getDeliveriesForStyle(bowler.bowlerStyle), [bowler.bowlerStyle]);

  const [deliveryType, setDeliveryType] = useState<DeliveryType>(deliveries[0]!);
  const [pitchX, setPitchX] = useState<number>(0.22); // -1.35..+1.35
  const [pitchY, setPitchY] = useState<number>(4.8); // 0..11.5
  const [seamOrRevDial, setSeamOrRevDial] = useState<number>(0.55);
  const [step, setStep] = useState<BowlStep>('AIM');
  const [paceValue, setPaceValue] = useState<number>(0.72); // 0..1
  const [lockedPace, setLockedPace] = useState<number>(0.85);
  const [releaseValue, setReleaseValue] = useState<number>(0); // -1..1
  const paceDirRef = useRef<1 | -1>(1);
  const relDirRef = useRef<1 | -1>(1);
  const pitchRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const reverseSwingUnlocked =
    isPace &&
    (ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine ||
      overNumber >= BALL_AGING_CONSTANTS.t20ReverseSwingOverStart);

  useEffect(() => {
    if (!deliveries.includes(deliveryType)) {
      setDeliveryType(deliveries[0]!);
    }
  }, [deliveries, deliveryType]);

  useEffect(() => {
    onPreviewChange?.({ deliveryType, pitchX, pitchY, seamOrRevDial });
  }, [deliveryType, pitchX, pitchY, seamOrRevDial, onPreviewChange]);

  // Animate dual-phase meters
  useEffect(() => {
    if (step === 'AIM' || disabled || submitting) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (step === 'PACE_ARC') {
        setPaceValue((p) => {
          let next = p + paceDirRef.current * dt * 1.15;
          if (next >= 1) {
            next = 1;
            paceDirRef.current = -1;
          } else if (next <= 0.25) {
            next = 0.25;
            paceDirRef.current = 1;
          }
          return next;
        });
      } else if (step === 'RELEASE_ARC') {
        setReleaseValue((r) => {
          let next = r + relDirRef.current * dt * 1.85;
          if (next >= 1) {
            next = 1;
            relDirRef.current = -1;
          } else if (next <= -1) {
            next = -1;
            relDirRef.current = 1;
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [step, disabled, submitting]);

  const updatePitchFromPointer = (clientX: number, clientY: number) => {
    const svg = pitchRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = clamp((clientX - rect.left) / rect.width, 0.05, 0.95);
    const ny = clamp((clientY - rect.top) / rect.height, 0.04, 0.96);
    // World pitchX: left = -1.35, right = +1.35. Top = yorker (0m), Bottom = bouncer (11.5m)
    const worldX = Number((((nx - 0.5) / 0.45) * 1.35).toFixed(2));
    const worldY = Number((((ny - 0.04) / 0.92) * 11.5).toFixed(2));
    setPitchX(clamp(worldX, -1.35, 1.35));
    setPitchY(clamp(worldY, 0, 11.5));
  };

  // Weak zone after 3+ balls faced
  const weakZone = useMemo(() => {
    const zones = strikerStats?.ballsFacedInMatchZones ?? [];
    if (zones.length < 3) return null;
    const lowScoring = zones.filter((z) => z.runs <= 1 || z.isWicket);
    if (lowScoring.length === 0) return null;
    const avgX = lowScoring.reduce((s, z) => s + z.pitchX, 0) / lowScoring.length;
    const avgY = lowScoring.reduce((s, z) => s + z.pitchY, 0) / lowScoring.length;
    return { x: clamp(avgX, -1.1, 1.1), y: clamp(avgY, 1.0, 9.8) };
  }, [strikerStats]);

  const handlePrimaryAction = () => {
    if (disabled || submitting) return;
    soundEngine.playUiTick();
    if (step === 'AIM') {
      void hapticSelection();
      setStep('PACE_ARC');
    } else if (step === 'PACE_ARC') {
      void hapticImpact('LIGHT');
      setLockedPace(Number(paceValue.toFixed(3)));
      setReleaseValue(-0.9);
      relDirRef.current = 1;
      setStep('RELEASE_ARC');
    } else {
      void hapticImpact('MEDIUM');
      const finalRelease = Number(releaseValue.toFixed(3));
      const payload: BowlInput = {
        deliveryType,
        pitchX,
        pitchY,
        seamOrRevDial,
        paceEffort: lockedPace,
        releaseTiming: finalRelease,
        aftertouchX: 0,
        fieldPreset: activeFieldPreset,
        customField: activeFieldPreset.startsWith('CUSTOM_') ? activeFieldCoords : undefined,
      };
      setStep('AIM');
      onSubmitBowl(payload);
    }
  };

  const stadiumClay =
    STADIUM_PREVIEW_PALETTES[stadiumId as keyof typeof STADIUM_PREVIEW_PALETTES]?.clay ?? '#c59b70';

  const reticleColor = pitchY <= 3.8 ? '#e03e36' : pitchY <= 7.2 ? '#f5b942' : '#38bdf8';
  const reticleSvgX = 50 + (pitchX / 1.35) * 42;
  const reticleSvgY = 12 + (pitchY / 11.5) * 144;

  const estSpeed = isPace
    ? Math.round(
        (bowler.stats.paceOrFlight * 0.45 + 98) +
          (paceValue - 0.5) * 18 -
          (bowlerStamina < STAMINA_CONSTANTS.lowThreshold ? 5 : 0)
      )
    : Math.round(1600 + bowler.stats.movement * 7.5 + (paceValue - 0.5) * 480);

  const greenBandHalfPct = bowlerStamina < STAMINA_CONSTANTS.lowThreshold ? 11 : 16;

  return (
    <section
      data-testid="bowling-pro-deck"
      aria-label="Bowling Pro Control Deck"
      className="shrink-0 w-full bg-broadcast-900 border-t border-broadcast-700 px-3 pt-2 pb-safe flex flex-col gap-1.5 animate-deck-enter select-none"
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 h-6">
        <div className="flex items-center gap-2 min-w-0">
          <span className="rounded-chip bg-broadcast-800 border border-border-subtle px-1.5 py-0.5 font-mono text-[9px] font-bold text-willow-gold uppercase shrink-0">
            {step === 'AIM' ? '1. AIM' : step === 'PACE_ARC' ? '2. EFFORT' : '3. RELEASE'}
          </span>
          <span className="font-mono text-[10px] font-semibold text-chalk-muted uppercase truncate">
            SHINE {Math.round(ballShine)}%
            {reverseSwingUnlocked && (
              <span className="text-hawkeye-cyan ml-1">• REV</span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <span className="font-mono text-[9px] text-chalk-dim">STAM</span>
            <div className="w-10 h-1.5 rounded-full bg-broadcast-950 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  bowlerStamina >= 60
                    ? 'bg-umpire-green'
                    : bowlerStamina >= 40
                      ? 'bg-floodlight'
                      : 'bg-out-scarlet'
                }`}
                style={{ width: `${clamp(Math.round(bowlerStamina), 0, 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            data-testid="bowl-deck-field-btn"
            onClick={onOpenFieldEditor}
            className="btn-detent flex items-center gap-1 h-6 px-2 rounded-chip bg-broadcast-800 border border-border-subtle font-mono text-[9px] font-semibold text-chalk-secondary hover:text-chalk uppercase"
          >
            <Radar className="h-3 w-3 text-hawkeye-cyan" />
            FIELD
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-[106px_1fr] gap-2.5 items-stretch">
        {/* Interactive 22-yard pitch reticle */}
        <div className="flex flex-col items-center gap-1">
          <svg
            ref={pitchRef}
            viewBox="0 0 100 168"
            data-testid="pitch-reticle"
            onPointerDown={(e) => {
              if (disabled || submitting || step !== 'AIM') return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updatePitchFromPointer(e.clientX, e.clientY);
              void hapticSelection();
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updatePitchFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
            }}
            className="w-[104px] h-[168px] rounded-control border border-broadcast-600 bg-turf-deep touch-none cursor-crosshair shrink-0"
          >
            {/* Pitch strip clay */}
            <rect x="16" y="4" width="68" height="160" fill={stadiumClay} rx="2" />
            {/* Length guides */}
            <rect x="16" y="4" width="68" height="48" fill="#e03e36" fillOpacity="0.14" />
            <rect x="16" y="52" width="68" height="52" fill="#f5b942" fillOpacity="0.12" />
            <rect x="16" y="104" width="68" height="60" fill="#38bdf8" fillOpacity="0.12" />

            {/* Creases & stumps */}
            <line x1="16" y1="12" x2="84" y2="12" stroke="#f4f7f5" strokeWidth="1.5" strokeOpacity="0.85" />
            <line x1="16" y1="156" x2="84" y2="156" stroke="#f4f7f5" strokeWidth="1.5" strokeOpacity="0.85" />
            <circle cx="46" cy="8" r="1.6" fill="#0a151c" />
            <circle cx="50" cy="8" r="1.6" fill="#0a151c" />
            <circle cx="54" cy="8" r="1.6" fill="#0a151c" />
            <circle cx="46" cy="160" r="1.6" fill="#0a151c" />
            <circle cx="50" cy="160" r="1.6" fill="#0a151c" />
            <circle cx="54" cy="160" r="1.6" fill="#0a151c" />

            {/* Progressive rough patches */}
            {roughPatches.slice(0, 12).map((rp, i) => {
              const rx = 50 + (rp.x / 1.35) * 42;
              const ry = 12 + (rp.y / 11.5) * 144;
              return (
                <circle
                  key={i}
                  cx={clamp(rx, 18, 82)}
                  cy={clamp(ry, 14, 152)}
                  r={Math.max(4, rp.radiusM * 18)}
                  fill="#5e4028"
                  fillOpacity={0.28 + rp.wear * 0.45}
                />
              );
            })}

            {/* Batter Weak-Zone overlay after 3+ balls */}
            {weakZone && (
              <g>
                <rect
                  x={clamp(50 + (weakZone.x / 1.35) * 42 - 14, 16, 56)}
                  y={clamp(12 + (weakZone.y / 11.5) * 144 - 11, 14, 134)}
                  width="28"
                  height="22"
                  fill="#38bdf8"
                  fillOpacity="0.22"
                  stroke="#38bdf8"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                  rx="2"
                />
                <text
                  x={clamp(50 + (weakZone.x / 1.35) * 42, 30, 70)}
                  y={clamp(12 + (weakZone.y / 11.5) * 144 + 2, 26, 148)}
                  textAnchor="middle"
                  fill="#f4f7f5"
                  fontSize="6"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  WEAK
                </text>
              </g>
            )}

            {/* Drag reticle */}
            <circle
              cx={clamp(reticleSvgX, 12, 88)}
              cy={clamp(reticleSvgY, 10, 158)}
              r="11"
              fill={reticleColor}
              fillOpacity="0.22"
              stroke={reticleColor}
              strokeWidth="2"
            />
            <circle
              cx={clamp(reticleSvgX, 12, 88)}
              cy={clamp(reticleSvgY, 10, 158)}
              r="3.2"
              fill="#f4f7f5"
              stroke="#0a151c"
              strokeWidth="1.2"
            />
          </svg>
          <span className="font-mono text-[9px] text-chalk-muted tabular-nums leading-none">
            Y {pitchY.toFixed(1)}m · X {pitchX >= 0 ? '+' : ''}
            {pitchX.toFixed(2)}m
          </span>
        </div>

        {/* Right column: Delivery grid + Seam Dial + Dual-Phase Meter */}
        <div className="flex flex-col justify-between gap-1.5 min-w-0">
          {step === 'AIM' ? (
            <>
              {/* 9 delivery chips */}
              <div className="grid grid-cols-3 gap-1">
                {deliveries.map((d) => {
                  const locked = d === 'REVERSE_SWING' && !reverseSwingUnlocked;
                  const active = deliveryType === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={locked}
                      data-testid={`delivery-${d.toLowerCase()}`}
                      onClick={() => {
                        setDeliveryType(d);
                        void hapticSelection();
                      }}
                      className={`btn-detent relative h-[30px] rounded-chip px-1 flex items-center justify-center gap-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.02em] border truncate ${
                        locked
                          ? 'bg-broadcast-950/70 border-border-subtle text-chalk-disabled cursor-not-allowed'
                          : active
                            ? 'bg-broadcast-700 border-willow-gold text-chalk'
                            : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
                      }`}
                    >
                      {locked && <Lock className="h-2.5 w-2.5 shrink-0" />}
                      <span className="truncate">{DELIVERY_SHORT_LABELS[d]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Seam / Rev dial */}
              <div className="rounded-control bg-broadcast-950 border border-border-subtle px-2.5 py-1.5">
                <div className="flex items-center justify-between font-mono text-[9px] mb-1">
                  <span className="text-chalk-dim uppercase">
                    {isPace ? 'SEAM / SWING DIAL' : 'REVS / DRIFT DIAL'}
                  </span>
                  <span className="font-bold text-hawkeye-cyan tabular-nums">
                    {seamOrRevDial.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[8px] text-chalk-dim">CTRL</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={seamOrRevDial}
                    data-testid="seam-rev-dial"
                    onChange={(e) => setSeamOrRevDial(parseFloat(e.target.value))}
                    className="broadcast-slider flex-1"
                    aria-label="Seam or Revolution Intensity"
                  />
                  <span className="font-mono text-[8px] text-willow-gold">MAX</span>
                </div>
              </div>
            </>
          ) : step === 'PACE_ARC' ? (
            /* Arc 1: Pace / RPM Effort Gauge */
            <div className="flex-1 rounded-control bg-broadcast-950 border border-broadcast-700 p-2.5 flex flex-col items-center justify-center">
              <div className="flex items-baseline justify-between w-full mb-1">
                <span className="font-mono text-[9px] uppercase text-chalk-muted">
                  EFFORT / {isPace ? 'PACE' : 'RPM'}
                </span>
                <span
                  className={`font-mono font-bold text-[15px] tabular-nums ${
                    paceValue > 0.94 ? 'text-out-scarlet-text' : 'text-willow-gold'
                  }`}
                >
                  {isPace ? `${estSpeed} KPH` : `${estSpeed.toLocaleString()} RPM`}
                </span>
              </div>
              <div className="relative h-7 w-full rounded-control bg-broadcast-800 border border-border-subtle overflow-hidden">
                <div className="absolute inset-y-0 left-[72%] w-[18%] bg-umpire-green/60" />
                <div className="absolute inset-y-0 left-[86%] w-[6%] bg-willow-gold/75" />
                <div className="absolute inset-y-0 left-[94%] right-0 bg-out-scarlet-fill" />
                <div
                  className="absolute inset-y-0 w-[4px] bg-chalk -translate-x-1/2 shadow-sm"
                  style={{ left: `${paceValue * 100}%` }}
                />
              </div>
              <div className="flex justify-between w-full mt-1 font-mono text-[8px] uppercase text-chalk-dim">
                <span>FLIGHT/CTRL</span>
                <span className="text-umpire-green">EXPRESS ZONE</span>
                <span className="text-out-scarlet-text">NB RISK</span>
              </div>
            </div>
          ) : (
            /* Arc 2: Crease Release Timing */
            <div className="flex-1 rounded-control bg-broadcast-950 border border-broadcast-700 p-2.5 flex flex-col items-center justify-center">
              <div className="flex items-center justify-between w-full mb-1">
                <span className="font-mono text-[9px] uppercase text-chalk-muted">
                  CREASE RELEASE
                </span>
                <span className="font-mono font-bold text-[11px] text-umpire-green tabular-nums">
                  {lockedPace > 0.94 ? 'OVERDRIVE!' : 'TARGET LOCKED'}
                </span>
              </div>
              <div className="relative h-8 w-full rounded-control bg-broadcast-800 border border-border-subtle overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-umpire-green/70"
                  style={{
                    left: `${50 - greenBandHalfPct}%`,
                    width: `${greenBandHalfPct * 2}%`,
                  }}
                />
                <div className="absolute inset-y-0 left-1/2 w-[2px] bg-chalk/60 -translate-x-1/2" />
                <div
                  className="absolute inset-y-0 w-[4px] bg-willow-gold -translate-x-1/2"
                  style={{ left: `${50 + releaseValue * 48}%` }}
                />
              </div>
              <div className="flex justify-between w-full mt-1 font-mono text-[8px] uppercase text-chalk-dim">
                <span>EARLY</span>
                <span className="text-umpire-green">
                  {bowlerStamina < 40 ? 'TIRED (NARROW)' : 'DEAD CENTER'}
                </span>
                <span>LATE</span>
              </div>
            </div>
          )}

          {/* Action button */}
          <button
            type="button"
            id="bowl-action-btn"
            data-testid="bowl-action-btn"
            disabled={disabled || submitting}
            onClick={handlePrimaryAction}
            className={`btn-detent h-[46px] rounded-control font-display font-extrabold text-[18px] tracking-[0.06em] uppercase w-full ${
              step === 'AIM' ? 'btn-success' : step === 'PACE_ARC' ? 'btn-gold' : 'btn-danger'
            }`}
          >
            {submitting
              ? 'LOCKING…'
              : step === 'AIM'
                ? 'BOWL — LOCK TARGET'
                : step === 'PACE_ARC'
                  ? `LOCK ${isPace ? 'PACE' : 'RPM'}`
                  : 'RELEASE BALL'}
          </button>
        </div>
      </div>
    </section>
  );
}
