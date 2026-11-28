"use client";
import { useState, type RefObject } from "react";
import { VAPI_ASSISTANT_ID, VAPI_PUBLIC_KEY } from "@/client/config";
import { VoicePoweredOrb } from "@/components/ui/voice-powered-orb";

interface OrbProps {
  status: "idle" | "connecting" | "live";
  speaking: boolean;
  checking: boolean;
  muted: boolean;
  compact?: boolean;
  hideReflection?: boolean;
  ringRef: RefObject<HTMLSpanElement | null>;
  onToggleVoice: () => void;
  onToggleMute: () => void;
}

export default function Orb({
  status,
  speaking,
  checking,
  muted,
  compact = false,
  hideReflection = false,
  ringRef,
  onToggleVoice,
  onToggleMute,
}: OrbProps) {
  const [voiceDetected, setVoiceDetected] = useState(false);
  const live = status === "live";

  // When Vapi keys aren't both set, VoiceCopilotPanel uses Web Speech API (SpeechRecognition).
  // Opening a second getUserMedia stream inside VoicePoweredOrb can conflict with SpeechRecognition
  // on some browsers, so keep enableVoiceControl false and drive a simulated pulse from isListening.
  const usingVapi = Boolean(VAPI_PUBLIC_KEY && VAPI_ASSISTANT_ID);
  const enableVoiceControl = live && usingVapi;
  const simulatedListening = live && !usingVapi;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex items-center justify-center origin-top transition-all duration-500 ease-out ${
          compact ? "-mb-20 -translate-y-2 scale-[0.7] sm:-mb-24" : "translate-y-0 scale-100"
        }`}
      >
        {/* Soft CSS ripple rings around the sphere while speaking (driven by onVoiceDetected) */}
        {voiceDetected && (
          <>
            <span
              aria-hidden="true"
              className="animate-orb-ripple pointer-events-none absolute inset-[7.5%] rounded-full border-2 border-pink-400/55 bg-pink-300/10"
            />
            <span
              aria-hidden="true"
              style={{ animationDelay: "0.6s" }}
              className="animate-orb-ripple pointer-events-none absolute inset-[7.5%] rounded-full border-2 border-teal-300/55 bg-teal-200/10"
            />
          </>
        )}

        {/* Audio-reactive outer ring (--lvl) */}
        <span
          ref={ringRef}
          aria-hidden="true"
          style={{ transform: "scale(calc(1 + var(--lvl, 0) * 0.22))" }}
          className={`pointer-events-none absolute inset-[5.5%] rounded-full border-2 transition-[opacity,border-color] duration-200 ease-out motion-reduce:transform-none! data-[flash=bad]:border-rose-400 data-[flash=bad]:opacity-100 data-[flash=ok]:border-emerald-400 data-[flash=ok]:opacity-100 ${
            live ? "border-pink-400/75 opacity-100" : speaking ? "border-teal-400/75 opacity-90" : "border-transparent opacity-0"
          }`}
        />

        {/* Checking spinner ring */}
        {checking && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[5.5%] animate-spin rounded-full border-2 border-pink-200 border-t-pink-500 [animation-duration:1s]"
          />
        )}

        {/* Responsive orb mic button */}
        <button
          type="button"
          onClick={onToggleVoice}
          disabled={status === "connecting"}
          aria-label={live ? "Stop voice command" : "Start voice command"}
          className={`group relative w-[min(70vw,360px)] aspect-square rounded-full bg-transparent transition-transform duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 active:scale-95 disabled:opacity-65 ${
            !compact && !live && !checking ? "animate-orb-float motion-reduce:animate-none" : ""
          }`}
        >
          <VoicePoweredOrb
            hue={live ? 20 : 0}
            enableVoiceControl={enableVoiceControl}
            simulatedListening={simulatedListening}
            onVoiceDetected={setVoiceDetected}
          />

          {/* Hover/focus mic icon (hidden at rest) OR live waveform */}
          {live ? (
            <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-1.5">
              <span className="h-5 w-1 animate-pulse rounded-full bg-white/95" />
              <span className="h-9 w-1 animate-pulse rounded-full bg-white/95 [animation-delay:150ms]" />
              <span className="h-6 w-1 animate-pulse rounded-full bg-white/95 [animation-delay:300ms]" />
              <span className="h-8 w-1 animate-pulse rounded-full bg-white/95 [animation-delay:100ms]" />
            </span>
          ) : (
            <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/35 text-slate-800 shadow-sm backdrop-blur-md">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </span>
            </span>
          )}
        </button>

        {/* Soft elliptical shadow + flipped, blurred, faded CSS reflection (no second WebGL canvas) */}
        {!compact && !hideReflection && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[90%] left-1/2 -z-10 flex w-[85%] -translate-x-1/2 flex-col items-center"
          >
            <div className="h-4 w-[74%] rounded-full bg-slate-900/10 blur-md" />
            <div
              className="-mt-2 aspect-square w-full scale-y-[-1] rounded-full opacity-35 blur-[6px]"
              style={{
                background:
                  "linear-gradient(180deg, var(--orb-top) 0%, var(--orb-upper) 25%, var(--orb-mid) 50%, var(--orb-low) 75%, var(--orb-aqua) 100%)",
                maskImage:
                  "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.25) 38%, transparent 66%)",
                WebkitMaskImage:
                  "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.25) 38%, transparent 66%)",
              }}
            />
          </div>
        )}
      </div>

      {/* Hint + Mute replies speaker toggle */}
      <div className={`flex items-center gap-2 ${compact ? "mt-2" : "mt-5"}`}>
        <span className="text-xs font-medium text-muted">
          {live ? "Listening…" : checking ? "Checking…" : speaking ? "KasaPay is speaking…" : "Tap orb to speak"}
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={muted}
          aria-label={muted ? "Unmute replies" : "Mute replies"}
          title={muted ? "Unmute replies" : "Mute replies"}
          className={`flex h-6 w-6 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-pink-500 ${
            muted
              ? "border-rose-200 bg-rose-50 text-rose-500"
              : "border-white/80 bg-white/70 text-slate-500 hover:bg-white hover:text-ink"
          }`}
        >
          {muted ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
