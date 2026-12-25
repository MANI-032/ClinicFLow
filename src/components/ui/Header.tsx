import { Link, useLocation } from 'react-router-dom';
import { Calculator, CalendarPlus, Users } from 'lucide-react';
import { useWhatsAppAlerts } from '../../context/WhatsAppAlertContext';
import { ClinicLogoMark, WhatsAppIcon } from './Icons';

interface HeaderProps {
  clinicName: string;
  city?: string;
}

export function Header({ clinicName, city }: HeaderProps) {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  const isRoi = pathname.startsWith('/roi');
  const isBook = !isAdmin && !isRoi;
  const { unreadCount, isOpen, togglePanel } = useWhatsAppAlerts();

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
              <span className="hidden rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300 md:inline-flex">
                ClinicFlow
              </span>
            </div>
            {city && (
              <p className="hidden truncate text-[11px] text-[#94A3B8] sm:block">
                Dental &amp; Queue OS · {city}
              </p>
            )}
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Quick Live Demo View Toggle */}
          <div className="flex items-center rounded-xl border border-white/10 bg-[#111827] p-0.5">
            <Link
              to="/"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                isBook
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <CalendarPlus className="h-3.5 w-3.5 shrink-0" />
              <span>Book</span>
            </Link>
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                isAdmin
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Live Queue</span>
              <span className="sm:hidden">Queue</span>
            </Link>
            <Link
              to="/roi"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                isRoi
                  ? 'bg-[#14B8A6] text-[#042F2E]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">ROI Calc</span>
              <span className="sm:hidden">ROI</span>
            </Link>
          </div>

          {/* Live WhatsApp Alerts Drawer Button */}
          <button
            type="button"
            onClick={togglePanel}
            aria-label={`Open Live WhatsApp Preview (${unreadCount} unread)`}
            aria-expanded={isOpen}
            className={`relative inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all sm:px-3 sm:py-2 ${
              isOpen
                ? 'border-emerald-400 bg-[#10B981] text-[#022C22]'
                : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            <WhatsAppIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden lg:inline">WhatsApp</span>
            {unreadCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#10B981] px-1 text-[10px] font-bold text-[#022C22] ring-2 ring-[#090D16] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
