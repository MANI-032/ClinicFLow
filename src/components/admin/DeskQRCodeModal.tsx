import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Printer, QrCode, X } from 'lucide-react';
import type { ClinicSettings } from '../../types';

interface DeskQRCodeModalProps {
  isOpen: boolean;
  settings: ClinicSettings;
  onClose: () => void;
}

export function DeskQRCodeModal({ isOpen, settings, onClose }: DeskQRCodeModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const checkinUrl = (() => {
    const base = `${window.location.origin}/checkin`;
    const params = new URLSearchParams();
    if (settings.clinicName) params.set('clinic', settings.clinicName);
    if (settings.city) params.set('city', settings.city);
    return `${base}?${params.toString()}`;
  })();

  const handleCopy = () => {
    navigator.clipboard?.writeText(checkinUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desk-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#111827] shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-[#14B8A6] via-cyan-400 to-emerald-400" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/15 text-teal-300">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h2 id="desk-qr-title" className="text-base font-bold text-[#F8FAFC]">
                Reception Desk QR Code
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Print &amp; tape on counter for zero-typing walk-ins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Desk Poster Area */}
        <div
          id="qr-desk-poster"
          className="m-5 flex flex-col items-center rounded-2xl border border-white/10 bg-white p-6 text-center text-[#090D16]"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-700">
            Self Check-In Kiosk
          </p>
          <h3 className="mt-1 text-xl font-black tracking-tight text-[#090D16]">
            {settings.clinicName}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-600">
            {settings.city} · Scan to skip the front-desk queue
          </p>

          <div className="my-5 rounded-2xl border-4 border-teal-500/20 bg-white p-3 shadow-sm">
            <QRCodeSVG
              value={checkinUrl}
              size={196}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#090D16"
              includeMargin={false}
            />
          </div>

          <p className="text-xs font-bold text-slate-800">
            Get your live queue token &amp; wait time on WhatsApp
          </p>
          <p className="mt-1 text-[10px] font-medium text-slate-500">
            Point your phone camera at this QR code · Takes 10 seconds
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 border-t border-white/10 px-5 pb-5 pt-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={handlePrint} className="cf-btn-primary py-2.5 text-xs">
              <Printer className="h-4 w-4" />
              <span>Print Desk Poster</span>
            </button>
            <button type="button" onClick={handleCopy} className="cf-btn-ghost py-2.5 text-xs">
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
          <Link
            to="/checkin"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-teal-300 hover:bg-[#1A2333]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open /checkin Preview</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
