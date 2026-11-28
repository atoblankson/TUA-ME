"use client";
import { useEffect, useRef, useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import type { SimulateRequest, SimulateResult } from "@/types/kasapay";
import { VAPI_ASSISTANT_ID, VAPI_PUBLIC_KEY } from "@/client/config";

type Line = { role: string; text: string; final: boolean };
type ToolArgs = Omit<SimulateRequest, "ownerPubkey">;

const DEMO_PROMPTS: { label: string; command: string; tone: string }[] = [
  { label: "Scene 1: Safe Pay", command: "Send 0.1 SOL to Kwame", tone: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20" },
  { label: "Scene 2: Over-Limit Block", command: "Send 5 SOL to 6Fu1yR6g2mAo5PiKxN77hvWmMYkBR3Y4oEz2Y3YBnhZ5", tone: "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20" },
  { label: "Scene 3: Scam dApp Flag", command: "Send 0.2 SOL to Kwame via fake-airdrop-solana.xyz", tone: "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20" },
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

function speakOutLoud(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const say = () => {
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(synth.getVoices());
    if (voice) { utter.voice = voice; utter.lang = voice.lang; }
    utter.rate = 0.95; // a touch slower reads as calmer and more human
    utter.pitch = 1.0;
    synth.speak(utter);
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
}: {
  ownerPubkey: string;
  onCheck: (args: ToolArgs) => void;
  lastResult?: SimulateResult | null;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vapiRef = useRef<any>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "live">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [typed, setTyped] = useState("");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onCheckRef = useRef(onCheck);
  onCheckRef.current = onCheck;
  const lastSpokenRef = useRef<SimulateResult | null>(null);

  useEffect(() => () => {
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
    if (status !== "live" && !muted) {
      setSpeaking(true);
      speakOutLoud(lastResult.voiceSummary);
      const t = setTimeout(() => setSpeaking(false), Math.min(6000, Math.max(2000, lastResult.voiceSummary.length * 55)));
      return () => clearTimeout(t);
    }
  }, [lastResult, status, muted]);

  function runCommand(command: string) {
    const m = command.match(/send\s+([\d.]+)\s*sol\s+to\s+(.+?)(?:\s+(?:via|on|at)\s+(\S+?))?[.!?]*\s*$/i);
    if (!m) {
      setError('Try: "Send 0.1 SOL to Kwame"');
      return;
    }
    setError(null);
    setLines((p) => [...p, { role: "user", text: command, final: true }]);
    onCheck({ amountSol: Number(m[1]), recipientInput: m[2].trim(), ...(m[3] ? { targetUrlOrToken: m[3] } : {}) });
  }

  async function start() {
    setError(null);
    if (VAPI_PUBLIC_KEY && VAPI_ASSISTANT_ID) return startVapi();
    // Browser SpeechRecognition fallback for zero-key voice demo
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setError("Browser SpeechRecognition unavailable. Use the quick demo buttons or text box below.");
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
      setError("Mic permission denied or no speech detected. Use the quick demo buttons below.");
      setStatus("idle");
    };
    rec.onend = () => setStatus("idle");
    rec.start();
  }

  async function startVapi() {
    setStatus("connecting");
    if (!vapiRef.current) {
      const { default: Vapi } = await import("@vapi-ai/web");
      const v = new Vapi(VAPI_PUBLIC_KEY);
      v.on("call-start", () => setStatus("live"));
      v.on("call-end", () => { setStatus("idle"); setVolume(0); setSpeaking(false); });
      v.on("speech-start", () => setSpeaking(true));
      v.on("speech-end", () => setSpeaking(false));
      v.on("volume-level", (l: number) => setVolume(l));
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
    runCommand(typed);
    setTyped("");
  }

  const live = status === "live";
  return (
    <Card title="Voice Copilot">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={live ? stop : start}
            disabled={status === "connecting"}
            aria-label={live ? "Stop talking to KasaPay" : "Talk to KasaPay"}
            className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl transition ${live ? "bg-red-600 animate-pulse" : "bg-violet-600 hover:bg-violet-500"} disabled:opacity-50`}
            style={live ? { boxShadow: `0 0 0 ${4 + volume * 24}px rgba(139,92,246,0.35)` } : undefined}
          >🎙</button>
          <div>
            <div className="font-semibold text-zinc-100">
              {live ? "Listening…" : speaking ? "KasaPay is speaking…" : status === "connecting" ? "Connecting…" : "Talk to KasaPay"}
            </div>
            <div className="text-xs text-zinc-400">
              {VAPI_PUBLIC_KEY && VAPI_ASSISTANT_ID ? "Vapi Voice AI active" : "Browser Voice + TTS active"} · Say “Send 0.1 SOL to Kwame”
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setMuted((m) => !m);
            if (!muted && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
          }}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
        >
          {muted ? "🔇 Muted" : "🔊 Voice On"}
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {DEMO_PROMPTS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => runCommand(p.command)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${p.tone}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mb-3 h-40 space-y-1.5 overflow-y-auto rounded-lg bg-zinc-950 p-3 text-sm border border-zinc-800/70" aria-live="polite">
        {lines.length === 0 && <p className="text-zinc-600">Tap a demo scenario above or speak/type a command…</p>}
        {lines.map((l, i) => (
          <p key={i} className={l.final ? "" : "opacity-60"}>
            <span className={l.role === "user" ? "font-medium text-violet-400" : "font-medium text-emerald-400"}>
              {l.role === "user" ? "You" : "KasaPay"}:{" "}
            </span>
            <span className="text-zinc-200">{l.text}</span>
          </p>
        ))}
      </div>

      <form onSubmit={submitTyped} className="flex gap-2">
        <input className={inputCls} placeholder="Or type: Send 0.1 SOL to Kwame" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className={btnCls}>Check</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-amber-400">{error}</p>}
    </Card>
  );
}
