import type { Appointment, ClinicSettings } from '../types';
import { formatInr } from './currency';
import { formatDateReadable, formatTime12h } from './date';

/**
 * Strips non-digits and normalizes Indian 10-digit numbers to include country code 91.
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Link opened by the patient right after booking to message the clinic on WhatsApp.
 */
export function buildPatientConfirmationUrl(
  appointment: Appointment,
  settings: ClinicSettings
): string {
  const clinicNumber = normalizeWhatsAppPhone(settings.whatsappNumber);
  const message = [
    `Hello ${settings.clinicName}! 👋`,
    `I would like to confirm my dental appointment:`,
    ``,
    `• Booking ID: ${appointment.bookingCode}`,
    `• Patient: ${appointment.patientName}`,
    `• Service: ${appointment.serviceName} (${formatInr(appointment.priceInr)})`,
    `• Date: ${formatDateReadable(appointment.date)}`,
    `• Time: ${formatTime12h(appointment.timeSlot)}`,
    appointment.note ? `• Note: ${appointment.note}` : null,
    ``,
    `Please confirm my slot. Thank you!`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  return `https://wa.me/${clinicNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Link opened by the clinic admin to send a reminder/confirmation directly to the patient.
 */
export function buildAdminReminderUrl(
  appointment: Appointment,
  settings: ClinicSettings
): string {
  const patientNumber = normalizeWhatsAppPhone(appointment.patientPhone);
  const statusLine =
    appointment.status === 'confirmed'
      ? `This is a friendly reminder for your confirmed dental visit.`
      : `We received your booking request and would like to confirm your slot.`;

  const message = [
    `Hi ${appointment.patientName},`,
    `${statusLine}`,
    ``,
    `🏥 ${settings.clinicName}`,
    `🦷 Service: ${appointment.serviceName}`,
    `📅 Date: ${formatDateReadable(appointment.date)}`,
    `⏰ Time: ${formatTime12h(appointment.timeSlot)}`,
    `🔖 Ref: ${appointment.bookingCode}`,
    `📍 ${settings.address}, ${settings.city}`,
    ``,
    `Reply YES to confirm or let us know if you need to reschedule. See you soon!`,
  ].join('\n');

  return `https://wa.me/${patientNumber}?text=${encodeURIComponent(message)}`;
}
