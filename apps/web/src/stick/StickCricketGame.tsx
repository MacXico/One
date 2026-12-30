import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  Menu,
  Flame,
  Maximize2,
  Minimize2,
  Smartphone,
  X,
} from 'lucide-react';
import {
  beginPlayerBowl,
  createInitialStickState,
  drainSoundEvents,
  lockPlayerBowlRelease,
  setBowlStyle,
  setBowlTarget,
  startNewStickMatch,
  startSecondInnings,
  stepStickGame,
  triggerBatterSwing,
  type BowlStyle,
  type StickDifficulty,
  type StickFormat,
  type StickGameState,
  type StickMatchStats,
  type StickMode,
  type SwingSide,
} from './stickEngine';
import { renderStickScene, screenToPitchTarget } from './stickRenderer';
import { stickAudio } from './stickAudio';

interface StickCricketGameProps {
  onOpenClassic?: () => void;
}

interface HudSnapshot {
  phase: StickGameState['phase'];
  mode: StickMode;
  role: 'BAT' | 'BOWL';
  format: StickFormat;
  difficulty: StickDifficulty;
  stats: StickMatchStats;
  deliveryBadge: string | null;
  bowlStyle: BowlStyle;
  bowlSwingDir: -1 | 1;
  bowlReleaseCursor: number;
  freeHitNextBall: boolean;
}

const FORMATS: ReadonlyArray<{ id: StickFormat; label: string }> = [
  { id: '1OV', label: '1 OV' },
  { id: '2OV', label: '2 OV' },
  { id: '5OV', label: '5 OV' },
];

const MODES: ReadonlyArray<{ id: StickMode; label: string }> = [
  { id: 'MATCH', label: 'MATCH' },
  { id: 'BAT', label: 'BAT' },
  { id: 'BOWL', label: 'BOWL' },
];

const BOWL_STYLES: ReadonlyArray<{ id: BowlStyle; label: string }> = [
  { id: 'FAST', label: 'FAST' },
  { id: 'SWING', label: 'SWING' },
  { id: 'SPIN', label: 'SPIN' },
  { id: 'YORKER', label: 'YORK' },
  { id: 'BOUNCER', label: 'SHORT' },
];

function makeSnapshot(s: StickGameState): HudSnapshot {
  return {
    phase: s.phase,
    mode: s.mode,
    role: s.role,
    format: s.format,
    difficulty: s.difficulty,
    stats: { ...s.stats, ballChips: [...s.stats.ballChips] },
    deliveryBadge:
      (s.phase === 'IN_FLIGHT' || s.phase === 'BALL_HIT') && s.currentBall
        ? `${s.currentBall.label} · ${s.currentBall.speedKph}`
        : null,
    bowlStyle: s.bowlStyle,
    bowlSwingDir: s.bowlSwingDir,
    bowlReleaseCursor: s.bowlReleaseCursor,
    freeHitNextBall: s.freeHitNextBall,
  };
}

function getIsLandscape(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth > window.innerHeight;
}

function canUseFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  return typeof document.documentElement?.requestFullscreen === 'function';
}

export function StickCricketGame({ onOpenClassic }: StickCricketGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<StickGameState>(createInitialStickState('2OV', 'EASY', 'MATCH'));
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const draggingPitchRef = useRef(false);

  const [muted, setMuted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLandscape, setIsLandscape] = useState<boolean>(getIsLandscape);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [fullscreenSupported] = useState<boolean>(canUseFullscreen);
  const [hud, setHud] = useState<HudSnapshot>(() => makeSnapshot(stateRef.current));

  const syncHud = useCallback((s: StickGameState) => {
    setHud(makeSnapshot(s));
  }, []);

  useEffect(() => {
    const updateOrientation = () => {
      setIsLandscape(getIsLandscape());
    };
    const updateFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    updateOrientation();
    updateFs();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', updateFs);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', updateFs);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!canUseFullscreen()) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be disallowed in sandboxed iframes or restricted webviews
    }
  }, []);

  const handleStart = useCallback(
    (fmt?: StickFormat, diff?: StickDifficulty, mode?: StickMode) => {
      stickAudio.unlock();
      const s = stateRef.current;
      stateRef.current = startNewStickMatch(fmt ?? s.format, diff ?? s.difficulty, mode ?? s.mode);
      setMenuOpen(false);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSelectFormat = useCallback(
    (fmt: StickFormat) => {
      const s = stateRef.current;
      stateRef.current = createInitialStickState(fmt, s.difficulty, s.mode);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSelectDifficulty = useCallback(
    (diff: StickDifficulty) => {
      const s = stateRef.current;
      stateRef.current = createInitialStickState(s.format, diff, s.mode);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSelectMode = useCallback(
    (mode: StickMode) => {
      const s = stateRef.current;
      stateRef.current = createInitialStickState(s.format, s.difficulty, mode);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSwing = useCallback((side: SwingSide) => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.role === 'BAT' && s.phase === 'IN_FLIGHT') {
      triggerBatterSwing(s, side);
    }
  }, []);

  const handleBowlPress = useCallback(() => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.role !== 'BOWL') return;
    if (s.phase === 'BOWL_AIM') {
      beginPlayerBowl(s);
      syncHud(s);
    } else if (s.phase === 'BOWL_RELEASE') {
      lockPlayerBowlRelease(s, false);
      syncHud(s);
    }
  }, [syncHud]);

  const handleQuickBowl = useCallback(() => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.role !== 'BOWL' || s.phase !== 'BOWL_AIM') return;
    lockPlayerBowlRelease(s, true);
    syncHud(s);
  }, [syncHud]);

  const handleSelectBowlStyle = useCallback(
    (style: BowlStyle) => {
      stickAudio.unlock();
      setBowlStyle(stateRef.current, style);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleStartSecondInnings = useCallback(() => {
    stickAudio.unlock();
    startSecondInnings(stateRef.current);
    syncHud(stateRef.current);
  }, [syncHud]);

  const handleBackToMenu = useCallback(() => {
    const s = stateRef.current;
    stateRef.current = createInitialStickState(s.format, s.difficulty, s.mode);
    setMenuOpen(false);
    syncHud(stateRef.current);
  }, [syncHud]);

  // 60fps simulation + canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastNow = performance.now();
    let cssW = Math.max(1, canvas.clientWidth || window.innerWidth);
    let cssH = Math.max(1, canvas.clientHeight || window.innerHeight);
    let lastHudSignature = '';

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
      cssH = Math.max(1, Math.round(rect.height || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(cssW * dpr);
      const th = Math.round(cssH * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = (now - lastNow) / 1000;
      lastNow = now;

      const s = stateRef.current;
      stepStickGame(s, dt);

      const events = drainSoundEvents(s);
      for (const ev of events) {
        stickAudio.play(ev);
      }

      renderStickScene(ctx, cssW, cssH, s);

      // Quantize release cursor so React only updates smoothly during BOWL_RELEASE
      const curQuant = s.phase === 'BOWL_RELEASE' ? Math.round(s.bowlReleaseCursor * 40) : 0;
      const sig = `${s.phase}|${s.role}|${s.stats.runs}|${s.stats.wickets}|${s.stats.legalBalls}|${s.stats.ballChips.length}|${curQuant}|${s.freeHitNextBall ? 1 : 0}`;
      if (sig !== lastHudSignature) {
        lastHudSignature = sig;
        syncHud(s);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
    };
  }, [syncHud]);

  // Crisp desktop keyboard support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (s.phase === 'MENU' || s.phase === 'GAME_OVER') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStart();
        }
        return;
      }
      if (s.phase === 'INNINGS_BREAK') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartSecondInnings();
        }
        return;
      }
      if (s.role === 'BOWL') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleBowlPress();
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleSwing('LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleSwing('RIGHT');
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        handleSwing('STRAIGHT');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStart, handleSwing, handleBowlPress, handleStartSecondInnings]);

  const updatePitchAimFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mapped = screenToPitchTarget(
      clientX - rect.left,
      clientY - rect.top,
      rect.width,
      rect.height,
      stateRef.current
    );
    if (mapped) {
      setBowlTarget(stateRef.current, mapped.x, mapped.y);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.role === 'BOWL') {
      if (s.phase === 'BOWL_AIM') {
        draggingPitchRef.current = true;
        updatePitchAimFromPointer(e.clientX, e.clientY);
      } else if (s.phase === 'BOWL_RELEASE') {
        handleBowlPress();
      }
      return;
    }

    if (s.phase !== 'IN_FLIGHT' && s.phase !== 'RUNUP') return;
    touchStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    if (s.phase === 'IN_FLIGHT') {
      if (nx < 0.42) handleSwing('LEFT');
      else if (nx > 0.58) handleSwing('RIGHT');
      else handleSwing('STRAIGHT');
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingPitchRef.current) return;
    updatePitchAimFromPointer(e.clientX, e.clientY);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingPitchRef.current = false;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const dy = start.y - e.clientY;
    if (dy > 44 && stateRef.current.role === 'BAT' && stateRef.current.phase === 'IN_FLIGHT') {
      handleSwing('STRAIGHT');
    }
  };

  const oversText = `${Math.floor(hud.stats.legalBalls / 6)}.${hud.stats.legalBalls % 6}/${hud.stats.maxBalls / 6}`;
  const runsNeeded = Math.max(0, hud.stats.target - hud.stats.runs);
  const ballsLeft = Math.max(0, hud.stats.maxBalls - hud.stats.legalBalls);
  const showTargetLine = hud.mode !== 'MATCH' || hud.stats.inningsNumber === 2;
  const isBowlReleaseHot = Math.abs(hud.bowlReleaseCursor) <= 0.16;

  return (
    <div
      data-testid="stick-cricket-screen"
      className="relative h-[100dvh] w-full overflow-hidden bg-[#1458a1] select-none touch-none"
    >
      {/* Full-viewport 60fps Sunlit Cricket Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="stick-canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="block h-full w-full touch-none cursor-pointer"
        aria-label="Stick Cricket playing field"
      />

      {/* Minimal Top Scorebar */}
      {hud.phase !== 'MENU' && (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-20 p-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-1 min-w-0 max-w-[calc(50vw-70px)] sm:max-w-[calc(50vw-66px)]">
            <div
              className={`rounded-xl bg-[#0a151c]/82 backdrop-blur-sm border border-white/15 shadow-lg min-w-0 ${
                isLandscape ? 'px-2.5 py-1 flex items-center gap-2' : 'px-3 py-1.5'
              }`}
            >
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span
                  data-testid="stick-score"
                  className={`font-display font-black leading-none text-white tabular-nums ${
                    isLandscape ? 'text-[22px]' : 'text-[28px]'
                  }`}
                >
                  {hud.stats.runs}/{hud.stats.wickets}
                </span>
                <span className="font-mono text-[10.5px] font-bold text-[#c8d3cf] tabular-nums">
                  {oversText}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[8px] font-extrabold uppercase ${
                    hud.role === 'BOWL'
                      ? 'bg-[#38bdf8]/25 text-[#38bdf8]'
                      : 'bg-[#f5b942]/25 text-[#f5b942]'
                  }`}
                >
                  {hud.role === 'BOWL' ? 'BOWL' : 'BAT'}
                </span>
              </div>

              {isLandscape && <span className="h-3.5 w-px bg-white/15 shrink-0" />}

              <div
                className={`flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase ${
                  isLandscape ? 'whitespace-nowrap shrink-0' : 'mt-0.5 flex-wrap text-[10px]'
                }`}
              >
                {showTargetLine ? (
                  <span className="text-[#f5b942] tabular-nums">
                    {hud.role === 'BOWL'
                      ? `DEF ${hud.stats.target} · ${ballsLeft}B`
                      : runsNeeded === 0
                        ? 'WON!'
                        : `NEED ${runsNeeded}/${ballsLeft}B`}
                  </span>
                ) : (
                  <span className="text-[#f5b942]">1ST INN</span>
                )}
                {hud.deliveryBadge && (
                  <span className="text-[#38bdf8]">{hud.deliveryBadge}</span>
                )}
                {hud.freeHitNextBall && (
                  <span className="rounded bg-[#f5b942] px-1 text-[8px] text-[#0a151c]">
                    FREE HIT
                  </span>
                )}
                {hud.stats.boundaryStreak >= 2 && hud.role === 'BAT' && (
                  <span className="inline-flex items-center gap-0.5 text-[#f5b942]">
                    <Flame className="h-3 w-3" />×{hud.stats.boundaryStreak}
                  </span>
                )}
              </div>
            </div>

            {hud.stats.ballChips.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-[#0a151c]/70 border border-white/10 px-1.5 py-0.5 backdrop-blur-sm">
                {hud.stats.ballChips.slice(-8).map((chip, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded px-1 font-mono text-[9px] font-extrabold ${
                      chip === '6'
                        ? 'bg-[#f5b942] text-[#0a151c]'
                        : chip === '4'
                          ? 'bg-[#22b561] text-[#0a151c]'
                          : chip === 'W'
                            ? 'bg-[#e03e36] text-white'
                            : chip === 'NB' || chip === 'WD'
                              ? 'bg-[#38bdf8] text-[#0a151c]'
                              : 'bg-white/15 text-white'
                    }`}
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {fullscreenSupported && (
              <button
                type="button"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                onClick={() => void handleToggleFullscreen()}
                className="h-9 w-9 rounded-full bg-[#0a151c]/75 border border-white/15 text-white flex items-center justify-center active:scale-95"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={() => {
                stickAudio.unlock();
                setMuted(stickAudio.toggleMute());
              }}
              className="h-9 w-9 rounded-full bg-[#0a151c]/75 border border-white/15 text-white flex items-center justify-center active:scale-95"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="h-9 w-9 rounded-full bg-[#0a151c]/75 border border-white/15 text-white flex items-center justify-center active:scale-95"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* BATTING Raw-Timing Thumb Controls (corner layout in landscape keeps center pitch 100% open!) */}
      {hud.role === 'BAT' &&
        (hud.phase === 'RUNUP' || hud.phase === 'IN_FLIGHT' || hud.phase === 'BALL_HIT' || hud.phase === 'RESULT_HOLD') && (
          isLandscape ? (
            <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.8rem,env(safe-area-inset-bottom))] flex items-end justify-between">
              <button
                type="button"
                data-testid="stick-swing-left"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleSwing('LEFT');
                }}
                className="pointer-events-auto w-[138px] h-[64px] rounded-2xl bg-[#0a151c]/46 border border-white/28 text-white font-display font-extrabold text-[22px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition shadow-lg"
              >
                ← LEG
              </button>

              <div className="pointer-events-auto flex items-end gap-2">
                <button
                  type="button"
                  data-testid="stick-swing-straight"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleSwing('STRAIGHT');
                  }}
                  className="w-[82px] h-[54px] rounded-2xl bg-[#f5b942]/30 border border-[#f5b942]/70 text-[#fff4d4] font-display font-extrabold text-[17px] tracking-[0.05em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition shadow-lg"
                >
                  ↑ LOFT
                </button>
                <button
                  type="button"
                  data-testid="stick-swing-right"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleSwing('RIGHT');
                  }}
                  className="w-[138px] h-[64px] rounded-2xl bg-[#0a151c]/46 border border-white/28 text-white font-display font-extrabold text-[22px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition shadow-lg"
                >
                  OFF →
                </button>
              </div>
            </div>
          ) : (
            <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] grid grid-cols-[1fr_84px_1fr] gap-2">
              <button
                type="button"
                data-testid="stick-swing-left"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleSwing('LEFT');
                }}
                className="pointer-events-auto h-14 rounded-2xl bg-[#0a151c]/46 border border-white/25 text-white font-display font-extrabold text-[20px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition"
              >
                ← LEG
              </button>
              <button
                type="button"
                data-testid="stick-swing-straight"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleSwing('STRAIGHT');
                }}
                className="pointer-events-auto h-14 rounded-2xl bg-[#f5b942]/30 border border-[#f5b942]/65 text-[#fff4d4] font-display font-extrabold text-[17px] tracking-[0.05em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition"
              >
                ↑ LOFT
              </button>
              <button
                type="button"
                data-testid="stick-swing-right"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleSwing('RIGHT');
                }}
                className="pointer-events-auto h-14 rounded-2xl bg-[#0a151c]/46 border border-white/25 text-white font-display font-extrabold text-[20px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition"
              >
                OFF →
              </button>
            </div>
          )
        )}

      {/* BOWLING Controls (thumb-corner dock in landscape leaves pitch & bowler 100% clear!) */}
      {hud.role === 'BOWL' && hud.phase === 'BOWL_AIM' && (
        isLandscape ? (
          <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-[max(0.9rem,env(safe-area-inset-left))] pr-[max(0.9rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-3">
            <div className="pointer-events-auto flex flex-col gap-1">
              <p className="font-mono text-[9.5px] font-bold uppercase text-white/90 drop-shadow">
                Drag pitch to aim · Tap swing/spin to flip
              </p>
              <div className="flex items-center gap-1">
                {BOWL_STYLES.map((st) => {
                  const active = hud.bowlStyle === st.id;
                  const sub =
                    st.id === 'SWING' && active
                      ? hud.bowlSwingDir < 0 ? 'IN' : 'OUT'
                      : st.id === 'SPIN' && active
                        ? hud.bowlSwingDir < 0 ? 'OFF' : 'LEG'
                        : null;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`stick-delivery-${st.id.toLowerCase()}`}
                      onClick={() => handleSelectBowlStyle(st.id)}
                      className={`h-9 px-2.5 rounded-xl border font-mono text-[10px] font-extrabold uppercase whitespace-nowrap transition ${
                        active
                          ? 'bg-[#f5b942] text-[#0a151c] border-white/70'
                          : 'bg-[#0a151c]/68 text-white/85 border-white/20 backdrop-blur-[2px]'
                      }`}
                    >
                      {sub ? `${st.label.slice(0, 2)}·${sub}` : st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pointer-events-auto flex items-end gap-2 shrink-0">
              <button
                type="button"
                data-testid="stick-bowl-quick-btn"
                onClick={handleQuickBowl}
                className="h-[52px] px-3.5 rounded-2xl bg-[#0a151c]/72 border border-[#f5b942]/70 text-[#f5b942] font-mono text-[11px] font-extrabold uppercase active:scale-[0.97] transition"
              >
                QUICK
              </button>
              <button
                type="button"
                data-testid="stick-bowl-btn"
                onClick={handleBowlPress}
                className="h-[56px] w-[142px] rounded-2xl bg-[#22b561] hover:bg-[#28ca6d] active:scale-[0.98] text-[#0a151c] font-display font-black text-[26px] tracking-[0.07em] uppercase shadow-xl transition"
              >
                BOWL
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
            <p className="text-center font-mono text-[10px] font-bold uppercase text-white/90 drop-shadow">
              Drag pitch to aim · Tap swing/spin again to flip side
            </p>
            <div className="pointer-events-auto grid grid-cols-5 gap-1">
              {BOWL_STYLES.map((st) => {
                const active = hud.bowlStyle === st.id;
                const sub =
                  st.id === 'SWING' && active
                    ? hud.bowlSwingDir < 0 ? 'IN' : 'OUT'
                    : st.id === 'SPIN' && active
                      ? hud.bowlSwingDir < 0 ? 'OFF' : 'LEG'
                      : null;
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`stick-delivery-${st.id.toLowerCase()}`}
                    onClick={() => handleSelectBowlStyle(st.id)}
                    className={`h-9 rounded-xl border font-mono text-[10px] font-extrabold uppercase transition ${
                      active
                        ? 'bg-[#f5b942] text-[#0a151c] border-white/70'
                        : 'bg-[#0a151c]/65 text-white/85 border-white/20 backdrop-blur-[2px]'
                    }`}
                  >
                    {sub ? `${st.label.slice(0, 2)}·${sub}` : st.label}
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-auto grid grid-cols-[1fr_76px] gap-2">
              <button
                type="button"
                data-testid="stick-bowl-btn"
                onClick={handleBowlPress}
                className="h-14 rounded-2xl bg-[#22b561] hover:bg-[#28ca6d] active:scale-[0.98] text-[#0a151c] font-display font-black text-[26px] tracking-[0.07em] uppercase shadow-xl transition"
              >
                BOWL
              </button>
              <button
                type="button"
                data-testid="stick-bowl-quick-btn"
                onClick={handleQuickBowl}
                className="h-14 rounded-2xl bg-[#0a151c]/70 border border-[#f5b942]/70 text-[#f5b942] font-mono text-[11px] font-extrabold uppercase active:scale-[0.97] transition"
              >
                QUICK
              </button>
            </div>
          </div>
        )
      )}

      {hud.role === 'BOWL' && hud.phase === 'BOWL_RELEASE' && (
        isLandscape ? (
          <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.8rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-4">
            <div className="flex-1 max-w-[380px] rounded-xl bg-[#0a151c]/82 border border-white/15 px-3 py-2 backdrop-blur-sm">
              <div className="flex justify-between font-mono text-[9px] font-bold uppercase mb-1">
                <span className="text-[#c8d3cf]">Early</span>
                <span className={isBowlReleaseHot ? 'text-[#f5b942]' : 'text-[#22b561]'}>
                  {isBowlReleaseHot ? 'RELEASE NOW!' : 'Hit Gold!'}
                </span>
                <span className="text-[#f06861]">No Ball</span>
              </div>
              <div className="relative h-5 w-full rounded-full bg-[#1a303f] overflow-hidden border border-white/10">
                <div className="absolute inset-y-0 left-[29%] w-[42%] bg-[#22b561]/55" />
                <div className="absolute inset-y-0 left-[42%] w-[16%] bg-[#f5b942]" />
                <div className="absolute inset-y-0 left-[93%] right-0 bg-[#e03e36]" />
                <div
                  className="absolute inset-y-0 w-[5px] bg-white rounded-full -translate-x-1/2 shadow"
                  style={{ left: `${50 + hud.bowlReleaseCursor * 48}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              data-testid="stick-release-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleBowlPress();
              }}
              className="pointer-events-auto h-[58px] w-[170px] shrink-0 rounded-2xl bg-[#f5b942] active:scale-[0.98] text-[#0a151c] font-display font-black text-[26px] tracking-[0.07em] uppercase shadow-xl"
            >
              RELEASE!
            </button>
          </div>
        ) : (
          <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
            <div className="rounded-xl bg-[#0a151c]/82 border border-white/15 px-3 py-2 backdrop-blur-sm">
              <div className="flex justify-between font-mono text-[9px] font-bold uppercase mb-1">
                <span className="text-[#c8d3cf]">Early</span>
                <span className={isBowlReleaseHot ? 'text-[#f5b942]' : 'text-[#22b561]'}>
                  {isBowlReleaseHot ? 'RELEASE NOW!' : 'Hit Gold!'}
                </span>
                <span className="text-[#f06861]">No Ball</span>
              </div>
              <div className="relative h-5 w-full rounded-full bg-[#1a303f] overflow-hidden border border-white/10">
                <div className="absolute inset-y-0 left-[29%] w-[42%] bg-[#22b561]/55" />
                <div className="absolute inset-y-0 left-[42%] w-[16%] bg-[#f5b942]" />
                <div className="absolute inset-y-0 left-[93%] right-0 bg-[#e03e36]" />
                <div
                  className="absolute inset-y-0 w-[5px] bg-white rounded-full -translate-x-1/2 shadow"
                  style={{ left: `${50 + hud.bowlReleaseCursor * 48}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              data-testid="stick-release-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleBowlPress();
              }}
              className="pointer-events-auto h-14 rounded-2xl bg-[#f5b942] active:scale-[0.98] text-[#0a151c] font-display font-black text-[26px] tracking-[0.07em] uppercase shadow-xl"
            >
              RELEASE!
            </button>
          </div>
        )
      )}

      {/* Clean Start Overlay over Live Pitch */}
      {hud.phase === 'MENU' && (
        <div
          data-testid="stick-menu-overlay"
          className={`absolute inset-0 z-30 flex flex-col items-center justify-between bg-gradient-to-b from-[#0a151c]/55 via-transparent to-[#0a151c]/82 ${
            isLandscape
              ? 'py-2.5 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))]'
              : 'py-10 px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(2.25rem,env(safe-area-inset-top))]'
          }`}
        >
          {/* Top-right subtle fullscreen & mute buttons on Menu */}
          <div className="absolute top-[max(0.6rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] flex items-center gap-1.5">
            {fullscreenSupported && (
              <button
                type="button"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                onClick={() => void handleToggleFullscreen()}
                className="h-9 w-9 rounded-full bg-[#0a151c]/65 border border-white/15 text-white flex items-center justify-center active:scale-95"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={() => {
                stickAudio.unlock();
                setMuted(stickAudio.toggleMute());
              }}
              className="h-9 w-9 rounded-full bg-[#0a151c]/65 border border-white/15 text-white flex items-center justify-center active:scale-95"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="text-center">
            <p className="font-mono text-[9.5px] font-bold tracking-[0.22em] uppercase text-[#f5b942] drop-shadow">
              PITCHCRAFT
            </p>
            <h1
              className={`font-display font-black leading-[0.86] uppercase text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)] ${
                isLandscape ? 'text-[36px] lg:text-[54px]' : 'text-[56px] sm:text-[62px]'
              }`}
            >
              {isLandscape ? 'STICK CRICKET' : (
                <>
                  STICK
                  <br />
                  CRICKET
                </>
              )}
            </h1>
            <div className={`flex items-center justify-center gap-2 ${isLandscape ? 'mt-0.5' : 'mt-2 flex-col'}`}>
              <p className="font-sans text-[11.5px] lg:text-[13px] font-semibold text-white/95 drop-shadow">
                Raw timing batting &amp; finger-drag bowling.
              </p>
              {hud.stats.bestScore > 0 && (
                <div className="inline-flex items-center gap-1 rounded-full bg-[#0a151c]/72 border border-[#f5b942]/50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#f5b942]">
                  <Trophy className="h-3 w-3" />
                  {hud.mode === 'BOWL' ? `BEST ${hud.stats.bestScore} WKTS` : `BEST ${hud.stats.bestScore}`}
                </div>
              )}
            </div>

            {!isLandscape && !rotateDismissed && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#0a151c]/78 border border-[#38bdf8]/45 px-3 py-1 font-mono text-[10px] font-bold text-[#bae6fd] shadow">
                <Smartphone className="h-3.5 w-3.5 rotate-90 text-[#38bdf8]" />
                <span>Rotate for wide landscape view</span>
                <button
                  type="button"
                  aria-label="Dismiss rotate hint"
                  onClick={() => setRotateDismissed(true)}
                  className="ml-0.5 text-white/60 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {isLandscape ? (
            <div className="w-full max-w-[820px] flex flex-col items-center gap-1.5">
              <div className="w-full flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#0a151c]/72 border border-white/15 p-2 backdrop-blur-sm shadow-2xl">
                {/* Mode */}
                <div className="flex items-center gap-1 rounded-full bg-black/35 p-1">
                  {MODES.map((m) => {
                    const active = hud.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`stick-mode-${m.id.toLowerCase()}`}
                        onClick={() => handleSelectMode(m.id)}
                        className={`h-8 px-3 rounded-full font-mono text-[10.5px] font-extrabold uppercase transition ${
                          active ? 'bg-[#22b561] text-[#0a151c]' : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Format + Difficulty */}
                <div className="flex items-center gap-1 rounded-full bg-black/35 p-1">
                  {FORMATS.map((f) => {
                    const active = hud.format === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        data-testid={`stick-format-${f.id.toLowerCase()}`}
                        onClick={() => handleSelectFormat(f.id)}
                        className={`h-8 px-3 rounded-full font-mono text-[10.5px] font-bold transition ${
                          active ? 'bg-[#f5b942] text-[#0a151c]' : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                  <span className="h-4 w-px bg-white/20 mx-0.5" />
                  {(['EASY', 'PRO'] as StickDifficulty[]).map((d) => {
                    const active = hud.difficulty === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleSelectDifficulty(d)}
                        className={`h-8 px-2.5 rounded-full font-mono text-[10px] font-bold transition ${
                          active ? 'bg-[#38bdf8] text-[#0a151c]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="stick-play-btn"
                  onClick={() => handleStart()}
                  className="h-11 px-7 rounded-xl bg-[#f5b942] hover:bg-[#ffca5c] active:scale-[0.98] text-[#0a151c] font-display font-black text-[26px] tracking-[0.08em] uppercase shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center justify-center gap-2 transition"
                >
                  <Play className="h-5 w-5 fill-current" />
                  PLAY
                </button>
              </div>

              <div className="flex items-center justify-center gap-4 flex-wrap">
                <p className="font-mono text-[10px] font-semibold uppercase text-white/85 drop-shadow">
                  {hud.mode === 'MATCH'
                    ? `Bat & bowl · ${hud.stats.maxBalls} balls each`
                    : hud.mode === 'BOWL'
                      ? `Defend ${hud.stats.target} runs in ${hud.stats.maxBalls} balls`
                      : `Chase ${hud.stats.target} runs in ${hud.stats.maxBalls} balls`}
                </p>
                {onOpenClassic && (
                  <button
                    type="button"
                    onClick={onOpenClassic}
                    className="font-sans text-[11px] font-medium text-white/65 underline underline-offset-4 hover:text-white"
                  >
                    Open Full PitchCraft Modes (Squad, DRS, 1v1)
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[340px] flex flex-col items-center gap-2.5">
              {/* Compact Mode Switch: MATCH / BAT / BOWL */}
              <div className="grid grid-cols-3 gap-1 w-full rounded-full bg-[#0a151c]/75 border border-white/15 p-1 backdrop-blur-sm">
                {MODES.map((m) => {
                  const active = hud.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`stick-mode-${m.id.toLowerCase()}`}
                      onClick={() => handleSelectMode(m.id)}
                      className={`h-8 rounded-full font-mono text-[11px] font-extrabold uppercase transition ${
                        active ? 'bg-[#22b561] text-[#0a151c]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Compact Format & Difficulty */}
              <div className="flex items-center gap-1.5 rounded-full bg-[#0a151c]/75 border border-white/15 p-1 backdrop-blur-sm">
                {FORMATS.map((f) => {
                  const active = hud.format === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`stick-format-${f.id.toLowerCase()}`}
                      onClick={() => handleSelectFormat(f.id)}
                      className={`h-8 px-4 rounded-full font-mono text-[11px] font-bold transition ${
                        active ? 'bg-[#f5b942] text-[#0a151c]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
                <span className="h-4 w-px bg-white/20 mx-0.5" />
                {(['EASY', 'PRO'] as StickDifficulty[]).map((d) => {
                  const active = hud.difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleSelectDifficulty(d)}
                      className={`h-8 px-3 rounded-full font-mono text-[10px] font-bold transition ${
                        active ? 'bg-[#38bdf8] text-[#0a151c]' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="stick-play-btn"
                onClick={() => handleStart()}
                className="w-full h-16 rounded-2xl bg-[#f5b942] hover:bg-[#ffca5c] active:scale-[0.98] text-[#0a151c] font-display font-black text-[30px] tracking-[0.08em] uppercase shadow-[0_10px_30px_rgba(0,0,0,0.45)] flex items-center justify-center gap-2 transition"
              >
                <Play className="h-6 w-6 fill-current" />
                PLAY
              </button>

              <p className="font-mono text-[10px] font-semibold uppercase text-white/85 drop-shadow">
                {hud.mode === 'MATCH'
                  ? `Bat & bowl · ${hud.stats.maxBalls} balls each`
                  : hud.mode === 'BOWL'
                    ? `Defend ${hud.stats.target} runs in ${hud.stats.maxBalls} balls`
                    : `Chase ${hud.stats.target} runs in ${hud.stats.maxBalls} balls`}
              </p>

              {onOpenClassic && (
                <button
                  type="button"
                  onClick={onOpenClassic}
                  className="font-sans text-[11px] font-medium text-white/65 underline underline-offset-4 hover:text-white"
                >
                  Open Full PitchCraft Modes (Squad, DRS, 1v1)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Innings Break Card (MATCH mode) */}
      {hud.phase === 'INNINGS_BREAK' && (
        <div
          data-testid="stick-innings-break"
          className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0a151c]/72 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[340px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#0e1f2b] border border-[#f5b942]/70 p-4 sm:p-5 text-center space-y-3 shadow-2xl">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#f5b942]">
              INNINGS BREAK
            </p>
            <h2 className="font-display font-black text-[42px] leading-none text-white tabular-nums">
              {hud.stats.runs}/{hud.stats.wickets}
            </h2>
            <p className="font-sans text-[13px] text-[#c8d3cf]">
              Opponent needs <span className="font-bold text-[#f5b942]">{hud.stats.runs + 1}</span> runs in {hud.stats.maxBalls} balls.
            </p>
            <button
              type="button"
              data-testid="stick-start-second-innings-btn"
              onClick={handleStartSecondInnings}
              className="w-full h-12 sm:h-14 rounded-xl bg-[#22b561] text-[#0a151c] font-display font-black text-[23px] tracking-[0.06em] uppercase"
            >
              BOWL TO DEFEND
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.phase === 'GAME_OVER' && (
        <div
          data-testid="stick-gameover-overlay"
          className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0a151c]/70 backdrop-blur-[2px]"
        >
          <div
            className={`w-full max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#0e1f2b] border border-[#f5b942]/70 p-4 shadow-2xl ${
              isLandscape ? 'max-w-[590px] flex items-center gap-5' : 'max-w-[332px] text-center space-y-3.5'
            }`}
          >
            <div className={isLandscape ? 'flex-1 text-left' : ''}>
              <Trophy
                className={`h-8 w-8 mb-1 ${isLandscape ? '' : 'mx-auto'} ${
                  hud.stats.won ? 'text-[#f5b942]' : 'text-[#9db0ba]'
                }`}
              />
              <h2
                className={`font-display font-black leading-none uppercase ${
                  isLandscape ? 'text-[36px]' : 'text-[40px]'
                } ${hud.stats.won ? 'text-[#f5b942]' : 'text-white'}`}
              >
                {hud.stats.won ? 'YOU WIN!' : hud.role === 'BOWL' ? 'CHASED DOWN' : 'INNINGS OVER'}
              </h2>
              <p className="font-mono text-[12px] font-bold text-[#c8d3cf] mt-1 tabular-nums">
                {hud.stats.runs}/{hud.stats.wickets} ({oversText} ov) · Target {hud.stats.target}
              </p>

              <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2">
                  <p className="font-mono text-[9px] text-[#9db0ba]">4s</p>
                  <p className="font-display font-black text-[24px] leading-none text-[#22b561] tabular-nums">
                    {hud.stats.fours}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2">
                  <p className="font-mono text-[9px] text-[#9db0ba]">6s</p>
                  <p className="font-display font-black text-[24px] leading-none text-[#f5b942] tabular-nums">
                    {hud.stats.sixes}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2">
                  <p className="font-mono text-[9px] text-[#9db0ba]">BEST</p>
                  <p className="font-display font-black text-[24px] leading-none text-[#38bdf8] tabular-nums">
                    {hud.stats.bestScore}
                  </p>
                </div>
              </div>
            </div>

            <div className={isLandscape ? 'w-[220px] shrink-0 space-y-2' : 'space-y-2'}>
              <button
                type="button"
                data-testid="stick-replay-btn"
                onClick={() => handleStart()}
                className="w-full h-[56px] px-4 rounded-xl bg-[#f5b942] hover:bg-[#ffca5c] active:scale-[0.98] text-[#0a151c] font-display font-black text-[21px] tracking-[0.05em] uppercase whitespace-nowrap flex items-center justify-center gap-2"
              >
                <RotateCcw className="h-5 w-5 shrink-0" />
                {hud.stats.won ? 'NEXT MATCH' : 'PLAY AGAIN'}
              </button>

              <button
                type="button"
                onClick={handleBackToMenu}
                className="w-full h-9 rounded-lg font-sans text-[12px] font-semibold text-[#c8d3cf] hover:text-white border border-white/10"
              >
                Change Mode / Overs
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight Pause Menu */}
      {menuOpen && hud.phase !== 'MENU' && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0a151c]/75"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-w-[300px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#0e1f2b] border border-white/15 p-4 space-y-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="w-full h-11 rounded-xl bg-[#f5b942] text-[#0a151c] font-display font-extrabold text-[20px] uppercase"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => handleStart()}
              className="w-full h-11 rounded-xl bg-[#1a303f] text-white font-display font-bold text-[18px] uppercase"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={handleBackToMenu}
              className="w-full h-10 rounded-xl bg-[#11222d] text-[#c8d3cf] font-sans text-[13px] font-semibold"
            >
              Menu
            </button>
            {onOpenClassic && (
              <button
                type="button"
                onClick={onOpenClassic}
                className="w-full h-9 font-sans text-[11px] text-[#9db0ba] underline underline-offset-4 hover:text-white"
              >
                Full PitchCraft Modes
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
