import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Scissors,
  Building2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Header } from '../components/ui/Header';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type { ClinicSettings } from '../types';
import { formatInr } from '../utils/currency';

type PresetId = 'dental' | 'salon' | 'general';

interface RoiPreset {
  id: PresetId;
  label: string;
  subtitle: string;
  icon: typeof Stethoscope;
  daily: number;
  avgFee: number;
  days: number;
  rate: number;
}

const PRESETS: RoiPreset[] = [
  {
    id: 'dental',
    label: 'Dental Clinic',
    subtitle: '20/day · ₹1,200 avg · 15% loss',
    icon: Stethoscope,
    daily: 20,
    avgFee: 1200,
    days: 26,
    rate: 15,
  },
  {
    id: 'salon',
    label: 'Salon / Spa',
    subtitle: '25/day · ₹600 avg · 18% loss',
    icon: Scissors,
    daily: 25,
    avgFee: 600,
    days: 26,
    rate: 18,
  },
  {
    id: 'general',
    label: 'General Clinic',
    subtitle: '40/day · ₹500 avg · 20% loss',
    icon: Building2,
    daily: 40,
    avgFee: 500,
    days: 26,
    rate: 20,
  },
];

const RECOVERY_FACTOR = 0.6; // Conservative 60% reduction via reminders & live delay alerts
const MINUTES_SAVED_PER_PATIENT = 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sliderTrackBg(value: number, min: number, max: number, color: string): string {
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  return `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, #1E293B ${pct}%, #1E293B 100%)`;
}

interface SliderControlProps {
  id: string;
  label: string;
  helper: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  accentHex?: string;
  onChange: (next: number) => void;
}

function SliderControl({
  id,
  label,
  helper,
  value,
  min,
  max,
  step = 1,
  prefix,
  suffix,
  accentHex = '#14B8A6',
  onChange,
}: SliderControlProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const displayedInput = draft !== null ? draft : String(value);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0B1120]/80 p-4 transition-colors hover:border-white/15">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <label htmlFor={id} className="block text-sm font-semibold text-[#F8FAFC]">
            {label}
          </label>
          <p className="mt-0.5 text-xs text-[#64748B]">{helper}</p>
        </div>

        <div className="flex shrink-0 items-center rounded-xl border border-white/10 bg-[#111827] px-2.5 py-1.5 focus-within:border-[#14B8A6] focus-within:ring-2 focus-within:ring-[#14B8A6]/25">
          {prefix && (
            <span className="mr-1 text-xs font-semibold text-[#94A3B8]">{prefix}</span>
          )}
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            aria-label={`${label} number input`}
            value={displayedInput}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              const parsed = Number(raw);
              if (raw !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                onChange(parsed);
              }
            }}
            onBlur={() => {
              const parsed = Number(draft);
              if (draft !== null && draft !== '' && Number.isFinite(parsed)) {
                const clamped = clamp(parsed, min, max);
                onChange(step > 1 ? Math.round(clamped / step) * step : clamped);
              }
              setDraft(null);
            }}
            className="w-16 bg-transparent text-right text-sm font-bold text-[#F8FAFC] tabular-nums focus:outline-none sm:w-20"
          />
          {suffix && (
            <span className="ml-1 text-xs font-semibold text-[#94A3B8]">{suffix}</span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            setDraft(null);
            onChange(Number(e.target.value));
          }}
          style={{ background: sliderTrackBg(value, min, max, accentHex) }}
          className="cf-slider w-full cursor-pointer"
        />
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-[#64748B] tabular-nums">
          <span>
            {prefix}
            {min.toLocaleString('en-IN')}
            {suffix}
          </span>
          <span>
            {prefix}
            {max.toLocaleString('en-IN')}
            {suffix}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ROICalculator() {
  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());

  useEffect(() => {
    return subscribeToClinicData(() => setSettings(clinicStorage.getSettings()));
  }, []);

  const [activePreset, setActivePreset] = useState<PresetId | null>('dental');
  const [daily, setDaily] = useState<number>(PRESETS[0].daily);
  const [avgFee, setAvgFee] = useState<number>(PRESETS[0].avgFee);
  const [days, setDays] = useState<number>(PRESETS[0].days);
  const [rate, setRate] = useState<number>(PRESETS[0].rate);

  const applyPreset = (preset: RoiPreset) => {
    setActivePreset(preset.id);
    setDaily(preset.daily);
    setAvgFee(preset.avgFee);
    setDays(preset.days);
    setRate(preset.rate);
  };

  const metrics = useMemo(() => {
    const monthlyAppointments = daily * days;
    const missedSlots = Math.round(monthlyAppointments * (rate / 100));
    const monthlyLost = Math.round(monthlyAppointments * avgFee * (rate / 100));
    const annualLost = monthlyLost * 12;
    const monthlyRecovery = Math.round(monthlyLost * RECOVERY_FACTOR);
    const annualRecovery = monthlyRecovery * 12;
    const hoursSaved = (monthlyAppointments * MINUTES_SAVED_PER_PATIENT) / 60;
    const residualLost = monthlyLost - monthlyRecovery;

    return {
      monthlyAppointments,
      missedSlots,
      monthlyLost,
      annualLost,
      monthlyRecovery,
      annualRecovery,
      hoursSaved,
      residualLost,
    };
  }, [daily, avgFee, days, rate]);

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      <Header clinicName={settings.clinicName} city={settings.city} />

      <div className="relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="hero-radial-glow pointer-events-none absolute inset-x-0 top-0 h-[440px]"
        />

        <main className="relative mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
          {/* Hero Title */}
          <section className="mb-7 max-w-3xl sm:mb-9">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              No-Show &amp; Queue-Loss ROI Calculator
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]">
              How much revenue are{' '}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                missed slots &amp; walk-outs
              </span>{' '}
              costing you?
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Pick a business preset or adjust the sliders to estimate monthly revenue leakage and
              what ClinicFlow can recover through automated WhatsApp reminders and live delay
              alerts.
            </p>
          </section>

          {/* One-Tap Quick-Demo Presets */}
          <section aria-label="Quick demo presets" className="mb-6">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Quick-Demo Presets
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isActive = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    aria-pressed={isActive}
                    className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                      isActive
                        ? 'border-[#14B8A6] bg-[#14B8A6]/12 shadow-teal-glow'
                        : 'border-white/10 bg-[#111827] hover:border-white/20 hover:bg-[#1A2333]'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        isActive
                          ? 'border-[#14B8A6]/40 bg-[#14B8A6] text-[#042F2E]'
                          : 'border-white/10 bg-[#0B1120] text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F8FAFC]">{preset.label}</p>
                      <p className="mt-0.5 truncate text-xs text-[#94A3B8] tabular-nums">
                        {preset.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Calculator Grid: Inputs Left | Live Output Dashboard Right */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Interactive Sliders Panel */}
            <section className="cf-panel space-y-4 p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC] sm:text-lg">
                    Your Clinic / Salon Numbers
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Slide or type exact figures for a live pitch estimate.
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] tabular-nums">
                  {metrics.monthlyAppointments.toLocaleString('en-IN')}/mo
                </span>
              </div>

              <SliderControl
                id="roi-daily"
                label="Daily Appointments"
                helper="Average online bookings + walk-ins per working day"
                value={daily}
                min={5}
                max={80}
                step={1}
                onChange={(val) => {
                  setActivePreset(null);
                  setDaily(val);
                }}
              />

              <SliderControl
                id="roi-fee"
                label="Average Appointment Value"
                helper="Typical bill per patient or client visit"
                value={avgFee}
                min={200}
                max={5000}
                step={50}
                prefix="₹"
                onChange={(val) => {
                  setActivePreset(null);
                  setAvgFee(val);
                }}
              />

              <SliderControl
                id="roi-days"
                label="Working Days / Month"
                helper="Days your clinic or salon operates each month"
                value={days}
                min={15}
                max={31}
                step={1}
                suffix="days"
                onChange={(val) => {
                  setActivePreset(null);
                  setDays(val);
                }}
              />

              <SliderControl
                id="roi-rate"
                label="Missed Slots & Walk-Out Rate"
                helper="No-shows plus patients who leave during wait delays"
                value={rate}
                min={5}
                max={40}
                step={1}
                suffix="%"
                accentHex="#F59E0B"
                onChange={(val) => {
                  setActivePreset(null);
                  setRate(val);
                }}
              />
            </section>

            {/* Live Output Dashboard */}
            <section className="flex flex-col gap-4 lg:col-span-6">
              {/* Primary Loss Card */}
              <div className="relative overflow-hidden rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-500/[0.14] via-[#111827] to-[#111827] p-5 sm:p-6">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-rose-400 via-amber-400 to-transparent" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                      Monthly Revenue Lost
                    </p>
                    <p
                      data-testid="monthly-lost"
                      className="mt-2 text-4xl font-extrabold tracking-tight text-[#F8FAFC] tabular-nums sm:text-5xl"
                    >
                      {formatInr(metrics.monthlyLost)}
                    </p>
                    <p className="mt-2 text-xs text-rose-200/80 tabular-nums">
                      ~{metrics.missedSlots.toLocaleString('en-IN')} missed slots &amp; walk-outs
                      every month ({rate}% of {metrics.monthlyAppointments.toLocaleString('en-IN')})
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
                    <TrendingDown className="h-5 w-5" />
                  </span>
                </div>
              </div>

              {/* Estimated Recovery Card */}
              <div className="relative overflow-hidden rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/[0.15] via-[#111827] to-[#111827] p-5 sm:p-6">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#10B981] via-[#14B8A6] to-transparent" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                        Est. Monthly Recovery with ClinicFlow
                      </p>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                        60% conservative
                      </span>
                    </div>
                    <p
                      data-testid="monthly-recovery"
                      className="mt-2 text-4xl font-extrabold tracking-tight text-emerald-300 tabular-nums sm:text-5xl"
                    >
                      {formatInr(metrics.monthlyRecovery)}
                    </p>
                    <p className="mt-2 text-xs text-[#CBD5E1] tabular-nums">
                      {formatInr(metrics.annualRecovery)} recovered annually via automated WhatsApp
                      reminders &amp; live delay alerts.
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-[#10B981] text-[#022C22]">
                    <TrendingUp className="h-5 w-5" />
                  </span>
                </div>

                {/* Visual Before / After Recovery Bar */}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums">
                    <span className="text-emerald-300">60% Recovered ({formatInr(metrics.monthlyRecovery)})</span>
                    <span className="text-[#94A3B8]">Residual ({formatInr(metrics.residualLost)})</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#0B1120]">
                    <div
                      className="h-full bg-gradient-to-r from-[#10B981] to-[#14B8A6] transition-all duration-300"
                      style={{ width: '60%' }}
                    />
                    <div
                      className="h-full bg-rose-500/35 transition-all duration-300"
                      style={{ width: '40%' }}
                    />
                  </div>
                </div>
              </div>

              {/* Secondary KPI Pair: Annual Loss & Front-Desk Hours Saved */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="cf-panel relative overflow-hidden p-5">
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-500/80 to-transparent" />
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      Annual Revenue Lost
                    </p>
                    <CalendarDays className="h-4 w-4 shrink-0 text-amber-400" />
                  </div>
                  <p
                    data-testid="annual-lost"
                    className="mt-2.5 text-2xl font-bold text-[#F8FAFC] tabular-nums sm:text-3xl"
                  >
                    {formatInr(metrics.annualLost)}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">12-month leakage if unaddressed</p>
                </div>

                <div className="cf-panel relative overflow-hidden p-5">
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-teal-400/80 to-cyan-400/40" />
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                      Front-Desk Hours Saved
                    </p>
                    <Clock3 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                  </div>
                  <p
                    data-testid="hours-saved"
                    className="mt-2.5 text-2xl font-bold text-[#F8FAFC] tabular-nums sm:text-3xl"
                  >
                    {metrics.hoursSaved.toFixed(1)} hrs
                    <span className="ml-1 text-sm font-medium text-[#94A3B8]">/mo</span>
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">~2 mins saved per patient call</p>
                </div>
              </div>

              {/* Assumptions Footnote */}
              <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#111827]/70 px-4 py-3 text-xs text-[#94A3B8]">
                <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>
                  Estimates assume a conservative <strong className="text-[#E2E8F0]">60% reduction</strong>{' '}
                  in no-shows and delay walk-outs using automated WhatsApp confirmations and
                  cascading delay alerts.
                </span>
              </div>
            </section>
          </div>

          {/* Bottom Conversion CTA */}
          <section className="mt-10 overflow-hidden rounded-2xl border border-teal-500/30 bg-gradient-to-r from-[#0F2429] via-[#111827] to-[#111827] p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300">
                  <ShieldCheck className="h-4 w-4" />
                  Ready to stop leaking {formatInr(metrics.monthlyRecovery)}/month?
                </span>
                <h2 className="mt-1.5 text-xl font-bold text-[#F8FAFC] sm:text-2xl">
                  Watch the live queue &amp; cascading delay alerts in action
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Test adding a walk-in and firing a +15 min WhatsApp delay cascade in under 30
                  seconds.
                </p>
              </div>

              <Link
                to="/admin"
                className="cf-btn-primary w-full shrink-0 py-3.5 text-base sm:w-auto sm:px-7"
              >
                <span>See the Live Queue Demo</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
