export type AppointmentStatus =
  | 'waiting'
  | 'in-chair'
  | 'completed'
  | 'no-show'
  | 'pending'
  | 'confirmed'
  | 'cancelled';

export type AppointmentSource = 'online' | 'walk-in' | 'whatsapp';

export interface Doctor {
  id: string;
  name: string;
  shortName: string;
  department: string;
  room: string;
  specialties: string[];
  accentColor: 'teal' | 'indigo' | 'emerald';
  defaultServiceIds: string[];
}

export interface DentalService {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceInr: number;
  category: 'Preventive' | 'Restorative' | 'Cosmetic' | 'Emergency' | 'Orthodontics';
  popular?: boolean;
  active: boolean;
}

export interface Appointment {
  id: string;
  bookingCode: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  priceInr: number;
  doctorId: string;
  doctorName: string;
  room: string;
  date: string; // YYYY-MM-DD (local date)
  timeSlot: string; // HH:mm (24-hour format) — current estimated start time
  originalTimeSlot?: string; // HH:mm before any cascading delay shift
  delayMinutes?: number; // Cumulative delay shift applied in minutes
  patientName: string;
  patientPhone: string;
  note?: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export type WaitlistStatus = 'waiting' | 'offered' | 'claimed';

export interface WaitlistEntry {
  id: string;
  patientName: string;
  patientPhone: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  priceInr: number;
  preferredDoctorId?: string; // undefined = any doctor
  note?: string;
  status: WaitlistStatus;
  createdAt: string;
}

export interface WaitlistOffer {
  id: string;
  waitlistEntryId: string;
  patientName: string;
  patientPhone: string;
  sourceAppointmentId: string;
  freedDate: string;
  freedTimeSlot: string;
  doctorId: string;
  doctorName: string;
  room: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  priceInr: number;
  status: 'pending' | 'accepted' | 'expired';
  createdAt: string;
}

export type WhatsAppAlertType =
  | 'booking'
  | 'walk-in'
  | 'delay'
  | 'status'
  | 'reminder'
  | 'backfill'
  | 'review';

export interface WhatsAppAlert {
  id: string;
  type: WhatsAppAlertType;
  appointmentId?: string;
  bookingCode?: string;
  recipientName: string;
  recipientPhone: string;
  senderName?: string;
  message: string;
  sentAt: string; // ISO string
  delayDeltaMinutes?: number;
  previousTimeSlot?: string;
  updatedTimeSlot?: string;
  waitlistOfferId?: string;
  reviewSubmitted?: boolean;
  recallDateLabel?: string;
  read: boolean;
}

export type DayOfWeek = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface WorkingDayConfig {
  enabled: boolean;
  open: string; // HH:mm
  close: string; // HH:mm
  breakStart?: string; // HH:mm
  breakEnd?: string; // HH:mm
}

export interface AutopilotRules {
  autoRemind2h: boolean;
  autoBackfillNoShows: boolean;
  autoReviewAndRecall: boolean;
}

export interface ClinicSettings {
  clinicName: string;
  tagline: string;
  address: string;
  city: string;
  phoneDisplay: string;
  whatsappNumber: string; // Digits only with country code
  whatsappSenderName: string;
  doctorName: string;
  slotIntervalMinutes: number;
  adminPin: string; // Demo PIN: '1234'
  workingHours: Record<DayOfWeek, WorkingDayConfig>;
}

export interface CreateAppointmentInput {
  serviceId: string;
  doctorId?: string; // undefined / 'any' resolves automatically
  date: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  note?: string;
  source?: AppointmentSource;
  status?: AppointmentStatus;
  skipConflictCheck?: boolean;
}

export interface DelayCascadeResult {
  anchorAppointment: Appointment;
  shiftedAppointments: Appointment[];
  alertsSent: WhatsAppAlert[];
  deltaMinutes: number;
}

export interface SlotRecoveryResult {
  appointment: Appointment;
  offer: WaitlistOffer;
  recoveredInr: number;
}

export class SlotConflictError extends Error {
  public readonly date: string;
  public readonly timeSlot: string;

  constructor(date: string, timeSlot: string, message?: string) {
    super(
      message ??
        `The ${timeSlot} slot on ${date} was just booked by another patient. Please choose a different time.`
    );
    this.name = 'SlotConflictError';
    this.date = date;
    this.timeSlot = timeSlot;
  }
}

export interface TimeSlotOption {
  time: string; // HH:mm
  label: string; // e.g. "10:30 AM"
  status: 'available' | 'booked' | 'past';
  reason?: string;
  doctorId?: string;
}
