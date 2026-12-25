import { useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, Sparkles, Star, Zap } from 'lucide-react';
import type { AutopilotRules } from '../../types';

interface AutopilotBarProps {
  rules: AutopilotRules;
  onChange: (patch: Partial<AutopilotRules>) => void;
}

const RULE_ITEMS: {
  key: keyof AutopilotRules;
  label: string;
  description: string;
  icon: typeof Zap;
}[] = [
  {
    key: 'autoRemind2h',
    label: 'Auto-Remind (2h before)',
    description: 'Queues WhatsApp reminders before scheduled turns',
    icon: BellRing,
  },
  {
    key: 'autoBackfillNoShows',
    label: 'Auto-Backfill No-Shows',
    description: 'Offers freed slots to Priority Waitlist instantly',
    icon: Zap,
  },
  {
    key: 'autoReviewAndRecall',
    label: 'Auto-Review & Recall on Complete',
    description: 'Sends Visit Summary, 5★ Google link & 6-mo recall',
    icon: Star,
  },
];

export function AutopilotBar({ rules, onChange }: AutopilotBarProps) {
  const [expanded, setExpanded] = useState(true);
  const activeCount = Object.values(rules).filter(Boolean).length;

  return (
    <section
      aria-label="Autopilot Rules"
      className="mt-5 overflow-hidden rounded-2xl border border-teal-500/25 bg-[#111827]/95"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#1A2333]/60 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] sm:text-sm">
            Autopilot Rules
          </span>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
            {activeCount}/3 Active
          </span>
        </div>

        <span className="shrink-0 text-[#94A3B8]">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="grid grid-cols-1 gap-3 border-t border-white/10 p-4 md:grid-cols-3 sm:px-5">
          {RULE_ITEMS.map((item) => {
            const Icon = item.icon;
            const enabled = rules[item.key];
            return (
              <div
                key={item.key}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  enabled
                    ? 'border-teal-500/30 bg-teal-500/[0.06]'
                    : 'border-white/[0.07] bg-[#0B1120]/70 opacity-75'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      enabled ? 'text-[#14B8A6]' : 'text-[#64748B]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F8FAFC]">{item.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">
                      {item.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.label}
                  onClick={() => onChange({ [item.key]: !enabled })}
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    enabled
                      ? 'border-[#14B8A6] bg-[#14B8A6]'
                      : 'border-white/20 bg-[#1E293B]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
