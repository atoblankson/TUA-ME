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
    <Card title="Create your Policy Vault">
      <p className="mb-4 text-sm text-zinc-400">Your limits live on-chain. Even if the AI is tricked, the program blocks anything above them.</p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm text-zinc-300">Daily limit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={daily} onChange={(e) => setDaily(e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-300">Per-transaction limit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={perTx} onChange={(e) => setPerTx(e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-300">Initial deposit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        </label>
        {invalid && <p className="text-sm text-amber-400">{invalid}</p>}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button className={`${btnCls} w-full`} disabled={busy || !!invalid}>{busy ? "Confirm in wallet…" : "Create vault & deposit"}</button>
      </form>
    </Card>
  );
}
