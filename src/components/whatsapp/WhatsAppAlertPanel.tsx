import {
  Bell,
  CheckCheck,
  Clock,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import type { WhatsAppAlertType } from '../../types';
import { normalizeWhatsAppPhone } from '../../utils/whatsapp';
import { WhatsAppIcon } from '../ui/Icons';

const TYPE_META: Record<WhatsAppAlertType, { label: string; cls: string }> = {
  booking: {
    label: 'Online Booking',
    cls: 'border-indigo-400/30 bg-indigo-500/20 text-indigo-200',
  },
  'walk-in': {
    label: 'Walk-In Check-In',
    cls: 'border-fuchsia-400/30 bg-fuchsia-500/20 text-fuchsia-200',
  },
  delay: {
    label: 'Delay Alert',
    cls: 'border-amber-400/35 bg-amber-500/20 text-amber-200',
  },
  status: {
    label: 'Queue Update',
    cls: 'border-teal-400/30 bg-teal-500/20 text-teal-200',
  },
  reminder: {
    label: 'Reminder',
    cls: 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200',
  },
};

function formatAlertTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

export function WhatsAppAlertPanel() {
  const {
    alerts,
    isOpen,
    latestToast,
    openPanel,
    closePanel,
    dismissToast,
    clearAll,
  } = useWhatsAppAlerts();

  return (
    <>
      {/* Subtle Live Toast when an alert fires while drawer is closed */}
      {latestToast && !isOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md overflow-hidden rounded-2xl border border-emerald-500/40 bg-[#111827]/95 shadow-2xl shadow-black/60 backdrop-blur-md sm:left-auto sm:right-5 sm:mx-0"
        >
          <div className="h-0.5 w-full bg-gradient-to-r from-emerald-400 via-[#10B981] to-teal-400" />
          <div className="flex items-start gap-3 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#022C22]">
              <WhatsAppIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-bold text-emerald-300">
                  WhatsApp Sent · {latestToast.recipientName}
                </p>
                <button
                  type="button"
                  onClick={dismissToast}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 text-[#64748B] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
                {latestToast.message}
              </p>
              <button
                type="button"
                onClick={openPanel}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#14B8A6] hover:text-teal-300"
              >
                <Bell className="h-3 w-3" />
                Open Live WhatsApp Feed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-out Backdrop */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={closePanel}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] transition-opacity"
        />
      )}

      {/* Slide-out WhatsApp Preview Drawer */}
      <aside
        aria-label="Live WhatsApp Preview"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[420px] flex-col border-l border-white/10 bg-[#0B141A] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'pointer-events-none translate-x-full'
        }`}
      >
        {/* Drawer Header (Dark WhatsApp Business style) */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#111B21] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#022C22]">
              <WhatsAppIcon className="h-5 w-5" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#111B21] bg-emerald-300" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#F8FAFC]">
                Live WhatsApp Preview
              </h2>
              <p className="truncate text-[11px] text-emerald-400">
                Mock Business API · {alerts.length} message{alerts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                title="Clear message feed"
                aria-label="Clear message feed"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={closePanel}
              aria-label="Close WhatsApp preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Info Banner */}
        <div className="border-b border-white/[0.06] bg-[#0F1E25] px-4 py-2 text-[11px] text-[#94A3B8]">
          Demo mode — bookings, walk-ins, and delays fire instant preview messages here (no API key
          required).
        </div>

        {/* Messages Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {alerts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#111B21] text-[#64748B]">
                <WhatsAppIcon className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold text-[#E2E8F0]">No WhatsApp alerts yet</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Book an appointment, add a walk-in, or click +15 min delay to watch live patient
                alerts appear here.
              </p>
            </div>
          ) : (
            alerts.map((alert) => {
              const meta = TYPE_META[alert.type];
              const waUrl = `https://wa.me/${normalizeWhatsAppPhone(alert.recipientPhone)}?text=${encodeURIComponent(alert.message)}`;

              return (
                <article
                  key={alert.id}
                  className="rounded-2xl rounded-tr-sm border border-emerald-500/20 bg-[#005C4B]/45 p-3.5 shadow-sm"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-xs font-bold text-[#F8FAFC]">
                        To: {alert.recipientName}
                      </span>
                      <span className="hidden text-[10px] text-[#94A3B8] tabular-nums sm:inline">
                        {alert.recipientPhone}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  {alert.type === 'delay' && alert.previousTimeSlot && alert.updatedTimeSlot && (
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-200 tabular-nums">
                      <Clock className="h-3 w-3" />
                      <span>Shifted +{alert.delayDeltaMinutes ?? 15} min</span>
                    </div>
                  )}

                  <p className="text-[13px] leading-relaxed text-[#E9EDEF]">{alert.message}</p>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open in WhatsApp
                    </a>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#94A3B8] tabular-nums">
                      {formatAlertTime(alert.sentAt)}
                      <CheckCheck className="h-3.5 w-3.5 text-cyan-400" />
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
