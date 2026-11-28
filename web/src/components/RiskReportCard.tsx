"use client";
import { useState } from "react";
import Card, { btnCls } from "./Card";
import type { SimulateResult } from "@/types/kasapay";
import { executeTransfer, type VaultCtx } from "@/client/vault";
import { explorerTx } from "@/client/config";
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
    <Card className={ok ? "border-emerald-600/60" : "border-red-600/60"}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className={`text-lg font-semibold ${ok ? "text-emerald-400" : "text-red-400"}`}>
          {ok ? "✓ Safe to sign" : "✕ Blocked by Policy Vault"}
        </h2>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${ok ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
          Risk: {result.riskLevel}
        </span>
      </div>
      <dl className="mb-4 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-zinc-500">Recipient</dt><dd className="text-right text-zinc-100">{result.recipientLabel}</dd>
        <dt className="text-zinc-500">Amount</dt><dd className="text-right tabular-nums text-zinc-100">{result.amountSol} SOL</dd>
        <dt className="text-zinc-500">Left today after</dt><dd className="text-right tabular-nums text-zinc-100">{result.remainingDailySol.toFixed(3)} SOL</dd>
        <dt className="text-zinc-500">Simulation</dt><dd className="text-right text-zinc-100">{result.simulationSuccess ? "Passed" : "Failed"}</dd>
        <dt className="text-zinc-500">Firecrawl</dt><dd className="text-right text-zinc-100">{result.firecrawlNotes}</dd>
      </dl>
      {!ok && (
        <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-red-300">
          {reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
      {sig ? (
        <div className="rounded-lg bg-emerald-600/20 p-3 text-center text-sm text-emerald-300">
          {sig.startsWith("KasaDemo") ? (
            <span>Confirmed in Demo Vault · <code className="text-emerald-200">{sig}</code></span>
          ) : (
            <a className="underline" href={explorerTx(sig)} target="_blank" rel="noreferrer">
              Confirmed — view on Solana Explorer ↗
            </a>
          )}
        </div>
      ) : (
        <button className={`${btnCls} w-full`} disabled={!ok || busy} onClick={approve}>
          {busy ? "Signing & executing…" : ok ? "Approve & Sign" : "Signing disabled"}
        </button>
      )}
    </Card>
  );
}
