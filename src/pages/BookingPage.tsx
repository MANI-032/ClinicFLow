import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { ConfirmationView } from '../components/booking/ConfirmationView';
import { DateTimeStep } from '../components/booking/DateTimeStep';
import { DetailsStep } from '../components/booking/DetailsStep';
import { ServiceStep } from '../components/booking/ServiceStep';
import { StepIndicator, type BookingStep } from '../components/booking/StepIndicator';
import { Header } from '../components/ui/Header';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import {
  SlotConflictError,
  type Appointment,
  type ClinicSettings,
  type DentalService,
} from '../types';
import { addDaysToDateString, toLocalDateString } from '../utils/date';
import { formatHoursSummary } from '../utils/slots';

export function BookingPage() {
  const [settings, setSettings] = useState<ClinicSettings>(() => clinicStorage.getSettings());
  const [services, setServices] = useState<DentalService[]>(() => clinicStorage.listServices());
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    clinicStorage.listAppointments()
  );

  const [step, setStep] = useState<BookingStep>(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    () => clinicStorage.listServices()[0]?.id ?? null
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = toLocalDateString();
    // Default to today if clinic is open today, otherwise tomorrow
    return today;
  });
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    const syncData = () => {
      setSettings(clinicStorage.getSettings());
      const nextServices = clinicStorage.listServices();
      setServices(nextServices);
      setAppointments(clinicStorage.listAppointments());
      setSelectedServiceId((prev) =>
        prev && nextServices.some((s) => s.id === prev) ? prev : nextServices[0]?.id ?? null
      );
    };
    return subscribeToClinicData(syncData);
  }, []);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const maxReachableStep: BookingStep = useMemo(() => {
    if (!selectedService) return 1;
    if (!selectedSlot) return 2;
    return 3;
  }, [selectedService, selectedSlot]);

  const handleServiceSelect = (service: DentalService) => {
    setSelectedServiceId(service.id);
    // Duration change might invalidate previously chosen slot
    setSelectedSlot(null);
    setConflictError(null);
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    setConflictError(null);
  };

  const handleSubmitBooking = (details: {
    patientName: string;
    patientPhone: string;
    note: string;
  }) => {
    if (!selectedService || !selectedSlot) return;

    setPatientName(details.patientName);
    setPatientPhone(details.patientPhone);
    setNote(details.note);
    setIsSubmitting(true);
    setConflictError(null);

    try {
      const created = clinicStorage.createAppointment({
        serviceId: selectedService.id,
        date: selectedDate,
        timeSlot: selectedSlot,
        patientName: details.patientName,
        patientPhone: details.patientPhone,
        note: details.note,
        source: 'online',
      });
      setConfirmedAppointment(created);
      setAppointments(clinicStorage.listAppointments());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof SlotConflictError) {
        setConflictError(err.message);
        setAppointments(clinicStorage.listAppointments());
        setSelectedSlot(null);
        setStep(2);
      } else {
        setConflictError(
          err instanceof Error ? err.message : 'Unable to save booking. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    setConfirmedAppointment(null);
    setSelectedSlot(null);
    setConflictError(null);
    setNote('');
    setSelectedDate(toLocalDateString() || addDaysToDateString(toLocalDateString(), 1));
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hoursSummary = formatHoursSummary(settings);

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      <Header clinicName={settings.clinicName} city={settings.city} />

      <div className="relative overflow-x-clip">
        {/* Subtle teal/indigo radial glow behind hero header */}
        <div
          aria-hidden="true"
          className="hero-radial-glow pointer-events-none absolute inset-x-0 top-0 h-[440px]"
        />

        <main className="relative mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
          {/* Trustworthy Clinic Hero Header */}
          {!confirmedAppointment && (
            <section className="mb-8 sm:mb-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Instant WhatsApp Confirmation
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  4.9 (420+ visits)
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
                Book your dental visit at{' '}
                <span className="bg-gradient-to-r from-[#14B8A6] to-cyan-300 bg-clip-text text-transparent">
                  {settings.clinicName}
                </span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                {settings.tagline} Led by{' '}
                <span className="font-medium text-[#E2E8F0]">{settings.doctorName}</span>.
              </p>

              {/* Clinic Info Strip */}
              <div className="mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#111827]/75 px-3.5 py-3 text-xs md:col-span-5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#E2E8F0]">Clinic Address</p>
                    <p className="mt-0.5 leading-snug text-[#94A3B8]">
                      {settings.address}, {settings.city}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#111827]/75 px-3.5 py-3 text-xs md:col-span-4">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                  <div>
                    <p className="font-semibold text-[#E2E8F0]">Opening Hours</p>
                    <p className="mt-0.5 leading-snug text-[#94A3B8] tabular-nums">
                      {hoursSummary}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#111827]/75 px-3.5 py-3 text-xs md:col-span-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                  <div>
                    <p className="font-semibold text-[#E2E8F0]">Reception &amp; Help</p>
                    <p className="mt-0.5 leading-snug text-[#94A3B8] tabular-nums">
                      {settings.phoneDisplay}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Booking Flow or Confirmation */}
          {confirmedAppointment ? (
            <ConfirmationView
              appointment={confirmedAppointment}
              settings={settings}
              onBookAnother={handleBookAnother}
            />
          ) : (
            <>
              <StepIndicator
                currentStep={step}
                maxReachableStep={maxReachableStep}
                onStepClick={(next) => setStep(next)}
              />

              {step === 1 && (
                <ServiceStep
                  services={services}
                  selectedServiceId={selectedServiceId}
                  onSelect={handleServiceSelect}
                  onContinue={() => {
                    if (selectedServiceId) {
                      setStep(2);
                      window.scrollTo({ top: 180, behavior: 'smooth' });
                    }
                  }}
                />
              )}

              {step === 2 && selectedService && (
                <DateTimeStep
                  service={selectedService}
                  selectedDate={selectedDate}
                  selectedSlot={selectedSlot}
                  appointments={appointments}
                  settings={settings}
                  conflictError={conflictError}
                  onDateChange={handleDateChange}
                  onSlotChange={(slot) => {
                    setSelectedSlot(slot);
                    setConflictError(null);
                  }}
                  onBack={() => setStep(1)}
                  onContinue={() => {
                    if (selectedSlot) {
                      setStep(3);
                      window.scrollTo({ top: 180, behavior: 'smooth' });
                    }
                  }}
                />
              )}

              {step === 3 && selectedService && selectedSlot && (
                <DetailsStep
                  service={selectedService}
                  selectedDate={selectedDate}
                  selectedSlot={selectedSlot}
                  initialName={patientName}
                  initialPhone={patientPhone}
                  initialNote={note}
                  isSubmitting={isSubmitting}
                  onBack={() => setStep(2)}
                  onSubmit={handleSubmitBooking}
                />
              )}
            </>
          )}
        </main>
      </div>

      <footer className="border-t border-white/[0.07] bg-[#090D16] py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#64748B] sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} {settings.clinicName}. All rights reserved.
          </p>
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
            Powered by ClinicFlow · Instant Slot Protection
          </p>
        </div>
      </footer>
    </div>
  );
}
