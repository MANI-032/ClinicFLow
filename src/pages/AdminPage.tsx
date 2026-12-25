import { useEffect, useState } from 'react';
import {
  CalendarRange,
  Download,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { AppointmentTable } from '../components/admin/AppointmentTable';
import { KpiCards } from '../components/admin/KpiCards';
import { LiveQueueBoard } from '../components/admin/LiveQueueBoard';
import { PinLogin } from '../components/admin/PinLogin';
import { ServiceSlotManager } from '../components/admin/ServiceSlotManager';
import { Header } from '../components/ui/Header';
import { isAdminAuthenticated, lockAdminSession } from '../services/auth';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type {
  Appointment,
  AppointmentStatus,
  ClinicSettings,
  DentalService,
  Doctor,
  WaitlistEntry,
  WaitlistOffer,
} from '../types';
import { toLocalDateString } from '../utils/date';

type AdminTab = 'queue' | 'appointments' | 'services';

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

  useEffect(() => {
    const refresh = () => {
      setSettings(clinicStorage.getSettings());
      setDoctors(clinicStorage.listDoctors());
      setServices(clinicStorage.listServices({ includeInactive: true }));
      setAppointments(clinicStorage.listAppointments());
      setWaitlist(clinicStorage.listWaitlist());
      setOffers(clinicStorage.listWaitlistOffers());
    };
    return subscribeToClinicData(refresh);
  }, []);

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
    clinicStorage.resetDemoData();
  };

  const handleLogout = () => {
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
        <main className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 sm:pt-8">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
                Multi-Doctor Queue Command
              </h1>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Manage 3 specialist rooms, independent delays, waitlist backfill, and live WhatsApp
                alerts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="cf-btn-ghost py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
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
                <span>Lock</span>
              </button>
            </div>
          </div>

          <KpiCards appointments={appointments} />

          <div
            role="tablist"
            aria-label="Dashboard sections"
            className="mb-6 mt-7 grid w-full grid-cols-3 rounded-xl border border-white/10 bg-[#111827] p-1 sm:inline-flex sm:w-auto"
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
    </div>
  );
}
