import {
  buildSeedAppointments,
  buildSeedWhatsAppAlerts,
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_SERVICES,
} from '../data/seed';
import {
  SlotConflictError,
  type Appointment,
  type AppointmentStatus,
  type ClinicSettings,
  type CreateAppointmentInput,
  type DelayCascadeResult,
  type DentalService,
  type WhatsAppAlert,
} from '../types';
import { formatDateReadable, formatTime12h, getRelativeDateTag } from '../utils/date';
import { getDownstreamQueueAppointments, shiftTimeSlot } from '../utils/queue';
import { findSlotConflict } from '../utils/slots';

/**
 * Storage Keys used by the v1 localStorage adapter.
 */
const KEYS = {
  appointments: 'clinicflow.v2.appointments',
  services: 'clinicflow.v2.services',
  settings: 'clinicflow.v2.settings',
  alerts: 'clinicflow.v2.whatsapp_alerts',
} as const;

/**
 * Clean repository contract so localStorage can be swapped for Supabase later
 * without changing any UI component code.
 */
export interface ClinicStorageAdapter {
  // Appointments & Queue
  listAppointments(): Appointment[];
  getAppointmentsByDate(date: string): Appointment[];
  createAppointment(input: CreateAppointmentInput): Appointment;
  updateAppointmentStatus(id: string, status: AppointmentStatus): Appointment | null;
  deleteAppointment(id: string): boolean;
  applyCascadingDelay(anchorId: string, deltaMinutes: number): DelayCascadeResult;

  // Mock WhatsApp Alerts
  listWhatsAppAlerts(): WhatsAppAlert[];
  pushWhatsAppAlert(alert: Omit<WhatsAppAlert, 'id' | 'sentAt' | 'read'>): WhatsAppAlert;
  markAllAlertsRead(): void;
  clearWhatsAppAlerts(): void;

  // Services
  listServices(options?: { includeInactive?: boolean }): DentalService[];
  saveService(service: Omit<DentalService, 'id'> & { id?: string }): DentalService;
  deleteService(id: string): boolean;

  // Settings
  getSettings(): ClinicSettings;
  updateSettings(patch: Partial<ClinicSettings>): ClinicSettings;

  // Maintenance / demo utilities
  resetDemoData(): void;
  exportSnapshotJson(): string;
}

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota errors in restricted browsing modes
  }
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function generateBookingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `CF-${num}`;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function sortAppointments(items: Appointment[]): Appointment[] {
  return [...items].sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date);
    if (dateDiff !== 0) return dateDiff;
    return a.timeSlot.localeCompare(b.timeSlot);
  });
}

class LocalStorageClinicAdapter implements ClinicStorageAdapter {
  private ensureSeeded(): void {
    if (!window.localStorage.getItem(KEYS.settings)) {
      safeWriteJson(KEYS.settings, DEFAULT_CLINIC_SETTINGS);
    }
    if (!window.localStorage.getItem(KEYS.services)) {
      safeWriteJson(KEYS.services, DEFAULT_SERVICES);
    }
    if (!window.localStorage.getItem(KEYS.appointments)) {
      safeWriteJson(KEYS.appointments, buildSeedAppointments());
    }
    if (!window.localStorage.getItem(KEYS.alerts)) {
      safeWriteJson(KEYS.alerts, buildSeedWhatsAppAlerts());
    }
  }

  listAppointments(): Appointment[] {
    this.ensureSeeded();
    const list = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    return sortAppointments(list);
  }

  getAppointmentsByDate(date: string): Appointment[] {
    return this.listAppointments().filter((a) => a.date === date);
  }

  createAppointment(input: CreateAppointmentInput): Appointment {
    this.ensureSeeded();
    const services = this.listServices({ includeInactive: true });
    const service = services.find((s) => s.id === input.serviceId);
    if (!service) {
      throw new Error('Selected service could not be found. Please refresh and try again.');
    }

    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];

    if (!input.skipConflictCheck) {
      const conflict = findSlotConflict(
        current,
        input.date,
        input.timeSlot,
        service.durationMinutes
      );

      if (conflict) {
        throw new SlotConflictError(
          input.date,
          input.timeSlot,
          `Sorry, the ${formatTime12h(input.timeSlot)} slot on ${formatDateReadable(input.date)} is already reserved. Please select another available time.`
        );
      }
    }

    const nowIso = new Date().toISOString();
    const source = input.source ?? 'online';
    const status: AppointmentStatus =
      input.status ?? (source === 'walk-in' ? 'waiting' : 'waiting');

    const appointment: Appointment = {
      id: generateId('apt'),
      bookingCode: generateBookingCode(),
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceInr: service.priceInr,
      date: input.date,
      timeSlot: input.timeSlot,
      patientName: input.patientName.trim(),
      patientPhone: input.patientPhone.trim(),
      note: input.note?.trim() || undefined,
      status,
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const updated = [appointment, ...current];
    safeWriteJson(KEYS.appointments, updated);

    const settings = this.getSettings();
    const relTag = getRelativeDateTag(appointment.date);
    const whenText = relTag
      ? `${relTag.toLowerCase()} at ${formatTime12h(appointment.timeSlot)}`
      : `${formatDateReadable(appointment.date)} at ${formatTime12h(appointment.timeSlot)}`;

    if (source === 'walk-in') {
      this.appendAlert({
        type: 'walk-in',
        appointmentId: appointment.id,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `Hi ${firstName(appointment.patientName)}, you're checked in as a walk-in (#${appointment.bookingCode}) for ${appointment.serviceName} at ${settings.clinicName}. Estimated turn: ${formatTime12h(appointment.timeSlot)}. We'll notify you if anything shifts!`,
      });
    } else {
      this.appendAlert({
        type: 'booking',
        appointmentId: appointment.id,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `Hi ${firstName(appointment.patientName)}, your ${appointment.serviceName} booking (#${appointment.bookingCode}) at ${settings.clinicName} is confirmed for ${whenText}. We'll send live updates if your slot shifts.`,
      });
    }

    this.emitChange();
    return appointment;
  }

  updateAppointmentStatus(id: string, status: AppointmentStatus): Appointment | null {
    this.ensureSeeded();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    let updatedRecord: Appointment | null = null;
    let previousStatus: AppointmentStatus | null = null;

    const next = current.map((item) => {
      if (item.id !== id) return item;
      previousStatus = item.status;
      updatedRecord = {
        ...item,
        status,
        updatedAt: new Date().toISOString(),
      };
      return updatedRecord;
    });

    if (updatedRecord && previousStatus !== status) {
      safeWriteJson(KEYS.appointments, next);
      const settings = this.getSettings();
      const record: Appointment = updatedRecord;

      if (status === 'in-chair') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, ${settings.doctorName} is ready for you now! Please step into the clinic chair.`,
        });
      } else if (status === 'confirmed') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, your slot for ${record.serviceName} on ${formatDateReadable(record.date)} at ${formatTime12h(record.timeSlot)} is confirmed. See you soon!`,
        });
      } else if (status === 'no-show') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, we missed you for your ${formatTime12h(record.timeSlot)} appointment at ${settings.clinicName}. Reply here anytime to rebook!`,
        });
      }

      this.emitChange();
    }
    return updatedRecord;
  }

  /**
   * Cascading Delay Engine:
   * Shifts every downstream active appointment in the same day's queue forward by `deltaMinutes`,
   * preserving `originalTimeSlot`, and automatically pushes individual WhatsApp delay alerts.
   */
  applyCascadingDelay(anchorId: string, deltaMinutes: number): DelayCascadeResult {
    this.ensureSeeded();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    const anchor = current.find((a) => a.id === anchorId);
    if (!anchor) {
      throw new Error('Could not find the active appointment to delay.');
    }

    const downstream = getDownstreamQueueAppointments(current, anchor);
    const downstreamIds = new Set(downstream.map((a) => a.id));
    const settings = this.getSettings();
    const nowIso = new Date().toISOString();

    const shiftedAppointments: Appointment[] = [];
    const alertsSent: WhatsAppAlert[] = [];
    let updatedAnchor: Appointment = anchor;

    const next = current.map((item) => {
      if (item.id === anchor.id) {
        const nextDelay = (item.delayMinutes ?? 0) + deltaMinutes;
        updatedAnchor = {
          ...item,
          delayMinutes: nextDelay,
          originalTimeSlot: item.originalTimeSlot ?? item.timeSlot,
          updatedAt: nowIso,
        };
        return updatedAnchor;
      }

      if (downstreamIds.has(item.id)) {
        const prevSlot = item.timeSlot;
        const updatedSlot = shiftTimeSlot(item.timeSlot, deltaMinutes);
        const totalDelay = (item.delayMinutes ?? 0) + deltaMinutes;

        const shifted: Appointment = {
          ...item,
          originalTimeSlot: item.originalTimeSlot ?? prevSlot,
          timeSlot: updatedSlot,
          delayMinutes: totalDelay,
          updatedAt: nowIso,
        };
        shiftedAppointments.push(shifted);

        const alert = this.appendAlert({
          type: 'delay',
          appointmentId: shifted.id,
          recipientName: shifted.patientName,
          recipientPhone: shifted.patientPhone,
          delayDeltaMinutes: deltaMinutes,
          previousTimeSlot: prevSlot,
          updatedTimeSlot: updatedSlot,
          message: `Hi ${firstName(shifted.patientName)}, ${settings.doctorName} is running ${deltaMinutes} mins behind schedule. Your updated slot is ${formatTime12h(updatedSlot)} (was ${formatTime12h(prevSlot)}). Thanks for your patience!`,
        });
        alertsSent.push(alert);

        return shifted;
      }

      return item;
    });

    safeWriteJson(KEYS.appointments, next);
    this.emitChange();

    return {
      anchorAppointment: updatedAnchor,
      shiftedAppointments,
      alertsSent,
      deltaMinutes,
    };
  }

  deleteAppointment(id: string): boolean {
    this.ensureSeeded();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    const next = current.filter((item) => item.id !== id);
    if (next.length === current.length) return false;
    safeWriteJson(KEYS.appointments, next);
    this.emitChange();
    return true;
  }

  listWhatsAppAlerts(): WhatsAppAlert[] {
    this.ensureSeeded();
    const alerts = safeReadJson<WhatsAppAlert[]>(KEYS.alerts) ?? [];
    return [...alerts].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  }

  pushWhatsAppAlert(input: Omit<WhatsAppAlert, 'id' | 'sentAt' | 'read'>): WhatsAppAlert {
    this.ensureSeeded();
    const alert = this.appendAlert(input);
    this.emitChange();
    return alert;
  }

  markAllAlertsRead(): void {
    this.ensureSeeded();
    const alerts = safeReadJson<WhatsAppAlert[]>(KEYS.alerts) ?? [];
    if (!alerts.some((a) => !a.read)) return;
    safeWriteJson(
      KEYS.alerts,
      alerts.map((a) => (a.read ? a : { ...a, read: true }))
    );
    this.emitChange();
  }

  clearWhatsAppAlerts(): void {
    safeWriteJson(KEYS.alerts, []);
    this.emitChange();
  }

  private appendAlert(input: Omit<WhatsAppAlert, 'id' | 'sentAt' | 'read'>): WhatsAppAlert {
    const existing = safeReadJson<WhatsAppAlert[]>(KEYS.alerts) ?? [];
    const alert: WhatsAppAlert = {
      ...input,
      id: generateId('wa'),
      sentAt: new Date().toISOString(),
      read: false,
    };
    // Keep most recent 60 alerts so localStorage stays lightweight
    safeWriteJson(KEYS.alerts, [alert, ...existing].slice(0, 60));
    window.dispatchEvent(new CustomEvent('clinicflow:whatsapp-alert', { detail: alert }));
    return alert;
  }

  listServices(options?: { includeInactive?: boolean }): DentalService[] {
    this.ensureSeeded();
    const services = safeReadJson<DentalService[]>(KEYS.services) ?? [];
    return options?.includeInactive ? services : services.filter((s) => s.active);
  }

  saveService(input: Omit<DentalService, 'id'> & { id?: string }): DentalService {
    this.ensureSeeded();
    const current = safeReadJson<DentalService[]>(KEYS.services) ?? [];
    const existingIndex = input.id ? current.findIndex((s) => s.id === input.id) : -1;

    const saved: DentalService = {
      ...input,
      id: existingIndex >= 0 ? current[existingIndex].id : generateId('srv'),
      name: input.name.trim(),
      description: input.description.trim(),
      durationMinutes: Math.max(15, Math.round(Number(input.durationMinutes) || 30)),
      priceInr: Math.max(0, Math.round(Number(input.priceInr) || 0)),
    };

    const next =
      existingIndex >= 0
        ? current.map((item, idx) => (idx === existingIndex ? saved : item))
        : [...current, saved];

    safeWriteJson(KEYS.services, next);
    this.emitChange();
    return saved;
  }

  deleteService(id: string): boolean {
    this.ensureSeeded();
    const current = safeReadJson<DentalService[]>(KEYS.services) ?? [];
    const next = current.filter((s) => s.id !== id);
    if (next.length === current.length) return false;
    safeWriteJson(KEYS.services, next);
    this.emitChange();
    return true;
  }

  getSettings(): ClinicSettings {
    this.ensureSeeded();
    const stored = safeReadJson<ClinicSettings>(KEYS.settings);
    if (!stored) return DEFAULT_CLINIC_SETTINGS;
    return {
      ...DEFAULT_CLINIC_SETTINGS,
      ...stored,
      workingHours: {
        ...DEFAULT_CLINIC_SETTINGS.workingHours,
        ...(stored.workingHours ?? {}),
      },
    };
  }

  updateSettings(patch: Partial<ClinicSettings>): ClinicSettings {
    const current = this.getSettings();
    const next: ClinicSettings = {
      ...current,
      ...patch,
      workingHours: patch.workingHours
        ? { ...current.workingHours, ...patch.workingHours }
        : current.workingHours,
    };
    safeWriteJson(KEYS.settings, next);
    this.emitChange();
    return next;
  }

  resetDemoData(): void {
    safeWriteJson(KEYS.settings, DEFAULT_CLINIC_SETTINGS);
    safeWriteJson(KEYS.services, DEFAULT_SERVICES);
    safeWriteJson(KEYS.appointments, buildSeedAppointments());
    safeWriteJson(KEYS.alerts, buildSeedWhatsAppAlerts());
    this.emitChange();
  }

  exportSnapshotJson(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        settings: this.getSettings(),
        services: this.listServices({ includeInactive: true }),
        appointments: this.listAppointments(),
        whatsappAlerts: this.listWhatsAppAlerts(),
      },
      null,
      2
    );
  }

  private emitChange(): void {
    window.dispatchEvent(new CustomEvent('clinicflow:data-updated'));
  }
}

export const clinicStorage: ClinicStorageAdapter = new LocalStorageClinicAdapter();

/**
 * Subscribe to both same-tab mutations and cross-tab localStorage updates.
 */
export function subscribeToClinicData(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith('clinicflow.v2.')) {
      callback();
    }
  };
  const onCustom = () => callback();

  window.addEventListener('storage', onStorage);
  window.addEventListener('clinicflow:data-updated', onCustom);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('clinicflow:data-updated', onCustom);
  };
}
