"use client";
import { useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import { initializeAndDeposit, type VaultCtx } from "@/client/vault";
import { toLamports } from "@/client/config";
import { programErrorMessage } from "@/client/policy";

export default function VaultSetupCard({ ctx, onDone }: { ctx: VaultCtx; onDone: () => void }) {
  const [daily, setDaily] = useState("1");
  const [perTx, setPerTx] = useState("0.5");
  const [deposit, setDeposit] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const d = Number(daily), p = Number(perTx), dep = Number(deposit);
  const invalid = !(p > 0) || !(d >= p) || !(dep >= 0) ? "Per-tx limit must be > 0 and ≤ daily limit." : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (invalid) return;
    setBusy(true); setError(null);
    try {
      await initializeAndDeposit(ctx, toLamports(d), toLamports(p), toLamports(dep));
      onDone();
    } catch (err) {
      setError(programErrorMessage(err));
    } finally { setBusy(false); }
  }

  return (
    <Card title="Set your spending limits" className="animate-slide-up">
      <p className="mb-4 text-sm text-muted">
        These limits are stored on Solana. Anything above them is refused, even if the voice assistant is tricked.
      </p>
      <form onSubmit={submit} className="space-y-3.5">
        <label className="block text-sm font-medium text-ink">Daily limit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={daily} onChange={(e) => setDaily(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-ink">Per-transaction limit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={perTx} onChange={(e) => setPerTx(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-ink">Initial deposit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        </label>
        {invalid && <p className="text-sm text-amber-700">{invalid}</p>}
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>}
        <button className={`${btnCls} w-full`} disabled={busy || !!invalid}>
          {busy ? "Confirm in wallet…" : "Create vault and deposit"}
        </button>
      </form>
    </Card>
  );
}
