import { useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { ClinicSettings, DayOfWeek, DentalService, WorkingDayConfig } from '../../types';
import { formatDuration, formatInr } from '../../utils/currency';

interface ServiceSlotManagerProps {
  services: DentalService[];
  settings: ClinicSettings;
  onSaveService: (service: Omit<DentalService, 'id'> & { id?: string }) => void;
  onDeleteService: (id: string) => void;
  onUpdateSettings: (patch: Partial<ClinicSettings>) => void;
}

const DAY_LABELS: { key: DayOfWeek; label: string }[] = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

const CATEGORIES: DentalService['category'][] = [
  'Preventive',
  'Restorative',
  'Cosmetic',
  'Emergency',
  'Orthodontics',
];

type ServiceDraft = {
  id?: string;
  name: string;
  description: string;
  durationMinutes: string;
  priceInr: string;
  category: DentalService['category'];
  popular: boolean;
  active: boolean;
};

const EMPTY_DRAFT: ServiceDraft = {
  name: '',
  description: '',
  durationMinutes: '30',
  priceInr: '1000',
  category: 'Preventive',
  popular: false,
  active: true,
};

export function ServiceSlotManager({
  services,
  settings,
  onSaveService,
  onDeleteService,
  onUpdateSettings,
}: ServiceSlotManagerProps) {
  const [editingDraft, setEditingDraft] = useState<ServiceDraft | null>(null);
  const [slotInterval, setSlotInterval] = useState(String(settings.slotIntervalMinutes));
  const [clinicName, setClinicName] = useState(settings.clinicName);
  const [address, setAddress] = useState(settings.address);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [workingHours, setWorkingHours] = useState<Record<DayOfWeek, WorkingDayConfig>>(
    settings.workingHours
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleOpenNew = () => {
    setEditingDraft({ ...EMPTY_DRAFT });
  };

  const handleEdit = (srv: DentalService) => {
    setEditingDraft({
      id: srv.id,
      name: srv.name,
      description: srv.description,
      durationMinutes: String(srv.durationMinutes),
      priceInr: String(srv.priceInr),
      category: srv.category,
      popular: Boolean(srv.popular),
      active: srv.active,
    });
  };

  const handleSaveDraft = (e: FormEvent) => {
    e.preventDefault();
    if (!editingDraft || !editingDraft.name.trim()) return;

    onSaveService({
      id: editingDraft.id,
      name: editingDraft.name.trim(),
      description:
        editingDraft.description.trim() || 'In-clinic consultation and treatment session.',
      durationMinutes: Math.max(15, Number(editingDraft.durationMinutes) || 30),
      priceInr: Math.max(0, Number(editingDraft.priceInr) || 0),
      category: editingDraft.category,
      popular: editingDraft.popular,
      active: editingDraft.active,
    });

    setEditingDraft(null);
    flashSaved('Service updated');
  };

  const handleSaveHoursAndClinic = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      clinicName: clinicName.trim() || settings.clinicName,
      address: address.trim() || settings.address,
      whatsappNumber: whatsappNumber.replace(/\D/g, '') || settings.whatsappNumber,
      slotIntervalMinutes: Math.max(15, Math.min(120, Number(slotInterval) || 30)),
      workingHours,
    });
    flashSaved('Working hours & clinic settings saved');
  };

  const updateDay = (day: DayOfWeek, patch: Partial<WorkingDayConfig>) => {
    setWorkingHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], ...patch },
    }));
  };

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div
          role="status"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300"
        >
          <Check className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Services Section */}
      <section className="cf-panel p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#F8FAFC]">Dental Services &amp; Pricing</h2>
            <p className="text-sm text-[#94A3B8]">
              Changes sync immediately to the public booking page.
            </p>
          </div>
          <button type="button" onClick={handleOpenNew} className="cf-btn-primary py-2.5">
            <Plus className="h-4 w-4" />
            <span>Add Service</span>
          </button>
        </div>

        {/* Add / Edit Service Inline Form */}
        {editingDraft && (
          <form
            onSubmit={handleSaveDraft}
            className="mb-6 rounded-xl border border-[#14B8A6]/40 bg-[#0B1120] p-4 sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-teal-300">
                {editingDraft.id ? 'Edit Service' : 'New Dental Service'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="rounded-lg p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                aria-label="Close form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                  Service Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingDraft.name}
                  onChange={(e) => setEditingDraft({ ...editingDraft, name: e.target.value })}
                  placeholder="e.g., Ceramic Crown Placement"
                  className="cf-input py-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  required
                  value={editingDraft.priceInr}
                  onChange={(e) => setEditingDraft({ ...editingDraft, priceInr: e.target.value })}
                  className="cf-input py-2.5 tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                  Duration (min) *
                </label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  step={15}
                  required
                  value={editingDraft.durationMinutes}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, durationMinutes: e.target.value })
                  }
                  className="cf-input py-2.5 tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                  Short Description
                </label>
                <input
                  type="text"
                  value={editingDraft.description}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, description: e.target.value })
                  }
                  placeholder="What patients can expect in this visit..."
                  className="cf-input py-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">Category</label>
                <select
                  value={editingDraft.category}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      category: e.target.value as DentalService['category'],
                    })
                  }
                  className="cf-input py-2.5"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#0B1120]">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={editingDraft.popular}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, popular: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-white/20 bg-[#090D16] accent-[#14B8A6]"
                  />
                  Popular badge
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={editingDraft.active}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, active: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-white/20 bg-[#090D16] accent-[#14B8A6]"
                  />
                  Visible online
                </label>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="cf-btn-ghost py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cf-btn-primary py-2 text-xs">
                <Save className="h-3.5 w-3.5" />
                <span>Save Service</span>
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {services.map((srv) => (
            <div
              key={srv.id}
              className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                srv.active
                  ? 'border-white/10 bg-[#0B1120]/80 hover:border-white/20'
                  : 'border-dashed border-white/10 bg-[#0B1120]/30 opacity-65'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-semibold text-[#F8FAFC]">{srv.name}</h3>
                  {!srv.active && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[#94A3B8]">{srv.description}</p>
                <div className="mt-2.5 flex items-center gap-3 text-xs tabular-nums">
                  <span className="font-bold text-teal-300">{formatInr(srv.priceInr)}</span>
                  <span className="inline-flex items-center gap-1 text-[#64748B]">
                    <Clock className="h-3 w-3" />
                    {formatDuration(srv.durationMinutes)}
                  </span>
                  <span className="text-[#64748B]">{srv.category}</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleEdit(srv)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] p-2 text-[#CBD5E1] transition-colors hover:bg-[#1A2333] hover:text-teal-300"
                  aria-label={`Edit ${srv.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteService(srv.id)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] p-2 text-[#94A3B8] transition-colors hover:bg-rose-500/15 hover:text-rose-400"
                  aria-label={`Delete ${srv.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Clinic Profile & Working Hours Section */}
      <form onSubmit={handleSaveHoursAndClinic} className="cf-panel p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#F8FAFC]">Working Hours &amp; Slot Rules</h2>
            <p className="text-sm text-[#94A3B8]">
              Control daily opening hours, break times, slot intervals, and clinic WhatsApp number.
            </p>
          </div>
          <button type="submit" className="cf-btn-primary py-2.5">
            <Save className="h-4 w-4" />
            <span>Save Schedule</span>
          </button>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-white/[0.08] bg-[#0B1120]/70 p-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">Clinic Name</label>
            <input
              type="text"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              className="cf-input py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
              WhatsApp Number (with 91)
            </label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="cf-input py-2 tabular-nums"
              placeholder="919845024190"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">Clinic Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="cf-input py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
              Slot Interval (min)
            </label>
            <select
              value={slotInterval}
              onChange={(e) => setSlotInterval(e.target.value)}
              className="cf-input py-2 tabular-nums"
            >
              <option value="15" className="bg-[#0B1120]">15 minutes</option>
              <option value="30" className="bg-[#0B1120]">30 minutes</option>
              <option value="45" className="bg-[#0B1120]">45 minutes</option>
              <option value="60" className="bg-[#0B1120]">60 minutes</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          {DAY_LABELS.map(({ key, label }) => {
            const cfg = workingHours[key];
            return (
              <div
                key={key}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                  cfg.enabled
                    ? 'border-white/10 bg-[#0B1120]/70'
                    : 'border-white/[0.06] bg-[#0B1120]/30 opacity-70'
                }`}
              >
                <label className="flex min-w-[130px] cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={cfg.enabled}
                    onChange={(e) => updateDay(key, { enabled: e.target.checked })}
                    className="h-4 w-4 rounded accent-[#14B8A6]"
                  />
                  <span className="text-sm font-semibold text-[#F8FAFC]">{label}</span>
                </label>

                {cfg.enabled ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#64748B]">Open</span>
                    <input
                      type="time"
                      value={cfg.open}
                      onChange={(e) => updateDay(key, { open: e.target.value })}
                      className="rounded-lg border border-white/10 bg-[#090D16] px-2.5 py-1.5 text-[#F8FAFC] tabular-nums focus:border-[#14B8A6] focus:outline-none"
                    />
                    <span className="text-[#64748B]">to</span>
                    <input
                      type="time"
                      value={cfg.close}
                      onChange={(e) => updateDay(key, { close: e.target.value })}
                      className="rounded-lg border border-white/10 bg-[#090D16] px-2.5 py-1.5 text-[#F8FAFC] tabular-nums focus:border-[#14B8A6] focus:outline-none"
                    />
                    <span className="ml-0 text-[#64748B] sm:ml-2">Break</span>
                    <input
                      type="time"
                      value={cfg.breakStart ?? ''}
                      onChange={(e) =>
                        updateDay(key, { breakStart: e.target.value || undefined })
                      }
                      className="rounded-lg border border-white/10 bg-[#090D16] px-2.5 py-1.5 text-[#CBD5E1] tabular-nums focus:border-[#14B8A6] focus:outline-none"
                    />
                    <span className="text-[#64748B]">–</span>
                    <input
                      type="time"
                      value={cfg.breakEnd ?? ''}
                      onChange={(e) => updateDay(key, { breakEnd: e.target.value || undefined })}
                      className="rounded-lg border border-white/10 bg-[#090D16] px-2.5 py-1.5 text-[#CBD5E1] tabular-nums focus:border-[#14B8A6] focus:outline-none"
                    />
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#64748B]">Closed</span>
                )}
              </div>
            );
          })}
        </div>
      </form>
    </div>
  );
}
