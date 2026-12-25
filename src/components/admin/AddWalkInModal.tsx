import { useState, type FormEvent } from 'react';
import { Clock, FileText, Phone, Stethoscope, User, UserPlus, X } from 'lucide-react';
import type { DentalService, Doctor } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';
import { formatTime12h } from '../../utils/date';

interface AddWalkInModalProps {
  isOpen: boolean;
  services: DentalService[];
  doctors: Doctor[];
  defaultDoctorId?: string;
  suggestedTime: string;
  onClose: () => void;
  onAdd: (payload: {
    patientName: string;
    patientPhone: string;
    serviceId: string;
    doctorId: string;
    timeSlot: string;
    note: string;
  }) => void;
}

export function AddWalkInModal({
  isOpen,
  services,
  doctors,
  defaultDoctorId,
  suggestedTime,
  onClose,
  onAdd,
}: AddWalkInModalProps) {
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [serviceId, setServiceId] = useState(() => services[0]?.id ?? '');
  const [doctorId, setDoctorId] = useState(
    () => (defaultDoctorId && defaultDoctorId !== 'all' ? defaultDoctorId : doctors[0]?.id ?? '')
  );
  const [timeSlot, setTimeSlot] = useState(suggestedTime);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeServiceId =
    serviceId && services.some((s) => s.id === serviceId) ? serviceId : services[0]?.id ?? '';
  const activeDoctorId =
    doctorId && doctors.some((d) => d.id === doctorId) ? doctorId : doctors[0]?.id ?? '';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (patientName.trim().length < 2) {
      setError('Please enter the patient’s name.');
      return;
    }
    const digits = patientPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Enter a valid 10-digit mobile / WhatsApp number.');
      return;
    }

    onAdd({
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      serviceId: activeServiceId,
      doctorId: activeDoctorId,
      timeSlot: timeSlot || suggestedTime,
      note: note.trim(),
    });

    setPatientName('');
    setPatientPhone('');
    setNote('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkin-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-white/15 bg-[#111827] shadow-2xl sm:rounded-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-fuchsia-500 via-[#14B8A6] to-emerald-400" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <h2 id="walkin-modal-title" className="text-base font-bold text-[#F8FAFC]">
                Add Offline Walk-In
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Assigns straight to a room queue &amp; sends WhatsApp token.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
                <User className="h-3.5 w-3.5 text-[#14B8A6]" />
                Patient Name *
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g., Meera Joshi"
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (error) setError(null);
                }}
                className="cf-input py-2.5"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
                <Phone className="h-3.5 w-3.5 text-[#14B8A6]" />
                Mobile *
              </label>
              <input
                type="tel"
                inputMode="tel"
                placeholder="9845110099"
                value={patientPhone}
                onChange={(e) => {
                  setPatientPhone(e.target.value);
                  if (error) setError(null);
                }}
                className="cf-input py-2.5 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              <Stethoscope className="h-3.5 w-3.5 text-[#14B8A6]" />
              Doctor &amp; Room *
            </label>
            <select
              value={activeDoctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="cf-input py-2.5 text-xs sm:text-sm"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#0B1120]">
                  {d.name} ({d.room} · {d.department})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">Service *</label>
              <select
                value={activeServiceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="cf-input py-2.5 text-xs sm:text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0B1120]">
                    {s.name} ({formatInr(s.priceInr)} · {formatDuration(s.durationMinutes)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#CBD5E1]">
                <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                Est. Start
              </label>
              <input
                type="time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="cf-input py-2.5 text-xs tabular-nums sm:text-sm"
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] text-[#64748B]">
            Suggested next turn: <span className="text-teal-300 tabular-nums">{formatTime12h(suggestedTime)}</span>
          </p>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              <FileText className="h-3.5 w-3.5 text-[#14B8A6]" />
              Quick Note
            </label>
            <input
              type="text"
              placeholder="e.g., Walk-in sensitivity check"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="cf-input py-2.5"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="cf-btn-ghost py-2.5 text-xs">
              Cancel
            </button>
            <button type="submit" className="cf-btn-primary py-2.5 text-xs sm:min-w-[160px]">
              <UserPlus className="h-4 w-4" />
              <span>Add to Live Queue</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
