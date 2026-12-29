import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Volume2, VolumeX, Trophy, Menu } from 'lucide-react';
import {
  createInitialStickState,
  drainSoundEvents,
  startNewStickMatch,
  stepStickGame,
  triggerBatterSwing,
  type StickDifficulty,
  type StickFormat,
  type StickGameState,
  type StickMatchStats,
  type SwingSide,
} from './stickEngine';
import { renderStickScene } from './stickRenderer';
import { stickAudio } from './stickAudio';

interface StickCricketGameProps {
  onOpenClassic?: () => void;
}

interface HudSnapshot {
  phase: StickGameState['phase'];
  format: StickFormat;
  difficulty: StickDifficulty;
  stats: StickMatchStats;
  deliveryBadge: string | null;
}

const FORMATS: ReadonlyArray<{ id: StickFormat; label: string }> = [
  { id: '1OV', label: '1 OV' },
  { id: '2OV', label: '2 OV' },
  { id: '5OV', label: '5 OV' },
];

export function StickCricketGame({ onOpenClassic }: StickCricketGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<StickGameState>(createInitialStickState('2OV', 'EASY'));
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const [muted, setMuted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'MENU',
    format: '2OV',
    difficulty: 'EASY',
    stats: { ...stateRef.current.stats, ballChips: [] },
    deliveryBadge: null,
  }));

  const syncHud = useCallback((s: StickGameState) => {
    setHud({
      phase: s.phase,
      format: s.format,
      difficulty: s.difficulty,
      stats: { ...s.stats, ballChips: [...s.stats.ballChips] },
      deliveryBadge:
        s.phase === 'IN_FLIGHT' && s.currentBall
          ? `${s.currentBall.label} · ${s.currentBall.speedKph}`
          : null,
    });
  }, []);

  const handleStart = useCallback(
    (fmt?: StickFormat, diff?: StickDifficulty) => {
      stickAudio.unlock();
      const targetFmt = fmt ?? stateRef.current.format;
      const targetDiff = diff ?? stateRef.current.difficulty;
      stateRef.current = startNewStickMatch(targetFmt, targetDiff);
      setMenuOpen(false);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSelectFormat = useCallback(
    (fmt: StickFormat) => {
      stateRef.current = createInitialStickState(fmt, stateRef.current.difficulty);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSelectDifficulty = useCallback(
    (diff: StickDifficulty) => {
      stateRef.current = createInitialStickState(stateRef.current.format, diff);
      syncHud(stateRef.current);
    },
    [syncHud]
  );

  const handleSwing = useCallback((side: SwingSide) => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.phase === 'IN_FLIGHT') {
      triggerBatterSwing(s, side);
    }
  }, []);

  const handleBackToMenu = useCallback(() => {
    stateRef.current = createInitialStickState(stateRef.current.format, stateRef.current.difficulty);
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

      const sig = `${s.phase}|${s.stats.runs}|${s.stats.wickets}|${s.stats.legalBalls}|${s.stats.ballChips.length}|${s.phase === 'IN_FLIGHT' ? 1 : 0}`;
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
  }, [handleStart, handleSwing]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stickAudio.unlock();
    const s = stateRef.current;
    if (s.phase !== 'IN_FLIGHT' && s.phase !== 'RUNUP') return;
    touchStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    // Instant raw finger response: tap swings immediately on down (zero release lag!)
    // Swipe-up loft handled cleanly if moving rapidly upward before release via small threshold on buttons
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    if (s.phase === 'IN_FLIGHT') {
      if (nx < 0.42) handleSwing('LEFT');
      else if (nx > 0.58) handleSwing('RIGHT');
      else handleSwing('STRAIGHT');
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const dy = start.y - e.clientY;
    if (dy > 44 && stateRef.current.phase === 'IN_FLIGHT') {
      handleSwing('STRAIGHT');
    }
  };

  const oversText = `${Math.floor(hud.stats.legalBalls / 6)}.${hud.stats.legalBalls % 6}/${hud.stats.maxBalls / 6}`;
  const runsNeeded = Math.max(0, hud.stats.target - hud.stats.runs);
  const ballsLeft = Math.max(0, hud.stats.maxBalls - hud.stats.legalBalls);

  return (
    <div
      data-testid="stick-cricket-screen"
      className="relative h-[100dvh] w-full overflow-hidden bg-[#1e6bb8] select-none touch-none"
    >
      {/* Full-viewport 60fps Sunlit Cricket Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="stick-canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        className="block h-full w-full touch-none cursor-pointer"
        aria-label="Stick Cricket playing field. Tap left to hit leg side, right to hit off side, or center to loft straight."
      />

      {/* Minimal Top Scorebar (shown while playing) */}
      {hud.phase !== 'MENU' && (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-20 p-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] flex items-start justify-between gap-2">
          <div className="rounded-xl bg-[#0a151c]/82 backdrop-blur-sm border border-white/15 px-3 py-1.5 shadow-lg min-w-0">
            <div className="flex items-baseline gap-2">
              <span
                data-testid="stick-score"
                className="font-display font-black text-[28px] leading-none text-white tabular-nums"
              >
                {hud.stats.runs}/{hud.stats.wickets}
              </span>
              <span className="font-mono text-[11px] font-bold text-[#c8d3cf] tabular-nums">
                {oversText}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="text-[#f5b942] tabular-nums">
                {runsNeeded === 0 ? 'WON!' : `NEED ${runsNeeded} OFF ${ballsLeft}`}
              </span>
              {hud.deliveryBadge && (
                <span className="text-[#38bdf8]">{hud.deliveryBadge}</span>
              )}
            </div>
            {hud.stats.ballChips.length > 0 && (
              <div className="flex items-center gap-1 mt-1.5 flex-wrap">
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

      {/* Quiet Bottom Raw-Timing Thumb Buttons (zero clutter, zero screen block!) */}
      {(hud.phase === 'RUNUP' || hud.phase === 'IN_FLIGHT' || hud.phase === 'BALL_HIT' || hud.phase === 'RESULT_HOLD') && (
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] grid grid-cols-[1fr_84px_1fr] gap-2">
          <button
            type="button"
            data-testid="stick-swing-left"
            onPointerDown={(e) => {
              e.stopPropagation();
              handleSwing('LEFT');
            }}
            className="pointer-events-auto h-14 rounded-2xl bg-[#0a151c]/42 border border-white/25 text-white/95 font-display font-extrabold text-[20px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942]/85 active:text-[#0a151c] active:scale-[0.97] transition"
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
            className="pointer-events-auto h-14 rounded-2xl bg-[#f5b942]/28 border border-[#f5b942]/65 text-[#fff4d4] font-display font-extrabold text-[17px] tracking-[0.05em] uppercase backdrop-blur-[2px] active:bg-[#f5b942] active:text-[#0a151c] active:scale-[0.97] transition"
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
            className="pointer-events-auto h-14 rounded-2xl bg-[#0a151c]/42 border border-white/25 text-white/95 font-display font-extrabold text-[20px] tracking-[0.06em] uppercase backdrop-blur-[2px] active:bg-[#f5b942]/85 active:text-[#0a151c] active:scale-[0.97] transition"
          >
            OFF →
          </button>
        </div>
      )}

      {/* Clean Minimal Start Overlay over Live Pitch */}
      {hud.phase === 'MENU' && (
        <div
          data-testid="stick-menu-overlay"
          className="absolute inset-0 z-30 flex flex-col items-center justify-between py-10 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] bg-gradient-to-b from-[#0a151c]/55 via-transparent to-[#0a151c]/75"
        >
          <div className="text-center">
            <p className="font-mono text-[10px] font-bold tracking-[0.22em] uppercase text-[#f5b942] drop-shadow">
              PITCHCRAFT
            </p>
            <h1 className="font-display font-black text-[56px] sm:text-[62px] leading-[0.88] uppercase text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
              STICK
              <br />
              CRICKET
            </h1>
            <p className="mt-2 font-sans text-[13px] font-semibold text-white/90 drop-shadow">
              Tap left, straight, or right. Pure timing.
            </p>
            {hud.stats.bestScore > 0 && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#0a151c]/70 border border-[#f5b942]/50 px-3 py-0.5 font-mono text-[11px] font-bold text-[#f5b942]">
                <Trophy className="h-3 w-3" />
                BEST {hud.stats.bestScore}
              </div>
            )}
          </div>

          <div className="w-full max-w-[330px] flex flex-col items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full bg-[#0a151c]/72 border border-white/15 p-1 backdrop-blur-sm">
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

            <p className="font-mono text-[10px] font-semibold uppercase text-white/80 drop-shadow">
              Target: {hud.stats.target} runs in {hud.stats.maxBalls} balls
            </p>

            {onOpenClassic && (
              <button
                type="button"
                onClick={onOpenClassic}
                className="font-sans text-[11px] font-medium text-white/65 underline underline-offset-4 hover:text-white mt-1"
              >
                Open Full PitchCraft Modes (Squad, DRS, 1v1)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Game Over Overlay */}
      {hud.phase === 'GAME_OVER' && (
        <div
          data-testid="stick-gameover-overlay"
          className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#0a151c]/70 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[332px] rounded-2xl bg-[#0e1f2b] border border-[#f5b942]/70 p-5 text-center shadow-2xl space-y-4">
            <div>
              <Trophy
                className={`h-9 w-9 mx-auto mb-1 ${hud.stats.won ? 'text-[#f5b942]' : 'text-[#9db0ba]'}`}
              />
              <h2
                className={`font-display font-black text-[40px] leading-none uppercase ${
                  hud.stats.won ? 'text-[#f5b942]' : 'text-white'
                }`}
              >
                {hud.stats.won ? 'YOU WIN!' : 'INNINGS OVER'}
              </h2>
              <p className="font-mono text-[13px] font-bold text-[#c8d3cf] mt-1 tabular-nums">
                {hud.stats.runs}/{hud.stats.wickets} ({oversText} ov) · Target {hud.stats.target}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2.5">
                <p className="font-mono text-[9px] text-[#9db0ba]">4s</p>
                <p className="font-display font-black text-[26px] leading-none text-[#22b561] tabular-nums">
                  {hud.stats.fours}
                </p>
              </div>
              <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2.5">
                <p className="font-mono text-[9px] text-[#9db0ba]">6s</p>
                <p className="font-display font-black text-[26px] leading-none text-[#f5b942] tabular-nums">
                  {hud.stats.sixes}
                </p>
              </div>
              <div className="rounded-xl bg-[#0a151c] border border-white/10 p-2.5">
                <p className="font-mono text-[9px] text-[#9db0ba]">BEST</p>
                <p className="font-display font-black text-[26px] leading-none text-[#38bdf8] tabular-nums">
                  {hud.stats.bestScore}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="stick-replay-btn"
              onClick={() => handleStart()}
              className="w-full h-14 rounded-xl bg-[#f5b942] hover:bg-[#ffca5c] active:scale-[0.98] text-[#0a151c] font-display font-black text-[24px] tracking-[0.06em] uppercase flex items-center justify-center gap-2"
            >
              <RotateCcw className="h-5 w-5" />
              {hud.stats.won ? 'NEXT CHASE' : 'PLAY AGAIN'}
            </button>

            <button
              type="button"
              onClick={handleBackToMenu}
              className="w-full h-9 rounded-lg font-sans text-[12px] font-semibold text-[#c8d3cf] hover:text-white"
            >
              Change Overs / Difficulty
            </button>
          </div>
        </div>
      )}

      {/* Lightweight Pause Menu */}
      {menuOpen && hud.phase !== 'MENU' && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-[#0a151c]/75"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-w-[280px] rounded-2xl bg-[#0e1f2b] border border-white/15 p-4 space-y-2 shadow-2xl"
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
