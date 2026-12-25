import type { Appointment, AppointmentStatus } from '../types';
import { formatTime12h, minutesToTime, timeToMinutes } from './date';

/** Active appointments that still occupy the daily queue */
export function isActiveQueueStatus(status: AppointmentStatus): boolean {
  return (
    status === 'in-chair' ||
    status === 'waiting' ||
    status === 'confirmed' ||
    status === 'pending'
  );
}

/** Appointments that still occupy a calendar time slot (for conflict checks) */
export function blocksTimeSlot(status: AppointmentStatus): boolean {
  return status !== 'cancelled' && status !== 'no-show';
}

/**
 * Sorts a day's queue in operational reception order:
 *   1. Active `in-chair` patient first
 *   2. Waiting / Confirmed / Pending sorted by estimated timeSlot
 *   3. Completed / No-Show / Cancelled at the bottom
 */
export function sortQueueAppointments(items: Appointment[]): Appointment[] {
  const rank = (status: AppointmentStatus): number => {
    if (status === 'in-chair') return 0;
    if (status === 'waiting' || status === 'confirmed' || status === 'pending') return 1;
    if (status === 'completed') return 2;
    return 3; // no-show / cancelled
  };

  return [...items].sort((a, b) => {
    const rankDiff = rank(a.status) - rank(b.status);
    if (rankDiff !== 0) return rankDiff;
    const slotDiff = a.timeSlot.localeCompare(b.timeSlot);
    if (slotDiff !== 0) return slotDiff;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Computes human-friendly wait labels for each appointment in today's queue.
 */
export function computeWaitTimes(queue: Appointment[]): Record<string, string> {
  const map: Record<string, string> = {};
  const activeOrdered = sortQueueAppointments(queue).filter((a) =>
    isActiveQueueStatus(a.status)
  );

  let cumulativeMinutes = 0;

  activeOrdered.forEach((appt, index) => {
    if (appt.status === 'in-chair') {
      map[appt.id] = 'Now serving';
      cumulativeMinutes += Math.max(10, Math.round(appt.durationMinutes * 0.5));
      return;
    }

    if (index === 0) {
      map[appt.id] = 'Next up';
      cumulativeMinutes += appt.durationMinutes;
      return;
    }

    map[appt.id] = cumulativeMinutes <= 0 ? 'Next up' : `~${cumulativeMinutes} min wait`;
    cumulativeMinutes += appt.durationMinutes;
  });

  queue.forEach((appt) => {
    if (map[appt.id]) return;
    if (appt.status === 'completed') map[appt.id] = 'Done';
    else if (appt.status === 'no-show') map[appt.id] = 'No-Show';
    else if (appt.status === 'cancelled') map[appt.id] = 'Cancelled';
    else map[appt.id] = formatTime12h(appt.timeSlot);
  });

  return map;
}

/**
 * Shifts an HH:mm time string forward by deltaMinutes (clamped to 23:45).
 */
export function shiftTimeSlot(hhmm: string, deltaMinutes: number): string {
  const shifted = Math.min(23 * 60 + 45, Math.max(0, timeToMinutes(hhmm) + deltaMinutes));
  return minutesToTime(shifted);
}

/**
 * Suggests the next realistic estimated start slot for a new walk-in patient today,
 * placing them cleanly right after the last active queued appointment (or rounded now).
 */
export function suggestNextWalkInSlot(todayAppointments: Appointment[]): string {
  const active = todayAppointments.filter((a) => isActiveQueueStatus(a.status));
  const now = new Date();
  const roundedNow = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;

  if (active.length === 0) {
    return minutesToTime(Math.min(23 * 60 + 30, roundedNow));
  }

  let latestEnd = roundedNow;
  for (const appt of active) {
    const end = timeToMinutes(appt.timeSlot) + Math.max(15, appt.durationMinutes);
    if (end > latestEnd) latestEnd = end;
  }

  return minutesToTime(Math.min(23 * 60 + 30, latestEnd));
}

/**
 * Counts how many downstream patients would be shifted if a delay is applied to `anchor`.
 */
export function getDownstreamQueueAppointments(
  allAppointments: Appointment[],
  anchor: Appointment
): Appointment[] {
  const sameDayActive = sortQueueAppointments(
    allAppointments.filter((a) => a.date === anchor.date && isActiveQueueStatus(a.status))
  );
  const anchorIndex = sameDayActive.findIndex((a) => a.id === anchor.id);
  if (anchorIndex === -1) return [];
  return sameDayActive.slice(anchorIndex + 1);
}
