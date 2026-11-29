"use client";
import { useEffect, useRef, useState } from "react";
import type Vapi from "@vapi-ai/web";
import type { SimulateRequest, SimulateResult, VaultView } from "@/types/kasapay";
import { displayRecipient, toSol, VAPI_ASSISTANT_ID, VAPI_PUBLIC_KEY } from "@/client/config";
import { checkRisk, getContacts } from "@/client/api";
import { parseCopilotIntent } from "@/client/copilotIntent";
import { remainingDaily } from "@/client/policy";
import { mockWalletLamports } from "@/client/mocks";
import { isMock, updatePolicy, type VaultCtx } from "@/client/vault";
import voiceTools from "../../vapi/tools.json";
import Headline from "./Headline";
import Orb from "./Orb";
import ChipRow, { type PromptChip } from "./ChipRow";
import CommandBar from "./CommandBar";
import ReplyBubble from "./ReplyBubble";
import type { NavTab } from "./Sidebar";

type Line = { role: string; text: string; final: boolean };
type ToolArgs = Omit<SimulateRequest, "ownerPubkey">;
const useVapiVoice = Boolean(VAPI_PUBLIC_KEY && VAPI_ASSISTANT_ID);

const DEMO_PROMPTS: readonly PromptChip[] = [
  { label: "Check balance", command: "What's my balance?", tone: "info" },
  { label: "Pay a contact", command: "Send 0.1 SOL to Kwame", tone: "pay" },
  { label: "Over your limit", command: "Send 5 SOL to 6Fu1yR6g2mAo5PiKxN77hvWmMYkBR3Y4oEz2Y3YBnhZ5", tone: "warn" },
  { label: "Suspicious site", command: "Send 0.2 SOL to Kwame via defex.cc", tone: "danger" },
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
  ctx,
  vault,
  onVaultChanged,
  onPolicyToggled,
  onClearResult,
  onCheck,
  lastResult,
  resultKey = 0,
  checkError = null,
  onExecuted,
  checking = false,
}: {
  ownerPubkey: string;
  ctx: VaultCtx;
  vault: VaultView;
  onVaultChanged?: () => void;
  onPolicyToggled?: (paused: boolean, sig: string) => void;
  onClearResult?: () => void;
  onCheck: (args: ToolArgs) => void;
  lastResult?: SimulateResult | null;
  resultKey?: number;
  checkError?: string | null;
  onExecuted?: (sig: string, result: SimulateResult) => void;
  checking?: boolean;
  onNavigate?: (tab: NavTab) => void;
}) {
  const vapiRef = useRef<Vapi | null>(null);
  const vapiStatus = useRef<"idle" | "connecting" | "live">("idle");
  const pendingSpeech = useRef<string | null>(null);
  const mutedRef = useRef(false);
  const vapiAudio = useRef<HTMLAudioElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "live">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [queryBusy, setQueryBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [typed, setTyped] = useState("");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onCheckRef = useRef(onCheck);
  const demoToolHandler = useRef(handleDemoVoiceTool);
  const demoVoiceSession = useRef(false);

  useEffect(() => {
    onCheckRef.current = onCheck;
    demoToolHandler.current = handleDemoVoiceTool;

  });
  const lastSpokenRef = useRef<SimulateResult | null>(null);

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

  useEffect(() => {
    // @daily-co/daily-js logs a console.error on normal Vapi server hangup/timeout,
    // which triggers Next.js's dev error overlay. Downgrade only that benign log to warn.
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      if (args.some((a) => typeof a === "string" && /Meeting ended due to ejection/i.test(a))) {
        console.warn(...args);
        return;
      }
      origError.apply(console, args);
    };
    return () => {
      console.error = origError;
      stopMic();
      cancelAnimationFrame(rafRef.current);
      vapiRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // A live voice-requested payment is already narrated by the assistant's server tool.
  const paymentFromVapi = useRef(false);
  useEffect(() => {
    if (!lastResult || lastResult === lastSpokenRef.current) return;
    lastSpokenRef.current = lastResult;
    speakReply(lastResult.voiceSummary, lastResult.allowed ? "ok" : "bad", paymentFromVapi.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastResult]);

  function speakReply(text: string, flashKind?: "ok" | "bad", transcriptOnly = false) {
    setLines((p) => [...p, { role: "assistant", text, final: true }]);
    if (flashKind) flash(flashKind);
    if (transcriptOnly || mutedRef.current) return;
    if (!useVapiVoice) {
      speakOutLoud(text, setSpeaking, () => pulse(0.7));
    } else if (vapiStatus.current === "live") {
      vapiRef.current?.say(text);
    } else {
      pendingSpeech.current = text;
      void startVapi(true);
    }
  }

  async function handleCopilotQuery(intent: ReturnType<typeof parseCopilotIntent>) {
    onClearResult?.();
    const mock = isMock(ctx);
    setQueryBusy(true);
    try {
      if (intent.kind === "balance") {
        const walletLamports = ctx.demo
          ? mockWalletLamports(ownerPubkey)
          : await ctx.connection.getBalance(ctx.owner).catch(() => null);
        const vaultSol = toSol(vault.treasuryLamports).toFixed(3);
        const walletPart =
          walletLamports !== null ? ` and ${toSol(walletLamports).toFixed(3)} SOL in your connected wallet` : "";
        speakReply(`You have ${vaultSol} SOL in your Policy Vault${walletPart}.`, "ok");
        return;
      }

      if (intent.kind === "limits") {
        const nowSec = Math.floor(Date.now() / 1000);
        const leftSol = toSol(remainingDaily(vault, nowSec)).toFixed(3);
        const dailySol = toSol(vault.dailyLimit).toFixed(2);
        const perTxSol = toSol(vault.perTxLimit).toFixed(2);
        const statusNote = vault.isPaused ? " Your vault is currently paused." : "";
        speakReply(
          `You have ${leftSol} SOL left in today's ${dailySol} SOL daily limit, with a ${perTxSol} SOL max per transfer.${statusNote}`,
          vault.isPaused ? "bad" : "ok",
        );
        return;
      }

      if (intent.kind === "risk_check") {
        const res = await checkRisk(intent.target, mock);
        const flagged = res.status === "flagged";
        speakReply(
          flagged
            ? `Warning for ${intent.target}: ${res.notes}`
            : `Checked ${intent.target}: ${res.notes}`,
          flagged ? "bad" : "ok",
        );
        return;
      }

      if (intent.kind === "pause_vault" || intent.kind === "resume_vault") {
        const pause = intent.kind === "pause_vault";
        if (vault.isPaused === pause) {
          speakReply(pause ? "Your vault is already paused." : "Your vault is already active.", "ok");
          return;
        }
        const sig = await updatePolicy(ctx, vault.dailyLimit, vault.perTxLimit, pause);
        if (onPolicyToggled) onPolicyToggled(pause, sig);
        else onVaultChanged?.();
        speakReply(
          pause
            ? "Vault paused. All outgoing transfers are locked on-chain until you resume."
            : "Vault resumed. Transfers within your limits are active again.",
          "ok",
        );
        return;
      }

      if (intent.kind === "contacts") {
        const list = await getContacts(mock);
        const msg = list.length
          ? `Your saved contacts are ${list.map((c) => c.name).join(", ")}.`
          : "You don't have any saved contacts yet.";
        speakReply(msg, "ok");
        return;
      }

      if (intent.kind === "help") {
        speakReply(
          'I am your Solana wallet copilot. You can ask for your balance or daily limits, check if a link is safe, pause or resume your vault, list contacts, or say "Send 0.1 SOL to Kwame" to preview a transfer safely.',
          "ok",
        );
        return;
      }

      if (intent.kind === "unknown") {
        speakReply(
          'I did not catch a Solana wallet action there. Try asking "What\'s my balance?", "How much can I spend today?", "Is defex.cc safe?", "Pause my vault", or "Send 0.1 SOL to Kwame".',
        );
      }
    } catch (e) {
      setError(String((e as Error).message ?? e));
      flash("bad");
    } finally {
      setQueryBusy(false);
    }
  }

  async function handleDemoVoiceTool(name: string, args: Record<string, unknown>) {
    if (name === "get_vault_status") {
      await handleCopilotQuery({ kind: args?.query === "limits" ? "limits" : "balance" });
    } else if (name === "check_site_risk" && typeof args?.target === "string") {
      await handleCopilotQuery({ kind: "risk_check", target: args.target });
    } else if (name === "simulate_and_check_risk") {
      onClearResult?.();
      const amountSol = Number(args?.amountSol);
      if (!Number.isFinite(amountSol) || amountSol <= 0) {
        speakReply("How much SOL would you like to preview?");
        return;
      }
      const recipient = typeof args?.recipientInput === "string" ? args.recipientInput.trim() : "";
      const contacts = await getContacts(true);
      const contact = contacts.find(({ name }) => name.toLowerCase() === recipient.toLowerCase());
      if (!contact) {
        speakReply("I couldn't match that to a saved contact. Please repeat the contact name.");
        return;
      }
      paymentFromVapi.current = false;
      onCheckRef.current({
        amountSol,
        recipientInput: contact.name,
        ...(typeof args.targetUrlOrToken === "string" ? { targetUrlOrToken: args.targetUrlOrToken } : {}),
      });
    }
  }

  function runCommand(command: string): boolean {
    if (!command.trim()) return false;
    const intent = parseCopilotIntent(command);
    setError(null);
    setLines((p) => [...p, { role: "user", text: command, final: true }]);
    if (intent.kind === "send") {
      paymentFromVapi.current = false;
      onCheck({
        amountSol: intent.amountSol,
        recipientInput: intent.recipientInput,
        ...(intent.targetUrlOrToken ? { targetUrlOrToken: intent.targetUrlOrToken } : {}),
      });
    } else {
      void handleCopilotQuery(intent);
    }
    return true;
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    window.clearInterval(speakWatch);
    currentUtterance = null;
    setSpeaking(false);
  }

  async function start() {
    setError(null);
    stopSpeaking();
    if (useVapiVoice) return startVapi();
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
    recognitionRef.current = rec;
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
    rec.onend = () => {
      recognitionRef.current = null;
      setStatus("idle");
      stopMic();
    };
    rec.start();
    startMicMeter();
  }

  function resetVapiStatus() {
    pendingSpeech.current = null;
    vapiAudio.current = null;
    vapiStatus.current = "idle";
    setStatus("idle");
    setSpeaking(false);
  }

  async function startVapi(replyOnly = false) {
    if (vapiStatus.current !== "idle") return;
    demoVoiceSession.current = isMock(ctx);
    setError(null);
    vapiStatus.current = "connecting";
    setStatus("connecting");
    try {
      if (!vapiRef.current) {
        const { default: Vapi } = await import("@vapi-ai/web");
        const v = new Vapi(VAPI_PUBLIC_KEY);
        v.on("call-start", () => {
          vapiStatus.current = "live";
          setStatus("live");
          const reply = pendingSpeech.current;
          pendingSpeech.current = null;
          if (reply && !mutedRef.current) v.say(reply);
        });
        v.on("call-end", resetVapiStatus);
        v.on("speech-start", () => setSpeaking(true));
        v.on("speech-end", () => setSpeaking(false));
        v.on("volume-level", (l: number) => pulse(l * 1.6));
        v.on("local-volume-level", (l) => pulse(l * 5));
        v.on("audio", (player) => {
          vapiAudio.current = player;
          player.muted = mutedRef.current;
        });
        v.on("error", (e: unknown) => {
          const msg =
            e instanceof Error
              ? e.message
              : typeof (e as { errorMsg?: string })?.errorMsg === "string"
                ? (e as { errorMsg: string }).errorMsg
                : typeof (e as { error?: { message?: string; msg?: string } })?.error?.message === "string"
                  ? (e as { error: { message: string } }).error.message
                  : typeof (e as { error?: { msg?: string } })?.error?.msg === "string"
                    ? (e as { error: { msg: string } }).error.msg
                    : "";
          // Daily emits an ejection error whenever Vapi's server ends a call (e.g. silence timeout or hangup).
          if (!/meeting ended|ejection/i.test(msg)) {
            setError(msg || "Vapi reported an audio or connection error.");
          }
          resetVapiStatus();
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        v.on("message", (m: any) => {
          if (m.type === "status-update" && m.status === "ended" && typeof m.endedReason === "string") {
            const normalEnds = new Set(["customer-ended-call", "assistant-ended-call", "silence-timed-out"]);
            if (!normalEnds.has(m.endedReason)) {
              setError(`Vapi ended the call (${m.endedReason}).`);
            }
          }
          if (m.type === "transcript") {
            setLines((prev) => {
              const last = prev[prev.length - 1];
              const line = { role: m.role, text: m.transcript, final: m.transcriptType === "final" };
              return last && !last.final && last.role === m.role ? [...prev.slice(0, -1), line] : [...prev, line];
            });
          }
          if (m.type === "tool-calls") {
            for (const call of m.toolCallList ?? []) {
              const name = call.function?.name;
              const a = call.function?.arguments;
              let args;
              try { args = typeof a === "string" ? JSON.parse(a) : a; } catch { continue; }
              if (demoVoiceSession.current) {
                void demoToolHandler.current(name, args).catch(() => {
                  setError("KasaPay couldn't read the demo wallet. Please try again.");
                });
                continue;
              }
              if (name === "simulate_and_check_risk") {
                if (!args) continue;
                paymentFromVapi.current = true;
                onCheckRef.current({ ...args, amountSol: Number(args.amountSol) });
              }
            }
          }
        });
        vapiRef.current = v;
      }
      if (vapiStatus.current !== "connecting") return;
      const call = await vapiRef.current.start(VAPI_ASSISTANT_ID, {
        variableValues: { ownerPubkey },
        ...(demoVoiceSession.current ? {
          // The SDK declaration types this as one event, but the API accepts an array.
          clientMessages: ["transcript", "tool-calls", "status-update"] as unknown as "tool-calls",
          model: {
            provider: "openai",
            model: "gpt-4o-mini",
            messages: [{
              role: "system",
              content: "You are KasaPay in a simulated wallet demo. For balance or limits call get_vault_status with query balance or limits. For proposed payments call simulate_and_check_risk with the exact contact name heard and SOL amount. A contact name such as Kwame is enough. If a name is unclear or sounds like a number, ask the caller to repeat the name. Never guess a recipient or ask for a full address in demo mode. Use check_site_risk for link safety checks. The app speaks the result of each tool. Do not narrate a tool result yourself or claim a payment was sent. A payment request only creates a preview for review.",
            }],
            toolIds: [],
            tools: voiceTools.map((tool) => ({
              ...tool,
              type: "function" as const,
              function: {
                ...tool.function,
                parameters: {
                  ...tool.function.parameters,
                  type: "object" as const,
                  properties: tool.function.name === "get_vault_status"
                    ? { query: { type: "string" as const, enum: ["balance", "limits"] } }
                    : Object.fromEntries(Object.entries(tool.function.parameters.properties).map(
                      ([key, schema]) => [key, { ...schema, type: "string" as const }],
                    )),
                },
              },
            })),
          },
        } : {}),
        ...(replyOnly ? { firstMessageMode: "assistant-waits-for-user" as const } : {}),
      });
      if (!call && vapiStatus.current === "connecting") {
        setError((previous) => previous ?? "Vapi could not start the voice session.");
        resetVapiStatus();
      }
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
      resetVapiStatus();
    }
  }

  function stop() {
    resetVapiStatus();
    vapiRef.current?.stop();
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    recognitionRef.current = null;
    stopMic();
    setStatus("idle");
  }

  function clearSession() {
    stop();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setLines([]);
    setError(null);
    onClearResult?.();
  }

  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    if (runCommand(typed)) setTyped("");
  }

  function handleExecuted(sig: string, res: SimulateResult) {
    onExecuted?.(sig, res);
    const recipient = displayRecipient(res.recipientLabel);
    speakReply(
      `Sent ${res.amountSol} SOL to ${recipient}. You have ${res.remainingDailySol.toFixed(3)} SOL left in today's daily limit.`,
      "ok",
    );
  }

  function handleExecutionError(msg: string) {
    speakReply(`The transfer was not sent: ${msg}`, "bad");
  }

  function toggleMute() {
    mutedRef.current = !mutedRef.current;
    if (vapiAudio.current) vapiAudio.current.muted = mutedRef.current;
    setMuted((m) => !m);
    if (!muted && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  const live = status === "live";
  const connecting = status === "connecting";
  const busy = checking || queryBusy;
  const showDrawer = lines.length > 0 || live || connecting || busy || !!lastResult;

  return (
    <div className="flex min-h-screen flex-col items-center justify-between px-4 pb-24 pt-16 md:pb-8 md:pt-[7vh]">
      {/* Top Hero: Headline + Orb (stays full-size and centered) */}
      <div className="flex shrink-0 flex-col items-center gap-6 transition-all duration-500 sm:gap-8">
        <Headline />
        <div data-tour="voice-orb">
          <Orb
            status={status}
            speaking={speaking}
            checking={busy}
            muted={muted}
            hideReflection={showDrawer}
            ringRef={ringRef}
            onToggleVoice={live ? stop : start}
            onToggleMute={toggleMute}
          />
        </div>
      </div>

      {/* Error banner (when preflight throws before a result returns) */}
      {checkError || error ? (
        <div className="my-2 flex w-full max-w-[660px] flex-col items-center gap-2">
          <p role="alert" className="w-full rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2 text-xs font-medium text-amber-800">
            {checkError || error}
          </p>
        </div>
      ) : null}

      {/* Bottom pinned zone: Chips above, then Voice/Approval drawer tucked directly behind CommandBar */}
      <div className="flex w-full shrink-0 flex-col items-center gap-2.5">
        <div data-tour="demo-chips" className="flex w-full justify-center">
          <ChipRow
            chips={DEMO_PROMPTS}
            onSelectChip={(cmd) => runCommand(cmd)}
          />
        </div>
        <div className="flex w-full max-w-[660px] flex-col items-center">
          {showDrawer && (
            <ReplyBubble
              lines={lines}
              status={status}
              speaking={speaking}
              checking={busy}
              muted={muted}
              ctx={ctx}
              pendingResult={lastResult}
              resultKey={resultKey}
              onExecuted={handleExecuted}
              onExecutionError={handleExecutionError}
              onToggleVoice={live ? stop : start}
              onToggleMute={toggleMute}
              onClose={live || connecting ? stop : clearSession}
            />
          )}
          <div data-tour="command-bar" className="w-full">
            <CommandBar
              value={typed}
              onChange={setTyped}
              onSubmit={submitTyped}
              onToggleVoice={live ? stop : start}
              live={live}
              connecting={connecting}
              checking={busy}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
