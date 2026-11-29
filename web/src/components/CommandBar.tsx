"use client";
import { useEffect, useState } from "react";

interface CommandBarProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onToggleVoice: () => void;
  live: boolean;
  connecting: boolean;
  checking: boolean;
}

const HINTS = [
  "Ask about your balance, limits, or a link...",
  "Send 0.1 SOL to Kwame",
  "What's my balance?",
  "Is defex.cc safe?",
];

export default function CommandBar({
  value,
  onChange,
  onSubmit,
  onToggleVoice,
  live,
  connecting,
  checking,
}: CommandBarProps) {
  const [hintIdx, setHintIdx] = useState(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused || value) return;
    const id = window.setInterval(() => {
      setHintIdx((i) => (i + 1) % HINTS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [focused, value]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="relative z-20 w-full max-w-[660px]">
      {/* 2px animated gradient border (yellow left, pink top-mid, blue right) */}
      <div className="animate-cmd-border rounded-[20px] bg-gradient-to-r from-[#FDE68A] via-[#F9A8D4] to-[#93C5FD] p-[2px] shadow-[0_14px_38px_-12px_rgba(244,114,182,0.28),0_8px_24px_-10px_rgba(147,197,253,0.28)]">
        <form
          onSubmit={onSubmit}
          className="flex min-h-[120px] flex-col justify-between rounded-[18px] bg-white/92 p-4 backdrop-blur-xl"
        >
          <label htmlFor="typed-cmd" className="sr-only">
            Ask KasaPay or type a payment command
          </label>
          <textarea
            id="typed-cmd"
            rows={2}
            value={value}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={handleKeyDown}
            onChange={(e) => onChange(e.target.value)}
            placeholder={focused ? "Ask me anything..." : HINTS[hintIdx]}
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-ink placeholder:text-slate-400 focus:outline-none sm:text-[15px]"
          />

          <div className="mt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onToggleVoice}
              disabled={connecting}
              className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-pink-500 disabled:opacity-50 ${
                live
                  ? "border-pink-300 bg-pink-50 text-pink-600"
                  : "border-black/[0.09] bg-white text-ink hover:bg-slate-50"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
              <span>{connecting ? "Connecting…" : live ? "Stop voice" : "Start voice"}</span>
            </button>

            <button
              type="submit"
              disabled={checking}
              className="flex h-8 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F472B6] to-[#EC4899] px-4 text-xs font-semibold text-white shadow-sm shadow-pink-500/25 transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-pink-500 active:translate-y-0 disabled:opacity-50"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
              <span>{checking ? "Checking…" : "Send"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
