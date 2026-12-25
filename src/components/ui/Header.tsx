import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Calculator,
  CalendarPlus,
  Menu,
  QrCode,
  Radar,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import { ClinicLogoMark, WhatsAppIcon } from './Icons';

interface HeaderProps {
  clinicName: string;
  city?: string;
}

export function Header({ clinicName, city }: HeaderProps) {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { unreadCount, isOpen, togglePanel } = useWhatsAppAlerts();

  const isAdmin = pathname.startsWith('/admin');
  const isRoi = pathname.startsWith('/roi');
  const isTv = pathname.startsWith('/tv');
  const isTrack = pathname.startsWith('/track');
  const isBook = !isAdmin && !isRoi && !isTv && !isTrack;

  const pillClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#14B8A6] text-[#042F2E]'
        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090D16]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <Link to="/" className="group flex min-w-0 items-center gap-2 sm:gap-2.5">
          <ClinicLogoMark className="h-8 w-8 shrink-0 transition-transform group-hover:scale-105 sm:h-9 sm:w-9" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-[13px] font-bold tracking-tight text-[#F8FAFC] sm:text-base">
                {clinicName}
              </span>
              <span className="hidden rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300 lg:inline-flex">
                ClinicFlow
              </span>
            </div>
            {city && (
              <p className="hidden truncate text-[11px] text-[#94A3B8] sm:block">
                Multi-Doctor Queue OS · {city}
              </p>
            )}
          </div>
        </Link>

        {/* Desktop Full Navigation */}
        <nav aria-label="Primary navigation" className="hidden shrink-0 items-center gap-2 md:flex">
          <div className="flex items-center rounded-xl border border-white/10 bg-[#111827] p-0.5">
            <Link to="/" className={pillClass(isBook)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Book</span>
            </Link>
            <Link to="/admin" className={pillClass(isAdmin)}>
              <Users className="h-3.5 w-3.5" />
              <span>Live Queue</span>
            </Link>
            <Link to="/roi" className={pillClass(isRoi)}>
              <Calculator className="h-3.5 w-3.5" />
              <span>ROI</span>
            </Link>
            <Link to="/track" className={pillClass(isTrack)}>
              <Radar className="h-3.5 w-3.5" />
              <span>Track</span>
            </Link>
            <Link to="/tv" className={pillClass(isTv)}>
              <Tv className="h-3.5 w-3.5" />
              <span>TV Mode</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={togglePanel}
            aria-label={`Open Live WhatsApp Preview (${unreadCount} unread)`}
            aria-expanded={isOpen}
            className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
              isOpen
                ? 'border-emerald-400 bg-[#10B981] text-[#022C22]'
                : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            <WhatsAppIcon className="h-4 w-4" />
            <span className="hidden xl:inline">WhatsApp</span>
            {unreadCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#10B981] px-1 text-[10px] font-bold text-[#022C22] ring-2 ring-[#090D16] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </nav>

        {/* Mobile Compact Bar (zero overflow at 390px) */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <div className="flex items-center rounded-xl border border-white/10 bg-[#111827] p-0.5">
            <Link
              to="/"
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                isBook ? 'bg-[#14B8A6] text-[#042F2E]' : 'text-[#94A3B8]'
              }`}
            >
              Book
            </Link>
            <Link
              to="/admin"
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                isAdmin ? 'bg-[#14B8A6] text-[#042F2E]' : 'text-[#94A3B8]'
              }`}
            >
              Queue
            </Link>
          </div>

          <button
            type="button"
            onClick={togglePanel}
            aria-label={`Open Live WhatsApp Preview (${unreadCount} unread)`}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
          >
            <WhatsAppIcon className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#10B981] px-1 text-[9px] font-bold text-[#022C22] ring-2 ring-[#090D16] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#111827] text-[#CBD5E1]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-[#0D1422] px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/roi"
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold ${
                isRoi
                  ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200'
                  : 'border-white/10 bg-[#111827] text-[#CBD5E1]'
              }`}
            >
              <Calculator className="h-4 w-4" />
              ROI Calc
            </Link>
            <Link
              to="/checkin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#111827] p-2.5 text-xs font-semibold text-[#CBD5E1]"
            >
              <QrCode className="h-4 w-4 text-[#14B8A6]" />
              Check-In
            </Link>
            <Link
              to="/track"
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold ${
                isTrack
                  ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200'
                  : 'border-white/10 bg-[#111827] text-[#CBD5E1]'
              }`}
            >
              <Radar className="h-4 w-4" />
              Track Token
            </Link>
            <Link
              to="/tv"
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold ${
                isTv
                  ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-teal-200'
                  : 'border-white/10 bg-[#111827] text-[#CBD5E1]'
              }`}
            >
              <Tv className="h-4 w-4" />
              TV Mode
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
