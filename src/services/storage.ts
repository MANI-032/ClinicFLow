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
  type AutopilotRules,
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
import { formatInr } from '../utils/currency';
import { formatDateReadable, formatTime12h, getRelativeDateTag } from '../utils/date';
import { getDownstreamQueueAppointments, shiftTimeSlot } from '../utils/queue';
import { findFirstAvailableDoctor, findSlotConflict } from '../utils/slots';

const KEYS = {
  appointments: 'clinicflow.v4.appointments',
  services: 'clinicflow.v4.services',
  settings: 'clinicflow.v4.settings',
  doctors: 'clinicflow.v4.doctors',
  waitlist: 'clinicflow.v4.waitlist',
  offers: 'clinicflow.v4.offers',
  alerts: 'clinicflow.v4.whatsapp_alerts',
  autopilot: 'clinicflow.v4.autopilot',
  reviewsCount: 'clinicflow.v4.reviews_today',
} as const;

export const DEFAULT_AUTOPILOT_RULES: AutopilotRules = {
  autoRemind2h: true,
  autoBackfillNoShows: true,
  autoReviewAndRecall: true,
};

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

  // Autopilot & Reviews
  getAutopilotRules(): AutopilotRules;
  updateAutopilotRules(patch: Partial<AutopilotRules>): AutopilotRules;
  getReviewsCollectedToday(): number;
  simulateFiveStarReview(alertId: string): number;

  // Mock WhatsApp Alerts
  listWhatsAppAlerts(): WhatsAppAlert[];
  pushWhatsAppAlert(alert: Omit<WhatsAppAlert, 'id' | 'sentAt' | 'read'>): WhatsAppAlert;
  markAllAlertsRead(): void;
  clearWhatsAppAlerts(): void;

  // Services
  listServices(options?: { includeInactive?: boolean }): DentalService[];
  saveService(service: Omit<DentalService, 'id'> & { id?: string }): DentalService;
  deleteService(id: string): boolean;

  // Settings & White-Label
  getSettings(): ClinicSettings;
  updateSettings(patch: Partial<ClinicSettings>): ClinicSettings;

  // Maintenance / demo utilities
  resetDemoData(options?: { preserveBranding?: boolean }): void;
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

function getSixMonthRecallLabel(): string {
  const dt = new Date();
  dt.setMonth(dt.getMonth() + 6);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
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
    if (!window.localStorage.getItem(KEYS.autopilot)) {
      safeWriteJson(KEYS.autopilot, DEFAULT_AUTOPILOT_RULES);
    }
    if (!window.localStorage.getItem(KEYS.reviewsCount)) {
      safeWriteJson(KEYS.reviewsCount, 4);
    }
  }

  private getSenderName(): string {
    const settings = this.getSettings();
    return settings.whatsappSenderName?.trim() || settings.clinicName;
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
    const settings = this.getSettings();
    const sender = this.getSenderName();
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
        senderName: sender,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `[${sender}] Hi ${firstName(appointment.patientName)}, you're checked in as a walk-in (#${appointment.bookingCode}) with ${doctor.name} (${doctor.room}). Est. turn: ${formatTime12h(appointment.timeSlot)}.`,
      });
    } else {
      this.appendAlert({
        type: 'booking',
        appointmentId: appointment.id,
        bookingCode: appointment.bookingCode,
        senderName: sender,
        recipientName: appointment.patientName,
        recipientPhone: appointment.patientPhone,
        message: `[${sender}] Hi ${firstName(appointment.patientName)}, your ${appointment.serviceName} (#${appointment.bookingCode}) with ${doctor.name} (${doctor.room}) at ${settings.clinicName} is booked for ${whenText}.`,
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
      const autopilot = this.getAutopilotRules();
      const sender = this.getSenderName();

      if (status === 'in-chair') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          senderName: sender,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `[${sender}] Hi ${firstName(record.patientName)}, ${record.doctorName} is ready for you now! Please proceed to ${record.room}.`,
        });
      } else if (status === 'confirmed') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          senderName: sender,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `[${sender}] Hi ${firstName(record.patientName)}, your slot (#${record.bookingCode}) with ${record.doctorName} (${record.room}) on ${formatDateReadable(record.date)} at ${formatTime12h(record.timeSlot)} is confirmed.`,
        });
      } else if (status === 'completed' && autopilot.autoReviewAndRecall) {
        // Automated Post-Visit Summary + 5★ Google Review + 6-Month Recall
        const recallDate = getSixMonthRecallLabel();
        this.appendAlert({
          type: 'review',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          senderName: sender,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          recallDateLabel: recallDate,
          reviewSubmitted: false,
          message: `[${sender}] Visit Summary (#${record.bookingCode})\nDoctor: ${record.doctorName} (${record.room})\nService: ${record.serviceName} · ${formatInr(record.priceInr)}\n\nHow was your visit? Tap below to leave a 5★ Google Review!\n\n6-Month Recall scheduled for ${recallDate}. We'll remind you automatically.`,
        });
      } else if (status === 'no-show' || status === 'cancelled') {
        this.appendAlert({
          type: 'status',
          appointmentId: record.id,
          bookingCode: record.bookingCode,
          senderName: sender,
          recipientName: record.patientName,
          recipientPhone: record.patientPhone,
          message: `[${sender}] Hi ${firstName(record.patientName)}, your ${formatTime12h(record.timeSlot)} slot with ${record.doctorName} was marked ${status === 'no-show' ? 'No-Show' : 'Cancelled'}. Reply anytime to rebook!`,
        });

        if (autopilot.autoBackfillNoShows) {
          this.triggerWaitlistBackfill(record);
        }
      }

      this.emitChange();
    }
    return updatedRecord;
  }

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
      const sender = this.getSenderName();
      this.appendAlert({
        type: 'delay',
        appointmentId: rec.id,
        bookingCode: rec.bookingCode,
        senderName: sender,
        recipientName: rec.patientName,
        recipientPhone: rec.patientPhone,
        delayDeltaMinutes: extraMinutes,
        previousTimeSlot: rec.originalTimeSlot,
        updatedTimeSlot: rec.timeSlot,
        message: `[${sender}] Got it, ${firstName(rec.patientName)}! We pushed your ${rec.doctorName} (${rec.room}) check-in back +${extraMinutes} min to ${formatTime12h(rec.timeSlot)}.`,
      });
      this.emitChange();
    }
    return updated;
  }

  private triggerWaitlistBackfill(freedAppt: Appointment): WaitlistOffer | null {
    const waitlist = safeReadJson<WaitlistEntry[]>(KEYS.waitlist) ?? [];
    const offers = safeReadJson<WaitlistOffer[]>(KEYS.offers) ?? [];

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

    const sender = this.getSenderName();
    this.appendAlert({
      type: 'backfill',
      waitlistOfferId: offer.id,
      senderName: sender,
      recipientName: candidate.patientName,
      recipientPhone: candidate.patientPhone,
      message: `[${sender}] Hi ${firstName(candidate.patientName)}, a ${formatTime12h(freedAppt.timeSlot)} slot with ${freedAppt.doctorName} (${freedAppt.room}) just opened up! Reply YES to claim it.`,
    });

    return offer;
  }

  acceptWaitlistOffer(offerId: string): SlotRecoveryResult {
    this.ensureSeeded();
    const offers = safeReadJson<WaitlistOffer[]>(KEYS.offers) ?? [];
    const offer = offers.find((o) => o.id === offerId);
    if (!offer) throw new Error('Waitlist offer not found.');
    if (offer.status === 'accepted') throw new Error('This slot offer was already accepted.');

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

    const sender = this.getSenderName();
    this.appendAlert({
      type: 'booking',
      appointmentId: recoveredAppt.id,
      bookingCode: recoveredAppt.bookingCode,
      senderName: sender,
      recipientName: recoveredAppt.patientName,
      recipientPhone: recoveredAppt.patientPhone,
      message: `[${sender}] Slot confirmed! Hi ${firstName(recoveredAppt.patientName)}, you've claimed the ${formatTime12h(recoveredAppt.timeSlot)} slot (#${recoveredAppt.bookingCode}) with ${recoveredAppt.doctorName} (${recoveredAppt.room}).`,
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

  applyCascadingDelay(anchorId: string, deltaMinutes: number): DelayCascadeResult {
    this.ensureSeeded();
    const current = safeReadJson<Appointment[]>(KEYS.appointments) ?? [];
    const anchor = current.find((a) => a.id === anchorId);
    if (!anchor) throw new Error('Could not find the active appointment to delay.');

    const downstream = getDownstreamQueueAppointments(current, anchor);
    const downstreamIds = new Set(downstream.map((a) => a.id));
    const sender = this.getSenderName();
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
          senderName: sender,
          recipientName: shifted.patientName,
          recipientPhone: shifted.patientPhone,
          delayDeltaMinutes: deltaMinutes,
          previousTimeSlot: prevSlot,
          updatedTimeSlot: updatedSlot,
          message: `[${sender}] Hi ${firstName(shifted.patientName)}, ${shifted.doctorName} (${shifted.room}) is running ${deltaMinutes} mins behind. Your updated slot is ${formatTime12h(updatedSlot)} (was ${formatTime12h(prevSlot)}).`,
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

  getAutopilotRules(): AutopilotRules {
    this.ensureSeeded();
    return {
      ...DEFAULT_AUTOPILOT_RULES,
      ...(safeReadJson<AutopilotRules>(KEYS.autopilot) ?? {}),
    };
  }

  updateAutopilotRules(patch: Partial<AutopilotRules>): AutopilotRules {
    const next: AutopilotRules = {
      ...this.getAutopilotRules(),
      ...patch,
    };
    safeWriteJson(KEYS.autopilot, next);

    // If Auto-Remind was just flipped ON, fire a demo reminder confirmation alert
    if (patch.autoRemind2h === true) {
      const nextWaiting = this.listAppointments().find((a) => a.status === 'waiting');
      if (nextWaiting) {
        const sender = this.getSenderName();
        this.appendAlert({
          type: 'reminder',
          appointmentId: nextWaiting.id,
          bookingCode: nextWaiting.bookingCode,
          senderName: sender,
          recipientName: nextWaiting.patientName,
          recipientPhone: nextWaiting.patientPhone,
          message: `[${sender}] 2h Auto-Reminder: Hi ${firstName(nextWaiting.patientName)}, reminder for your ${nextWaiting.serviceName} (#${nextWaiting.bookingCode}) with ${nextWaiting.doctorName} (${nextWaiting.room}) at ${formatTime12h(nextWaiting.timeSlot)}.`,
        });
      }
    }

    this.emitChange();
    return next;
  }

  getReviewsCollectedToday(): number {
    this.ensureSeeded();
    const val = safeReadJson<number>(KEYS.reviewsCount);
    return typeof val === 'number' && Number.isFinite(val) ? val : 4;
  }

  simulateFiveStarReview(alertId: string): number {
    this.ensureSeeded();
    const alerts = safeReadJson<WhatsAppAlert[]>(KEYS.alerts) ?? [];
    let incremented = false;
    const nextAlerts = alerts.map((a) => {
      if (a.id !== alertId || a.reviewSubmitted) return a;
      incremented = true;
      return { ...a, reviewSubmitted: true };
    });

    const currentCount = this.getReviewsCollectedToday();
    const nextCount = incremented ? currentCount + 1 : currentCount;
    if (incremented) {
      safeWriteJson(KEYS.alerts, nextAlerts);
      safeWriteJson(KEYS.reviewsCount, nextCount);
      this.emitChange();
    }
    return nextCount;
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
      senderName: input.senderName ?? this.getSenderName(),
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
      whatsappSenderName: stored.whatsappSenderName || stored.clinicName || DEFAULT_CLINIC_SETTINGS.whatsappSenderName,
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

  resetDemoData(options?: { preserveBranding?: boolean }): void {
    const current = this.getSettings();
    const nextSettings = options?.preserveBranding
      ? {
          ...DEFAULT_CLINIC_SETTINGS,
          clinicName: current.clinicName,
          city: current.city,
          whatsappSenderName: current.whatsappSenderName,
        }
      : DEFAULT_CLINIC_SETTINGS;

    safeWriteJson(KEYS.settings, nextSettings);
    safeWriteJson(KEYS.doctors, DEFAULT_DOCTORS);
    safeWriteJson(KEYS.services, DEFAULT_SERVICES);
    safeWriteJson(KEYS.appointments, buildSeedAppointments());
    safeWriteJson(KEYS.waitlist, buildSeedWaitlist());
    safeWriteJson(KEYS.offers, []);
    safeWriteJson(KEYS.alerts, buildSeedWhatsAppAlerts());
    safeWriteJson(KEYS.autopilot, DEFAULT_AUTOPILOT_RULES);
    safeWriteJson(KEYS.reviewsCount, 4);
    this.emitChange();
  }

  exportSnapshotJson(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        settings: this.getSettings(),
        autopilot: this.getAutopilotRules(),
        reviewsCollectedToday: this.getReviewsCollectedToday(),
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

/**
 * Supports instant white-labeling via URL query params:
 * e.g. `/?clinic=SmileCare+Dental&city=Hyderabad&sender=SmileCare`
 */
export function applyBrandingFromUrl(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const clinic = params.get('clinic')?.trim();
    const city = params.get('city')?.trim();
    const sender = params.get('sender')?.trim();
    if (!clinic && !city && !sender) return;

    const patch: Partial<ClinicSettings> = {};
    if (clinic) {
      patch.clinicName = clinic;
      patch.whatsappSenderName = sender || clinic;
    } else if (sender) {
      patch.whatsappSenderName = sender;
    }
    if (city) patch.city = city;
    clinicStorage.updateSettings(patch);
  } catch {
    // Ignore malformed URLs
  }
}

export function subscribeToClinicData(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith('clinicflow.v4.')) {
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
