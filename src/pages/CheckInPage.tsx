import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Baby,
  CheckCircle2,
  Clock,
  Phone,
  ShieldCheck,
  Smile,
  Sparkles,
  Stethoscope,
  User,
  Zap,
} from 'lucide-react';
import { ClinicLogoMark } from '../components/ui/Icons';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type { Appointment, ClinicSettings, DentalService, Doctor } from '../types';
import { formatDuration, formatInr } from '../utils/currency';
import { formatTime12h, toLocalDateString } from '../utils/date';
import { suggestNextWalkInSlot } from '../utils/queue';

interface SymptomOption {
  id: string;
  label: string;
  subtitle: string;
  doctorId: string;
  serviceId: string;
  icon: typeof Zap;
  color: string;
}

const SYMPTOM_OPTIONS: SymptomOption[] = [
  {
    id: 'pain',
    label: 'Toothache / Emergency',
    subtitle: 'Urgent relief & root canal triage',
    doctorId: 'doc-sharma',
    serviceId: 'srv-emergency',
    icon: Zap,
    color: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
  {
    id: 'braces',
    label: 'Braces / Aligners',
    subtitle: 'Orthodontics & whitening consult',
    doctorId: 'doc-verma',
    serviceId: 'srv-aligner',
    icon: Smile,
    color: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  },
  {
    id: 'checkup',
    label: 'Checkup / Cleaning',
    subtitle: 'Scaling, polishing & oral exam',
    doctorId: 'doc-rao',
    serviceId: 'srv-cleaning',
    icon: Sparkles,
    color: 'border-teal-500/30 bg-teal-500/10 text-teal-300',
  },
  {
    id: 'kids',
    label: 'Kids Dental Visit',
    subtitle: 'Gentle pediatric consultation',
    doctorId: 'doc-rao',
    serviceId: 'srv-consultation',
    icon: Baby,
    color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
];

export function CheckInPage() {
  const navigate = useNavigate();

  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());
  const [doctors, setDoctors] = useState<Doctor[]>(() => clinicStorage.listDoctors());
  const [services, setServices] = useState<DentalService[]>(() =>
    clinicStorage.listServices({ includeInactive: true })
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    clinicStorage.listAppointments()
  );

  const [stage, setStage] = useState<'details' | 'symptom' | 'done'>('details');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [createdAppt, setCreatedAppt] = useState<Appointment | null>(null);
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    const sync = () => {
      setSettings(clinicStorage.getSettings());
      setDoctors(clinicStorage.listDoctors());
      setServices(clinicStorage.listServices({ includeInactive: true }));
      setAppointments(clinicStorage.listAppointments());
    };
    return subscribeToClinicData(sync);
  }, []);

  useEffect(() => {
    if (stage !== 'done' || !createdAppt) return;
    if (countdown <= 0) {
      navigate(`/track?token=${createdAppt.bookingCode}`);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [stage, createdAppt, countdown, navigate]);

  const today = toLocalDateString();
  const todayAppts = useMemo(
    () => appointments.filter((a) => a.date === today),
    [appointments, today]
  );

  const handleDetailsNext = (e: FormEvent) => {
    e.preventDefault();
    if (patientName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const digits = patientPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }
    setError(null);
    setStage('symptom');
  };

  const handleSelectSymptom = (option: SymptomOption) => {
    const suggestedSlot = suggestNextWalkInSlot(todayAppts, option.doctorId);
    const created = clinicStorage.createAppointment({
      serviceId: option.serviceId,
      doctorId: option.doctorId,
      date: today,
      timeSlot: suggestedSlot,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      note: `QR Desk Check-In (${option.label})`,
      source: 'walk-in',
      status: 'waiting',
      skipConflictCheck: true,
    });
    setCreatedAppt(created);
    setCountdown(3);
    setStage('done');
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#090D16] px-4 py-8 text-[#F8FAFC]">
      <div
        aria-hidden="true"
        className="hero-radial-glow pointer-events-none fixed inset-x-0 top-0 h-[420px]"
      />

      <main className="relative w-full max-w-md">
        {/* White-Labeled Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <ClinicLogoMark className="h-12 w-12" />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-teal-300">
            Zero-Typing Desk Check-In
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
            {settings.clinicName}
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            {settings.city} · Get your live queue token in 10 seconds
          </p>
        </div>

        {/* Stage 1: Name + Phone */}
        {stage === 'details' && (
          <form onSubmit={handleDetailsNext} className="cf-panel space-y-4 p-5 sm:p-6" noValidate>
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              <span>Step 1 of 2</span>
              <span className="text-teal-300">Your Info</span>
            </div>

            <div>
              <label
                htmlFor="checkin-name"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#E2E8F0]"
              >
                <User className="h-4 w-4 text-[#14B8A6]" />
                Your Name
              </label>
              <input
                id="checkin-name"
                type="text"
                autoFocus
                autoComplete="name"
                placeholder="e.g., Arjun Patel"
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (error) setError(null);
                }}
                className="cf-input py-3.5 text-base"
              />
            </div>

            <div>
              <label
                htmlFor="checkin-phone"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#E2E8F0]"
              >
                <Phone className="h-4 w-4 text-[#14B8A6]" />
                WhatsApp / Mobile Number
              </label>
              <input
                id="checkin-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g., 98450 12345"
                value={patientPhone}
                onChange={(e) => {
                  setPatientPhone(e.target.value);
                  if (error) setError(null);
                }}
                className="cf-input py-3.5 text-base tabular-nums"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300"
              >
                {error}
              </p>
            )}

            <button type="submit" className="cf-btn-primary w-full py-3.5 text-base">
              <span>Choose Visit Reason</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
              Your live wait time arrives instantly on WhatsApp
            </p>
          </form>
        )}

        {/* Stage 2: One-Tap Symptom / Department Routing */}
        {stage === 'symptom' && (
          <div className="cf-panel space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              <span>Step 2 of 2</span>
              <button
                type="button"
                onClick={() => setStage('details')}
                className="text-teal-300 hover:underline"
              >
                Edit Name
              </button>
            </div>

            <h2 className="text-lg font-bold text-[#F8FAFC]">
              Hi {patientName.trim().split(/\s+/)[0]}, what brings you in today?
            </h2>

            <div className="grid grid-cols-1 gap-2.5">
              {SYMPTOM_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const doc = doctors.find((d) => d.id === opt.doctorId) ?? doctors[0];
                const srv = services.find((s) => s.id === opt.serviceId) ?? services[0];

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectSymptom(opt)}
                    className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#0B1120] p-4 text-left transition-all hover:border-[#14B8A6] hover:bg-[#1A2333] active:scale-[0.99]"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${opt.color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#F8FAFC]">{opt.label}</p>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">{opt.subtitle}</p>
                      {doc && srv && (
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-teal-300 tabular-nums">
                          <span>
                            {doc.shortName} · {doc.room}
                          </span>
                          <span className="text-white/20">•</span>
                          <span>
                            {formatInr(srv.priceInr)} · {formatDuration(srv.durationMinutes)}
                          </span>
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B]" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Stage 3: Instant Token + Auto-Redirect to /track */}
        {stage === 'done' && createdAppt && (
          <div className="cf-panel overflow-hidden text-center">
            <div className="h-1 w-full bg-gradient-to-r from-[#14B8A6] via-[#10B981] to-cyan-400" />
            <div className="p-6 sm:p-7">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/15">
                <CheckCircle2 className="h-9 w-9 text-emerald-400" />
              </div>

              <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
                You’re Checked In!
              </p>
              <p className="mt-2 font-mono text-4xl font-black tracking-tight text-[#F8FAFC] tabular-nums">
                {createdAppt.bookingCode}
              </p>

              <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-[#0B1120] p-4 text-left text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Stethoscope className="h-3.5 w-3.5 text-[#14B8A6]" />
                    Doctor &amp; Room
                  </span>
                  <span className="font-bold text-[#F8FAFC]">
                    {createdAppt.doctorName} · {createdAppt.room}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                    Estimated Turn
                  </span>
                  <span className="font-bold text-teal-300 tabular-nums">
                    {formatTime12h(createdAppt.timeSlot)}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs text-[#94A3B8] tabular-nums">
                WhatsApp confirmation sent. Opening your live tracker in{' '}
                <strong className="text-[#F8FAFC]">{countdown}s</strong>…
              </p>

              <Link
                to={`/track?token=${createdAppt.bookingCode}`}
                className="cf-btn-primary mt-4 w-full py-3.5"
              >
                <span>Open Live Tracker Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="text-xs text-[#64748B] hover:text-[#CBD5E1]">
            ← Back to Advance Appointment Booking
          </Link>
        </div>
      </main>
    </div>
  );
}
