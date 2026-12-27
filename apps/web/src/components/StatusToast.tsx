import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useMatchStore } from '../store/matchStore';

export function StatusToast() {
  const toast = useMatchStore((s) => s.toast);
  const clearToast = useMatchStore((s) => s.clearToast);

  if (!toast) return null;

  const toneStyles = {
    INFO: {
      border: 'border-l-hawkeye-cyan',
      icon: <Info className="h-4 w-4 text-hawkeye-cyan shrink-0" />,
    },
    SUCCESS: {
      border: 'border-l-umpire-green',
      icon: <CheckCircle2 className="h-4 w-4 text-umpire-green shrink-0" />,
    },
    WARNING: {
      border: 'border-l-floodlight',
      icon: <AlertTriangle className="h-4 w-4 text-floodlight shrink-0" />,
    },
    ERROR: {
      border: 'border-l-out-scarlet',
      icon: <AlertTriangle className="h-4 w-4 text-out-scarlet-text shrink-0" />,
    },
  }[toast.tone];

  return (
    <div
      role="status"
      data-testid="status-toast"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-24px)] max-w-[408px] pointer-events-auto animate-lower-third"
    >
      <div
        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-control bg-broadcast-950/95 backdrop-blur-md border border-border-default border-l-[3px] ${toneStyles.border} shadow-panel`}
      >
        {toneStyles.icon}
        <p className="text-[12px] font-medium text-chalk flex-1 leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="text-chalk-muted hover:text-chalk p-1"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
