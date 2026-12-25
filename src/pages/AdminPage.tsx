import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarRange,
  Download,
  Lock,
  Palette,
  Play,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { AppointmentTable } from '../components/admin/AppointmentTable';
import { AutoDemoPill, type AutoDemoState } from '../components/admin/AutoDemoPill';
import { AutopilotBar } from '../components/admin/AutopilotBar';
import { DeskQRCodeModal } from '../components/admin/DeskQRCodeModal';
import { KpiCards } from '../components/admin/KpiCards';
import { LiveQueueBoard } from '../components/admin/LiveQueueBoard';
import { PersonalizeDemoModal } from '../components/admin/PersonalizeDemoModal';
import { PinLogin } from '../components/admin/PinLogin';
import { ServiceSlotManager } from '../components/admin/ServiceSlotManager';
import { Header } from '../components/ui/Header';
import { isAdminAuthenticated, lockAdminSession } from '../services/auth';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type {
  Appointment,
  AppointmentStatus,
  AutopilotRules,
  ClinicSettings,
  DentalService,
  Doctor,
  WaitlistEntry,
  WaitlistOffer,
} from '../types';
import { toLocalDateString } from '../utils/date';
import { suggestNextWalkInSlot } from '../utils/queue';

type AdminTab = 'queue' | 'appointments' | 'services';

const IDLE_DEMO: AutoDemoState = {
  running: false,
  completed: false,
  step: 0,
  totalSteps: 4,
  title: '',
  detail: '',
};

export function AdminPage() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAdminAuthenticated());
  const [activeTab, setActiveTab] = useState<AdminTab>('queue');

  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());
  const [doctors, setDoctors] = useState<Doctor[]>(() => clinicStorage.listDoctors());
  const [services, setServices] = useState<DentalService[]>(() =>
    clinicStorage.listServices({ includeInactive: true })
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    clinicStorage.listAppointments()
  );
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>(() => clinicStorage.listWaitlist());
  const [offers, setOffers] = useState<WaitlistOffer[]>(() =>
    clinicStorage.listWaitlistOffers()
  );
  const [autopilot, setAutopilot] = useState<AutopilotRules>(() =>
    clinicStorage.getAutopilotRules()
  );
  const [reviewsToday, setReviewsToday] = useState<number>(() =>
    clinicStorage.getReviewsCollectedToday()
  );

  const [qrOpen, setQrOpen] = useState(false);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [demoState, setDemoState] = useState<AutoDemoState>(IDLE_DEMO);
  const demoTimersRef = useRef<number[]>([]);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  }, []);

  useEffect(() => {
    const refresh = () => {
      setSettings(clinicStorage.getSettings());
      setDoctors(clinicStorage.listDoctors());
      setServices(clinicStorage.listServices({ includeInactive: true }));
      setAppointments(clinicStorage.listAppointments());
      setWaitlist(clinicStorage.listWaitlist());
      setOffers(clinicStorage.listWaitlistOffers());
      setAutopilot(clinicStorage.getAutopilotRules());
      setReviewsToday(clinicStorage.getReviewsCollectedToday());
    };
    return subscribeToClinicData(refresh);
  }, []);

  useEffect(() => {
    return () => clearDemoTimers();
  }, [clearDemoTimers]);

  const stopAutoDemo = useCallback(() => {
    clearDemoTimers();
    setDemoState((prev) =>
      prev.running
        ? {
            ...IDLE_DEMO,
            completed: true,
            step: prev.step,
            title: 'Auto-Demo stopped',
            detail: 'You can keep interacting or click Reset Demo Data anytime.',
          }
        : prev
    );
  }, [clearDemoTimers]);

  const runAutoDemo = useCallback(() => {
    clearDemoTimers();
    clinicStorage.resetDemoData({ preserveBranding: true });
    clinicStorage.updateAutopilotRules({
      autoRemind2h: true,
      autoBackfillNoShows: true,
      autoReviewAndRecall: true,
    });
    setActiveTab('queue');

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    // Step 1: QR Walk-in checks into Room 101
    setDemoState({
      running: true,
      completed: false,
      step: 1,
      totalSteps: 4,
      title: 'Walk-in checks in via Desk QR',
      detail: 'Kiran Patel scans /checkin and joins Dr. Priya Sharma (Room 101)…',
    });

    schedule(600, () => {
      const today = toLocalDateString();
      const todays = clinicStorage.listAppointments().filter((a) => a.date === today);
      clinicStorage.createAppointment({
        serviceId: 'srv-emergency',
        doctorId: 'doc-sharma',
        date: today,
        timeSlot: suggestNextWalkInSlot(todays, 'doc-sharma'),
        patientName: 'Kiran Patel',
        patientPhone: '9845778899',
        note: 'QR Desk Check-In (Toothache)',
        source: 'walk-in',
        status: 'waiting',
        skipConflictCheck: true,
      });
    });

    // Step 2: Dr. Sharma runs +15 min late
    schedule(5000, () => {
      setDemoState({
        running: true,
        completed: false,
        step: 2,
        totalSteps: 4,
        title: 'Dr. Sharma runs +15 min late',
        detail: 'Cascading delay shifts Room 101 only & fires WhatsApp alerts…',
      });
      const target = clinicStorage
        .listAppointments()
        .find((a) => a.doctorId === 'doc-sharma' && a.status === 'in-chair');
      if (target) {
        clinicStorage.applyCascadingDelay(target.id, 15);
      }
    });

    // Step 3: No-Show triggers Waitlist Backfill & recovery
    schedule(10000, () => {
      setDemoState({
        running: true,
        completed: false,
        step: 3,
        totalSteps: 4,
        title: 'Patient marked No-Show → Waitlist Backfill',
        detail: 'Auto-offering freed Room 101 slot to Priority Waitlist…',
      });
      const waitingTarget = clinicStorage
        .listAppointments()
        .find((a) => a.id === 'apt-101-2' && a.status === 'waiting');
      if (waitingTarget) {
        clinicStorage.updateAppointmentStatus(waitingTarget.id, 'no-show');
      }

      schedule(1900, () => {
        const pendingOffer = clinicStorage
          .listWaitlistOffers()
          .find((o) => o.status === 'pending');
        if (pendingOffer) {
          clinicStorage.acceptWaitlistOffer(pendingOffer.id);
          setDemoState({
            running: true,
            completed: false,
            step: 3,
            totalSteps: 4,
            title: 'Slot Recovered (+₹1,200)!',
            detail: `${pendingOffer.patientName} accepted via WhatsApp and filled Room 101.`,
          });
        }
      });
    });

    // Step 4: Active patient Completed -> Auto Review & 6-Mo Recall
    schedule(15200, () => {
      setDemoState({
        running: true,
        completed: false,
        step: 4,
        totalSteps: 4,
        title: 'Visit Completed → Review & Recall sent',
        detail: 'Sending Digital Summary, 5★ Google Review link & 6-month recall…',
      });
      const activeRoom101 = clinicStorage
        .listAppointments()
        .find((a) => a.doctorId === 'doc-sharma' && a.status === 'in-chair');
      if (activeRoom101) {
        clinicStorage.updateAppointmentStatus(activeRoom101.id, 'completed');
      }
    });

    // Done!
    schedule(19500, () => {
      clearDemoTimers();
      setDemoState({
        running: false,
        completed: true,
        step: 4,
        totalSteps: 4,
        title: 'Full clinic automation cycle complete!',
        detail: 'Open the WhatsApp button above to inspect every automated alert.',
      });
    });
  }, [clearDemoTimers]);

  const handleStatusChange = (id: string, status: AppointmentStatus) => {
    clinicStorage.updateAppointmentStatus(id, status);
  };

  const handleDeleteAppointment = (id: string) => {
    clinicStorage.deleteAppointment(id);
  };

  const handleApplyDelay = (anchorId: string, deltaMinutes: number) => {
    const result = clinicStorage.applyCascadingDelay(anchorId, deltaMinutes);
    return {
      shiftedCount: result.shiftedAppointments.length,
      deltaMinutes: result.deltaMinutes,
      doctorName: result.anchorAppointment.doctorName,
    };
  };

  const handleAcceptOffer = (offerId: string) => {
    try {
      clinicStorage.acceptWaitlistOffer(offerId);
    } catch {
      // Offer already claimed
    }
  };

  const handleAddWalkIn = (payload: {
    patientName: string;
    patientPhone: string;
    serviceId: string;
    doctorId: string;
    timeSlot: string;
    note: string;
  }) => {
    clinicStorage.createAppointment({
      serviceId: payload.serviceId,
      doctorId: payload.doctorId,
      date: toLocalDateString(),
      timeSlot: payload.timeSlot,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone,
      note: payload.note,
      source: 'walk-in',
      status: 'waiting',
      skipConflictCheck: true,
    });
  };

  const handleAutopilotChange = (patch: Partial<AutopilotRules>) => {
    clinicStorage.updateAutopilotRules(patch);
  };

  const handleSaveService = (input: Omit<DentalService, 'id'> & { id?: string }) => {
    clinicStorage.saveService(input);
  };

  const handleDeleteService = (id: string) => {
    clinicStorage.deleteService(id);
  };

  const handleUpdateSettings = (patch: Partial<ClinicSettings>) => {
    clinicStorage.updateSettings(patch);
  };

  const handleExportJson = () => {
    const json = clinicStorage.exportSnapshotJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinicflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    clearDemoTimers();
    setDemoState(IDLE_DEMO);
    clinicStorage.resetDemoData({ preserveBranding: true });
  };

  const handleLogout = () => {
    clearDemoTimers();
    lockAdminSession();
    setUnlocked(false);
  };

  const todayStr = toLocalDateString();
  const todayActiveCount = appointments.filter(
    (a) => a.date === todayStr && a.status !== 'cancelled'
  ).length;

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      <Header clinicName={settings.clinicName} city={settings.city} />

      {!unlocked ? (
        <PinLogin clinicName={settings.clinicName} onSuccess={() => setUnlocked(true)} />
      ) : (
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8">
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
                Multi-Doctor Queue Command
              </h1>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Zero-touch check-in, independent room delays, waitlist backfill &amp; auto-reviews.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={runAutoDemo}
                disabled={demoState.running}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-400/45 bg-teal-500/15 px-3 py-2 text-xs font-bold text-teal-200 transition-colors hover:bg-teal-500/25 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{demoState.running ? 'Demo Running…' : 'Watch 20s Auto-Demo'}</span>
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="cf-btn-ghost py-2 text-xs"
              >
                <QrCode className="h-3.5 w-3.5 text-[#14B8A6]" />
                <span>Desk QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => setPersonalizeOpen(true)}
                className="cf-btn-ghost py-2 text-xs"
              >
                <Palette className="h-3.5 w-3.5 text-indigo-300" />
                <span>Personalize Demo</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="cf-btn-ghost py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="cf-btn-ghost py-2 text-xs"
                title="Restore all 3 rooms, waitlist & WhatsApp demo data"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Demo Data</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="cf-btn-ghost py-2 text-xs text-amber-300 hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-200"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lock</span>
              </button>
            </div>
          </div>

          <KpiCards appointments={appointments} reviewsCollectedToday={reviewsToday} />

          <AutopilotBar rules={autopilot} onChange={handleAutopilotChange} />

          <div
            role="tablist"
            aria-label="Dashboard sections"
            className="mb-6 mt-6 grid w-full grid-cols-3 rounded-xl border border-white/10 bg-[#111827] p-1 sm:inline-flex sm:w-auto"
          >
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'queue'}
              onClick={() => setActiveTab('queue')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:text-sm ${
                activeTab === 'queue'
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Live Queue</span>
              <span
                className={`hidden rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums sm:inline-flex ${
                  activeTab === 'queue'
                    ? 'bg-[#042F2E]/20 text-[#042F2E]'
                    : 'bg-white/10 text-[#CBD5E1]'
                }`}
              >
                {todayActiveCount}
              </span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'appointments'}
              onClick={() => setActiveTab('appointments')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:text-sm ${
                activeTab === 'appointments'
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Bookings</span>
              <span
                className={`hidden rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums sm:inline-flex ${
                  activeTab === 'appointments'
                    ? 'bg-[#042F2E]/20 text-[#042F2E]'
                    : 'bg-white/10 text-[#CBD5E1]'
                }`}
              >
                {appointments.length}
              </span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'services'}
              onClick={() => setActiveTab('services')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:text-sm ${
                activeTab === 'services'
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Services</span>
            </button>
          </div>

          {activeTab === 'queue' && (
            <LiveQueueBoard
              doctors={doctors}
              appointments={appointments}
              services={services.filter((s) => s.active)}
              waitlist={waitlist}
              offers={offers}
              settings={settings}
              onStatusChange={handleStatusChange}
              onApplyDelay={handleApplyDelay}
              onAcceptOffer={handleAcceptOffer}
              onAddWalkIn={handleAddWalkIn}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentTable
              appointments={appointments}
              settings={settings}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteAppointment}
            />
          )}

          {activeTab === 'services' && (
            <ServiceSlotManager
              services={services}
              settings={settings}
              onSaveService={handleSaveService}
              onDeleteService={handleDeleteService}
              onUpdateSettings={handleUpdateSettings}
            />
          )}
        </main>
      )}

      <DeskQRCodeModal
        isOpen={qrOpen}
        settings={settings}
        onClose={() => setQrOpen(false)}
      />

      <PersonalizeDemoModal
        key={personalizeOpen ? `${settings.clinicName}-${settings.city}` : 'closed'}
        isOpen={personalizeOpen}
        settings={settings}
        onSave={handleUpdateSettings}
        onClose={() => setPersonalizeOpen(false)}
      />

      <AutoDemoPill
        state={demoState}
        onStop={stopAutoDemo}
        onReplay={runAutoDemo}
        onDismiss={() => setDemoState(IDLE_DEMO)}
      />
    </div>
  );
}
