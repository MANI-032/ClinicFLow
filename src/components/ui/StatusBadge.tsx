import type { AppointmentSource, AppointmentStatus } from '../../types';

const STATUS_STYLES: Record<
  AppointmentStatus,
  { label: string; badge: string; dot: string; pulse?: boolean }
> = {
  waiting: {
    label: 'Waiting',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
  },
  'in-chair': {
    label: 'In Chair',
    badge: 'bg-teal-500/20 text-teal-200 border-teal-400/45',
    dot: 'bg-teal-300',
    pulse: true,
  },
  completed: {
    label: 'Completed',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    dot: 'bg-cyan-400',
  },
  'no-show': {
    label: 'No-Show',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
  },
  pending: {
    label: 'Pending',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    dot: 'bg-amber-400',
  },
  confirmed: {
    label: 'Confirmed',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-400',
  },
  cancelled: {
    label: 'Cancelled',
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-400',
  },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const cfg = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.badge}`}
    >
      <span className="relative flex h-2 w-2 items-center justify-center">
        {cfg.pulse && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-75" />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      </span>
      {cfg.label}
    </span>
  );
}

const SOURCE_STYLES: Record<AppointmentSource, { label: string; cls: string }> = {
  online: {
    label: 'Online',
    cls: 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
  },
  'walk-in': {
    label: 'Walk-In',
    cls: 'border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300',
  },
  whatsapp: {
    label: 'WhatsApp',
    cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
};

export function SourceBadge({ source }: { source: AppointmentSource }) {
  const cfg = SOURCE_STYLES[source];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}
