import type { DayOfWeek } from '../types';

const DAY_KEYS: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Format a Date object as local YYYY-MM-DD */
export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Add days to a local date and return YYYY-MM-DD */
export function addDaysToDateString(baseDate: string, days: number): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

/** Return local DayOfWeek key for YYYY-MM-DD */
export function getDayOfWeek(dateStr: string): DayOfWeek {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return DAY_KEYS[dt.getDay()];
}

/** Convert HH:mm to minutes since midnight */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Convert minutes since midnight to HH:mm */
export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Format HH:mm (24h) to 12h clock like "10:30 AM" */
export function formatTime12h(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${period}`;
}

/** Format YYYY-MM-DD as readable date, e.g. "Tue, 22 Dec 2026" */
export function formatDateReadable(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Format YYYY-MM-DD as compact chip text */
export function formatDateShort(dateStr: string): { weekday: string; day: string; month: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: String(dt.getDate()),
    month: dt.toLocaleDateString('en-IN', { month: 'short' }),
  };
}

/** Relative label for today/tomorrow */
export function getRelativeDateTag(dateStr: string): string | null {
  const today = toLocalDateString();
  if (dateStr === today) return 'Today';
  if (dateStr === addDaysToDateString(today, 1)) return 'Tomorrow';
  return null;
}
