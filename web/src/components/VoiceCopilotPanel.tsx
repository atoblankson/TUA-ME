"use client";
import { useEffect, useRef, useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import type { SimulateRequest, SimulateResult } from "@/types/kasapay";
import { VAPI_ASSISTANT_ID, VAPI_PUBLIC_KEY } from "@/client/config";

type Line = { role: string; text: string; final: boolean };
type ToolArgs = Omit<SimulateRequest, "ownerPubkey">;

const DEMO_PROMPTS = [
  { label: "Pay a contact", command: "Send 0.1 SOL to Kwame" },
  { label: "Over your limit", command: "Send 5 SOL to 6Fu1yR6g2mAo5PiKxN77hvWmMYkBR3Y4oEz2Y3YBnhZ5" },
  { label: "Suspicious site", command: "Send 0.2 SOL to Kwame via fake-airdrop-solana.xyz" },
];

// Prefer the most natural-sounding installed English voice; browser defaults are the robotic ones.
const VOICE_RANK = [/natural/i, /premium/i, /enhanced/i, /siri/i, /google uk english female/i, /google us english/i, /samantha|ava|zoe|allison|karen|daniel|serena/i];
export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  for (const re of VOICE_RANK) {
    const hit = en.find((v) => re.test(v.name));
    if (hit) return hit;
  }
  return en.find((v) => !v.localService) ?? en[0];
}

// Held at module scope: Chrome garbage-collects unreferenced utterances and then never fires onend.
let currentUtterance: SpeechSynthesisUtterance | null = null;
let speakWatch = 0;

function speakOutLoud(text: string, onSpeaking: (v: boolean) => void, onWord: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  window.clearInterval(speakWatch);
  onSpeaking(false);
  const say = () => {
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(synth.getVoices());
    if (voice) { utter.voice = voice; utter.lang = voice.lang; }
    utter.rate = 0.95; // a touch slower reads as calmer and more human
    utter.pitch = 1.0;
    utter.onstart = () => onSpeaking(true);
    utter.onend = utter.onerror = () => onSpeaking(false);
    utter.onboundary = onWord; // TTS exposes no audio level; each spoken word is the next best real signal
    currentUtterance = utter;
    synth.speak(utter);
    // onend is unreliable after cancel(); the engine's own flag is the source of truth.
    window.clearInterval(speakWatch);
    speakWatch = window.setInterval(() => {
      if (synth.speaking || synth.pending) return;
      window.clearInterval(speakWatch);
      if (currentUtterance === utter) currentUtterance = null;
      onSpeaking(false);
    }, 250);
  };
  // Chrome loads voices async; the first call can see an empty list.
  if (synth.getVoices().length) say();
  else synth.addEventListener("voiceschanged", say, { once: true });
}

/**
 * Decision 3 (PLAN-nana.md): Vapi runs the tool on its servers, so when the SDK reports a
 * simulate_and_check_risk tool call we re-run it from the browser to get the result for the Risk Card.
 * When Vapi keys are absent, falls back to Web Speech API (mic + TTS) and 1-click demo prompts.
 */
export default function VoiceCopilotPanel({
  ownerPubkey,
  onCheck,
  lastResult,
  checking = false,
}: {
  ownerPubkey: string;
  onCheck: (args: ToolArgs) => void;
  lastResult?: SimulateResult | null;
  checking?: boolean;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vapiRef = useRef<any>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "live">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [typed, setTyped] = useState("");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onCheckRef = useRef(onCheck);
  useEffect(() => { onCheckRef.current = onCheck; });
  const lastSpokenRef = useRef<SimulateResult | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [lines]);

  // The ring reacts to real sound: Vapi's volume, the mic's level, or TTS word boundaries.
  // Written straight to a CSS variable so 60fps updates don't re-render React.
  const ringRef = useRef<HTMLSpanElement>(null);
  const levelRef = useRef(0);
  const rafRef = useRef(0);
  const micRef = useRef<{ stream: MediaStream; ac: AudioContext } | null>(null);
  function setLevel(l: number) {
    levelRef.current = l;
    ringRef.current?.style.setProperty("--lvl", l.toFixed(3));
  }
  function pulse(l: number) {
    setLevel(Math.max(levelRef.current, Math.min(1, l)));
    if (rafRef.current) return;
    const decay = () => {
      const n = levelRef.current * 0.86;
      setLevel(n < 0.01 ? 0 : n);
      rafRef.current = n < 0.01 ? 0 : requestAnimationFrame(decay);
    };
    rafRef.current = requestAnimationFrame(decay);
  }
  function stopMic() {
    micRef.current?.stream.getTracks().forEach((t) => t.stop());
    micRef.current?.ac.close();
    micRef.current = null;
  }
  async function startMicMeter() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ac = new AudioContext();
      const an = ac.createAnalyser();
      an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an);
      micRef.current = { stream, ac };
      const buf = new Uint8Array(an.fftSize);
      const read = () => {
        if (!micRef.current) return;
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        pulse(Math.sqrt(sum / buf.length) * 5);
        requestAnimationFrame(read);
      };
      read();
    } catch { /* meter is decoration; recognition still works without it */ }
  }
  function flash(kind: "ok" | "bad") {
    const el = ringRef.current;
    if (!el) return;
    el.dataset.flash = kind;
    setTimeout(() => { if (el.dataset.flash === kind) delete el.dataset.flash; }, 1400);
  }

  useEffect(() => () => {
    stopMic();
    cancelAnimationFrame(rafRef.current);
    vapiRef.current?.stop();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Append assistant plain-English summary to transcript & speak via TTS when not in live Vapi call
  useEffect(() => {
    if (!lastResult || lastResult === lastSpokenRef.current) return;
    lastSpokenRef.current = lastResult;
    setLines((prev) => [...prev, { role: "assistant", text: lastResult.voiceSummary, final: true }]);
    flash(lastResult.allowed ? "ok" : "bad");
    if (status !== "live" && !muted) speakOutLoud(lastResult.voiceSummary, setSpeaking, () => pulse(0.7));
  // pulse/flash only touch refs, so they never go stale.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastResult, status, muted]);

  function runCommand(command: string): boolean {
    const m = command.match(/send\s+([\d.]+)\s*sol\s+to\s+(.+?)(?:\s+(?:via|on|at)\s+(\S+?))?[.!?]*\s*$/i);
    if (!m) {
      setError('Try: "Send 0.1 SOL to Kwame"');
      return false;
    }
    setError(null);
    setLines((p) => [...p, { role: "user", text: command, final: true }]);
    onCheck({ amountSol: Number(m[1]), recipientInput: m[2].trim(), ...(m[3] ? { targetUrlOrToken: m[3] } : {}) });
    return true;
  }

  async function start() {
    setError(null);
    if (VAPI_PUBLIC_KEY && VAPI_ASSISTANT_ID) return startVapi();
    // Browser SpeechRecognition fallback for zero-key voice demo
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setError("Browser SpeechRecognition unavailable. You can type the payment instead.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    setStatus("live");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) runCommand(transcript);
      setStatus("idle");
    };
    rec.onerror = () => {
      setError("Mic permission denied or no speech detected. You can type the payment instead.");
      setStatus("idle");
      stopMic();
    };
    rec.onend = () => { setStatus("idle"); stopMic(); };
    rec.start();
    startMicMeter();
  }

  async function startVapi() {
    setStatus("connecting");
    if (!vapiRef.current) {
      const { default: Vapi } = await import("@vapi-ai/web");
      const v = new Vapi(VAPI_PUBLIC_KEY);
      v.on("call-start", () => setStatus("live"));
      v.on("call-end", () => { setStatus("idle"); setSpeaking(false); });
      v.on("speech-start", () => setSpeaking(true));
      v.on("speech-end", () => setSpeaking(false));
      v.on("volume-level", (l: number) => pulse(l * 1.6));
      v.on("error", (e: unknown) => { setError(String((e as Error)?.message ?? JSON.stringify(e))); setStatus("idle"); });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      v.on("message", (m: any) => {
        if (m.type === "transcript") {
          setLines((prev) => {
            const last = prev[prev.length - 1];
            const line = { role: m.role, text: m.transcript, final: m.transcriptType === "final" };
            return last && !last.final && last.role === m.role ? [...prev.slice(0, -1), line] : [...prev, line];
          });
        }
        if (m.type === "tool-calls") {
          for (const call of m.toolCallList ?? []) {
            if (call.function?.name !== "simulate_and_check_risk") continue;
            const a = call.function.arguments;
            const args = typeof a === "string" ? JSON.parse(a) : a;
            onCheckRef.current({ ...args, amountSol: Number(args.amountSol) });
          }
        }
      });
      vapiRef.current = v;
    }
    try {
      await vapiRef.current.start(VAPI_ASSISTANT_ID, { variableValues: { ownerPubkey } });
    } catch (e) {
      setError(String((e as Error)?.message ?? e)); setStatus("idle");
    }
  }

  function stop() { vapiRef.current?.stop(); setStatus("idle"); }

  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    if (runCommand(typed)) setTyped("");
  }

  const live = status === "live";
  return (
    <Card>
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="relative shrink-0">
          <span
            ref={ringRef}
            aria-hidden="true"
            style={{ transform: "scale(calc(1 + var(--lvl, 0) * 0.35))" }}
            className={`pointer-events-none absolute -inset-1.5 rounded-full border-2 transition-[opacity,border-color] duration-200 ease-out motion-reduce:transform-none! data-[flash=bad]:border-red-400 data-[flash=bad]:opacity-100 data-[flash=ok]:border-accent data-[flash=ok]:opacity-100 ${live ? "border-violet opacity-100" : speaking ? "border-accent opacity-80" : "border-transparent opacity-0"}`}
          />
          {checking && (
            <span aria-hidden="true" className="pointer-events-none absolute -inset-1.5 animate-spin rounded-full border-2 border-line border-t-accent [animation-duration:1.1s] motion-reduce:animate-none" />
          )}
          <button
            onClick={live ? stop : start}
            disabled={status === "connecting"}
            aria-label={live ? "Stop listening" : "Start speaking"}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-100 active:scale-95 motion-reduce:active:scale-100 disabled:opacity-50 ${live ? "bg-violet text-white hover:bg-violet/85" : "bg-accent text-on-accent hover:bg-accent-hover"}`}
          >
            {live ? (
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" /></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            )}
          </button>
          </span>
          <div>
            <h2 className="font-semibold text-ink">
              {live ? "Listening…" : checking ? "Checking…" : speaking ? "KasaPay is replying" : status === "connecting" ? "Connecting…" : "Who do you want to pay?"}
            </h2>
            <p className="text-sm text-muted">Tap the mic and say something like “Send 0.1 SOL to Kwame”.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setMuted((m) => !m);
            if (!muted && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
          }}
          aria-pressed={muted}
          className="shrink-0 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {muted ? "Unmute replies" : "Mute replies"}
        </button>
      </div>

      <div ref={logRef} className="mb-3 h-40 space-y-1.5 overflow-y-auto rounded-lg bg-canvas p-3 text-sm border border-line" aria-live="polite">
        {lines.length === 0 && <p className="text-muted">Your conversation will show here.</p>}
        {lines.map((l, i) => (
          <p key={i} className={l.final ? "" : "opacity-60"}>
            <span className={"font-medium text-ink"}>
              {l.role === "user" ? "You" : "KasaPay"}:{" "}
            </span>
            <span className="text-ink">{l.text}</span>
          </p>
        ))}
      </div>

      <form onSubmit={submitTyped} className="flex gap-2">
        <label htmlFor="typed-cmd" className="sr-only">Type a payment</label>
        <input id="typed-cmd" className={`${inputCls} mt-0`} placeholder="Or type it: Send 0.1 SOL to Kwame" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className={btnCls}>Check</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="text-muted">Try an example:</span>
        {DEMO_PROMPTS.map((p) => (
          <button key={p.label} type="button" onClick={() => runCommand(p.command)} className="text-accent underline-offset-4 hover:underline">
            {p.label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-amber-400">{error}</p>}
    </Card>
  );
}
