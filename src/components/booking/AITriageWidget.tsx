import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bot,
  CalendarClock,
  MessageSquareText,
  Send,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import type { Appointment, ClinicSettings, DentalService, Doctor } from '../../types';
import { formatInr } from '../../utils/currency';
import {
  QUICK_TRIAGE_PROMPTS,
  runAiTriage,
  type TriageRecommendation,
} from '../../utils/triage';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  recommendation?: TriageRecommendation;
}

interface AITriageWidgetProps {
  doctors: Doctor[];
  services: DentalService[];
  appointments: Appointment[];
  settings: ClinicSettings;
  onAutoFill: (rec: TriageRecommendation) => void;
}

export function AITriageWidget({
  doctors,
  services,
  appointments,
  settings,
  onAutoFill,
}: AITriageWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Describe your symptoms or tap a quick option below — I’ll match the right specialist, room, and earliest open slot.',
    },
  ]);

  const handleQuery = (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const rec = runAiTriage(trimmed, doctors, services, appointments, settings);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const botMsg: ChatMessage = rec
      ? {
          id: `b-${Date.now() + 1}`,
          role: 'assistant',
          text: rec.reason,
          recommendation: rec,
        }
      : {
          id: `b-${Date.now() + 1}`,
          role: 'assistant',
          text: 'Please choose a service directly from the page above.',
        };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleQuery(input);
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Front Desk assistant"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-teal-400/50 bg-[#111827]/95 px-4 py-3 text-sm font-bold text-[#F8FAFC] shadow-2xl shadow-teal-500/20 backdrop-blur-md transition-all hover:scale-105 hover:border-[#14B8A6] hover:bg-[#1A2333] sm:bottom-6 sm:right-6"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#14B8A6] text-[#042F2E]">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>AI Front Desk</span>
        </button>
      )}

      {/* Chat Widget Panel */}
      {open && (
        <section
          role="dialog"
          aria-label="AI Front Desk Assistant"
          className="fixed bottom-3 right-3 left-3 z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-teal-500/35 bg-[#0D1422] shadow-2xl shadow-black/70 sm:bottom-6 sm:left-auto sm:right-6 sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#111827] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-500/30">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC]">AI Front Desk</h2>
                <p className="text-[11px] text-teal-300">Instant triage &amp; slot matching</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Front Desk"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-[13px] ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-[#14B8A6] font-medium text-[#042F2E]'
                      : 'rounded-bl-sm border border-white/10 bg-[#111827] text-[#E2E8F0]'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.recommendation && (
                  <div className="mt-2 w-full rounded-xl border border-teal-500/35 bg-teal-500/[0.08] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          msg.recommendation.urgency === 'Urgent'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-teal-500/20 text-teal-200'
                        }`}
                      >
                        {msg.recommendation.urgency} Match
                      </span>
                      <span className="text-[11px] font-semibold text-[#94A3B8]">
                        {msg.recommendation.doctor.room}
                      </span>
                    </div>

                    <div className="mt-2 flex items-start gap-2">
                      <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#F8FAFC]">
                          {msg.recommendation.doctor.name}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {msg.recommendation.service.name} ·{' '}
                          <span className="font-semibold text-teal-300 tabular-nums">
                            {formatInr(msg.recommendation.service.priceInr)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 tabular-nums">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Next open: {msg.recommendation.nextSlotLabel}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        onAutoFill(msg.recommendation!);
                        setOpen(false);
                      }}
                      className="cf-btn-primary mt-2.5 w-full py-2 text-xs"
                    >
                      <span>Auto-Fill Booking</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Quick-Tap Demo Prompts */}
          <div className="border-t border-white/[0.07] bg-[#0B1120] px-3.5 py-2.5">
            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              <MessageSquareText className="h-3 w-3" />
              Quick Prompts
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TRIAGE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleQuery(prompt)}
                  className="rounded-full border border-white/10 bg-[#111827] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-200"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 bg-[#111827] p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe symptoms (e.g. cavity, aligners)..."
              className="flex-1 rounded-xl border border-white/10 bg-[#0B1120] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#14B8A6] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#14B8A6] text-[#042F2E] transition-colors hover:bg-[#2DD4BF]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
