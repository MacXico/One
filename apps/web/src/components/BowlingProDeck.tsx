import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Radar, SlidersHorizontal } from 'lucide-react';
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
  externalPitchUpdate?: { pitchX: number; pitchY: number; nonce: number } | null;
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
  externalPitchUpdate = null,
  onSubmitBowl,
}: BowlingProDeckProps) {
  const isPace = isPaceBowler(bowler.bowlerStyle);
  const deliveries = useMemo(() => getDeliveriesForStyle(bowler.bowlerStyle), [bowler.bowlerStyle]);

  const [deliveryType, setDeliveryType] = useState<DeliveryType>(deliveries[0]!);
  const [pitchX, setPitchX] = useState<number>(0.22);
  const [pitchY, setPitchY] = useState<number>(4.8);
  const [seamOrRevDial, setSeamOrRevDial] = useState<number>(0.55);
  const [showTuner, setShowTuner] = useState<boolean>(false);
  const [step, setStep] = useState<BowlStep>('AIM');
  const [paceValue, setPaceValue] = useState<number>(0.72);
  const [lockedPace, setLockedPace] = useState<number>(0.85);
  const [releaseValue, setReleaseValue] = useState<number>(0);
  const paceDirRef = useRef<1 | -1>(1);
  const relDirRef = useRef<1 | -1>(1);
  const pitchRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const reverseSwingUnlocked =
    isPace &&
    ballShine < BALL_AGING_CONSTANTS.reverseSwingMaxShine &&
    overNumber >= BALL_AGING_CONSTANTS.t20ReverseSwingOverStart;

  useEffect(() => {
    if (!deliveries.includes(deliveryType)) {
      setDeliveryType(deliveries[0]!);
    }
  }, [deliveries, deliveryType]);

  useEffect(() => {
    if (!externalPitchUpdate || step !== 'AIM') return;
    setPitchX(clamp(externalPitchUpdate.pitchX, -1.35, 1.35));
    setPitchY(clamp(externalPitchUpdate.pitchY, 0, 11.5));
  }, [externalPitchUpdate, step]);

  useEffect(() => {
    onPreviewChange?.({ deliveryType, pitchX, pitchY, seamOrRevDial });
  }, [deliveryType, pitchX, pitchY, seamOrRevDial, onPreviewChange]);

  useEffect(() => {
    if (step === 'AIM' || disabled || submitting) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (step === 'PACE_ARC') {
        setPaceValue((p) => {
          let next = p + paceDirRef.current * dt * 1.1;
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
          let next = r + relDirRef.current * dt * 1.65;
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
    const worldX = Number((((nx - 0.5) / 0.45) * 1.35).toFixed(2));
    const worldY = Number((((ny - 0.04) / 0.92) * 11.5).toFixed(2));
    setPitchX(clamp(worldX, -1.35, 1.35));
    setPitchY(clamp(worldY, 0, 11.5));
  };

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

  const handleQuickBowl = () => {
    if (disabled || submitting) return;
    soundEngine.playUiTick();
    void hapticImpact('MEDIUM');
    const payload: BowlInput = {
      deliveryType,
      pitchX,
      pitchY,
      seamOrRevDial,
      paceEffort: 0.84,
      releaseTiming: 0.03,
      aftertouchX: 0,
      fieldPreset: activeFieldPreset,
      customField: activeFieldPreset.startsWith('CUSTOM_') ? activeFieldCoords : undefined,
    };
    setStep('AIM');
    onSubmitBowl(payload);
  };

  const stadiumClay =
    STADIUM_PREVIEW_PALETTES[stadiumId as keyof typeof STADIUM_PREVIEW_PALETTES]?.clay ?? '#c59b70';

  const reticleColor = pitchY <= 3.8 ? '#e03e36' : pitchY <= 7.2 ? '#f5b942' : '#38bdf8';
  const lengthLabel =
    pitchY <= 1.8 ? 'Yorker' : pitchY <= 4.2 ? 'Full' : pitchY <= 7.2 ? 'Good Length' : 'Short';
  const reticleSvgX = 50 + (pitchX / 1.35) * 42;
  const reticleSvgY = 12 + (pitchY / 11.5) * 144;

  const estSpeed = isPace
    ? Math.round(
        bowler.stats.paceOrFlight * 0.45 +
          98 +
          (paceValue - 0.5) * 18 -
          (bowlerStamina < STAMINA_CONSTANTS.lowThreshold ? 5 : 0)
      )
    : Math.round(1600 + bowler.stats.movement * 7.5 + (paceValue - 0.5) * 480);

  const greenBandHalfPct = bowlerStamina < STAMINA_CONSTANTS.lowThreshold ? 11 : 16;

  const activeStepIdx = step === 'AIM' ? 1 : step === 'PACE_ARC' ? 2 : 3;

  return (
    <section
      data-testid="bowling-pro-deck"
      aria-label="Bowling Control Deck"
      className="shrink-0 w-full bg-broadcast-900 border-t border-white/10 px-3 pt-2 pb-safe flex flex-col gap-2 animate-deck-enter select-none"
    >
      {/* Top friendly instruction line + 1-2-3 step pills + compact Field & Tune actions */}
      <div className="flex items-center justify-between gap-2 h-6">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-0.5 shrink-0" aria-label={`Step ${activeStepIdx} of 3`}>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-1.5 rounded-full transition-all ${
                  n === activeStepIdx
                    ? 'w-3.5 bg-willow-gold'
                    : n < activeStepIdx
                      ? 'w-1.5 bg-umpire-green'
                      : 'w-1.5 bg-broadcast-700'
                }`}
              />
            ))}
          </div>
          <span className="font-sans text-[12px] font-bold text-chalk truncate">
            {step === 'AIM'
              ? `${lengthLabel} · Pick ball`
              : step === 'PACE_ARC'
                ? `Tap to lock ${isPace ? 'pace' : 'spin'}`
                : 'Tap on green!'}
          </span>
          {reverseSwingUnlocked && (
            <span className="rounded-chip bg-hawkeye-cyan/20 px-1.5 py-0.5 font-mono text-[8px] font-bold text-hawkeye-cyan uppercase shrink-0">
              REV
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {step === 'AIM' && (
            <button
              type="button"
              onClick={() => setShowTuner((v) => !v)}
              className={`btn-detent flex items-center gap-1 h-6 px-2 rounded-chip border font-sans text-[10px] font-semibold ${
                showTuner
                  ? 'bg-willow-gold-muted border-willow-gold text-willow-gold'
                  : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Tune
            </button>
          )}
          <button
            type="button"
            data-testid="bowl-deck-field-btn"
            onClick={onOpenFieldEditor}
            className="btn-detent flex items-center gap-1 h-6 px-2 rounded-chip bg-broadcast-800 border border-border-subtle font-sans text-[10px] font-semibold text-chalk-secondary hover:text-chalk"
          >
            <Radar className="h-3 w-3 text-hawkeye-cyan" />
            Field
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-[112px_1fr] gap-2.5 items-stretch">
        {/* Clean Pitch Reticle Map with clear length zone hints */}
        <div className="flex flex-col items-center">
          <svg
            ref={pitchRef}
            viewBox="0 0 112 168"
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
            className="w-[112px] h-[168px] rounded-panel border border-white/15 bg-[#154531] touch-none cursor-crosshair shrink-0"
          >
            {/* Pitch strip clay */}
            <rect x="20" y="6" width="72" height="156" fill={stadiumClay} rx="3" />
            {/* Length tint zones */}
            <rect x="20" y="6" width="72" height="44" fill="#e03e36" fillOpacity="0.16" />
            <rect x="20" y="50" width="72" height="54" fill="#f5b942" fillOpacity="0.13" />
            <rect x="20" y="104" width="72" height="58" fill="#38bdf8" fillOpacity="0.13" />

            {/* Subtle edge length words */}
            <text x="10" y="28" textAnchor="middle" fill="rgba(244,247,245,0.6)" fontSize="6" fontFamily="Inter, sans-serif" fontWeight="700" transform="rotate(-90 10 28)">
              FULL
            </text>
            <text x="10" y="77" textAnchor="middle" fill="rgba(244,247,245,0.6)" fontSize="6" fontFamily="Inter, sans-serif" fontWeight="700" transform="rotate(-90 10 77)">
              GOOD
            </text>
            <text x="10" y="132" textAnchor="middle" fill="rgba(244,247,245,0.6)" fontSize="6" fontFamily="Inter, sans-serif" fontWeight="700" transform="rotate(-90 10 132)">
              SHORT
            </text>

            {/* Creases & stumps */}
            <line x1="20" y1="14" x2="92" y2="14" stroke="#f4f7f5" strokeWidth="1.5" strokeOpacity="0.88" />
            <line x1="20" y1="154" x2="92" y2="154" stroke="#f4f7f5" strokeWidth="1.5" strokeOpacity="0.88" />
            <circle cx="52" cy="9" r="1.6" fill="#0a151c" />
            <circle cx="56" cy="9" r="1.6" fill="#0a151c" />
            <circle cx="60" cy="9" r="1.6" fill="#0a151c" />
            <circle cx="52" cy="159" r="1.6" fill="#0a151c" />
            <circle cx="56" cy="159" r="1.6" fill="#0a151c" />
            <circle cx="60" cy="159" r="1.6" fill="#0a151c" />

            {/* Progressive rough patches */}
            {roughPatches.slice(0, 12).map((rp, i) => {
              const rx = 56 + (rp.x / 1.35) * 40;
              const ry = 14 + (rp.y / 11.5) * 140;
              return (
                <circle
                  key={i}
                  cx={clamp(rx, 24, 88)}
                  cy={clamp(ry, 16, 150)}
                  r={Math.max(4, rp.radiusM * 17)}
                  fill="#5e4028"
                  fillOpacity={0.28 + rp.wear * 0.45}
                />
              );
            })}

            {/* Batter Weak-Zone overlay after 3+ balls */}
            {weakZone && (
              <g>
                <rect
                  x={clamp(56 + (weakZone.x / 1.35) * 40 - 14, 22, 62)}
                  y={clamp(14 + (weakZone.y / 11.5) * 140 - 11, 14, 132)}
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
                  x={clamp(56 + (weakZone.x / 1.35) * 40, 36, 76)}
                  y={clamp(14 + (weakZone.y / 11.5) * 140 - 13, 12, 128)}
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="5.8"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  WEAK
                </text>
              </g>
            )}

            {/* Drag reticle */}
            <circle
              cx={clamp(reticleSvgX + 6, 22, 92)}
              cy={clamp(reticleSvgY, 12, 156)}
              r="11"
              fill={reticleColor}
              fillOpacity="0.26"
              stroke={reticleColor}
              strokeWidth="2.2"
            />
            <circle
              cx={clamp(reticleSvgX + 6, 22, 92)}
              cy={clamp(reticleSvgY, 12, 156)}
              r="3.2"
              fill="#f4f7f5"
              stroke="#0a151c"
              strokeWidth="1.2"
            />
          </svg>
        </div>

        {/* Right column: Clean delivery chips OR Massive Broadcast Gauge */}
        <div className="flex flex-col justify-between gap-2 min-w-0">
          {step === 'AIM' ? (
            <>
              <div className="grid grid-cols-3 gap-1.5">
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
                      className={`btn-detent h-8 rounded-chip px-0.5 flex items-center justify-center gap-0.5 font-sans text-[9.5px] tracking-tight font-bold border truncate ${
                        locked
                          ? 'bg-broadcast-950/60 border-border-subtle text-chalk-disabled cursor-not-allowed'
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

              {showTuner && (
                <div className="rounded-control bg-broadcast-950 border border-white/10 px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-[10px] font-sans mb-1">
                    <span className="text-chalk-muted">
                      {isPace ? 'Swing Amount' : 'Spin Grip'}
                    </span>
                    <span className="font-mono font-bold text-hawkeye-cyan tabular-nums">
                      {Math.round(seamOrRevDial * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={seamOrRevDial}
                    data-testid="seam-rev-dial"
                    onChange={(e) => setSeamOrRevDial(parseFloat(e.target.value))}
                    className="broadcast-slider w-full"
                    aria-label="Swing or spin intensity"
                  />
                </div>
              )}
            </>
          ) : step === 'PACE_ARC' ? (
            <div className="flex-1 rounded-panel bg-broadcast-950 border border-white/12 p-3 flex flex-col items-center justify-center">
              <span
                className={`font-display font-extrabold text-[30px] leading-none tabular-nums mb-2 ${
                  paceValue > 0.94 ? 'text-out-scarlet-text' : 'text-willow-gold'
                }`}
              >
                {isPace ? `${estSpeed} KPH` : `${estSpeed.toLocaleString()} RPM`}
              </span>
              <div className="relative h-8 w-full rounded-control bg-broadcast-800 border border-white/10 overflow-hidden">
                <div className="absolute inset-y-0 left-[72%] w-[18%] bg-umpire-green/65" />
                <div className="absolute inset-y-0 left-[86%] w-[6%] bg-willow-gold/80" />
                <div className="absolute inset-y-0 left-[94%] right-0 bg-out-scarlet-fill" />
                <div
                  className="absolute inset-y-0 w-[5px] bg-chalk -translate-x-1/2 rounded-full"
                  style={{ left: `${paceValue * 100}%` }}
                />
              </div>
              <div className="flex justify-between w-full mt-1.5 font-sans text-[10px] text-chalk-dim">
                <span>Slower</span>
                <span className="text-umpire-green font-semibold">Best Zone</span>
                <span className="text-out-scarlet-text">No-Ball</span>
              </div>
            </div>
          ) : (
            <div className="flex-1 rounded-panel bg-broadcast-950 border border-white/12 p-3 flex flex-col items-center justify-center">
              <span className="font-display font-bold text-[20px] uppercase text-umpire-green leading-none mb-2">
                {lockedPace > 0.94 ? 'Overdrive!' : 'Hit the Green'}
              </span>
              <div className="relative h-9 w-full rounded-control bg-broadcast-800 border border-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-umpire-green/75"
                  style={{
                    left: `${50 - greenBandHalfPct}%`,
                    width: `${greenBandHalfPct * 2}%`,
                  }}
                />
                <div className="absolute inset-y-0 left-1/2 w-[2px] bg-chalk/70 -translate-x-1/2" />
                <div
                  className="absolute inset-y-0 w-[5px] bg-willow-gold -translate-x-1/2 rounded-full"
                  style={{ left: `${50 + releaseValue * 48}%` }}
                />
              </div>
              <div className="flex justify-between w-full mt-1.5 font-sans text-[10px] text-chalk-dim">
                <span>Early</span>
                <span className="text-umpire-green font-semibold">
                  {bowlerStamina < 40 ? 'Tired' : 'Perfect'}
                </span>
                <span>Late</span>
              </div>
            </div>
          )}

          {/* Crisp Action Button(s) */}
          <div className={step === 'AIM' ? 'grid grid-cols-[1fr_72px] gap-1.5' : 'w-full'}>
            <button
              type="button"
              id="bowl-action-btn"
              data-testid="bowl-action-btn"
              disabled={disabled || submitting}
              onClick={handlePrimaryAction}
              className={`btn-detent h-[50px] rounded-panel font-display font-extrabold text-[20px] tracking-[0.06em] uppercase w-full shadow-panel ${
                step === 'AIM' ? 'btn-success' : step === 'PACE_ARC' ? 'btn-gold' : 'btn-danger'
              }`}
            >
              {submitting
                ? 'BOWLING…'
                : step === 'AIM'
                  ? 'BOWL'
                  : step === 'PACE_ARC'
                    ? `LOCK ${isPace ? 'PACE' : 'SPIN'}`
                    : 'RELEASE!'}
            </button>
            {step === 'AIM' && (
              <button
                type="button"
                data-testid="bowl-quick-btn"
                disabled={disabled || submitting}
                onClick={handleQuickBowl}
                className="btn-detent h-[50px] rounded-panel bg-broadcast-800 border border-willow-gold/55 font-sans text-[11px] font-bold uppercase text-willow-gold hover:bg-broadcast-700"
                title="Bowl immediately with sweet-spot pace and green release"
              >
                Quick
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
