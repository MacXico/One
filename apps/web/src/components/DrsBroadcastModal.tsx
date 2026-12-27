import { useEffect, useState } from 'react';
import {
  DRS_PROMPT_SECONDS,
  ULTRA_EDGE_SPIKE_THRESHOLD,
  type DrsData,
  type DrsStage,
  type HawkEyeVerdict,
  type PendingDrsPrompt,
  type TeamSide,
} from '@pitchcraft/engine';

interface DrsBroadcastModalProps {
  drsStage: DrsStage;
  drsData: DrsData | null;
  pendingPrompt: PendingDrsPrompt | null;
  localSide: TeamSide;
  onRequestReview: (ballId: string) => void;
  onDeclineReview: (ballId: string) => void;
  onDismissComplete: () => void;
}

function getVerdictStyle(verdict: HawkEyeVerdict): { bg: string; text: string; label: string } {
  const label = verdict.replace('_', ' ');
  if (verdict === 'HITTING' || verdict === 'IN_LINE') {
    return { bg: 'bg-out-scarlet-fill', text: 'text-chalk', label };
  }
  if (verdict === 'UMPIRES_CALL') {
    return { bg: 'bg-floodlight', text: 'text-broadcast-950', label: "UMPIRE'S CALL" };
  }
  return { bg: 'bg-umpire-green-fill', text: 'text-chalk', label };
}

export function DrsBroadcastModal({
  drsStage,
  drsData,
  pendingPrompt,
  localSide,
  onRequestReview,
  onDeclineReview,
  onDismissComplete,
}: DrsBroadcastModalProps) {
  const [remainingSec, setRemainingSec] = useState<number>(DRS_PROMPT_SECONDS);
  const [ultraProgress, setUltraProgress] = useState<number>(0);
  const [hawkStep, setHawkStep] = useState<number>(0);

  // 15s prompt countdown
  useEffect(() => {
    if (drsStage !== 'PROMPT' || !pendingPrompt) return;
    const update = () => {
      const left = Math.max(0, (pendingPrompt.expiresAtMs - Date.now()) / 1000);
      setRemainingSec(left);
    };
    update();
    const id = window.setInterval(update, 100);
    return () => window.clearInterval(id);
  }, [drsStage, pendingPrompt]);

  // UltraEdge oscilloscope sweep animation
  useEffect(() => {
    if (drsStage !== 'ULTRA_EDGE') {
      setUltraProgress(0);
      return;
    }
    const start = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1800);
      setUltraProgress(p);
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [drsStage]);

  // Hawk-Eye 3-box stagger
  useEffect(() => {
    if (drsStage !== 'HAWK_EYE') {
      setHawkStep(0);
      return;
    }
    setHawkStep(0);
    const t1 = window.setTimeout(() => setHawkStep(1), 650);
    const t2 = window.setTimeout(() => setHawkStep(2), 1350);
    const t3 = window.setTimeout(() => setHawkStep(3), 2100);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [drsStage]);

  if (drsStage === 'IDLE') return null;

  // Phase 0: 15-second Review Prompt (non-blocking lower third)
  if (drsStage === 'PROMPT' && pendingPrompt) {
    const canAct = pendingPrompt.reviewingSide === localSide;
    const pct = Math.min(100, (remainingSec / DRS_PROMPT_SECONDS) * 100);
    return (
      <div
        data-testid="drs-prompt-overlay"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[72] w-[calc(100%-24px)] max-w-[388px] rounded-control bg-broadcast-950/96 backdrop-blur-md border border-border-default border-t-[2px] border-t-willow-gold shadow-stage p-3.5 animate-lower-third"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <p className="font-display font-bold text-[11px] tracking-[0.12em] uppercase text-willow-gold leading-none">
              DECISION REVIEW SYSTEM
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`rounded-chip px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  pendingPrompt.onFieldCall === 'OUT'
                    ? 'bg-out-scarlet-fill text-chalk'
                    : 'bg-umpire-green-fill text-chalk'
                }`}
              >
                {pendingPrompt.onFieldCall === 'OUT' ? 'OUT' : 'NOT OUT'}
              </span>
              <span className="font-mono text-[11px] text-chalk-secondary uppercase">
                {pendingPrompt.appealReason.replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span
              data-testid="drs-countdown"
              className="font-mono font-bold text-[18px] tabular-nums text-willow-gold leading-none"
            >
              {remainingSec.toFixed(1)}s
            </span>
            <div className="flex justify-end gap-1 mt-1">
              {Array.from({ length: pendingPrompt.reviewsRemaining }).map((_, i) => (
                <span key={i} className="h-2 w-2 rotate-45 bg-floodlight inline-block" />
              ))}
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-broadcast-800 overflow-hidden mb-3">
          <div
            className="h-full bg-willow-gold transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>

        {canAct ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="drs-decline-btn"
              data-testid="drs-decline-btn"
              onClick={() => onDeclineReview(pendingPrompt.ballId)}
              className="btn-detent btn-slate h-11 rounded-control font-display font-bold text-[16px] tracking-[0.06em] uppercase"
            >
              ACCEPT CALL
            </button>
            <button
              type="button"
              id="drs-review-btn"
              data-testid="drs-review-btn"
              onClick={() => onRequestReview(pendingPrompt.ballId)}
              className="btn-detent btn-gold h-11 rounded-control font-display font-extrabold text-[16px] tracking-[0.06em] uppercase flex items-center justify-center gap-1.5"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-chip bg-broadcast-950 text-willow-gold font-mono text-[12px] font-bold">
                T
              </span>
              REVIEW
            </button>
          </div>
        ) : (
          <p className="text-center font-mono text-[11px] text-chalk-muted uppercase py-2">
            Waiting for opponent DRS decision…
          </p>
        )}
      </div>
    );
  }

  if (!drsData) return null;

  const samples = drsData.ultraEdgeSamples;
  const visibleCount = Math.max(2, Math.round(samples.length * ultraProgress));

  return (
    <div
      data-testid="drs-broadcast-modal"
      data-drs-stage={drsStage}
      role="dialog"
      aria-modal="true"
      aria-label="Third Umpire DRS Broadcast"
      className="fixed inset-0 z-[76] flex items-center justify-center p-4 bg-[#060d12]/88 backdrop-blur-sm"
    >
      <div className="w-full max-w-[404px] rounded-panel bg-broadcast-950 border border-broadcast-600 shadow-stage overflow-hidden">
        {/* Broadcast Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-broadcast-900 border-b border-broadcast-700">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-out-scarlet" />
            <span className="font-display font-extrabold text-[17px] tracking-[0.06em] uppercase text-chalk">
              THIRD UMPIRE · DRS
            </span>
          </div>
          <span className="font-mono text-[10px] font-bold text-willow-gold uppercase tracking-[0.08em]">
            {drsStage.replace('_', ' ')}
          </span>
        </div>

        {/* Stage indicator rail */}
        <div className="grid grid-cols-3 border-b border-border-subtle bg-broadcast-950">
          {(['NO_BALL', 'ULTRA_EDGE', 'HAWK_EYE'] as const).map((st, idx) => {
            const active = drsStage === st;
            const done =
              (st === 'NO_BALL' && (drsStage === 'ULTRA_EDGE' || drsStage === 'HAWK_EYE' || drsStage === 'VERDICT')) ||
              (st === 'ULTRA_EDGE' && (drsStage === 'HAWK_EYE' || drsStage === 'VERDICT')) ||
              (st === 'HAWK_EYE' && drsStage === 'VERDICT');
            return (
              <div
                key={st}
                className={`py-1.5 text-center font-mono text-[9px] font-bold uppercase tracking-[0.05em] border-b-2 ${
                  active
                    ? 'border-willow-gold text-willow-gold'
                    : done
                      ? 'border-umpire-green text-chalk-secondary'
                      : 'border-transparent text-chalk-dim'
                }`}
              >
                {idx + 1}. {st === 'NO_BALL' ? 'NO-BALL' : st === 'ULTRA_EDGE' ? 'ULTRAEDGE' : 'HAWK-EYE'}
              </div>
            );
          })}
        </div>

        <div className="p-4">
          {/* Stage 1: Front-Foot No-Ball Freeze Check */}
          {drsStage === 'NO_BALL' && (
            <div data-testid="drs-stage-noball" className="space-y-3 animate-lower-third">
              <div className="relative h-44 rounded-control bg-[#11222d] border border-broadcast-700 overflow-hidden flex items-center justify-center">
                <svg viewBox="0 0 320 160" className="w-full h-full">
                  <rect width="320" height="160" fill="#183242" />
                  <rect x="0" y="96" width="320" height="64" fill="#c59b70" />
                  {/* Popping crease */}
                  <rect x="172" y="96" width="8" height="64" fill="#f4f7f5" />
                  {/* Stylized bowler boot */}
                  <path
                    d={
                      drsData.frontFootNoBall
                        ? 'M118 98 L178 98 L194 114 L118 114 Z'
                        : 'M98 98 L156 98 L170 114 L98 114 Z'
                    }
                    fill="#f4f7f5"
                    stroke="#0a151c"
                    strokeWidth="2"
                  />
                  {/* Vertical cyan laser plumb line */}
                  <line x1="172" y1="16" x2="172" y2="154" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" />
                  <text x="16" y="28" fill="#9db0ba" fontSize="10" fontFamily="JetBrains Mono" fontWeight="700">
                    POPPING CREASE CHECK
                  </text>
                </svg>
              </div>
              <div
                className={`rounded-control py-2.5 px-3 text-center font-display font-extrabold text-[22px] tracking-[0.06em] uppercase ${
                  drsData.frontFootNoBall
                    ? 'bg-out-scarlet-fill text-chalk'
                    : 'bg-umpire-green text-broadcast-950'
                }`}
              >
                {drsData.frontFootNoBall ? 'NO BALL — OVERSTEP' : 'FAIR DELIVERY'}
              </div>
            </div>
          )}

          {/* Stage 2: UltraEdge / Snicko Waveform */}
          {drsStage === 'ULTRA_EDGE' && (
            <div data-testid="drs-stage-ultraedge" className="space-y-3 animate-lower-third">
              <div className="rounded-control bg-[#071117] border border-broadcast-700 p-2.5">
                <svg viewBox="0 0 320 140" className="w-full h-36">
                  {/* Oscilloscope gridlines */}
                  {Array.from({ length: 7 }).map((_, i) => (
                    <line key={`h-${i}`} x1="0" y1={i * 22} x2="320" y2={i * 22} stroke="#1a303f" strokeWidth="1" />
                  ))}
                  {Array.from({ length: 11 }).map((_, i) => (
                    <line key={`v-${i}`} x1={i * 32} y1="0" x2={i * 32} y2="140" stroke="#1a303f" strokeWidth="1" />
                  ))}

                  {/* Bat-pass reference line */}
                  <line x1="160" y1="0" x2="160" y2="140" stroke="#f5b942" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x="165" y="14" fill="#f5b942" fontSize="9" fontFamily="JetBrains Mono" fontWeight="700">
                    BAT PASS
                  </text>

                  {/* Centerline */}
                  <line x1="0" y1="70" x2="320" y2="70" stroke="#31536a" strokeWidth="1" />

                  {/* 64-sample live waveform */}
                  {samples.slice(0, visibleCount).map((amp, i) => {
                    const x = (i / Math.max(1, samples.length - 1)) * 316 + 2;
                    const h = Math.max(2, amp * 58);
                    const isSpike = amp > ULTRA_EDGE_SPIKE_THRESHOLD;
                    return (
                      <line
                        key={i}
                        x1={x}
                        y1={70 - h}
                        x2={x}
                        y2={70 + h}
                        stroke={isSpike ? '#f4f7f5' : '#38bdf8'}
                        strokeWidth={isSpike ? 3 : 2}
                      />
                    );
                  })}
                </svg>
              </div>
              <div
                className={`rounded-control py-2.5 px-3 text-center font-display font-extrabold text-[22px] tracking-[0.06em] uppercase ${
                  drsData.edgeDetected
                    ? 'bg-out-scarlet-fill text-chalk'
                    : 'bg-broadcast-800 border border-broadcast-600 text-chalk'
                }`}
              >
                {drsData.edgeDetected ? 'SPIKE — EDGE DETECTED' : 'FLAT LINE — NO EDGE'}
              </div>
            </div>
          )}

          {/* Stage 3: 3D Hawk-Eye Tracking */}
          {drsStage === 'HAWK_EYE' && drsData.hawkEye && (
            <div data-testid="drs-stage-hawkeye" className="space-y-3 animate-lower-third">
              <div className="relative rounded-control bg-[#071117] border border-broadcast-700 overflow-hidden">
                <svg viewBox="0 0 320 156" className="w-full h-40">
                  {/* Perspective tunnel pitch */}
                  <polygon points="102,22 218,22 288,156 32,156" fill="#183a2c" opacity="0.65" />
                  <polygon points="136,22 184,22 222,156 98,156" fill="#325042" opacity="0.85" />
                  {/* Stumps at far end */}
                  <g stroke="#f4f7f5" strokeWidth="2.5">
                    <line x1="150" y1="24" x2="150" y2="62" />
                    <line x1="160" y1="24" x2="160" y2="62" />
                    <line x1="170" y1="24" x2="170" y2="62" />
                    <line x1="148" y1="24" x2="172" y2="24" stroke="#e0a943" strokeWidth="2" />
                  </g>
                  {/* Projected Hawk-Eye ball ribbon */}
                  {drsData.hawkEye.projectedPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      points={drsData.hawkEye.projectedPoints
                        .map((p) => {
                          const px = 160 + p.x * 78;
                          const py = 148 - ((Math.max(0, p.y + 1.5)) / 14) * 108 - p.z * 26;
                          return `${px.toFixed(1)},${Math.max(18, Math.min(150, py)).toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                  )}
                  <circle
                    cx={
                      drsData.hawkEye.wickets === 'HITTING' || drsData.hawkEye.wickets === 'UMPIRES_CALL'
                        ? 160
                        : 122
                    }
                    cy="44"
                    r="6"
                    fill="#f4f7f5"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                  />
                </svg>

                {/* Stacked Iconic Broadcast Verdict Boxes */}
                <div className="absolute right-2.5 top-2.5 flex flex-col gap-1 w-[138px]">
                  {[
                    { key: 'PITCHING', val: drsData.hawkEye.pitching, show: hawkStep >= 1 },
                    { key: 'IMPACT', val: drsData.hawkEye.impact, show: hawkStep >= 2 },
                    { key: 'WICKETS', val: drsData.hawkEye.wickets, show: hawkStep >= 3 },
                  ].map((row) => {
                    const st = getVerdictStyle(row.val);
                    return (
                      <div
                        key={row.key}
                        className={`rounded-chip overflow-hidden border border-white/15 transition-opacity duration-200 ${
                          row.show ? 'opacity-100' : 'opacity-20'
                        }`}
                      >
                        <div className="bg-broadcast-950 px-2 py-0.5 font-mono text-[8px] font-bold text-chalk-muted uppercase">
                          {row.key}
                        </div>
                        <div className={`${st.bg} ${st.text} px-2 py-1 font-display font-extrabold text-[13px] tracking-[0.04em] uppercase leading-none`}>
                          {row.show ? st.label : 'TRACKING…'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Final Big-Screen Verdict */}
          {drsStage === 'VERDICT' && (
            <div data-testid="drs-stage-verdict" className="space-y-3 text-center py-2 animate-jumbotron-stamp">
              <div
                className={`rounded-panel py-6 px-4 ${
                  drsData.finalDecision === 'OUT'
                    ? 'bg-out-scarlet text-chalk'
                    : 'bg-umpire-green text-broadcast-950'
                }`}
              >
                <p className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase opacity-85 mb-1">
                  FINAL DECISION
                </p>
                <h3 className="font-display font-extrabold italic text-[52px] leading-[0.88] tracking-[0.02em] uppercase">
                  {drsData.finalDecision === 'OUT' ? 'OUT' : 'NOT OUT'}
                </h3>
              </div>

              <div className="flex items-center justify-center gap-2">
                <span
                  className={`rounded-chip px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                    drsData.reviewRetained
                      ? 'bg-floodlight text-broadcast-950'
                      : 'bg-broadcast-800 text-chalk-secondary border border-border-default'
                  }`}
                >
                  {drsData.reviewRetained ? 'REVIEW RETAINED' : 'REVIEW LOST'}
                </span>
                {drsData.frontFootNoBall && (
                  <span className="rounded-chip bg-out-scarlet-fill text-chalk px-2.5 py-1 font-mono text-[10px] font-bold uppercase">
                    NO BALL
                  </span>
                )}
              </div>

              <button
                type="button"
                id="drs-continue-btn"
                data-testid="drs-continue-btn"
                onClick={onDismissComplete}
                className="btn-detent btn-gold w-full h-11 rounded-control font-display font-extrabold text-[17px] tracking-[0.06em] uppercase"
              >
                CONTINUE MATCH
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
