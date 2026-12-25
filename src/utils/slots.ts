import type { Appointment, ClinicSettings, DentalService, TimeSlotOption } from '../types';
import {
  formatTime12h,
  getDayOfWeek,
  minutesToTime,
  timeToMinutes,
  toLocalDateString,
} from './date';
import { blocksTimeSlot } from './queue';

/**
 * Checks whether two half-open minute intervals [startA, endA) and [startB, endB) overlap.
 */
export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

/**
 * Determines whether a requested (date, timeSlot, durationMinutes) conflicts with
 * any active (non-cancelled, non-no-show) existing appointment.
 */
export function findSlotConflict(
  appointments: Appointment[],
  date: string,
  timeSlot: string,
  durationMinutes: number,
  excludeAppointmentId?: string
): Appointment | undefined {
  const reqStart = timeToMinutes(timeSlot);
  const reqEnd = reqStart + Math.max(durationMinutes, 15);

  return appointments.find((appt) => {
    if (appt.id === excludeAppointmentId) return false;
    if (appt.date !== date) return false;
    if (!blocksTimeSlot(appt.status)) return false;

    const existingStart = timeToMinutes(appt.timeSlot);
    const existingEnd = existingStart + Math.max(appt.durationMinutes, 15);
    return intervalsOverlap(reqStart, reqEnd, existingStart, existingEnd);
  });
}

/**
 * Generates available/booked/past time slots for a given date and selected service.
 */
export function generateTimeSlots(
  date: string,
  service: DentalService | null,
  appointments: Appointment[],
  settings: ClinicSettings
): TimeSlotOption[] {
  const dayKey = getDayOfWeek(date);
  const dayConfig = settings.workingHours[dayKey];
  if (!dayConfig || !dayConfig.enabled) return [];

  const interval = Math.max(15, settings.slotIntervalMinutes || 30);
  const serviceDuration = service ? Math.max(15, service.durationMinutes) : interval;
  const openMin = timeToMinutes(dayConfig.open);
  const closeMin = timeToMinutes(dayConfig.close);
  const breakStartMin = dayConfig.breakStart ? timeToMinutes(dayConfig.breakStart) : null;
  const breakEndMin = dayConfig.breakEnd ? timeToMinutes(dayConfig.breakEnd) : null;

  const isToday = date === toLocalDateString();
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots: TimeSlotOption[] = [];

  for (let start = openMin; start + serviceDuration <= closeMin; start += interval) {
    const end = start + serviceDuration;

    // Skip slots overlapping the lunch break
    if (
      breakStartMin !== null &&
      breakEndMin !== null &&
      breakEndMin > breakStartMin &&
      intervalsOverlap(start, end, breakStartMin, breakEndMin)
    ) {
      continue;
    }

    const hhmm = minutesToTime(start);
    const conflict = findSlotConflict(appointments, date, hhmm, serviceDuration);

    if (conflict) {
      slots.push({
        time: hhmm,
        label: formatTime12h(hhmm),
        status: 'booked',
        reason: 'Already booked',
      });
      continue;
    }

    if (isToday && start <= currentMinutes + 15) {
      slots.push({
        time: hhmm,
        label: formatTime12h(hhmm),
        status: 'past',
        reason: 'Time passed',
      });
      continue;
    }

    slots.push({
      time: hhmm,
      label: formatTime12h(hhmm),
      status: 'available',
    });
  }

  return slots;
}

/**
 * Formats a concise human-readable working hours summary for the clinic header.
 */
export function formatHoursSummary(settings: ClinicSettings): string {
  const mon = settings.workingHours.mon;
  const sun = settings.workingHours.sun;
  const openLabel = mon.enabled ? `${formatTime12h(mon.open)} – ${formatTime12h(mon.close)}` : 'By appointment';
  const daysLabel = sun.enabled ? 'Open All Days' : 'Mon–Sat';
  return `${daysLabel} · ${openLabel}`;
}
