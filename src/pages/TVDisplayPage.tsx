import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Maximize2, Timer, Users } from 'lucide-react';
import { ClinicLogoMark } from '../components/ui/Icons';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type { Appointment, ClinicSettings, Doctor } from '../types';
import { formatTime12h, toLocalDateString } from '../utils/date';
import { computeWaitTimes, sortQueueAppointments } from '../utils/queue';

const ROOM_ACCENTS: Record<Doctor['accentColor'], { border: string; badge: string; glow: string }> = {
  teal: {
    border: 'border-teal-400/50',
    badge: 'bg-[#14B8A6] text-[#042F2E]',
    glow: 'from-teal-500/20 via-[#0F172A] to-[#0B1120]',
  },
  indigo: {
    border: 'border-indigo-400/50',
    badge: 'bg-indigo-400 text-[#0F172A]',
    glow: 'from-indigo-500/20 via-[#0F172A] to-[#0B1120]',
  },
  emerald: {
    border: 'border-emerald-400/50',
    badge: 'bg-[#10B981] text-[#022C22]',
    glow: 'from-emerald-500/20 via-[#0F172A] to-[#0B1120]',
  },
};

export function TVDisplayPage() {
  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());
  const [doctors, setDoctors] = useState<Doctor[]>(() => clinicStorage.listDoctors());
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    clinicStorage.listAppointments()
  );
  const [clock, setClock] = useState<Date>(() => new Date());

  useEffect(() => {
    const sync = () => {
      setSettings(clinicStorage.getSettings());
      setDoctors(clinicStorage.listDoctors());
      setAppointments(clinicStorage.listAppointments());
    };
    return subscribeToClinicData(sync);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const today = toLocalDateString();

  const todayQueue = useMemo(() => {
    return sortQueueAppointments(
      appointments.filter((a) => a.date === today && a.status !== 'cancelled')
    );
  }, [appointments, today]);

  const waitMap = useMemo(() => computeWaitTimes(todayQueue), [todayQueue]);

  const upNextList = useMemo(() => {
    return todayQueue
      .filter(
        (a) => a.status === 'waiting' || a.status === 'confirmed' || a.status === 'pending'
      )
      .slice(0, 8);
  }, [todayQueue]);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#06090F] text-[#F8FAFC]">
      {/* Minimal High-Contrast TV Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#090D16] px-4 py-3.5 sm:px-8 sm:py-4">
        <div className="flex items-center gap-3">
          <ClinicLogoMark className="h-9 w-9 sm:h-11 sm:w-11" />
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-[#F8FAFC] sm:text-2xl">
              {settings.clinicName}
            </h1>
            <p className="flex items-center gap-2 text-xs text-teal-300 sm:text-sm">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Live Waiting Room Display · Auto-Syncing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="text-right">
            <p className="text-lg font-extrabold tracking-tight text-[#F8FAFC] tabular-nums sm:text-3xl">
              {clock.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              })}
            </p>
            <p className="hidden text-xs text-[#94A3B8] sm:block">
              {clock.toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={handleFullscreen}
            title="Toggle fullscreen"
            aria-label="Toggle fullscreen"
            className="hidden h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#CBD5E1] hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
        {/* NOW SERVING — 3 Large Room Cards */}
        <section aria-labelledby="now-serving-heading">
          <div className="mb-4 flex items-center justify-between">
            <h2
              id="now-serving-heading"
              className="text-sm font-extrabold uppercase tracking-[0.2em] text-teal-300 sm:text-base"
            >
              Now Serving
            </h2>
            <span className="text-xs text-[#94A3B8]">
              Please proceed when your token appears
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {doctors.map((doc) => {
              const serving = todayQueue.find(
                (a) => a.doctorId === doc.id && a.status === 'in-chair'
              );
              const delayMins = serving?.delayMinutes ?? 0;
              const accent = ROOM_ACCENTS[doc.accentColor];

              return (
                <article
                  key={doc.id}
                  className={`relative overflow-hidden rounded-3xl border-2 bg-gradient-to-br p-6 shadow-2xl sm:p-7 ${accent.border} ${accent.glow}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-extrabold uppercase tracking-wider sm:text-base ${accent.badge}`}
                    >
                      {doc.room}
                    </span>

                    {delayMins > 0 ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200 tabular-nums">
                        <Timer className="h-3.5 w-3.5 shrink-0" />+{delayMins} min delay
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                        On Time
                      </span>
                    )}
                  </div>

                  <div className="mt-6 min-h-[120px]">
                    {serving ? (
                      <>
                        <p className="font-mono text-4xl font-black tracking-tight text-[#F8FAFC] tabular-nums sm:text-5xl">
                          {serving.bookingCode}
                        </p>
                        <p className="mt-2 truncate text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
                          {serving.patientName}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#CBD5E1] tabular-nums">
                          <Clock className="h-4 w-4 text-teal-300" />
                          Slot: {formatTime12h(serving.timeSlot)}
                        </p>
                      </>
                    ) : (
                      <div className="flex h-full flex-col justify-center py-4">
                        <p className="text-2xl font-bold text-[#94A3B8]">Room Open</p>
                        <p className="mt-1 text-sm text-[#64748B]">Calling next patient shortly…</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 border-t border-white/10 pt-4">
                    <p className="text-base font-bold text-[#F8FAFC]">{doc.name}</p>
                    <p className="text-xs text-[#94A3B8] sm:text-sm">{doc.department}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* UP NEXT Queue List */}
        <section aria-labelledby="up-next-heading" className="flex-1">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="up-next-heading"
              className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.2em] text-[#CBD5E1] sm:text-base"
            >
              <Users className="h-4 w-4 text-[#14B8A6]" />
              Up Next
            </h2>
            <span className="text-xs text-[#94A3B8] tabular-nums">
              {upNextList.length} waiting
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1120]">
            {upNextList.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#94A3B8]">
                No patients currently waiting. Walk-ins welcome!
              </p>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {upNextList.map((appt) => {
                  const isShifted = Boolean(
                    appt.originalTimeSlot && appt.originalTimeSlot !== appt.timeSlot
                  );
                  return (
                    <div
                      key={appt.id}
                      className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                        <span className="min-w-[84px] rounded-xl bg-white/[0.07] px-3 py-1.5 text-center font-mono text-base font-black text-teal-300 tabular-nums sm:text-lg">
                          {appt.bookingCode}
                        </span>
                        <div>
                          <p className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
                            {appt.patientName}
                          </p>
                          <p className="text-xs text-[#94A3B8] sm:text-sm">
                            {appt.room} · {appt.doctorName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:text-right">
                        {isShifted && appt.originalTimeSlot && (
                          <span className="text-xs text-[#64748B] line-through tabular-nums sm:text-sm">
                            {formatTime12h(appt.originalTimeSlot)}
                          </span>
                        )}
                        <span
                          className={`rounded-xl px-3 py-1.5 text-sm font-bold tabular-nums sm:text-base ${
                            isShifted
                              ? 'border border-amber-500/40 bg-amber-500/15 text-amber-200'
                              : 'bg-white/[0.05] text-[#F8FAFC]'
                          }`}
                        >
                          {formatTime12h(appt.timeSlot)}
                        </span>
                        <span className="min-w-[96px] text-right text-xs font-semibold text-teal-300 tabular-nums sm:text-sm">
                          {waitMap[appt.id]}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
