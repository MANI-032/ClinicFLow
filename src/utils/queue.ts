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
 *   1. Active `in-chair` patients first
 *   2. Waiting / Confirmed / Pending sorted by estimated timeSlot
 *   3. Completed / No-Show / Cancelled at the bottom
 */
export function sortQueueAppointments(items: Appointment[]): Appointment[] {
  const rank = (status: AppointmentStatus): number => {
    if (status === 'in-chair') return 0;
    if (status === 'waiting' || status === 'confirmed' || status === 'pending') return 1;
    if (status === 'completed') return 2;
    return 3;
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
 * Computes estimated wait labels independently PER DOCTOR so multi-room waits stay accurate.
 */
export function computeWaitTimes(queue: Appointment[]): Record<string, string> {
  const map: Record<string, string> = {};

  // Group active appointments by doctorId
  const byDoctor = new Map<string, Appointment[]>();
  for (const appt of sortQueueAppointments(queue)) {
    if (!isActiveQueueStatus(appt.status)) continue;
    const list = byDoctor.get(appt.doctorId) ?? [];
    list.push(appt);
    byDoctor.set(appt.doctorId, list);
  }

  byDoctor.forEach((docList) => {
    let cumulativeMinutes = 0;
    docList.forEach((appt, index) => {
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

      map[appt.id] =
        cumulativeMinutes <= 0 ? 'Next up' : `~${cumulativeMinutes} min wait`;
      cumulativeMinutes += appt.durationMinutes;
    });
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
 * Computes numeric estimated wait minutes for a specific appointment inside its doctor's queue.
 */
export function computePatientAheadInfo(
  allAppointments: Appointment[],
  target: Appointment
): { patientsAhead: number; estWaitMinutes: number; position: number } {
  const sameDocActive = sortQueueAppointments(
    allAppointments.filter(
      (a) =>
        a.date === target.date &&
        a.doctorId === target.doctorId &&
        isActiveQueueStatus(a.status)
    )
  );
  const idx = sameDocActive.findIndex((a) => a.id === target.id);
  if (idx === -1) return { patientsAhead: 0, estWaitMinutes: 0, position: 0 };

  let waitMins = 0;
  for (let i = 0; i < idx; i++) {
    const a = sameDocActive[i];
    waitMins +=
      a.status === 'in-chair'
        ? Math.max(10, Math.round(a.durationMinutes * 0.5))
        : a.durationMinutes;
  }

  return {
    patientsAhead: idx,
    estWaitMinutes: waitMins,
    position: idx + 1,
  };
}

/**
 * Shifts an HH:mm time string forward by deltaMinutes (clamped to 23:45).
 */
export function shiftTimeSlot(hhmm: string, deltaMinutes: number): string {
  const shifted = Math.min(23 * 60 + 45, Math.max(0, timeToMinutes(hhmm) + deltaMinutes));
  return minutesToTime(shifted);
}

/**
 * Suggests the next realistic estimated start slot for a new walk-in patient today
 * inside the specified doctor's queue.
 */
export function suggestNextWalkInSlot(
  todayAppointments: Appointment[],
  doctorId?: string
): string {
  const active = todayAppointments.filter(
    (a) =>
      isActiveQueueStatus(a.status) &&
      (!doctorId || a.doctorId === doctorId)
  );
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
 * Returns downstream active appointments ONLY for the same date AND same doctorId!
 */
export function getDownstreamQueueAppointments(
  allAppointments: Appointment[],
  anchor: Appointment
): Appointment[] {
  const sameDocActive = sortQueueAppointments(
    allAppointments.filter(
      (a) =>
        a.date === anchor.date &&
        a.doctorId === anchor.doctorId &&
        isActiveQueueStatus(a.status)
    )
  );
  const anchorIndex = sameDocActive.findIndex((a) => a.id === anchor.id);
  if (anchorIndex === -1) return [];
  return sameDocActive.slice(anchorIndex + 1);
}
