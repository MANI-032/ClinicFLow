import { CheckCircle2, Play, RotateCcw, Square, X } from 'lucide-react';

export interface AutoDemoState {
  running: boolean;
  completed: boolean;
  step: number; // 0..4
  totalSteps: number;
  title: string;
  detail: string;
}

interface AutoDemoPillProps {
  state: AutoDemoState;
  onStop: () => void;
  onReplay: () => void;
  onDismiss: () => void;
}

export function AutoDemoPill({ state, onStop, onReplay, onDismiss }: AutoDemoPillProps) {
  if (!state.running && !state.completed) return null;

  const pct = Math.min(100, Math.round((state.step / state.totalSteps) * 100));

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-teal-400/50 bg-[#0D1626]/95 shadow-2xl shadow-black/70 backdrop-blur-md"
    >
      {/* Animated Progress Bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className={`h-full transition-all duration-500 ${
            state.completed
              ? 'bg-[#10B981]'
              : 'bg-gradient-to-r from-[#14B8A6] via-cyan-300 to-[#10B981]'
          }`}
          style={{ width: `${state.completed ? 100 : pct}%` }}
        />
      </div>

      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              state.completed
                ? 'bg-[#10B981] text-[#022C22]'
                : 'bg-[#14B8A6] text-[#042F2E]'
            }`}
          >
            {state.completed ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-teal-300 tabular-nums">
              {state.completed
                ? 'Auto-Demo Complete'
                : `Auto-Demo · Step ${state.step}/${state.totalSteps}`}
            </p>
            <p className="mt-0.5 text-sm font-bold text-[#F8FAFC]">{state.title}</p>
            <p className="text-xs text-[#94A3B8]">{state.detail}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {state.running ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onReplay}
                title="Replay auto-demo"
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-semibold text-[#E2E8F0] hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close demo banner"
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
