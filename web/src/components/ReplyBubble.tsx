"use client";
import { useEffect, useRef, useState } from "react";
import type { SimulateResult } from "@/types/kasapay";
import { executeTransfer, type VaultCtx } from "@/client/vault";
import { displayRecipient, explorerTx, isSavedLabel } from "@/client/config";
import { programErrorMessage } from "@/client/policy";

export interface TranscriptLine {
  role: string;
  text: string;
  final: boolean;
}

interface ApprovalStripProps {
  ctx: VaultCtx;
  pendingResult: SimulateResult;
  onExecuted?: (sig: string, result: SimulateResult) => void;
  onExecutionError?: (message: string) => void;
}

function ApprovalStrip({ ctx, pendingResult, onExecuted, onExecutionError }: ApprovalStripProps) {
  const [txBusy, setTxBusy] = useState(false);
  const [txSig, setTxSig] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const ok = pendingResult.allowed && !!pendingResult.resolvedRecipient;
  const reasons = pendingResult.blockReasons?.length
    ? pendingResult.blockReasons
    : [pendingResult.voiceSummary];

  const riskBadge =
    pendingResult.riskLevel === "LOW"
      ? "bg-emerald-100 text-emerald-700 border-emerald-200"
      : pendingResult.riskLevel === "MEDIUM"
        ? "bg-amber-100 text-amber-700 border-amber-200"
        : "bg-rose-100 text-rose-700 border-rose-200";

  async function approve() {
    if (!pendingResult.resolvedRecipient) return;
    setTxBusy(true);
    setTxError(null);
    try {
      const s = await executeTransfer(
        ctx,
        pendingResult.resolvedRecipient,
        pendingResult.amountSol,
        pendingResult.targetUrlOrToken,
      );
      setTxSig(s);
      onExecuted?.(s, pendingResult);
    } catch (e) {
      const msg = programErrorMessage(e);
      setTxError(msg);
      onExecutionError?.(msg);
    } finally {
      setTxBusy(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border bg-white/85 p-3 shadow-xs ${
        ok ? "border-emerald-200/90" : "border-rose-200/90"
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 font-medium text-ink">
          <span className="font-semibold tabular-nums">{pendingResult.amountSol} SOL</span>
          <span className="text-muted">→</span>
          <span title={pendingResult.resolvedRecipient ?? pendingResult.recipientLabel}>
            {displayRecipient(pendingResult.recipientLabel)}
            {isSavedLabel(pendingResult.recipientLabel) ? " · saved" : ""}
          </span>
          <span className="text-muted">·</span>
          <span className="text-muted tabular-nums">
            Left today: {pendingResult.remainingDailySol.toFixed(3)} SOL
          </span>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${riskBadge}`}>
          Risk: {pendingResult.riskLevel.toLowerCase()}
        </span>
      </div>

      {!ok && <p className="mb-2 text-xs text-rose-700">{reasons.join(" · ")}</p>}
      {txError && (
        <p role="alert" className="mb-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-600">
          {txError}
        </p>
      )}

      {txSig ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-center text-xs font-medium text-emerald-700">
          {txSig.startsWith("KasaDemo") ? (
            <span>
              Sent from the demo vault · <code className="font-mono text-[11px] text-emerald-800">{txSig}</code>
            </span>
          ) : (
            <a
              className="underline underline-offset-4 hover:text-emerald-900"
              href={explorerTx(txSig)}
              target="_blank"
              rel="noreferrer"
            >
              Sent. View on Solana Explorer
            </a>
          )}
        </div>
      ) : ok ? (
        <button
          type="button"
          className="w-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#EC4899] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-pink-500/25 transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          disabled={txBusy}
          onClick={approve}
        >
          {txBusy ? "Waiting for your wallet…" : "Approve and send"}
        </button>
      ) : (
        <button
          type="button"
          className="w-full rounded-full bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-500"
          disabled
        >
          Can’t send this payment
        </button>
      )}
    </div>
  );
}

interface ReplyBubbleProps {
  lines: TranscriptLine[];
  status: "idle" | "connecting" | "live";
  speaking: boolean;
  checking: boolean;
  muted: boolean;
  ctx: VaultCtx;
  pendingResult?: SimulateResult | null;
  resultKey?: number;
  onExecuted?: (sig: string, result: SimulateResult) => void;
  onExecutionError?: (message: string) => void;
  onToggleVoice: () => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export default function ReplyBubble({
  lines,
  status,
  speaking,
  checking,
  muted,
  ctx,
  pendingResult,
  resultKey = 0,
  onExecuted,
  onExecutionError,
  onToggleVoice,
  onToggleMute,
  onClose,
}: ReplyBubbleProps) {
  const live = status === "live";
  const connecting = status === "connecting";
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, pendingResult]);

  const statusLabel = connecting
    ? "Connecting…"
    : live
      ? "Listening…"
      : checking
        ? "Checking…"
        : speaking
          ? "Speaking…"
          : "Ready";

  const showResultAction = !!pendingResult && !checking;

  return (
    <section
      aria-label="KasaPay voice session"
      aria-live="polite"
      className="glass-panel animate-slide-up relative z-10 mx-auto -mb-5 flex w-[calc(100%-24px)] max-w-[636px] flex-col overflow-hidden rounded-t-[20px] rounded-b-none border-b-0 pb-6 shadow-[0_-6px_26px_-10px_rgba(31,41,55,0.1)]"
    >
      {/* Compact top bar tucked behind the CommandBar */}
      <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] bg-white/55 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-0.5" aria-hidden="true">
            <span
              className={`h-2.5 w-0.5 rounded-full ${
                live || speaking ? "animate-pulse bg-pink-500" : "bg-sky-500"
              }`}
            />
            <span
              className={`h-3 w-0.5 rounded-full ${
                live || speaking ? "animate-pulse bg-pink-400 [animation-delay:120ms]" : "bg-teal-400"
              }`}
            />
            <span
              className={`h-2 w-0.5 rounded-full ${
                live || speaking ? "animate-pulse bg-teal-400 [animation-delay:240ms]" : "bg-pink-400"
              }`}
            />
          </span>
          <span className="text-xs font-semibold tracking-tight text-ink">
            KasaPay
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              live
                ? "bg-pink-100 text-pink-700"
                : checking
                  ? "bg-amber-100 text-amber-800"
                  : speaking
                    ? "bg-teal-100 text-teal-800"
                    : "bg-slate-100 text-muted"
            }`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleVoice}
            disabled={connecting}
            aria-label={live ? "Stop microphone" : "Start microphone"}
            title={live ? "Stop microphone" : "Start microphone"}
            className={`flex h-6 w-6 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-pink-500 disabled:opacity-50 ${
              live
                ? "border-pink-300 bg-pink-50 text-pink-600"
                : "border-black/[0.08] bg-white/80 text-slate-600 hover:bg-white hover:text-ink"
            }`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? "Unmute replies" : "Mute replies"}
            title={muted ? "Unmute replies" : "Mute replies"}
            className={`flex h-6 w-6 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-pink-500 ${
              muted
                ? "border-rose-200 bg-rose-50 text-rose-500"
                : "border-black/[0.08] bg-white/80 text-slate-600 hover:bg-white hover:text-ink"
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

          <button
            type="button"
            onClick={onClose}
            aria-label={live || connecting ? "End voice session" : "Clear replies"}
            className="flex h-6 items-center gap-1 rounded-full bg-rose-500 px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-rose-600 focus-visible:outline-2 focus-visible:outline-rose-500"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span>{live || connecting ? "End" : "Clear"}</span>
          </button>
        </div>
      </div>

      {/* Transcript / reply body + inline payment approval */}
      <div
        ref={bodyRef}
        className={`min-h-[44px] space-y-2 overflow-y-auto px-3.5 py-2.5 text-xs sm:text-[13px] ${
          showResultAction ? "max-h-[240px]" : "max-h-[120px]"
        }`}
      >
        {lines.length === 0 ? (
          <p className="text-muted">
            {connecting
              ? "Connecting…"
              : live
                ? "Listening… ask about your balance, limits, a link, or say “Send 0.1 SOL to Kwame”."
                : "Checking…"}
          </p>
        ) : (
          lines.slice(-4).map((line, idx) => {
            const isUser = line.role === "user";
            return (
              <div key={`${idx}-${line.role}`} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[90%] rounded-xl px-3 py-1.5 leading-snug ${
                    isUser
                      ? "bg-pink-500/12 text-ink"
                      : "bg-white/85 text-ink shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
                  } ${line.final ? "" : "opacity-75"}`}
                >
                  {line.text}
                </div>
              </div>
            );
          })
        )}

        {showResultAction && pendingResult && (
          <ApprovalStrip
            key={resultKey}
            ctx={ctx}
            pendingResult={pendingResult}
            onExecuted={onExecuted}
            onExecutionError={onExecutionError}
          />
        )}
      </div>
    </section>
  );
}
