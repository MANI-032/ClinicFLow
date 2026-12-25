import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { verifyAdminPin } from '../../services/auth';
import { ClinicLogoMark } from '../ui/Icons';

interface PinLoginProps {
  clinicName: string;
  onSuccess: () => void;
}

export function PinLogin({ clinicName, onSuccess }: PinLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Enter your 4-digit admin PIN.');
      return;
    }
    if (verifyAdminPin(pin)) {
      setError(null);
      onSuccess();
    } else {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="hero-radial-glow pointer-events-none absolute inset-x-0 top-0 h-96"
      />

      <div className="cf-panel relative w-full max-w-md overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#14B8A6] via-cyan-400 to-indigo-500" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-4">
              <ClinicLogoMark className="h-14 w-14" />
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#111827] bg-[#14B8A6] text-[#042F2E]">
                <Lock className="h-3 w-3 stroke-[2.5]" />
              </span>
            </div>
            <h1 className="text-xl font-bold text-[#F8FAFC] sm:text-2xl">
              Admin Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              Sign in to manage bookings, WhatsApp leads, and services for{' '}
              <span className="font-medium text-[#E2E8F0]">{clinicName}</span>.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#14B8A6]" />
                <span>Clinic PIN</span>
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={8}
                autoFocus
                placeholder="••••"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(null);
                }}
                className="cf-input py-3.5 text-center text-xl font-bold tracking-[0.5em] tabular-nums"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="cf-btn-primary w-full py-3.5">
              <span>Unlock Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#0B1120]/80 px-4 py-3 text-center">
            <p className="text-xs text-[#64748B]">
              Demo reviewer PIN:{' '}
              <button
                type="button"
                onClick={() => {
                  if (verifyAdminPin('1234')) {
                    setError(null);
                    onSuccess();
                  }
                }}
                className="rounded-md border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 font-mono font-semibold text-teal-300 transition-colors hover:bg-teal-500/20 tabular-nums"
                title="Click to unlock with demo PIN"
              >
                1234
              </button>{' '}
              <span className="text-[#475569]">(tap to enter)</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
