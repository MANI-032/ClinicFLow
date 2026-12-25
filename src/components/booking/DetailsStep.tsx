import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  FileText,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { DentalService } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';
import { formatDateReadable, formatTime12h } from '../../utils/date';

interface DetailsStepProps {
  service: DentalService;
  selectedDate: string;
  selectedSlot: string;
  initialName: string;
  initialPhone: string;
  initialNote: string;
  isSubmitting: boolean;
  onBack: () => void;
  onSubmit: (details: { patientName: string; patientPhone: string; note: string }) => void;
}

export function DetailsStep({
  service,
  selectedDate,
  selectedSlot,
  initialName,
  initialPhone,
  initialNote,
  isSubmitting,
  onBack,
  onSubmit,
}: DetailsStepProps) {
  const [patientName, setPatientName] = useState(initialName);
  const [patientPhone, setPatientPhone] = useState(initialPhone);
  const [note, setNote] = useState(initialNote);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string } = {};

    if (patientName.trim().length < 2) {
      nextErrors.name = 'Please enter the patient’s full name.';
    }

    const digits = patientPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      nextErrors.phone = 'Enter a valid 10-digit WhatsApp / mobile number.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      note: note.trim(),
    });
  };

  return (
    <section aria-labelledby="step-details-heading">
      <div className="mb-5">
        <h2 id="step-details-heading" className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
          Your contact details
        </h2>
        <p className="text-sm text-[#94A3B8]">
          We’ll reserve your slot instantly and prepare a one-tap WhatsApp confirmation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Form Card */}
        <form onSubmit={handleSubmit} className="cf-panel space-y-5 p-5 sm:p-6 lg:col-span-3" noValidate>
          <div>
            <label
              htmlFor="patient-name"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#E2E8F0]"
            >
              <User className="h-4 w-4 text-[#14B8A6]" />
              <span>Full Name</span>
              <span className="text-rose-400">*</span>
            </label>
            <input
              id="patient-name"
              type="text"
              autoComplete="name"
              placeholder="e.g., Arjun Deshmukh"
              value={patientName}
              onChange={(e) => {
                setPatientName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              className={`cf-input ${errors.name ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/20' : ''}`}
            />
            {errors.name && <p className="mt-1.5 text-xs text-rose-400">{errors.name}</p>}
          </div>

          <div>
            <label
              htmlFor="patient-phone"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#E2E8F0]"
            >
              <Phone className="h-4 w-4 text-[#14B8A6]" />
              <span>WhatsApp / Mobile Number</span>
              <span className="text-rose-400">*</span>
            </label>
            <input
              id="patient-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g., 98450 12345"
              value={patientPhone}
              onChange={(e) => {
                setPatientPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              className={`cf-input tabular-nums ${errors.phone ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/20' : ''}`}
            />
            {errors.phone ? (
              <p className="mt-1.5 text-xs text-rose-400">{errors.phone}</p>
            ) : (
              <p className="mt-1.5 text-xs text-[#64748B]">
                Used only for appointment confirmation and visit reminders.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="patient-note"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#E2E8F0]"
            >
              <FileText className="h-4 w-4 text-[#14B8A6]" />
              <span>Optional Note for the Dentist</span>
            </label>
            <textarea
              id="patient-note"
              rows={3}
              placeholder="Tooth sensitivity, pain duration, preferred doctor, or allergies..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="cf-input resize-none"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={onBack} className="cf-btn-ghost w-full sm:w-auto">
              <ArrowLeft className="h-4 w-4" />
              <span>Change Slot</span>
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cf-btn-primary w-full sm:w-auto sm:min-w-[200px]"
            >
              <span>{isSubmitting ? 'Reserving slot...' : 'Confirm Appointment'}</span>
            </button>
          </div>
        </form>

        {/* Booking Summary Card */}
        <aside className="cf-panel h-fit p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#94A3B8]">
              Appointment Summary
            </h3>
            <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-300">
              No upfront fee
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-xs text-[#64748B]">Treatment</p>
              <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">{service.name}</p>
              <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                Duration: {formatDuration(service.durationMinutes)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.07] bg-[#0B1120] p-3.5">
              <div>
                <p className="flex items-center gap-1 text-[11px] text-[#64748B]">
                  <Calendar className="h-3 w-3 text-[#14B8A6]" />
                  Date
                </p>
                <p className="mt-1 text-xs font-semibold text-[#F8FAFC] tabular-nums">
                  {formatDateReadable(selectedDate)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] text-[#64748B]">
                  <Clock className="h-3 w-3 text-[#14B8A6]" />
                  Time
                </p>
                <p className="mt-1 text-xs font-semibold text-teal-300 tabular-nums">
                  {formatTime12h(selectedSlot)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-sm text-[#94A3B8]">Estimated Total</span>
              <span className="text-2xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                {formatInr(service.priceInr)}
              </span>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-300/90">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Pay directly at the clinic after your visit. Free cancellation or reschedule via
                WhatsApp.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
