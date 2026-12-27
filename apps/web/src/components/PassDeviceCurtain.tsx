import { Shield } from 'lucide-react';
import type { TeamSide } from '@pitchcraft/engine';

interface PassDeviceCurtainProps {
  visible: boolean;
  nextActorSide: TeamSide;
  role: 'BAT' | 'BOWL' | 'DRS';
  label: string;
  teamName: string;
  onReady: () => void;
}

export function PassDeviceCurtain({
  visible,
  nextActorSide,
  role,
  label,
  teamName,
  onReady,
}: PassDeviceCurtainProps) {
  if (!visible) return null;

  const isHome = nextActorSide === 'HOME';
  const kitStripeClass = isHome ? 'bg-kit-a-primary' : 'bg-kit-b-primary';
  const roleLabel =
    role === 'BAT' ? 'BATTING TURN' : role === 'BOWL' ? 'BOWLING TURN' : 'DRS REVIEW DECISION';

  return (
    <div
      data-testid="pass-device-curtain"
      role="dialog"
      aria-modal="true"
      aria-label="Pass device privacy screen"
      className="fixed inset-0 z-[80] flex flex-col bg-broadcast-950 select-none"
    >
      {/* Top incoming team kit bar */}
      <div className={`h-2 w-full shrink-0 ${kitStripeClass}`} />

      {/* Subtle crossed-stumps geometric watermark */}
      <svg
        viewBox="0 0 240 240"
        className="pointer-events-none absolute inset-0 m-auto h-[260px] w-[260px] opacity-[0.14]"
        aria-hidden="true"
      >
        <g stroke="#31536a" strokeWidth="6" strokeLinecap="round">
          <line x1="88" y1="36" x2="88" y2="204" />
          <line x1="120" y1="36" x2="120" y2="204" />
          <line x1="152" y1="36" x2="152" y2="204" />
          <line x1="82" y1="34" x2="116" y2="34" />
          <line x1="124" y1="34" x2="158" y2="34" />
        </g>
        <circle cx="120" cy="120" r="96" fill="none" stroke="#1a303f" strokeWidth="3" strokeDasharray="8 6" />
      </svg>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-[400px] mx-auto w-full">
        <div className="flex h-14 w-14 items-center justify-center rounded-panel bg-broadcast-900 border border-broadcast-600 mb-5">
          <Shield className="h-7 w-7 text-willow-gold" />
        </div>

        <p className="font-display font-bold text-[14px] tracking-[0.14em] uppercase text-willow-gold mb-1">
          {roleLabel}
        </p>

        <h2 className="font-display font-extrabold text-[36px] leading-[0.95] tracking-[0.02em] uppercase text-chalk mb-2">
          PASS TO {teamName}
        </h2>

        <p className="text-[13px] text-chalk-muted max-w-[280px] leading-relaxed mb-8">
          {label || 'Ball target, delivery type & tactical plan are concealed until ready.'}
        </p>

        <button
          type="button"
          id="pass-device-ready-btn"
          data-testid="pass-device-ready-btn"
          onClick={onReady}
          className="btn-detent btn-gold w-full h-14 rounded-control font-display font-extrabold text-[19px] tracking-[0.06em] uppercase"
        >
          I AM READY — SHOW CONTROLS
        </button>

        <p className="mt-4 font-mono text-[10px] tracking-[0.08em] uppercase text-chalk-dim">
          Local 1v1 Privacy Shield Active
        </p>
      </div>
    </div>
  );
}
