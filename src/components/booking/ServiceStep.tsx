import { ArrowRight, Check, Clock, Sparkles } from 'lucide-react';
import type { DentalService } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';

interface ServiceStepProps {
  services: DentalService[];
  selectedServiceId: string | null;
  onSelect: (service: DentalService) => void;
  onContinue: () => void;
}

const CATEGORY_COLORS: Record<DentalService['category'], string> = {
  Preventive: 'bg-teal-500/10 text-teal-300 border-teal-500/20',
  Restorative: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25',
  Cosmetic: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25',
  Emergency: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
  Orthodontics: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
};

export function ServiceStep({
  services,
  selectedServiceId,
  onSelect,
  onContinue,
}: ServiceStepProps) {
  return (
    <section aria-labelledby="step-service-heading">
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="step-service-heading" className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
            Select a dental treatment
          </h2>
          <p className="text-sm text-[#94A3B8]">
            Upfront pricing in INR with no hidden consultation surprises.
          </p>
        </div>
        <span className="text-xs font-medium text-[#64748B] tabular-nums">
          {services.length} services available
        </span>
      </div>

      {services.length === 0 ? (
        <div className="cf-panel p-8 text-center">
          <p className="text-sm text-[#94A3B8]">
            No active services are configured yet. Please add services from the Admin Dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {services.map((service) => {
            const isSelected = service.id === selectedServiceId;

            return (
              <button
                key={service.id}
                type="button"
                onClick={() => onSelect(service)}
                aria-pressed={isSelected}
                className={`group relative flex h-full flex-col justify-between rounded-2xl border p-4 text-left transition-all sm:p-5 ${
                  isSelected
                    ? 'border-[#14B8A6] bg-[#14B8A6]/[0.08] shadow-teal-glow'
                    : 'border-white/10 bg-[#111827] hover:border-white/20 hover:bg-[#1A2333]'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${CATEGORY_COLORS[service.category]}`}
                      >
                        {service.category}
                      </span>
                      {service.popular && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                          <Sparkles className="h-2.5 w-2.5" />
                          Popular
                        </span>
                      )}
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-[#14B8A6] bg-[#14B8A6] text-[#042F2E]'
                          : 'border-white/20 bg-transparent group-hover:border-white/40'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-[#F8FAFC]">{service.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-[13px]">
                    {service.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#090D16]/70 px-2.5 py-1 text-xs font-medium text-[#CBD5E1] tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                    {formatDuration(service.durationMinutes)}
                  </span>
                  <span className="text-lg font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                    {formatInr(service.priceInr)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onContinue}
          disabled={!selectedServiceId}
          className="cf-btn-primary w-full sm:w-auto sm:min-w-[210px]"
        >
          <span>Choose Date &amp; Time</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
