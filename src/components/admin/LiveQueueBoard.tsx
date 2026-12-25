import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  Clock,
  Play,
  Timer,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import type {
  Appointment,
  AppointmentStatus,
  ClinicSettings,
  DentalService,
} from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';
import { formatDateReadable, formatTime12h, toLocalDateString } from '../../utils/date';
import {
  computeWaitTimes,
  getDownstreamQueueAppointments,
  isActiveQueueStatus,
  sortQueueAppointments,
  suggestNextWalkInSlot,
} from '../../utils/queue';
import { buildAdminReminderUrl } from '../../utils/whatsapp';
import { WhatsAppIcon } from '../ui/Icons';
import { SourceBadge, StatusBadge } from '../ui/StatusBadge';
import { AddWalkInModal } from './AddWalkInModal';

interface LiveQueueBoardProps {
  appointments: Appointment[];
  services: DentalService[];
  settings: ClinicSettings;
  onStatusChange: (id: string, status: AppointmentStatus) => void;
  onApplyDelay: (anchorId: string, deltaMinutes: number) => {
    shiftedCount: number;
    deltaMinutes: number;
  };
  onAddWalkIn: (payload: {
    patientName: string;
    patientPhone: string;
    serviceId: string;
    timeSlot: string;
    note: string;
  }) => void;
}

const DELAY_BUTTONS = [10, 15, 30] as const;

export function LiveQueueBoard({
  appointments,
  services,
  settings,
  onStatusChange,
  onApplyDelay,
  onAddWalkIn,
}: LiveQueueBoardProps) {
  const { openPanel } = useWhatsAppAlerts();
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [lastDelayBanner, setLastDelayBanner] = useState<string | null>(null);

  const today = toLocalDateString();

  const todayQueue = useMemo(() => {
    const todays = appointments.filter((a) => a.date === today && a.status !== 'cancelled');
    return sortQueueAppointments(todays);
  }, [appointments, today]);

  const waitMap = useMemo(() => computeWaitTimes(todayQueue), [todayQueue]);

  // Active appointment for the Cascading Delay Engine:
  // prefer the current `in-chair` patient; fallback to the first waiting/active one.
  const activeAnchor = useMemo(() => {
    return (
      todayQueue.find((a) => a.status === 'in-chair') ??
      todayQueue.find((a) => isActiveQueueStatus(a.status)) ??
      null
    );
  }, [todayQueue]);

  const downstreamCount = useMemo(() => {
    if (!activeAnchor) return 0;
    return getDownstreamQueueAppointments(todayQueue, activeAnchor).length;
  }, [todayQueue, activeAnchor]);

  const suggestedWalkInSlot = useMemo(
    () => suggestNextWalkInSlot(todayQueue),
    [todayQueue]
  );

  const stats = useMemo(() => {
    return {
      inChair: todayQueue.filter((a) => a.status === 'in-chair').length,
      waiting: todayQueue.filter(
        (a) => a.status === 'waiting' || a.status === 'confirmed' || a.status === 'pending'
      ).length,
      completed: todayQueue.filter((a) => a.status === 'completed').length,
      noShow: todayQueue.filter((a) => a.status === 'no-show').length,
    };
  }, [todayQueue]);

  const handleDelayClick = (deltaMinutes: number) => {
    if (!activeAnchor) return;
    const result = onApplyDelay(activeAnchor.id, deltaMinutes);
    if (result.shiftedCount > 0) {
      setLastDelayBanner(
        `Shifted ${result.shiftedCount} waiting patient${result.shiftedCount === 1 ? '' : 's'} forward by +${result.deltaMinutes} min and fired WhatsApp delay alerts.`
      );
    } else {
      setLastDelayBanner(
        `Added +${result.deltaMinutes} min buffer to ${activeAnchor.patientName} (no downstream patients waiting).`
      );
    }
    window.setTimeout(() => setLastDelayBanner(null), 5000);
  };

  return (
    <div className="space-y-5">
      {/* Top Queue Controls + Quick Stats */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
            Today’s Unified Queue
          </h2>
          <p className="text-xs text-[#94A3B8] tabular-nums sm:text-sm">
            {formatDateReadable(today)} · Online Bookings + Offline Walk-Ins
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWalkInOpen(true)}
          className="cf-btn-primary w-full py-2.5 sm:w-auto"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Walk-In</span>
        </button>
      </div>

      {/* Queue Status Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
            In Chair
          </p>
          <p className="mt-0.5 text-xl font-bold text-[#F8FAFC] tabular-nums">{stats.inChair}</p>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
            Waiting
          </p>
          <p className="mt-0.5 text-xl font-bold text-[#F8FAFC] tabular-nums">{stats.waiting}</p>
        </div>
        <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Completed
          </p>
          <p className="mt-0.5 text-xl font-bold text-[#F8FAFC] tabular-nums">{stats.completed}</p>
        </div>
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
            No-Show
          </p>
          <p className="mt-0.5 text-xl font-bold text-[#F8FAFC] tabular-nums">{stats.noShow}</p>
        </div>
      </div>

      {/* Active Appointment & Cascading Delay Engine Control Card */}
      {activeAnchor && (
        <section
          aria-label="Cascading Delay Engine"
          className="relative overflow-hidden rounded-2xl border border-teal-500/35 bg-gradient-to-br from-[#0F2429] via-[#111827] to-[#111827] p-4 shadow-teal-glow sm:p-5"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#14B8A6] via-amber-400 to-emerald-400" />

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={activeAnchor.status} />
                <SourceBadge source={activeAnchor.source} />
                {(activeAnchor.delayMinutes ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                    <Timer className="h-3 w-3" />+{activeAnchor.delayMinutes}m delayed
                  </span>
                )}
              </div>

              <h3 className="mt-2.5 text-lg font-bold text-[#F8FAFC] sm:text-xl">
                {activeAnchor.patientName}
              </h3>
              <p className="mt-0.5 text-xs text-[#CBD5E1] sm:text-sm">
                {activeAnchor.serviceName} ·{' '}
                <span className="tabular-nums text-[#94A3B8]">
                  {formatTime12h(activeAnchor.timeSlot)} ({formatDuration(activeAnchor.durationMinutes)})
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                {downstreamCount > 0
                  ? `Delaying shifts ${downstreamCount} downstream patient${downstreamCount === 1 ? '' : 's'} & sends WhatsApp alerts automatically.`
                  : 'No downstream waiting patients right now.'}
              </p>
            </div>

            {/* One-Click Cascading Delay Buttons */}
            <div className="flex flex-col gap-2 lg:items-end">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Cascading Delay
              </span>
              <div className="flex flex-wrap gap-2">
                {DELAY_BUTTONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleDelayClick(mins)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/35 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 transition-all hover:border-amber-400/60 hover:bg-amber-500/25 active:scale-[0.98] tabular-nums sm:flex-none sm:text-sm"
                  >
                    <Timer className="h-3.5 w-3.5 text-amber-300" />
                    <span>+{mins} min</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {lastDelayBanner && (
            <div
              role="status"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
            >
              <span>{lastDelayBanner}</span>
              <button
                type="button"
                onClick={openPanel}
                className="inline-flex items-center gap-1 font-semibold text-emerald-300 underline-offset-2 hover:underline"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                View Alerts
              </button>
            </div>
          )}
        </section>
      )}

      {/* Unified Queue Card List */}
      <div className="space-y-3">
        {todayQueue.length === 0 ? (
          <div className="cf-panel p-10 text-center">
            <p className="text-sm font-semibold text-[#E2E8F0]">Today’s queue is empty</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Add a walk-in or book online to watch the unified queue update live.
            </p>
          </div>
        ) : (
          todayQueue.map((appt, index) => {
            const isShifted = Boolean(
              appt.originalTimeSlot && appt.originalTimeSlot !== appt.timeSlot
            );
            const isInChair = appt.status === 'in-chair';
            const isDone = appt.status === 'completed' || appt.status === 'no-show';
            const waitLabel = waitMap[appt.id];
            const waUrl = buildAdminReminderUrl(appt, settings);

            return (
              <article
                key={appt.id}
                className={`rounded-2xl border p-4 transition-all sm:p-5 ${
                  isInChair
                    ? 'border-[#14B8A6]/50 bg-[#14B8A6]/[0.07]'
                    : isShifted && !isDone
                      ? 'border-amber-500/35 bg-[#151A25]'
                      : isDone
                        ? 'border-white/[0.06] bg-[#0E1420]/70 opacity-75'
                        : 'border-white/10 bg-[#111827] hover:border-white/20'
                }`}
              >
                <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Token + Patient + Badges */}
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums ${
                        isInChair
                          ? 'bg-[#14B8A6] text-[#042F2E]'
                          : isDone
                            ? 'bg-white/[0.05] text-[#64748B]'
                            : 'border border-white/10 bg-[#0B1120] text-[#CBD5E1]'
                      }`}
                    >
                      #{index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-[#F8FAFC] sm:text-base">
                          {appt.patientName}
                        </h3>
                        <SourceBadge source={appt.source} />
                        <StatusBadge status={appt.status} />
                      </div>

                      <p className="mt-1 text-xs text-[#CBD5E1]">
                        {appt.serviceName}{' '}
                        <span className="text-[#64748B]">·</span>{' '}
                        <span className="font-semibold text-teal-300 tabular-nums">
                          {formatInr(appt.priceInr)}
                        </span>{' '}
                        <span className="text-[#64748B] tabular-nums">
                          ({formatDuration(appt.durationMinutes)})
                        </span>
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock
                            className={`h-3.5 w-3.5 ${
                              isShifted && !isDone ? 'text-amber-400' : 'text-[#14B8A6]'
                            }`}
                          />
                          {isShifted && appt.originalTimeSlot && (
                            <>
                              <span className="text-[#64748B] line-through">
                                {formatTime12h(appt.originalTimeSlot)}
                              </span>
                              <ArrowRight className="h-3 w-3 text-amber-400" />
                            </>
                          )}
                          <span
                            className={
                              isShifted && !isDone
                                ? 'rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200'
                                : 'text-[#F8FAFC]'
                            }
                          >
                            {formatTime12h(appt.timeSlot)}
                          </span>
                        </span>

                        {isShifted && (appt.delayMinutes ?? 0) > 0 && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            +{appt.delayMinutes}m shifted
                          </span>
                        )}

                        <span className="text-[#94A3B8]">{waitLabel}</span>
                        <span className="text-[#64748B]">{appt.patientPhone}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Controls + WhatsApp Link */}
                  <div className="flex flex-wrap items-center gap-1.5 pl-0 sm:pl-12 lg:shrink-0 lg:justify-end lg:pl-0">
                    {appt.status !== 'waiting' && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(appt.id, 'waiting')}
                        className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                      >
                        Waiting
                      </button>
                    )}
                    {appt.status !== 'in-chair' && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(appt.id, 'in-chair')}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-500/35 bg-teal-500/15 px-2.5 py-1.5 text-xs font-semibold text-teal-200 transition-colors hover:bg-teal-500/25"
                      >
                        <Play className="h-3 w-3" />
                        In Chair
                      </button>
                    )}
                    {appt.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(appt.id, 'completed')}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Completed
                      </button>
                    )}
                    {appt.status !== 'no-show' && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(appt.id, 'no-show')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        No-Show
                      </button>
                    )}
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-xs font-semibold text-[#022C22] transition-colors hover:bg-[#34D399]"
                      title={`Message ${appt.patientName} on WhatsApp`}
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">WA</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <AddWalkInModal
        key={walkInOpen ? suggestedWalkInSlot : 'closed'}
        isOpen={walkInOpen}
        services={services}
        suggestedTime={suggestedWalkInSlot}
        onClose={() => setWalkInOpen(false)}
        onAdd={onAddWalkIn}
      />
    </div>
  );
}
