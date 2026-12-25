import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import { clinicStorage, subscribeToClinicData } from '../../services/storage';
import type { ClinicSettings, WaitlistOffer, WhatsAppAlertType } from '../../types';
import { formatInr } from '../../utils/currency';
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
    label: '2h Auto-Remind',
    cls: 'border-cyan-400/30 bg-cyan-500/20 text-cyan-200',
  },
  backfill: {
    label: 'Waitlist Backfill',
    cls: 'border-emerald-400/45 bg-emerald-500/25 text-emerald-200',
  },
  review: {
    label: 'Summary & Review',
    cls: 'border-yellow-400/45 bg-yellow-500/20 text-yellow-200',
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
    recoveryToast,
    openPanel,
    closePanel,
    dismissToast,
    dismissRecoveryToast,
    clearAll,
  } = useWhatsAppAlerts();

  const [offers, setOffers] = useState<WaitlistOffer[]>(() =>
    clinicStorage.listWaitlistOffers()
  );
  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());

  useEffect(() => {
    return subscribeToClinicData(() => {
      setOffers(clinicStorage.listWaitlistOffers());
      setSettings(clinicStorage.getSettings());
    });
  }, []);

  const handleAcceptOffer = (offerId: string) => {
    try {
      clinicStorage.acceptWaitlistOffer(offerId);
    } catch {
      // Already claimed
    }
  };

  const handleSimulateReview = (alertId: string) => {
    clinicStorage.simulateFiveStarReview(alertId);
  };

  const offerById = (id?: string) => (id ? offers.find((o) => o.id === id) : undefined);

  return (
    <>
      {/* Slot Recovered Celebration Toast */}
      {recoveryToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-20 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 overflow-hidden rounded-2xl border border-emerald-400/50 bg-[#052E22]/95 shadow-2xl shadow-emerald-950/70 backdrop-blur-md"
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#14B8A6]" />
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#022C22]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-emerald-200 tabular-nums">
                  Slot Recovered (+{formatInr(recoveryToast.recoveredInr)})
                </p>
                <p className="text-xs text-emerald-100/80">
                  {recoveryToast.appointment.patientName} claimed{' '}
                  {recoveryToast.appointment.room} · #{recoveryToast.appointment.bookingCode}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissRecoveryToast}
              aria-label="Dismiss recovered toast"
              className="rounded p-1 text-emerald-300/70 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Live Toast when an alert fires while drawer is closed */}
      {latestToast && !isOpen && !recoveryToast && (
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
                  {latestToast.type === 'backfill'
                    ? 'Backfill Offer Sent'
                    : latestToast.type === 'review'
                      ? 'Post-Visit Review Sent'
                      : 'WhatsApp Sent'}{' '}
                  · {latestToast.recipientName}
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
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {latestToast.waitlistOfferId &&
                  offerById(latestToast.waitlistOfferId)?.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleAcceptOffer(latestToast.waitlistOfferId!)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1 text-[11px] font-bold text-[#022C22] hover:bg-[#34D399]"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Simulate Patient Accepts
                    </button>
                  )}
                {latestToast.type === 'review' && !latestToast.reviewSubmitted && (
                  <button
                    type="button"
                    onClick={() => handleSimulateReview(latestToast.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#090D16] hover:bg-amber-300"
                  >
                    <Star className="h-3 w-3 fill-current" />
                    Simulate 5★ Review
                  </button>
                )}
                <button
                  type="button"
                  onClick={openPanel}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14B8A6] hover:text-teal-300"
                >
                  <Bell className="h-3 w-3" />
                  Open Feed
                </button>
              </div>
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
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[430px] flex-col border-l border-white/10 bg-[#0B141A] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'pointer-events-none translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#111B21] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#022C22]">
              <WhatsAppIcon className="h-5 w-5" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#111B21] bg-emerald-300" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#F8FAFC]">
                {settings.whatsappSenderName || settings.clinicName}
              </h2>
              <p className="truncate text-[11px] text-emerald-400">
                Live WhatsApp Preview · {alerts.length} message{alerts.length === 1 ? '' : 's'}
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

        <div className="border-b border-white/[0.06] bg-[#0F1E25] px-4 py-2 text-[11px] text-[#94A3B8]">
          Sender: <strong className="text-[#E2E8F0]">{settings.whatsappSenderName || settings.clinicName}</strong>{' '}
          — bookings, delays, backfill &amp; 5★ reviews fire live here.
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {alerts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#111B21] text-[#64748B]">
                <WhatsAppIcon className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold text-[#E2E8F0]">No WhatsApp alerts yet</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Check in via QR, run the 20s Auto-Demo, or mark a visit Completed.
              </p>
            </div>
          ) : (
            alerts.map((alert) => {
              const meta = TYPE_META[alert.type];
              const waUrl = `https://wa.me/${normalizeWhatsAppPhone(alert.recipientPhone)}?text=${encodeURIComponent(alert.message)}`;
              const offer = offerById(alert.waitlistOfferId);

              return (
                <article
                  key={alert.id}
                  className={`rounded-2xl rounded-tr-sm border p-3.5 shadow-sm ${
                    alert.type === 'backfill'
                      ? 'border-emerald-400/40 bg-[#053528]/80'
                      : alert.type === 'review'
                        ? 'border-yellow-400/35 bg-[#1D2419]/90'
                        : 'border-emerald-500/20 bg-[#005C4B]/45'
                  }`}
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

                  <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#E9EDEF]">
                    {alert.message}
                  </p>

                  {/* Automated 6-Month Recall Badge */}
                  {alert.type === 'review' && alert.recallDateLabel && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-[10px] font-semibold text-teal-200 tabular-nums">
                      <CalendarClock className="h-3.5 w-3.5" />
                      <span>6-Mo Recall Queued: {alert.recallDateLabel}</span>
                    </div>
                  )}

                  {/* Interactive 5★ Google Review Simulation */}
                  {alert.type === 'review' && (
                    <div className="mt-3">
                      {!alert.reviewSubmitted ? (
                        <button
                          type="button"
                          onClick={() => handleSimulateReview(alert.id)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-[#090D16] transition-colors hover:bg-amber-300"
                        >
                          <Star className="h-4 w-4 fill-current" />
                          <span>Simulate 5★ Review</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                          <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                          5★ Google Review Collected!
                        </span>
                      )}
                    </div>
                  )}

                  {/* Waitlist Backfill One-Click Acceptance Simulation */}
                  {alert.type === 'backfill' && offer && (
                    <div className="mt-3">
                      {offer.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => handleAcceptOffer(offer.id)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#10B981] px-3 py-2 text-xs font-bold text-[#022C22] transition-colors hover:bg-[#34D399]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Simulate Patient Accepts (+{formatInr(offer.priceInr)})</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Accepted &amp; Slot Recovered!
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <div className="flex items-center gap-3">
                      {alert.bookingCode && (
                        <Link
                          to={`/track?token=${alert.bookingCode}`}
                          onClick={closePanel}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200"
                        >
                          <span>Track Live Status</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300/80 hover:text-emerald-200"
                      >
                        <ExternalLink className="h-3 w-3" />
                        wa.me
                      </a>
                    </div>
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
