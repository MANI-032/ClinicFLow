import {
  buildSeedAppointments,
  buildSeedWaitlist,
  buildSeedWhatsAppAlerts,
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_DOCTORS,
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
  type Doctor,
  type SlotRecoveryResult,
  type WaitlistEntry,
  type WaitlistOffer,
  type WhatsAppAlert,
} from '../types';
import { formatDateReadable, formatTime12h, getRelativeDateTag } from '../utils/date';
import { getDownstreamQueueAppointments, shiftTimeSlot } from '../utils/queue';
import { findFirstAvailableDoctor, findSlotConflict } from '../utils/slots';

const KEYS = {
  appointments: 'clinicflow.v3.appointments',
  services: 'clinicflow.v3.services',
  settings: 'clinicflow.v3.settings',
  doctors: 'clinicflow.v3.doctors',
  waitlist: 'clinicflow.v3.waitlist',
  offers: 'clinicflow.v3.offers',
  alerts: 'clinicflow.v3.whatsapp_alerts',
} as const;

export interface ClinicStorageAdapter {
  // Doctors
  listDoctors(): Doctor[];

  // Appointments & Multi-Doctor Queue
  listAppointments(): Appointment[];
  getAppointmentByCode(bookingCode: string): Appointment | undefined;
  createAppointment(input: CreateAppointmentInput): Appointment;
  updateAppointmentStatus(id: string, status: AppointmentStatus): Appointment | null;
  deleteAppointment(id: string): boolean;
  applyCascadingDelay(anchorId: string, deltaMinutes: number): DelayCascadeResult;
  markPatientRunningLate(id: string, extraMinutes?: number): Appointment | null;

  // Priority Waitlist & Smart Backfill
  listWaitlist(): WaitlistEntry[];
  listWaitlistOffers(): WaitlistOffer[];
  acceptWaitlistOffer(offerId: string): SlotRecoveryResult;
  addToWaitlist(input: Omit<WaitlistEntry, 'id' | 'status' | 'createdAt'>): WaitlistEntry;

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
    // Gracefully ignore storage quota errors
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
    if (!window.localStorage.getItem(KEYS.doctors)) {
      safeWriteJson(KEYS.doctors, DEFAULT_DOCTORS);
    }
    if (!window.localStorage.getItem(KEYS.services)) {
      safeWriteJson(KEYS.services, DEFAULT_SERVICES);
    }
    if (!window.localStorage.getItem(KEYS.appointments)) {
      safeWriteJson(KEYS.appointments, buildSeedAppointments());
    }
    if (!window.localStorage.getItem(KEYS.waitlist)) {
      safeWriteJson(KEYS.waitlist, buildSeedWaitlist());
    }
    if (!window.localStorage.getItem(KEYS.offers)) {
      safeWriteJson(KEYS.offers, []);
    }
    if (!window.localStorage.getItem(KEYS.alerts)) {
      safeWriteJson(KEYS.alerts, buildSeedWhatsAppAlerts());
    }
  }

  listDoctors(): Doctor[] {
    this.ensureSeeded();
    return safeReadJson<Doctor[]>(KEYS.doctors) ?? DEFAULT_DOCTORS;
  }

  listAppointments(): Appointment[] {
    this.ensureSeeded();
    const list = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    return sortAppointments(list);
  }

  getAppointmentByCode(bookingCode: string): Appointment | undefined {
    const normalized = bookingCode.trim().toUpperCase();
    return this.listAppointments().find((a) => a.bookingCode.toUpperCase() === normalized);
  }

  createAppointment(input: CreateAppointmentInput): Appointment {
    this.ensureSeeded();
    const services = this.listServices({ includeInactive: true });
    const service = services.find((s) => s.id === input.serviceId);
    if (!service) {
      throw new Error('Selected service could not be found. Please refresh and try again.');
    }

    const doctors = this.listDoctors();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];

    let assignedDoctor: Doctor | undefined;
    if (input.doctorId && input.doctorId !== 'any') {
      assignedDoctor = doctors.find((d) => d.id === input.doctorId);
      if (assignedDoctor && !input.skipConflictCheck) {
        const conflict = findSlotConflict(
          current,
          input.date,
          input.timeSlot,
          service.durationMinutes,
          undefined,
          assignedDoctor.id
        );
        if (conflict) {
          throw new SlotConflictError(
            input.date,
            input.timeSlot,
            `${assignedDoctor.shortName} is already booked at ${formatTime12h(input.timeSlot)} on ${formatDateReadable(input.date)}. Please pick another time or doctor.`
          );
        }
      }
    } else {
      assignedDoctor = input.skipConflictCheck
        ? doctors[0]
        : findFirstAvailableDoctor(doctors, current, input.date, input.timeSlot, service.durationMinutes);
      if (!assignedDoctor) {
        throw new SlotConflictError(
          input.date,
          input.timeSlot,
          `All doctors are booked at ${formatTime12h(input.timeSlot)} on ${formatDateReadable(input.date)}. Please pick another time.`
        );
      }
    }

    const doctor = assignedDoctor ?? doctors[0];
    const nowIso = new Date().toISOString();
    const source = input.source ?? 'online';
    const status: AppointmentStatus = input.status ?? 'waiting';

    const appointment: Appointment = {
      id: generateId('apt'),
      bookingCode: generateBookingCode(),
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceInr: service.priceInr,
      doctorId: doctor.id,
      doctorName: doctor.name,
      room: doctor.room,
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

    safeWriteJson(KEYS.appointments, [appointment, ...current]);

    const relTag = getRelativeDateTag(appointment.date);
    const whenText = relTag
      ? `${relTag.toLowerCase()} at ${formatTime12h(appointment.timeSlot)}`
      : `${formatDateReadable(appointment.date)} at ${formatTime12h(appointment.timeSlot)}`;

    if (source === 'walk-in') {
      this.appendAlert({
        type: 'walk-in',
        appointmentId: appointment.id,
        bookingCode: appointment.bookingCode,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `Hi ${firstName(appointment.patientName)}, you're checked in as a walk-in (#${appointment.bookingCode}) with ${doctor.name} (${doctor.room}). Est. turn: ${formatTime12h(appointment.timeSlot)}.`,
      });
    } else {
      this.appendAlert({
        type: 'booking',
        appointmentId: appointment.id,
        bookingCode: appointment.bookingCode,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `Hi ${firstName(appointment.patientName)}, your ${appointment.serviceName} (#${appointment.bookingCode}) with ${doctor.name} (${doctor.room}) is booked for ${whenText}.`,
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
      const record: Appointment = updatedRecord;

      if (status === 'in-chair') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, ${record.doctorName} is ready for you now! Please proceed to ${record.room}.`,
        });
      } else if (status === 'confirmed') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, your slot (#${record.bookingCode}) with ${record.doctorName} (${record.room}) on ${formatDateReadable(record.date)} at ${formatTime12h(record.timeSlot)} is confirmed.`,
        });
      } else if (status === 'no-show' || status === 'cancelled') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `Hi ${firstName(record.patientName)}, your ${formatTime12h(record.timeSlot)} slot with ${record.doctorName} was marked ${status === 'no-show' ? 'No-Show' : 'Cancelled'}. Reply anytime to rebook!`,
        });

        // SMART BACKFILL ENGINE: Offer freed slot to top matching waitlisted patient
        this.triggerWaitlistBackfill(record);
      }

      this.emitChange();
    }
    return updatedRecord;
  }

  /**
   * Patient-initiated "I'm Running Late" action from /track
   */
  markPatientRunningLate(id: string, extraMinutes = 10): Appointment | null {
    this.ensureSeeded();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    let updated: Appointment | null = null;
    const next = current.map((item) => {
      if (item.id !== id) return item;
      const prev = item.timeSlot;
      const shifted = shiftTimeSlot(item.timeSlot, extraMinutes);
      updated = {
        ...item,
        originalTimeSlot: item.originalTimeSlot ?? prev,
        timeSlot: shifted,
        delayMinutes: (item.delayMinutes ?? 0) + extraMinutes,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    });

    if (updated) {
      safeWriteJson(KEYS.appointments, next);
      const rec: Appointment = updated;
      this.appendAlert({
        type: 'delay',
        appointmentId: rec.id,
        bookingCode: rec.bookingCode,
        recipientName: rec.patientName,
        recipientPhone: rec.patientPhone,
        delayDeltaMinutes: extraMinutes,
        previousTimeSlot: rec.originalTimeSlot,
        updatedTimeSlot: rec.timeSlot,
        message: `Got it, ${firstName(rec.patientName)}! We pushed your ${rec.doctorName} (${rec.room}) check-in back +${extraMinutes} min to ${formatTime12h(rec.timeSlot)}.`,
      });
      this.emitChange();
    }
    return updated;
  }

  /**
   * Smart Backfill Engine: finds best waitlisted patient for a freed slot & sends offer.
   */
  private triggerWaitlistBackfill(freedAppt: Appointment): WaitlistOffer | null {
    const waitlist = safeReadJson<WaitlistEntry[]>(KEYS.waitlist) ?? [];
    const offers = safeReadJson<WaitlistOffer[]>(KEYS.offers) ?? [];

    // Prefer exact doctor match first, then flexible ("any doctor")
    const candidate =
      waitlist.find((w) => w.status === 'waiting' && w.preferredDoctorId === freedAppt.doctorId) ??
      waitlist.find((w) => w.status === 'waiting' && !w.preferredDoctorId) ??
      waitlist.find((w) => w.status === 'waiting');

    if (!candidate) return null;

    const offer: WaitlistOffer = {
      id: generateId('off'),
      waitlistEntryId: candidate.id,
      patientName: candidate.patientName,
      patientPhone: candidate.patientPhone,
      sourceAppointmentId: freedAppt.id,
      freedDate: freedAppt.date,
      freedTimeSlot: freedAppt.timeSlot,
      doctorId: freedAppt.doctorId,
      doctorName: freedAppt.doctorName,
      room: freedAppt.room,
      serviceId: candidate.serviceId,
      serviceName: candidate.serviceName,
      durationMinutes: candidate.durationMinutes,
      priceInr: candidate.priceInr,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const nextWaitlist = waitlist.map((w) =>
      w.id === candidate.id ? { ...w, status: 'offered' as const } : w
    );
    safeWriteJson(KEYS.waitlist, nextWaitlist);
    safeWriteJson(KEYS.offers, [offer, ...offers]);

    this.appendAlert({
      type: 'backfill',
      waitlistOfferId: offer.id,
      recipientName: candidate.patientName,
      recipientPhone: candidate.patientPhone,
      message: `Hi ${firstName(candidate.patientName)}, a ${formatTime12h(freedAppt.timeSlot)} slot with ${freedAppt.doctorName} (${freedAppt.room}) just opened up! Reply YES to claim it.`,
    });

    return offer;
  }

  /**
   * Simulates the waitlisted patient accepting the offered slot:
   * inserts them directly into the freed slot, updates waitlist, and triggers recovery toast!
   */
  acceptWaitlistOffer(offerId: string): SlotRecoveryResult {
    this.ensureSeeded();
    const offers = safeReadJson<WaitlistOffer[]>(KEYS.offers) ?? [];
    const offer = offers.find((o) => o.id === offerId);
    if (!offer) {
      throw new Error('Waitlist offer not found.');
    }
    if (offer.status === 'accepted') {
      throw new Error('This slot offer was already accepted.');
    }

    const appointments = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    const waitlist = safeReadJson<WaitlistEntry[]>(KEYS.waitlist) ?? [];
    const nowIso = new Date().toISOString();

    const recoveredAppt: Appointment = {
      id: generateId('apt'),
      bookingCode: generateBookingCode(),
      serviceId: offer.serviceId,
      serviceName: offer.serviceName,
      durationMinutes: offer.durationMinutes,
      priceInr: offer.priceInr,
      doctorId: offer.doctorId,
      doctorName: offer.doctorName,
      room: offer.room,
      date: offer.freedDate,
      timeSlot: offer.freedTimeSlot,
      patientName: offer.patientName,
      patientPhone: offer.patientPhone,
      note: 'Backfilled from Priority Waitlist',
      status: 'waiting',
      source: 'whatsapp',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextOffer: WaitlistOffer = { ...offer, status: 'accepted' };

    safeWriteJson(KEYS.appointments, [recoveredAppt, ...appointments]);
    safeWriteJson(
      KEYS.offers,
      offers.map((o) => (o.id === offerId ? nextOffer : o))
    );
    safeWriteJson(
      KEYS.waitlist,
      waitlist.map((w) => (w.id === offer.waitlistEntryId ? { ...w, status: 'claimed' as const } : w))
    );

    this.appendAlert({
      type: 'booking',
      appointmentId: recoveredAppt.id,
      bookingCode: recoveredAppt.bookingCode,
      recipientName: recoveredAppt.patientName,
      recipientPhone: recoveredAppt.patientPhone,
      message: `Slot confirmed! Hi ${firstName(recoveredAppt.patientName)}, you've claimed the ${formatTime12h(recoveredAppt.timeSlot)} slot (#${recoveredAppt.bookingCode}) with ${recoveredAppt.doctorName} (${recoveredAppt.room}).`,
    });

    const result: SlotRecoveryResult = {
      appointment: recoveredAppt,
      offer: nextOffer,
      recoveredInr: offer.priceInr,
    };

    window.dispatchEvent(new CustomEvent('clinicflow:slot-recovered', { detail: result }));
    this.emitChange();
    return result;
  }

  /**
   * Independent Per-Doctor Cascading Delay Engine:
   * Only shifts downstream waiting appointments belonging to the SAME doctorId & date!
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
    const nowIso = new Date().toISOString();

    const shiftedAppointments: Appointment[] = [];
    const alertsSent: WhatsAppAlert[] = [];
    let updatedAnchor: Appointment = anchor;

    const next = current.map((item) => {
      if (item.id === anchor.id) {
        updatedAnchor = {
          ...item,
          delayMinutes: (item.delayMinutes ?? 0) + deltaMinutes,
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
          bookingCode: shifted.bookingCode,
          recipientName: shifted.patientName,
          recipientPhone: shifted.patientPhone,
          delayDeltaMinutes: deltaMinutes,
          previousTimeSlot: prevSlot,
          updatedTimeSlot: updatedSlot,
          message: `Hi ${firstName(shifted.patientName)}, ${shifted.doctorName} (${shifted.room}) is running ${deltaMinutes} mins behind. Your updated slot is ${formatTime12h(updatedSlot)} (was ${formatTime12h(prevSlot)}).`,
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

  listWaitlist(): WaitlistEntry[] {
    this.ensureSeeded();
    return safeReadJson<WaitlistEntry[]>(KEYS.waitlist) ?? [];
  }

  listWaitlistOffers(): WaitlistOffer[] {
    this.ensureSeeded();
    return safeReadJson<WaitlistOffer[]>(KEYS.offers) ?? [];
  }

  addToWaitlist(input: Omit<WaitlistEntry, 'id' | 'status' | 'createdAt'>): WaitlistEntry {
    this.ensureSeeded();
    const list = safeReadJson<WaitlistEntry[]>(KEYS.waitlist) ?? [];
    const entry: WaitlistEntry = {
      ...input,
      id: generateId('wl'),
      status: 'waiting',
      createdAt: new Date().toISOString(),
    };
    safeWriteJson(KEYS.waitlist, [entry, ...list]);
    this.emitChange();
    return entry;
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
    safeWriteJson(KEYS.doctors, DEFAULT_DOCTORS);
    safeWriteJson(KEYS.services, DEFAULT_SERVICES);
    safeWriteJson(KEYS.appointments, buildSeedAppointments());
    safeWriteJson(KEYS.waitlist, buildSeedWaitlist());
    safeWriteJson(KEYS.offers, []);
    safeWriteJson(KEYS.alerts, buildSeedWhatsAppAlerts());
    this.emitChange();
  }

  exportSnapshotJson(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        settings: this.getSettings(),
        doctors: this.listDoctors(),
        services: this.listServices({ includeInactive: true }),
        appointments: this.listAppointments(),
        waitlist: this.listWaitlist(),
        waitlistOffers: this.listWaitlistOffers(),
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

export function subscribeToClinicData(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith('clinicflow.v3.')) {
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
