import { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Filter,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { Appointment, AppointmentStatus, ClinicSettings } from '../../types';
import { formatInr } from '../../utils/currency';
import { formatDateReadable, formatTime12h, getRelativeDateTag } from '../../utils/date';
import { buildAdminReminderUrl } from '../../utils/whatsapp';
import { WhatsAppIcon } from '../ui/Icons';
import { StatusBadge, SourceBadge } from '../ui/StatusBadge';

interface AppointmentTableProps {
  appointments: Appointment[];
  settings: ClinicSettings;
  onStatusChange: (id: string, status: AppointmentStatus) => void;
  onDelete: (id: string) => void;
}

const STATUS_FILTERS: { value: 'all' | AppointmentStatus; label: string }[] = [
  { value: 'all', label: 'All Status' },
  { value: 'in-chair', label: 'In Chair' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'no-show', label: 'No-Show' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function AppointmentTable({
  appointments,
  settings,
  onStatusChange,
  onDelete,
}: AppointmentTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((appt) => {
      if (dateFilter && appt.date !== dateFilter) return false;
      if (statusFilter !== 'all' && appt.status !== statusFilter) return false;
      if (!q) return true;
      return (
        appt.patientName.toLowerCase().includes(q) ||
        appt.patientPhone.toLowerCase().includes(q) ||
        appt.serviceName.toLowerCase().includes(q) ||
        appt.bookingCode.toLowerCase().includes(q)
      );
    });
  }, [appointments, searchQuery, dateFilter, statusFilter]);

  const hasFilters = Boolean(searchQuery || dateFilter || statusFilter !== 'all');

  return (
    <div className="cf-panel overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-white/10 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient, phone, service, or ref..."
            aria-label="Search appointments"
            className="cf-input py-2.5 pl-10 pr-4"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[160px] flex-1 sm:flex-none">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by appointment date"
              className="cf-input py-2.5 text-xs tabular-nums sm:text-sm"
            />
          </div>

          <div className="relative min-w-[145px] flex-1 sm:flex-none">
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
              aria-label="Filter by appointment status"
              className="cf-input py-2.5 pl-9 pr-8 text-xs sm:text-sm"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#0B1120] text-[#F8FAFC]">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDateFilter('');
                setStatusFilter('all');
              }}
              className="cf-btn-ghost py-2.5 text-xs"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/10 bg-[#0B1120]/70 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              <th className="px-4 py-3">Patient</th>
              <th className="px-3 py-3">Service &amp; Fee</th>
              <th className="px-3 py-3">Date &amp; Slot</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">WhatsApp</th>
              <th className="py-3 pl-3 pr-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[#CBD5E1]">No matching appointments found</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {hasFilters
                      ? 'Try clearing your search or date filter.'
                      : 'New online bookings will appear here automatically.'}
                  </p>
                </td>
              </tr>
            ) : (
              filtered.map((appt) => {
                const relTag = getRelativeDateTag(appt.date);
                const reminderUrl = buildAdminReminderUrl(appt, settings);

                return (
                  <tr
                    key={appt.id}
                    className="group transition-colors hover:bg-[#1A2333]/65"
                  >
                    {/* Patient */}
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-col">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#F8FAFC]">{appt.patientName}</span>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                            {appt.bookingCode}
                          </span>
                        </div>
                        <span className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                          {appt.patientPhone}
                        </span>
                        {appt.note && (
                          <p
                            title={appt.note}
                            className="mt-1 max-w-[190px] truncate text-[11px] text-[#64748B]"
                          >
                            “{appt.note}”
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Service & Fee */}
                    <td className="min-w-[160px] max-w-[215px] px-3 py-3.5 align-top">
                      <p className="font-medium leading-snug text-[#E2E8F0]">{appt.serviceName}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-[#94A3B8]">
                        <span className="font-semibold text-teal-300">
                          {formatInr(appt.priceInr)}
                        </span>{' '}
                        · {appt.durationMinutes} min
                      </p>
                    </td>

                    {/* Date & Slot */}
                    <td className="whitespace-nowrap px-3 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-[#E2E8F0] tabular-nums">
                          {formatDateReadable(appt.date)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {appt.originalTimeSlot && appt.originalTimeSlot !== appt.timeSlot && (
                          <span className="text-[11px] text-[#64748B] line-through tabular-nums">
                            {formatTime12h(appt.originalTimeSlot)}
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            appt.originalTimeSlot && appt.originalTimeSlot !== appt.timeSlot
                              ? 'text-amber-300'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          {formatTime12h(appt.timeSlot)}
                        </span>
                        {relTag && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              relTag === 'Today'
                                ? 'bg-teal-500/15 text-teal-300'
                                : 'bg-white/[0.07] text-[#CBD5E1]'
                            }`}
                          >
                            {relTag}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-3 py-3.5 align-top">
                      <StatusBadge status={appt.status} />
                      <div className="mt-1.5">
                        <SourceBadge source={appt.source} />
                      </div>
                    </td>

                    {/* WhatsApp Reminder */}
                    <td className="px-3 py-3.5 align-top">
                      <a
                        href={reminderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#10B981] px-2.5 py-1.5 text-xs font-semibold text-[#022C22] transition-colors hover:bg-[#34D399]"
                        title={`Send WhatsApp reminder to ${appt.patientName}`}
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Remind</span>
                      </a>
                    </td>

                    {/* Status Actions */}
                    <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-top">
                      <div className="inline-flex items-center gap-1">
                        {appt.status !== 'confirmed' && appt.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => onStatusChange(appt.id, 'confirmed')}
                            title="Confirm appointment"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Confirm</span>
                          </button>
                        )}
                        {appt.status !== 'completed' && appt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => onStatusChange(appt.id, 'completed')}
                            title="Mark completed"
                            aria-label={`Mark ${appt.patientName} completed`}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Done</span>
                          </button>
                        )}
                        {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => onStatusChange(appt.id, 'cancelled')}
                            title="Cancel booking (frees up slot)"
                            aria-label={`Cancel appointment for ${appt.patientName}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Cancel</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(appt.id)}
                          title="Delete record"
                          aria-label={`Delete appointment for ${appt.patientName}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition-colors hover:border-white/10 hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer count */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0B1120]/40 px-5 py-3 text-xs text-[#64748B]">
        <span className="tabular-nums">
          Showing {filtered.length} of {appointments.length} bookings
        </span>
        <span>Tip: Cancelling a booking automatically frees that slot on the public page.</span>
      </div>
    </div>
  );
}
