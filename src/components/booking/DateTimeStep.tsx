import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarOff,
  Clock,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { Appointment, ClinicSettings, DentalService, Doctor } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';
import {
  addDaysToDateString,
  formatDateReadable,
  formatDateShort,
  getRelativeDateTag,
  toLocalDateString,
} from '../../utils/date';
import { generateTimeSlots } from '../../utils/slots';

interface DateTimeStepProps {
  service: DentalService;
  doctors: Doctor[];
  selectedDoctorId: string; // 'any' or doctor.id
  selectedDate: string;
  selectedSlot: string | null;
  appointments: Appointment[];
  settings: ClinicSettings;
  conflictError: string | null;
  onDoctorChange: (doctorId: string) => void;
  onDateChange: (date: string) => void;
  onSlotChange: (slot: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function DateTimeStep({
  service,
  doctors,
  selectedDoctorId,
  selectedDate,
  selectedSlot,
  appointments,
  settings,
  conflictError,
  onDoctorChange,
  onDateChange,
  onSlotChange,
  onBack,
  onContinue,
}: DateTimeStepProps) {
  const today = toLocalDateString();
  const maxDate = addDaysToDateString(today, 60);

  const quickDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToDateString(today, i)),
    [today]
  );

  const slots = useMemo(
    () =>
      generateTimeSlots(
        selectedDate,
        service,
        appointments,
        settings,
        doctors,
        selectedDoctorId
      ),
    [selectedDate, service, appointments, settings, doctors, selectedDoctorId]
  );

  const availableCount = slots.filter((s) => s.status === 'available').length;
  const bookedCount = slots.filter((s) => s.status === 'booked').length;

  return (
    <section aria-labelledby="step-datetime-heading">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="step-datetime-heading" className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
            Choose doctor, date &amp; time slot
          </h2>
          <p className="text-sm text-[#94A3B8]">
            Each room has its own independent live schedule to prevent double booking.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-white/10 bg-[#111827] px-3 py-2 text-xs sm:self-auto">
          <span className="truncate font-semibold text-[#F8FAFC]">{service.name}</span>
          <span className="text-white/20">•</span>
          <span className="shrink-0 text-[#94A3B8] tabular-nums">
            {formatDuration(service.durationMinutes)}
          </span>
          <span className="text-white/20">•</span>
          <span className="shrink-0 font-bold text-[#14B8A6] tabular-nums">
            {formatInr(service.priceInr)}
          </span>
        </div>
      </div>

      {conflictError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold text-rose-300">Slot no longer available</p>
            <p className="mt-0.5 text-rose-200/90">{conflictError}</p>
          </div>
        </div>
      )}

      {/* Doctor / Department Picker */}
      <div className="cf-panel mb-5 p-4 sm:p-5">
        <label className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
          <Stethoscope className="h-3.5 w-3.5 text-[#14B8A6]" />
          <span>Select Department / Doctor</span>
        </label>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onDoctorChange('any')}
            aria-pressed={selectedDoctorId === 'any'}
            className={`rounded-xl border p-3 text-left transition-all ${
              selectedDoctorId === 'any'
                ? 'border-[#14B8A6] bg-[#14B8A6]/12 shadow-teal-glow'
                : 'border-white/10 bg-[#0B1120] hover:border-white/20 hover:bg-[#1A2333]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#14B8A6]" />
              <span className="text-xs font-bold text-[#F8FAFC]">First Available</span>
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">Earliest open room</p>
          </button>

          {doctors.map((doc) => {
            const isSelected = selectedDoctorId === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => onDoctorChange(doc.id)}
                aria-pressed={isSelected}
                className={`rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-[#14B8A6] bg-[#14B8A6]/12 shadow-teal-glow'
                    : 'border-white/10 bg-[#0B1120] hover:border-white/20 hover:bg-[#1A2333]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-[#F8FAFC]">{doc.name}</span>
                  <span className="shrink-0 rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                    {doc.room}
                  </span>
                </div>
                <p className="mt-1 truncate text-[11px] text-[#94A3B8]">{doc.department}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="cf-panel p-4 sm:p-6">
        {/* Quick Date Chips + Native Dark Date Picker */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Quick Select Date
            </label>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {quickDates.map((d) => {
                const { weekday, day, month } = formatDateShort(d);
                const rel = getRelativeDateTag(d);
                const isSelected = d === selectedDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onDateChange(d)}
                    className={`flex min-w-[68px] shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 text-center transition-all ${
                      isSelected
                        ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-[#F8FAFC] shadow-teal-glow'
                        : 'border-white/10 bg-[#0B1120] text-[#94A3B8] hover:border-white/20 hover:bg-[#1A2333] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        isSelected ? 'text-teal-300' : 'text-[#64748B]'
                      }`}
                    >
                      {rel === 'Today' ? 'Today' : weekday}
                    </span>
                    <span className="mt-0.5 text-lg font-bold leading-tight tabular-nums">
                      {day}
                    </span>
                    <span className="text-[11px] opacity-80">{month}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-52">
            <label
              htmlFor="booking-date-input"
              className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#14B8A6]" />
              <span>Or Pick Date</span>
            </label>
            <input
              id="booking-date-input"
              type="date"
              min={today}
              max={maxDate}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              className="cf-input tabular-nums"
            />
          </div>
        </div>

        {/* Time Slots Grid */}
        <div className="mt-6 border-t border-white/10 pt-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#14B8A6]" />
              <h3 className="text-sm font-semibold text-[#F8FAFC] tabular-nums">
                Slots for {formatDateReadable(selectedDate)}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-white/20 bg-[#0B1120]" />
                Available ({availableCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-white/10 bg-white/[0.04]" />
                Booked ({bookedCount})
              </span>
            </div>
          </div>

          {slots.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0B1120]/60 px-4 py-10 text-center">
              <CalendarOff className="h-9 w-9 text-[#64748B]" />
              <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">
                Clinic is closed on this date
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#94A3B8]">
                Please choose another working day from the calendar above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
              {slots.map((slot) => {
                const isSelected = selectedSlot === slot.time && slot.status === 'available';
                const isDisabled = slot.status !== 'available';

                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onSlotChange(slot.time)}
                    title={slot.reason}
                    aria-pressed={isSelected}
                    className={`relative flex flex-col items-center justify-center rounded-full border px-3 py-2.5 text-sm font-semibold tabular-nums transition-all ${
                      isSelected
                        ? 'border-[#14B8A6] bg-[#14B8A6]/20 text-teal-200 shadow-teal-glow'
                        : slot.status === 'booked'
                          ? 'cursor-not-allowed border-white/[0.06] bg-white/[0.02] text-[#475569] line-through'
                          : slot.status === 'past'
                            ? 'cursor-not-allowed border-white/[0.05] bg-white/[0.01] text-[#475569] opacity-60'
                            : 'border-white/10 bg-[#0B1120] text-[#E2E8F0] hover:border-[#14B8A6]/50 hover:bg-[#1A2333] hover:text-white'
                    }`}
                  >
                    <span>{slot.label}</span>
                    {slot.status === 'booked' && (
                      <span className="mt-0.5 text-[10px] font-medium no-underline text-rose-400/70">
                        Booked
                      </span>
                    )}
                    {slot.status === 'past' && (
                      <span className="mt-0.5 text-[10px] font-medium text-[#475569]">
                        Passed
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" onClick={onBack} className="cf-btn-ghost w-full sm:w-auto">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Services</span>
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={!selectedSlot}
          className="cf-btn-primary w-full sm:w-auto sm:min-w-[210px]"
        >
          <span>Enter Patient Details</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
