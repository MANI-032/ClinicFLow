import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Stethoscope,
  User,
} from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import type { Appointment, ClinicSettings } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';
import { formatDateReadable, formatTime12h } from '../../utils/date';
import { buildPatientConfirmationUrl } from '../../utils/whatsapp';
import { WhatsAppIcon } from '../ui/Icons';

interface ConfirmationViewProps {
  appointment: Appointment;
  settings: ClinicSettings;
  onBookAnother: () => void;
}

export function ConfirmationView({
  appointment,
  settings,
  onBookAnother,
}: ConfirmationViewProps) {
  const whatsappUrl = buildPatientConfirmationUrl(appointment, settings);
  const { openPanel } = useWhatsAppAlerts();

  return (
    <div className="mx-auto max-w-xl">
      <div className="cf-panel overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#14B8A6] via-[#10B981] to-cyan-400" />

        <div className="p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/15">
            <CheckCircle2 className="h-9 w-9 text-emerald-400" />
          </div>

          <span className="inline-flex items-center rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300 tabular-nums">
            Live Token: {appointment.bookingCode}
          </span>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Slot Reserved!
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">
            Your visit with <strong className="text-[#F8FAFC]">{appointment.doctorName}</strong>{' '}
            (<span className="text-teal-300">{appointment.room}</span>) is confirmed in the queue.
          </p>

          <div className="mt-6 space-y-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cf-btn-whatsapp w-full py-3.5 text-base"
            >
              <WhatsAppIcon className="h-5 w-5" />
              <span>Confirm on WhatsApp</span>
              <ExternalLink className="h-4 w-4 opacity-80" />
            </a>

            <Link
              to={`/track?token=${appointment.bookingCode}`}
              className="cf-btn-primary w-full py-3"
            >
              <span>Track Live Status</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 rounded-xl border border-white/10 bg-[#0B1120] p-4 text-left sm:p-5">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-3.5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                  Service
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
                  {appointment.serviceName}
                </p>
                <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                  {formatDuration(appointment.durationMinutes)}
                </p>
              </div>
              <span className="text-lg font-bold text-[#14B8A6] tabular-nums">
                {formatInr(appointment.priceInr)}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-2.5 text-sm">
                <Calendar className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span className="text-[#E2E8F0] tabular-nums">
                  {formatDateReadable(appointment.date)}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <Clock className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span className="font-semibold text-[#F8FAFC] tabular-nums">
                  {formatTime12h(appointment.timeSlot)}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <Stethoscope className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span className="text-[#E2E8F0]">
                  {appointment.doctorName} · {appointment.room}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <User className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span className="text-[#CBD5E1]">{appointment.patientName}</span>
              </div>
            </div>

            {appointment.note && (
              <div className="mt-3.5 border-t border-white/[0.07] pt-3 text-xs text-[#94A3B8]">
                <span className="font-medium text-[#CBD5E1]">Note:</span> {appointment.note}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={openPanel}
              className="cf-btn-ghost border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
            >
              <Bell className="h-4 w-4" />
              <span>View WhatsApp Alert</span>
            </button>
            <button type="button" onClick={onBookAnother} className="cf-btn-ghost">
              <CalendarPlus className="h-4 w-4" />
              <span>Book Another</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
