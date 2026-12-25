import type { Appointment, ClinicSettings, DentalService, Doctor } from '../types';
import { addDaysToDateString, formatTime12h, toLocalDateString } from './date';
import { generateTimeSlots } from './slots';

export interface TriageRecommendation {
  doctor: Doctor;
  service: DentalService;
  urgency: 'Urgent' | 'Standard' | 'Consultation';
  reason: string;
  date: string;
  nextSlot: string; // HH:mm
  nextSlotLabel: string;
}

interface IntentRule {
  keywords: string[];
  doctorId: string;
  serviceId: string;
  urgency: TriageRecommendation['urgency'];
  reason: string;
}

const INTENT_RULES: IntentRule[] = [
  {
    keywords: ['severe', 'toothache', 'pain', 'urgent', 'swelling', 'abscess', 'bleed', 'emergency', 'hurt', 'broken'],
    doctorId: 'doc-sharma',
    serviceId: 'srv-emergency',
    urgency: 'Urgent',
    reason: 'Acute pain or toothache should be triaged promptly in our Endodontics suite (Room 101).',
  },
  {
    keywords: ['root canal', 'rct', 'sensitivity', 'hot', 'cold', 'nerve', 'molar'],
    doctorId: 'doc-sharma',
    serviceId: 'srv-root-canal',
    urgency: 'Urgent',
    reason: 'Deep tooth sensitivity or molar pain matches Dr. Priya Sharma’s Endodontics specialty.',
  },
  {
    keywords: ['brace', 'aligner', 'invisalign', 'crooked', 'gap', 'ortho', 'smile', 'jaw', 'clip'],
    doctorId: 'doc-verma',
    serviceId: 'srv-aligner',
    urgency: 'Consultation',
    reason: 'Alignment, braces, and clear aligner scans are handled in Room 102 with Dr. Arjun Verma.',
  },
  {
    keywords: ['whiten', 'stain', 'yellow', 'bright', 'bleach', 'cosmetic'],
    doctorId: 'doc-verma',
    serviceId: 'srv-whitening',
    urgency: 'Standard',
    reason: 'Cosmetic smile brightening sessions are scheduled with Dr. Arjun Verma (Room 102).',
  },
  {
    keywords: ['kid', 'child', 'pediatric', 'baby', 'son', 'daughter', 'checkup', 'routine', 'first visit'],
    doctorId: 'doc-rao',
    serviceId: 'srv-consultation',
    urgency: 'Standard',
    reason: 'Pediatric and gentle family checkups are hosted in Room 103 by Dr. Sneha Rao.',
  },
  {
    keywords: ['clean', 'scaling', 'polish', 'plaque', 'tartar', 'gum', 'breath'],
    doctorId: 'doc-rao',
    serviceId: 'srv-cleaning',
    urgency: 'Standard',
    reason: 'Ultrasonic cleaning & gum care are best booked with Dr. Sneha Rao (Room 103).',
  },
  {
    keywords: ['filling', 'cavity', 'hole', 'chipped'],
    doctorId: 'doc-rao',
    serviceId: 'srv-filling',
    urgency: 'Standard',
    reason: 'Tooth-coloured composite fillings are available in Room 103 with Dr. Sneha Rao.',
  },
];

export const QUICK_TRIAGE_PROMPTS = [
  'Severe toothache, need urgent slot',
  'Braces consultation',
  'Kids dental checkup',
];

export function runAiTriage(
  query: string,
  doctors: Doctor[],
  services: DentalService[],
  appointments: Appointment[],
  settings: ClinicSettings
): TriageRecommendation | null {
  const lower = query.toLowerCase();

  let matched = INTENT_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  // Fallback to general checkup with Dr. Rao if no specific keyword matched
  if (!matched) {
    matched = {
      keywords: [],
      doctorId: 'doc-rao',
      serviceId: 'srv-consultation',
      urgency: 'Consultation',
      reason:
        'A quick dental consultation with Dr. Sneha Rao (Room 103) is the best starting point for a tailored treatment plan.',
    };
  }

  const doctor = doctors.find((d) => d.id === matched!.doctorId) ?? doctors[0];
  const service = services.find((s) => s.id === matched!.serviceId) ?? services[0];
  if (!doctor || !service) return null;

  // Find earliest available slot for that doctor across today & next 2 days
  const today = toLocalDateString();
  let chosenDate = today;
  let chosenSlot = '';

  for (let offset = 0; offset <= 2; offset++) {
    const candidateDate = addDaysToDateString(today, offset);
    const slots = generateTimeSlots(
      candidateDate,
      service,
      appointments,
      settings,
      doctors,
      doctor.id
    );
    const open = slots.find((s) => s.status === 'available');
    if (open) {
      chosenDate = candidateDate;
      chosenSlot = open.time;
      break;
    }
  }

  if (!chosenSlot) {
    chosenDate = addDaysToDateString(today, 1);
    chosenSlot = '10:30';
  }

  return {
    doctor,
    service,
    urgency: matched.urgency,
    reason: matched.reason,
    date: chosenDate,
    nextSlot: chosenSlot,
    nextSlotLabel: `${chosenDate === today ? 'Today' : 'Tomorrow'} · ${formatTime12h(chosenSlot)}`,
  };
}
