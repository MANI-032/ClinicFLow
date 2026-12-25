import { CalendarCheck2, Clock3, IndianRupee, Star, Users } from 'lucide-react';
import type { Appointment } from '../../types';
import { formatInr } from '../../utils/currency';
import { toLocalDateString } from '../../utils/date';

interface KpiCardsProps {
  appointments: Appointment[];
  reviewsCollectedToday?: number;
}

export function KpiCards({ appointments, reviewsCollectedToday = 0 }: KpiCardsProps) {
  const today = toLocalDateString();

  const todayAppointments = appointments.filter(
    (a) => a.date === today && a.status !== 'cancelled'
  ).length;

  const waitingCount = appointments.filter(
    (a) => a.status === 'waiting' || a.status === 'pending'
  ).length;

  const totalLeads = appointments.length;

  const estimatedRevenue = appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'no-show')
    .reduce((sum, a) => sum + a.priceInr, 0);

  const cards = [
    {
      label: "Today's Queue",
      value: String(todayAppointments),
      helper: 'Online + walk-in visits today',
      icon: CalendarCheck2,
      topAccent: 'from-teal-500/80 via-teal-400/50 to-transparent',
      iconBg: 'bg-teal-500/15 text-teal-400 border-teal-500/25',
    },
    {
      label: 'Waiting / Pending',
      value: String(waitingCount),
      helper: waitingCount > 0 ? 'Patients queued or awaiting confirm' : 'All caught up',
      icon: Clock3,
      topAccent: 'from-amber-500/80 via-amber-400/50 to-transparent',
      iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    },
    {
      label: 'Total Leads',
      value: String(totalLeads),
      helper: 'Online, WhatsApp & walk-ins',
      icon: Users,
      topAccent: 'from-indigo-500/80 via-indigo-400/50 to-transparent',
      iconBg: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25',
    },
    {
      label: 'Estimated Revenue',
      value: formatInr(estimatedRevenue),
      helper: 'Excluding cancelled slots',
      icon: IndianRupee,
      topAccent: 'from-emerald-500/80 via-emerald-400/50 to-transparent',
      iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    },
    {
      label: 'Reviews Today',
      value: String(reviewsCollectedToday),
      helper: '5★ Google reviews collected',
      icon: Star,
      topAccent: 'from-yellow-400/80 via-amber-400/40 to-transparent',
      iconBg: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/25',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#111827] p-5 transition-colors hover:border-white/20"
          >
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${card.topAccent}`}
            />
            <div className="flex items-start justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                {card.label}
              </p>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold tracking-tight text-[#F8FAFC] tabular-nums sm:text-3xl">
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-[#64748B]">{card.helper}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
