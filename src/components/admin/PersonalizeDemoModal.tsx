import { useState, type FormEvent } from 'react';
import { Check, Palette, Save, X } from 'lucide-react';
import type { ClinicSettings } from '../../types';

interface PersonalizeDemoModalProps {
  isOpen: boolean;
  settings: ClinicSettings;
  onSave: (patch: Partial<ClinicSettings>) => void;
  onClose: () => void;
}

const BRAND_PRESETS = [
  { name: 'Aurelia Dental Studio', city: 'Bengaluru', sender: 'Aurelia Dental Studio' },
  { name: 'SmileCare Dental', city: 'Hyderabad', sender: 'SmileCare Desk' },
  { name: 'Glow & Grace Salon', city: 'Mumbai', sender: 'Glow & Grace' },
];

export function PersonalizeDemoModal({
  isOpen,
  settings,
  onSave,
  onClose,
}: PersonalizeDemoModalProps) {
  const [clinicName, setClinicName] = useState(settings.clinicName);
  const [city, setCity] = useState(settings.city);
  const [senderName, setSenderName] = useState(settings.whatsappSenderName || settings.clinicName);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextName = clinicName.trim() || settings.clinicName;
    onSave({
      clinicName: nextName,
      city: city.trim() || settings.city,
      whatsappSenderName: senderName.trim() || nextName,
    });
    onClose();
  };

  const shareQuery = `/?clinic=${encodeURIComponent(clinicName.trim() || settings.clinicName)}&city=${encodeURIComponent(city.trim() || settings.city)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalize-demo-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#111827] shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-400 via-[#14B8A6] to-emerald-400" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
              <Palette className="h-4 w-4" />
            </span>
            <div>
              <h2 id="personalize-demo-title" className="text-base font-bold text-[#F8FAFC]">
                Personalize Demo
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Rebrand Header, /tv, /checkin, QR Poster &amp; WhatsApp alerts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close personalize modal"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              1-Tap Prospect Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BRAND_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setClinicName(preset.name);
                    setCity(preset.city);
                    setSenderName(preset.sender);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0B1120] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:border-teal-500/40 hover:text-teal-200"
                >
                  {clinicName === preset.name && <Check className="h-3 w-3 text-[#14B8A6]" />}
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="wl-clinic-name" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
              Clinic / Salon Name
            </label>
            <input
              id="wl-clinic-name"
              type="text"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="e.g., Apex Dental Studio"
              className="cf-input py-2.5"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wl-city" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                City
              </label>
              <input
                id="wl-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Hyderabad"
                className="cf-input py-2.5"
              />
            </div>

            <div>
              <label htmlFor="wl-sender" className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                WhatsApp Sender Name
              </label>
              <input
                id="wl-sender"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g., Apex Desk"
                className="cf-input py-2.5"
              />
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#0B1120] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              Shareable White-Label Link
            </p>
            <p className="mt-1 truncate font-mono text-[11px] text-teal-300">{shareQuery}</p>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="cf-btn-ghost py-2.5 text-xs">
              Cancel
            </button>
            <button type="submit" className="cf-btn-primary py-2.5 text-xs">
              <Save className="h-3.5 w-3.5" />
              <span>Apply Branding</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
