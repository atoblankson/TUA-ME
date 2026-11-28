"use client";

export interface PromptChip {
  label: string;
  command: string;
  tone: "info" | "pay" | "warn" | "danger";
}

interface ChipRowProps {
  chips: readonly PromptChip[];
  onSelectChip: (command: string) => void;
}

export default function ChipRow({ chips, onSelectChip }: ChipRowProps) {

  const chipIcon = (tone: PromptChip["tone"]) => {
    if (tone === "info") {
      return (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500" aria-hidden="true">
          <rect x="2" y="6" width="20" height="14" rx="3" />
          <path d="M16 13h2" />
          <path d="M2 10h20" />
        </svg>
      );
    }
    if (tone === "pay") {
      return (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500" aria-hidden="true">
          <path d="M5 12h14M13 5l7 7-7 7" />
        </svg>
      );
    }
    if (tone === "warn") {
      return (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500" aria-hidden="true">
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    }
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500" aria-hidden="true">
        <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z" />
        <path d="M12 9v4M12 16h.01" />
      </svg>
    );
  };

  return (
    <div className="relative flex w-full max-w-[660px] items-center justify-start gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center sm:overflow-visible">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() => onSelectChip(chip.command)}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/65 px-3.5 text-[13px] font-medium text-ink backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-pink-500"
        >
          {chipIcon(chip.tone)}
          <span>{chip.label}</span>
        </button>
      ))}

    </div>
  );
}
