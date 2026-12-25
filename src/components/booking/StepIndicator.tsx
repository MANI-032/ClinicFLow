import { Check, CalendarClock, Sparkles, UserCheck } from 'lucide-react';

export type BookingStep = 1 | 2 | 3;

interface StepIndicatorProps {
  currentStep: BookingStep;
  onStepClick?: (step: BookingStep) => void;
  maxReachableStep: BookingStep;
}

const STEPS: { id: BookingStep; title: string; subtitle: string; icon: typeof Sparkles }[] = [
  { id: 1, title: 'Service', subtitle: 'Choose treatment', icon: Sparkles },
  { id: 2, title: 'Date & Time', subtitle: 'Pick open slot', icon: CalendarClock },
  { id: 3, title: 'Details', subtitle: 'Confirm booking', icon: UserCheck },
];

export function StepIndicator({
  currentStep,
  onStepClick,
  maxReachableStep,
}: StepIndicatorProps) {
  return (
    <div className="mb-6 rounded-2xl border border-white/10 bg-[#111827]/90 p-3 sm:p-4">
      <ol className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Booking progress">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCompleted = currentStep > step.id;
          const isActive = currentStep === step.id;
          const canNavigate = step.id <= maxReachableStep && Boolean(onStepClick);

          return (
            <li key={step.id} className="relative flex items-center">
              <button
                type="button"
                disabled={!canNavigate}
                onClick={() => canNavigate && onStepClick?.(step.id)}
                className={`flex w-full flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 text-center transition-all sm:flex-row sm:items-center sm:gap-3 sm:p-2.5 sm:text-left ${
                  isActive
                    ? 'bg-teal-500/10 ring-1 ring-[#14B8A6]/40'
                    : canNavigate
                      ? 'hover:bg-[#1A2333]'
                      : 'cursor-default opacity-60'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors sm:h-9 sm:w-9 ${
                    isCompleted
                      ? 'bg-[#10B981] text-[#022C22]'
                      : isActive
                        ? 'bg-[#14B8A6] text-[#042F2E] shadow-teal-glow'
                        : 'border border-white/15 bg-[#090D16] text-[#94A3B8]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[3]" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block whitespace-nowrap text-[11px] font-semibold sm:text-sm ${
                      isActive
                        ? 'text-[#F8FAFC]'
                        : isCompleted
                          ? 'text-emerald-300'
                          : 'text-[#94A3B8]'
                    }`}
                  >
                    <span className="mr-1 hidden tabular-nums sm:inline">{step.id}.</span>
                    <span className="sm:hidden">
                      {step.id === 1 ? 'Service' : step.id === 2 ? 'Date & Time' : 'Details'}
                    </span>
                    <span className="hidden sm:inline">{step.title}</span>
                  </span>
                  <span className="hidden truncate text-[11px] text-[#64748B] sm:block">
                    {step.subtitle}
                  </span>
                </span>
              </button>

              {index < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-1 top-1/2 hidden h-px w-2 -translate-y-1/2 sm:block ${
                    isCompleted ? 'bg-emerald-500/60' : 'bg-white/10'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
