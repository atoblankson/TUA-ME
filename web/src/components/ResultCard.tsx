"use client";
import { useState } from "react";
import Card, { btnCls } from "./Card";
import type { SimulateResult } from "@/types/kasapay";
import { executeTransfer, type VaultCtx } from "@/client/vault";
import { displayRecipient, explorerTx, isSavedLabel } from "@/client/config";
import { programErrorMessage } from "@/client/policy";

export default function ResultCard({
  result,
  ctx,
  onExecuted,
  onDismiss,
  deepThink = false,
}: {
  result: SimulateResult;
  ctx: VaultCtx;
  onExecuted: (sig: string, result: SimulateResult) => void;
  onDismiss?: () => void;
  deepThink?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ok = result.allowed && !!result.resolvedRecipient;
  const reasons = result.blockReasons?.length ? result.blockReasons : [result.voiceSummary];

  async function approve() {
    setBusy(true); setError(null);
    try {
      const s = await executeTransfer(ctx, result.resolvedRecipient!, result.amountSol, result.targetUrlOrToken);
      setSig(s);
      onExecuted(s, result);
    } catch (e) { setError(programErrorMessage(e)); }
    finally { setBusy(false); }
  }

  const riskBadge =
    result.riskLevel === "LOW"
      ? "bg-emerald-100 text-emerald-700 border-emerald-200"
      : result.riskLevel === "MEDIUM"
        ? "bg-amber-100 text-amber-700 border-amber-200"
        : "bg-rose-100 text-rose-700 border-rose-200";

  return (
    <Card className={`animate-slide-up w-full max-w-[660px] p-5! ${ok ? "border-emerald-200/90" : "border-rose-200/90"}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className={`text-base font-semibold tracking-tight sm:text-lg ${ok ? "text-emerald-700" : "text-rose-600"}`}>
          {ok ? "Ready to send" : "This payment was blocked"}
        </h2>
        <div className="flex items-center gap-2">
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${riskBadge}`}>
            Risk: {result.riskLevel.toLowerCase()}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close result"
              className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <dl className="mb-4 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-muted">Recipient</dt>
        <dd className="min-w-0 text-right font-medium text-ink" title={result.resolvedRecipient ?? result.recipientLabel}>
          {displayRecipient(result.recipientLabel)}
          {isSavedLabel(result.recipientLabel) && <span className="font-normal text-muted"> · saved contact</span>}
        </dd>
        <dt className="text-muted">Amount</dt>
        <dd className="text-right font-semibold tabular-nums text-ink">{result.amountSol} SOL</dd>
        <dt className="text-muted">Left today after this</dt>
        <dd className="text-right tabular-nums text-ink">{result.remainingDailySol.toFixed(3)} SOL</dd>
        <dt className="text-muted">Simulation</dt>
        <dd className={`text-right font-medium ${result.simulationSuccess ? "text-emerald-600" : "text-rose-600"}`}>
          {result.simulationSuccess ? "Passed" : "Failed"}
        </dd>
        <dt className="text-muted">Site check</dt>
        <dd className="text-right text-ink">{result.firecrawlNotes}</dd>
      </dl>

      {deepThink && (
        <div className="mb-3 space-y-1 rounded-2xl border border-slate-200/80 bg-white/70 p-3 text-xs text-slate-600">
          <div className="font-semibold text-ink">Deep Think details</div>
          <div>
            Resolved address:{" "}
            <code className="font-mono text-ink">{result.resolvedRecipient ?? "Unresolved"}</code>
          </div>
          {result.targetUrlOrToken && (
            <div>
              Checked target: <code className="font-mono text-ink">{result.targetUrlOrToken}</code>
            </div>
          )}
          <div>Policy &amp; simulation status: {result.allowed ? "Allowed" : "Blocked"} ({result.riskLevel})</div>
        </div>
      )}

      {!ok && (
        <ul className="mb-4 space-y-1 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-sm text-rose-700">
          {reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>}

      {sig ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3 text-center text-sm font-medium text-emerald-700">
          {sig.startsWith("KasaDemo") ? (
            <span>Sent from the demo vault · <code className="font-mono text-xs text-emerald-800">{sig}</code></span>
          ) : (
            <a className="underline underline-offset-4 hover:text-emerald-900" href={explorerTx(sig)} target="_blank" rel="noreferrer">
              Sent. View on Solana Explorer
            </a>
          )}
        </div>
      ) : ok ? (
        <button
          className="w-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#EC4899] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-pink-500/25 transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={busy}
          onClick={approve}
        >
          {busy ? "Waiting for your wallet…" : "Approve and send"}
        </button>
      ) : (
        <button
          className={`${btnCls} w-full rounded-full! bg-none! bg-slate-200! text-slate-500! shadow-none!`}
          disabled
        >
          Can’t send this payment
        </button>
      )}
    </Card>
  );
}
