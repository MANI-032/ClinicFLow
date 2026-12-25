import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  Stethoscope,
  Timer,
  XCircle,
} from 'lucide-react';
import { Header } from '../components/ui/Header';
import { SourceBadge, StatusBadge } from '../components/ui/StatusBadge';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type { Appointment, ClinicSettings } from '../types';
import { formatDateReadable, formatTime12h, toLocalDateString } from '../utils/date';
import { computePatientAheadInfo, isActiveQueueStatus } from '../utils/queue';

const STEPS = ['Checked In', 'Waiting', 'In Chair', 'Completed'] as const;

export function TrackPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';

  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    clinicStorage.listAppointments()
  );
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setSettings(clinicStorage.getSettings());
      setAppointments(clinicStorage.listAppointments());
    };
    return subscribeToClinicData(sync);
  }, []);

  useEffect(() => {
    const paramToken = searchParams.get('token');
    if (paramToken) setTokenInput(paramToken);
  }, [searchParams]);

  const activeToken = (searchParams.get('token') ?? '').trim().toUpperCase();

  const today = toLocalDateString();
  const sampleTokens = useMemo(
    () =>
      appointments
        .filter((a) => a.date === today && isActiveQueueStatus(a.status))
        .slice(0, 4),
    [appointments, today]
  );

  const trackedAppointment = useMemo(() => {
    if (!activeToken) return undefined;
    return appointments.find((a) => a.bookingCode.toUpperCase() === activeToken);
  }, [appointments, activeToken]);

  const aheadInfo = useMemo(() => {
    if (!trackedAppointment) return null;
    return computePatientAheadInfo(appointments, trackedAppointment);
  }, [appointments, trackedAppointment]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim().toUpperCase();
    if (!cleaned) return;
    setFeedback(null);
    setSearchParams({ token: cleaned });
  };

  const handleRunningLate = () => {
    if (!trackedAppointment) return;
    clinicStorage.markPatientRunningLate(trackedAppointment.id, 10);
    setFeedback('Clinic notified — your estimated check-in was pushed back +10 minutes.');
  };

  const handleCancel = () => {
    if (!trackedAppointment) return;
    clinicStorage.updateAppointmentStatus(trackedAppointment.id, 'cancelled');
    setFeedback('Your slot was cancelled and offered to the Priority Waitlist.');
  };

  const currentStage = (() => {
    if (!trackedAppointment) return 0;
    if (trackedAppointment.status === 'completed') return 3;
    if (trackedAppointment.status === 'in-chair') return 2;
    if (trackedAppointment.status === 'waiting' || trackedAppointment.status === 'confirmed' || trackedAppointment.status === 'pending')
      return 1;
    return 0;
  })();

  const isShifted = Boolean(
    trackedAppointment?.originalTimeSlot &&
      trackedAppointment.originalTimeSlot !== trackedAppointment.timeSlot
  );

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      <Header clinicName={settings.clinicName} city={settings.city} />

      <div className="relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="hero-radial-glow pointer-events-none absolute inset-x-0 top-0 h-[380px]"
        />

        <main className="relative mx-auto max-w-2xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
              Live Queue Tracker
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Track your live token
            </h1>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Enter your booking code (e.g., <span className="font-mono text-teal-300">CF-4822</span>)
              to see your live room wait and updates.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="cf-panel flex flex-col gap-2.5 p-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter Token ID (e.g. CF-4822)"
                aria-label="Booking token code"
                className="cf-input py-3 pl-10 font-mono uppercase tracking-wider"
              />
            </div>
            <button type="submit" className="cf-btn-primary py-3 sm:px-6">
              Track Status
            </button>
          </form>

          {/* Quick Demo Token Chips */}
          {sampleTokens.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-[#64748B]">Try live demo token:</span>
              {sampleTokens.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setTokenInput(a.bookingCode);
                    setSearchParams({ token: a.bookingCode });
                  }}
                  className={`rounded-full border px-2.5 py-1 font-mono font-semibold transition-colors tabular-nums ${
                    activeToken === a.bookingCode
                      ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200'
                      : 'border-white/10 bg-[#111827] text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  {a.bookingCode}
                </button>
              ))}
            </div>
          )}

          {/* Feedback Message */}
          {feedback && (
            <div
              role="status"
              className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-3 text-xs font-medium text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Tracked Appointment Result */}
          {activeToken && !trackedAppointment && (
            <div className="cf-panel mt-6 p-8 text-center">
              <p className="text-base font-bold text-[#F8FAFC]">
                Token <span className="font-mono text-rose-300">{activeToken}</span> not found
              </p>
              <p className="mt-1.5 text-xs text-[#94A3B8]">
                Please double-check your booking reference or pick one of the live demo tokens above.
              </p>
              <Link to="/" className="cf-btn-primary mt-5">
                <CalendarPlus className="h-4 w-4" />
                Book a New Slot
              </Link>
            </div>
          )}

          {trackedAppointment && aheadInfo && (
            <article className="cf-panel mt-6 overflow-hidden">
              <div
                className={`h-1 w-full bg-gradient-to-r ${
                  trackedAppointment.status === 'cancelled' ||
                  trackedAppointment.status === 'no-show'
                    ? 'from-rose-500 to-rose-400'
                    : isShifted
                      ? 'from-amber-400 via-[#14B8A6] to-emerald-400'
                      : 'from-[#14B8A6] via-cyan-400 to-emerald-400'
                }`}
              />

              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-white/[0.08] px-2.5 py-1 font-mono text-sm font-black text-teal-300 tabular-nums">
                      {trackedAppointment.bookingCode}
                    </span>
                    <StatusBadge status={trackedAppointment.status} />
                    <SourceBadge source={trackedAppointment.source} />
                  </div>
                  <span className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-bold text-teal-200">
                    {trackedAppointment.room}
                  </span>
                </div>

                <h2 className="mt-4 text-2xl font-bold text-[#F8FAFC]">
                  {trackedAppointment.patientName}
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[#CBD5E1]">
                  <Stethoscope className="h-4 w-4 text-[#14B8A6]" />
                  {trackedAppointment.doctorName} · {trackedAppointment.serviceName}
                </p>

                {/* Active Delay Banner */}
                {isShifted && isActiveQueueStatus(trackedAppointment.status) && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/15 p-3.5 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <p className="font-bold text-amber-200">
                        Live Schedule Update (+{trackedAppointment.delayMinutes} min)
                      </p>
                      <p className="mt-0.5 text-amber-100/90 tabular-nums">
                        Your slot moved from{' '}
                        <span className="line-through">
                          {formatTime12h(trackedAppointment.originalTimeSlot!)}
                        </span>{' '}
                        to <strong>{formatTime12h(trackedAppointment.timeSlot)}</strong>. Thanks for
                        your patience!
                      </p>
                    </div>
                  </div>
                )}

                {/* Big Queue Position Highlight */}
                {isActiveQueueStatus(trackedAppointment.status) && (
                  <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#0B1120] p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                        Position in Line
                      </p>
                      <p className="mt-1 text-xl font-extrabold text-[#F8FAFC] tabular-nums">
                        {trackedAppointment.status === 'in-chair'
                          ? 'In Chair!'
                          : aheadInfo.patientsAhead === 0
                            ? 'Next up'
                            : `${aheadInfo.patientsAhead} ahead`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                        Est. Wait
                      </p>
                      <p className="mt-1 text-xl font-extrabold text-teal-300 tabular-nums">
                        {trackedAppointment.status === 'in-chair'
                          ? 'Now'
                          : aheadInfo.estWaitMinutes === 0
                            ? 'Ready soon'
                            : `~${aheadInfo.estWaitMinutes} min`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                        Est. Time
                      </p>
                      <p className="mt-1 text-xl font-extrabold text-[#F8FAFC] tabular-nums">
                        {formatTime12h(trackedAppointment.timeSlot)}
                      </p>
                    </div>
                  </div>
                )}

                {/* 4-Step Progress Bar */}
                {trackedAppointment.status !== 'cancelled' &&
                  trackedAppointment.status !== 'no-show' && (
                    <div className="mt-6">
                      <div className="grid grid-cols-4 gap-2">
                        {STEPS.map((label, idx) => {
                          const done = idx <= currentStage;
                          return (
                            <div key={label} className="text-center">
                              <div
                                className={`mx-auto h-1.5 w-full rounded-full ${
                                  done ? 'bg-[#14B8A6]' : 'bg-white/10'
                                }`}
                              />
                              <p
                                className={`mt-1.5 text-[10px] font-semibold sm:text-xs ${
                                  done ? 'text-teal-300' : 'text-[#64748B]'
                                }`}
                              >
                                {label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Details */}
                <div className="mt-6 flex flex-wrap gap-4 border-t border-white/10 pt-4 text-xs text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                    {formatDateReadable(trackedAppointment.date)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#14B8A6]" />
                    {settings.address}, {settings.city}
                  </span>
                </div>

                {/* Patient Self-Service Actions */}
                {isActiveQueueStatus(trackedAppointment.status) &&
                  trackedAppointment.status !== 'in-chair' && (
                    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={handleRunningLate}
                        className="cf-btn-ghost flex-1 border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                      >
                        <Timer className="h-4 w-4" />
                        <span>I’m Running Late (+10m)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="cf-btn-ghost flex-1 border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Cancel Slot</span>
                      </button>
                    </div>
                  )}
              </div>
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
