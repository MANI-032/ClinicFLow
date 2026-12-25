import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  Clock,
  ListChecks,
  Play,
  Stethoscope,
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
  Doctor,
  WaitlistEntry,
  WaitlistOffer,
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
  doctors: Doctor[];
  appointments: Appointment[];
  services: DentalService[];
  waitlist: WaitlistEntry[];
  offers: WaitlistOffer[];
  settings: ClinicSettings;
  onStatusChange: (id: string, status: AppointmentStatus) => void;
  onApplyDelay: (anchorId: string, deltaMinutes: number) => {
    shiftedCount: number;
    deltaMinutes: number;
    doctorName: string;
  };
  onAcceptOffer: (offerId: string) => void;
  onAddWalkIn: (payload: {
    patientName: string;
    patientPhone: string;
    serviceId: string;
    doctorId: string;
    timeSlot: string;
    note: string;
  }) => void;
}

const DELAY_BUTTONS = [10, 15, 30] as const;

export function LiveQueueBoard({
  doctors,
  appointments,
  services,
  waitlist,
  offers,
  settings,
  onStatusChange,
  onApplyDelay,
  onAcceptOffer,
  onAddWalkIn,
}: LiveQueueBoardProps) {
  const { openPanel } = useWhatsAppAlerts();
  const [selectedDoctorTab, setSelectedDoctorTab] = useState<string>('all');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [showWaitlist, setShowWaitlist] = useState(true);
  const [lastDelayBanner, setLastDelayBanner] = useState<string | null>(null);

  const today = toLocalDateString();

  const todayQueueAll = useMemo(() => {
    const todays = appointments.filter((a) => a.date === today && a.status !== 'cancelled');
    return sortQueueAppointments(todays);
  }, [appointments, today]);

  const waitMap = useMemo(() => computeWaitTimes(todayQueueAll), [todayQueueAll]);

  const visibleQueue = useMemo(() => {
    if (selectedDoctorTab === 'all') return todayQueueAll;
    return todayQueueAll.filter((a) => a.doctorId === selectedDoctorTab);
  }, [todayQueueAll, selectedDoctorTab]);

  // Active appointment for the Cascading Delay Engine (scoped to selected doctor when filtered)
  const activeAnchor = useMemo(() => {
    if (selectedDoctorTab !== 'all') {
      const docQueue = todayQueueAll.filter((a) => a.doctorId === selectedDoctorTab);
      return (
        docQueue.find((a) => a.status === 'in-chair') ??
        docQueue.find((a) => isActiveQueueStatus(a.status)) ??
        null
      );
    }
    return (
      todayQueueAll.find((a) => a.status === 'in-chair') ??
      todayQueueAll.find((a) => isActiveQueueStatus(a.status)) ??
      null
    );
  }, [todayQueueAll, selectedDoctorTab]);

  const downstreamCount = useMemo(() => {
    if (!activeAnchor) return 0;
    return getDownstreamQueueAppointments(todayQueueAll, activeAnchor).length;
  }, [todayQueueAll, activeAnchor]);

  const pendingOffers = useMemo(
    () => offers.filter((o) => o.status === 'pending'),
    [offers]
  );

  const suggestedWalkInSlot = useMemo(
    () =>
      suggestNextWalkInSlot(
        todayQueueAll,
        selectedDoctorTab !== 'all' ? selectedDoctorTab : doctors[0]?.id
      ),
    [todayQueueAll, selectedDoctorTab, doctors]
  );

  const waitingPoolCount = waitlist.filter((w) => w.status === 'waiting').length;

  const handleDelayClick = (deltaMinutes: number) => {
    if (!activeAnchor) return;
    const result = onApplyDelay(activeAnchor.id, deltaMinutes);
    if (result.shiftedCount > 0) {
      setLastDelayBanner(
        `Shifted ${result.shiftedCount} patient${result.shiftedCount === 1 ? '' : 's'} in ${result.doctorName}'s queue by +${result.deltaMinutes} min (other rooms unaffected) & fired WhatsApp alerts.`
      );
    } else {
      setLastDelayBanner(
        `Added +${result.deltaMinutes} min buffer to ${activeAnchor.patientName} in ${result.doctorName}'s room.`
      );
    }
    window.setTimeout(() => setLastDelayBanner(null), 5500);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
            Multi-Doctor Unified Queue
          </h2>
          <p className="text-xs text-[#94A3B8] tabular-nums sm:text-sm">
            {formatDateReadable(today)} · 3 Independent Specialist Rooms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowWaitlist((v) => !v)}
            className={`cf-btn-ghost py-2.5 text-xs ${
              showWaitlist ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300' : ''
            }`}
          >
            <ListChecks className="h-4 w-4" />
            <span>Waitlist ({waitingPoolCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="cf-btn-primary py-2.5 text-xs sm:text-sm"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Walk-In</span>
          </button>
        </div>
      </div>

      {/* Doctor Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter queue by doctor"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        <button
          role="tab"
          type="button"
          aria-selected={selectedDoctorTab === 'all'}
          onClick={() => setSelectedDoctorTab('all')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
            selectedDoctorTab === 'all'
              ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200 shadow-teal-glow'
              : 'border-white/10 bg-[#111827] text-[#94A3B8] hover:border-white/20 hover:text-[#F8FAFC]'
          }`}
        >
          <span>All Doctors</span>
          <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] tabular-nums">
            {todayQueueAll.filter((a) => isActiveQueueStatus(a.status)).length}
          </span>
        </button>

        {doctors.map((doc) => {
          const activeCount = todayQueueAll.filter(
            (a) => a.doctorId === doc.id && isActiveQueueStatus(a.status)
          ).length;
          const isSelected = selectedDoctorTab === doc.id;
          return (
            <button
              key={doc.id}
              role="tab"
              type="button"
              aria-selected={isSelected}
              onClick={() => setSelectedDoctorTab(doc.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                isSelected
                  ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200 shadow-teal-glow'
                  : 'border-white/10 bg-[#111827] text-[#94A3B8] hover:border-white/20 hover:text-[#F8FAFC]'
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              <span>{doc.shortName}</span>
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-[#CBD5E1]">
                {doc.room.replace('Room ', 'R')}
              </span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] tabular-nums">
                {activeCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Pending Waitlist Backfill Offer Banners */}
      {pendingOffers.map((offer) => (
        <div
          key={offer.id}
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-emerald-400/45 bg-gradient-to-r from-emerald-500/20 via-[#0E2421] to-[#111827] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#022C22]">
                <WhatsAppIcon className="h-3 w-3" />
                Backfill Offer Sent
              </span>
              <span className="text-xs font-semibold text-emerald-200 tabular-nums">
                {formatTime12h(offer.freedTimeSlot)} · {offer.room}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#F8FAFC]">
              Offered freed slot to{' '}
              <span className="text-emerald-300">{offer.patientName}</span> ({offer.doctorName})
            </p>
            <p className="text-xs text-[#CBD5E1]">
              “A {formatTime12h(offer.freedTimeSlot)} slot with {offer.doctorName} just opened up!
              Reply YES to claim it.”
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAcceptOffer(offer.id)}
            className="cf-btn-whatsapp shrink-0 py-2.5 text-xs sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Simulate Patient Accepts (+{formatInr(offer.priceInr)})</span>
          </button>
        </div>
      ))}

      {/* Active Chair & Independent Cascading Delay Engine */}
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
                <span className="rounded-md border border-teal-500/30 bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-200">
                  {activeAnchor.room} · {activeAnchor.doctorName}
                </span>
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
                {selectedDoctorTab === 'all'
                  ? `Delaying shifts only ${activeAnchor.doctorName}'s ${downstreamCount} downstream patient${downstreamCount === 1 ? '' : 's'} — other rooms stay on time.`
                  : `Shifts ${downstreamCount} downstream patient${downstreamCount === 1 ? '' : 's'} in ${activeAnchor.room} only.`}
              </p>
            </div>

            <div className="flex flex-col gap-2 lg:items-end">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Delay {activeAnchor.room} Only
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
                className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:underline"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                View Alerts
              </button>
            </div>
          )}
        </section>
      )}

      {/* Main Split: Queue Cards + Priority Waitlist */}
      <div className={`grid grid-cols-1 gap-5 ${showWaitlist ? 'xl:grid-cols-12' : ''}`}>
        <div className={`space-y-3 ${showWaitlist ? 'xl:col-span-8' : ''}`}>
          {visibleQueue.length === 0 ? (
            <div className="cf-panel p-10 text-center">
              <p className="text-sm font-semibold text-[#E2E8F0]">No appointments in this queue</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Add a walk-in or switch doctor filter tabs above.
              </p>
            </div>
          ) : (
            visibleQueue.map((appt) => {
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
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex h-10 w-16 shrink-0 flex-col items-center justify-center rounded-xl text-[10px] font-bold leading-tight tabular-nums ${
                          isInChair
                            ? 'bg-[#14B8A6] text-[#042F2E]'
                            : isDone
                              ? 'bg-white/[0.05] text-[#64748B]'
                              : 'border border-white/10 bg-[#0B1120] text-[#CBD5E1]'
                        }`}
                      >
                        <span className="text-[11px]">{appt.room.replace('Room ', 'RM ')}</span>
                        <span className="font-mono opacity-80">{appt.bookingCode.replace('CF-', '#')}</span>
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
                          <span className="font-medium text-teal-300">{appt.doctorName}</span>
                          <span className="mx-1.5 text-[#64748B]">·</span>
                          {appt.serviceName}
                          <span className="mx-1.5 text-[#64748B]">·</span>
                          <span className="font-semibold text-[#F8FAFC] tabular-nums">
                            {formatInr(appt.priceInr)}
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
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0 lg:justify-end">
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
                      </a>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Priority Waitlist Side Panel */}
        {showWaitlist && (
          <aside className="cf-panel h-fit p-4 sm:p-5 xl:col-span-4">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#F8FAFC]">Priority Waitlist</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  Auto-offered when a patient marks No-Show or Cancels
                </p>
              </div>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300 tabular-nums">
                {waitingPoolCount}
              </span>
            </div>

            <div className="space-y-2.5">
              {waitlist.map((entry) => {
                const prefDoc = doctors.find((d) => d.id === entry.preferredDoctorId);
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-3 ${
                      entry.status === 'claimed'
                        ? 'border-emerald-500/30 bg-emerald-500/[0.08] opacity-75'
                        : entry.status === 'offered'
                          ? 'border-amber-500/40 bg-amber-500/[0.09]'
                          : 'border-white/[0.08] bg-[#0B1120]/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#F8FAFC]">{entry.patientName}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          entry.status === 'claimed'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : entry.status === 'offered'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-white/10 text-[#CBD5E1]'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      {entry.serviceName} ·{' '}
                      <span className="font-semibold text-teal-300 tabular-nums">
                        {formatInr(entry.priceInr)}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Prefers: {prefDoc ? `${prefDoc.shortName} (${prefDoc.room})` : 'Any open room'}
                    </p>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <AddWalkInModal
        key={walkInOpen ? `${selectedDoctorTab}-${suggestedWalkInSlot}` : 'closed'}
        isOpen={walkInOpen}
        services={services}
        doctors={doctors}
        defaultDoctorId={selectedDoctorTab}
        suggestedTime={suggestedWalkInSlot}
        onClose={() => setWalkInOpen(false)}
        onAdd={onAddWalkIn}
      />
    </div>
  );
}
