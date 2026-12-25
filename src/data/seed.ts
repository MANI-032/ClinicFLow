import type {
  Appointment,
  ClinicSettings,
  DentalService,
  WhatsAppAlert,
} from '../types';
import { addDaysToDateString, formatTime12h, minutesToTime, toLocalDateString } from '../utils/date';

export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  clinicName: 'Aurelia Dental Studio',
  tagline: 'Modern, painless dentistry with transparent pricing and instant WhatsApp scheduling.',
  address: '2nd Floor, Lotus Square, 100 Feet Road, Indiranagar',
  city: 'Bengaluru',
  phoneDisplay: '+91 98450 24190',
  whatsappNumber: '919845024190',
  doctorName: 'Dr. Kavya Nair',
  slotIntervalMinutes: 30,
  adminPin: '1234',
  workingHours: {
    mon: { enabled: true, open: '09:30', close: '20:00', breakStart: '13:30', breakEnd: '14:30' },
    tue: { enabled: true, open: '09:30', close: '20:00', breakStart: '13:30', breakEnd: '14:30' },
    wed: { enabled: true, open: '09:30', close: '20:00', breakStart: '13:30', breakEnd: '14:30' },
    thu: { enabled: true, open: '09:30', close: '20:00', breakStart: '13:30', breakEnd: '14:30' },
    fri: { enabled: true, open: '09:30', close: '20:00', breakStart: '13:30', breakEnd: '14:30' },
    sat: { enabled: true, open: '10:00', close: '18:00', breakStart: '13:30', breakEnd: '14:00' },
    sun: { enabled: true, open: '10:00', close: '17:00' },
  },
};

export const DEFAULT_SERVICES: DentalService[] = [
  {
    id: 'srv-consultation',
    name: 'Dental Consultation & Checkup',
    description: 'Comprehensive oral exam, digital X-ray screening, and personalized treatment plan.',
    durationMinutes: 30,
    priceInr: 500,
    category: 'Preventive',
    popular: true,
    active: true,
  },
  {
    id: 'srv-cleaning',
    name: 'Scaling & Polishing (Cleaning)',
    description: 'Ultrasonic tartar removal and stain polishing for fresher breath and healthier gums.',
    durationMinutes: 45,
    priceInr: 1500,
    category: 'Preventive',
    popular: true,
    active: true,
  },
  {
    id: 'srv-root-canal',
    name: 'Root Canal Treatment (RCT)',
    description: 'Single-sitting painless rotary endodontics under local anesthesia with apex locator.',
    durationMinutes: 60,
    priceInr: 5500,
    category: 'Restorative',
    popular: true,
    active: true,
  },
  {
    id: 'srv-whitening',
    name: 'In-Office Teeth Whitening',
    description: 'Clinical LED whitening session delivering up to 3–4 shades brighter teeth safely.',
    durationMinutes: 60,
    priceInr: 6500,
    category: 'Cosmetic',
    active: true,
  },
  {
    id: 'srv-filling',
    name: 'Tooth-Coloured Composite Filling',
    description: 'Seamless nano-hybrid resin restoration matching your natural enamel shade.',
    durationMinutes: 30,
    priceInr: 1800,
    category: 'Restorative',
    active: true,
  },
  {
    id: 'srv-emergency',
    name: 'Emergency Pain Relief',
    description: 'Priority chairside relief for acute toothache, swelling, chipped tooth, or lost crown.',
    durationMinutes: 30,
    priceInr: 900,
    category: 'Emergency',
    active: true,
  },
  {
    id: 'srv-aligner',
    name: 'Clear Aligner Scan & Consult',
    description: '3D digital smile simulation and custom invisible aligner timeline review.',
    durationMinutes: 45,
    priceInr: 1200,
    category: 'Orthodontics',
    active: true,
  },
];

/**
 * Picks realistic anchor start time for today's live demo queue:
 * uses the nearest 30-min block clamped to [10:30, 16:00] so every slot fits inside clinic hours.
 */
function getDemoAnchorMinutes(): number {
  const now = new Date();
  const current = Math.floor((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
  return Math.min(16 * 60, Math.max(10 * 60 + 30, current));
}

export function buildSeedAppointments(): Appointment[] {
  const today = toLocalDateString();
  const tomorrow = addDaysToDateString(today, 1);
  const nowIso = new Date().toISOString();
  const base = getDemoAnchorMinutes();

  // Offset createdAt slightly so tie-break order is deterministic
  const ts = (offsetMins: number) =>
    new Date(Date.now() + offsetMins * 60_000).toISOString();

  return [
    {
      id: 'apt-1001',
      bookingCode: 'CF-4821',
      serviceId: 'srv-consultation',
      serviceName: 'Dental Consultation & Checkup',
      durationMinutes: 30,
      priceInr: 500,
      date: today,
      timeSlot: minutesToTime(base - 45),
      patientName: 'Aarav Mehta',
      patientPhone: '9845123401',
      note: 'Routine checkup — finished on time.',
      status: 'completed',
      source: 'online',
      createdAt: ts(-90),
      updatedAt: ts(-45),
    },
    {
      id: 'apt-1002',
      bookingCode: 'CF-4822',
      serviceId: 'srv-root-canal',
      serviceName: 'Root Canal Treatment (RCT)',
      durationMinutes: 45,
      priceInr: 5500,
      date: today,
      timeSlot: minutesToTime(base),
      patientName: 'Priya Sharma',
      patientPhone: '9900456120',
      note: 'Upper molar RCT — currently in chair.',
      status: 'in-chair',
      source: 'online',
      createdAt: ts(-60),
      updatedAt: nowIso,
    },
    {
      id: 'apt-1003',
      bookingCode: 'CF-4823',
      serviceId: 'srv-cleaning',
      serviceName: 'Scaling & Polishing (Cleaning)',
      durationMinutes: 45,
      priceInr: 1500,
      date: today,
      timeSlot: minutesToTime(base + 45),
      patientName: 'Rahul Verma',
      patientPhone: '9845098765',
      note: 'Sensitive lower gums — checked in at lobby.',
      status: 'waiting',
      source: 'online',
      createdAt: ts(-50),
      updatedAt: nowIso,
    },
    {
      id: 'apt-1004',
      bookingCode: 'CF-4824',
      serviceId: 'srv-consultation',
      serviceName: 'Dental Consultation & Checkup',
      durationMinutes: 30,
      priceInr: 500,
      date: today,
      timeSlot: minutesToTime(base + 90),
      patientName: 'Sneha Reddy',
      patientPhone: '9880776655',
      note: 'Walk-in for chipped front corner.',
      status: 'waiting',
      source: 'walk-in',
      createdAt: ts(-30),
      updatedAt: nowIso,
    },
    {
      id: 'apt-1005',
      bookingCode: 'CF-4825',
      serviceId: 'srv-filling',
      serviceName: 'Tooth-Coloured Composite Filling',
      durationMinutes: 30,
      priceInr: 1800,
      date: today,
      timeSlot: minutesToTime(base + 120),
      patientName: 'Rohan Kulkarni',
      patientPhone: '9740112233',
      note: 'Lower left cavity filling.',
      status: 'waiting',
      source: 'online',
      createdAt: ts(-20),
      updatedAt: nowIso,
    },
    {
      id: 'apt-1006',
      bookingCode: 'CF-4826',
      serviceId: 'srv-emergency',
      serviceName: 'Emergency Pain Relief',
      durationMinutes: 30,
      priceInr: 900,
      date: tomorrow,
      timeSlot: '11:00',
      patientName: 'Ananya Nair',
      patientPhone: '9845998811',
      note: 'Follow-up sensitivity review.',
      status: 'confirmed',
      source: 'whatsapp',
      createdAt: ts(-15),
      updatedAt: nowIso,
    },
  ];
}

export function buildSeedWhatsAppAlerts(): WhatsAppAlert[] {
  const base = getDemoAnchorMinutes();
  const ts = (offsetMins: number) =>
    new Date(Date.now() + offsetMins * 60_000).toISOString();

  return [
    {
      id: 'wa-seed-1',
      type: 'booking',
      appointmentId: 'apt-1003',
      recipientName: 'Rahul Verma',
      recipientPhone: '9845098765',
      message: `Hi Rahul, your Scaling & Polishing slot at Aurelia Dental Studio is confirmed for ${formatTime12h(minutesToTime(base + 45))} today. Ref: CF-4823. Reply here if you need to reschedule!`,
      sentAt: ts(-48),
      read: true,
    },
    {
      id: 'wa-seed-2',
      type: 'walk-in',
      appointmentId: 'apt-1004',
      recipientName: 'Sneha Reddy',
      recipientPhone: '9880776655',
      message: `Hi Sneha, you're checked in as a walk-in (#CF-4824) for Dental Consultation. Estimated start time: ${formatTime12h(minutesToTime(base + 90))}. We'll text you if timing shifts.`,
      sentAt: ts(-28),
      read: false,
    },
    {
      id: 'wa-seed-3',
      type: 'status',
      appointmentId: 'apt-1002',
      recipientName: 'Priya Sharma',
      recipientPhone: '9900456120',
      message: `Hi Priya, ${DEFAULT_CLINIC_SETTINGS.doctorName} is ready for you now! Please proceed to Chair 1.`,
      sentAt: ts(-10),
      read: false,
    },
  ];
}
