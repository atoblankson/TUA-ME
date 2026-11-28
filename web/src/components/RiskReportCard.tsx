"use client";
import { useState } from "react";
import Card, { btnCls } from "./Card";
import type { SimulateResult } from "@/types/kasapay";
import { executeTransfer, type VaultCtx } from "@/client/vault";
import { displayRecipient, explorerTx, isSavedLabel } from "@/client/config";
import { programErrorMessage } from "@/client/policy";

export default function RiskReportCard({
  result,
  ctx,
  onExecuted,
}: {
  result: SimulateResult;
  ctx: VaultCtx;
  onExecuted: (sig: string, result: SimulateResult) => void;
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

  return (
    <Card className={ok ? "border-emerald-500/30" : "border-red-500/30"}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className={`text-lg font-semibold ${ok ? "text-emerald-400" : "text-red-400"}`}>
          {ok ? "Ready to send" : "This payment was blocked"}
        </h2>
        <span className="text-sm text-muted">Risk: {result.riskLevel.toLowerCase()}</span>
      </div>
      <dl className="mb-4 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-muted">Recipient</dt><dd className="min-w-0 text-right text-ink" title={result.resolvedRecipient ?? result.recipientLabel}>{displayRecipient(result.recipientLabel)}{isSavedLabel(result.recipientLabel) && <span className="text-muted"> · saved contact</span>}</dd>
        <dt className="text-muted">Amount</dt><dd className="text-right tabular-nums text-ink">{result.amountSol} SOL</dd>
        <dt className="text-muted">Left today after this</dt><dd className="text-right tabular-nums text-ink">{result.remainingDailySol.toFixed(3)} SOL</dd>
        <dt className="text-muted">Simulation</dt><dd className="text-right text-ink">{result.simulationSuccess ? "Passed" : "Failed"}</dd>
        <dt className="text-muted">Site check</dt><dd className="text-right text-ink">{result.firecrawlNotes}</dd>
      </dl>
      {!ok && (
        <ul className="mb-4 space-y-1 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
          {reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
      {sig ? (
        <div className="rounded-lg bg-emerald-500/10 p-3 text-center text-sm text-emerald-400">
          {sig.startsWith("KasaDemo") ? (
            <span>Sent from the demo vault · <code className="text-emerald-400">{sig}</code></span>
          ) : (
            <a className="underline" href={explorerTx(sig)} target="_blank" rel="noreferrer">
              Sent. View on Solana Explorer
            </a>
          )}
        </div>
      ) : (
        <button className={`${btnCls} w-full`} disabled={!ok || busy} onClick={approve}>
          {busy ? "Waiting for your wallet…" : ok ? "Approve and send" : "Can’t send this payment"}
        </button>
      )}
    </Card>
  );
}
