"use client";
import { useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import type { VaultView } from "@/types/kasapay";
import { updatePolicy, type VaultCtx } from "@/client/vault";
import { toLamports, toSol } from "@/client/config";
import { effectiveSpent, programErrorMessage } from "@/client/policy";

export default function PolicyLimitsForm({ ctx, vault, onChange }: { ctx: VaultCtx; vault: VaultView; onChange: () => void }) {
  const [daily, setDaily] = useState(String(toSol(vault.dailyLimit)));
  const [perTx, setPerTx] = useState(String(toSol(vault.perTxLimit)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form is re-keyed on every vault change, so "now" only needs reading once per mount.
  const [nowSec] = useState(() => Math.floor(Date.now() / 1000));
  const spent = effectiveSpent(vault, nowSec);
  const pct = vault.dailyLimit ? Math.min(100, (spent / vault.dailyLimit) * 100) : 0;
  const d = Number(daily), p = Number(perTx);
  const invalid = !(p > 0) || !(d >= p);

  async function save(isPaused: boolean, dl = vault.dailyLimit, pl = vault.perTxLimit) {
    setBusy(true); setError(null);
    try { await updatePolicy(ctx, dl, pl, isPaused); onChange(); }
    catch (e) { setError(programErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return (
    <Card title="Spending limits">
      <div className="mb-5 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Vault balance" value={`${toSol(vault.treasuryLamports).toFixed(3)} SOL`} />
        <Stat label="Status" value={vault.isPaused ? "Paused" : "Active"} tone={vault.isPaused ? "text-red-400" : "text-emerald-400"} />
      </div>

      <div className="mb-1 flex justify-between text-sm text-ink">
        <span>Spent today</span>
        <span className="tabular-nums">{toSol(spent)} / {toSol(vault.dailyLimit)} SOL</span>
      </div>
      <div className="mb-1 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full ${pct >= 90 ? "bg-red-500" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mb-5 text-xs text-muted">{toSol(vault.dailyLimit - spent)} SOL left today · per-tx max {toSol(vault.perTxLimit)} SOL</p>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm text-ink">Daily (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={daily} onChange={(e) => setDaily(e.target.value)} />
        </label>
        <label className="text-sm text-ink">Per-tx (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={perTx} onChange={(e) => setPerTx(e.target.value)} />
        </label>
      </div>
      {invalid && <p className="mt-2 text-sm text-amber-400">Per-tx limit must be &gt; 0 and ≤ daily limit.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button className={`${btnCls} flex-1`} disabled={busy || invalid} onClick={() => save(vault.isPaused, toLamports(d), toLamports(p))}>Save limits</button>
        <button
          className={`flex-1 rounded-lg px-4 py-2 font-medium disabled:opacity-50 ${vault.isPaused ? "bg-accent text-on-accent hover:bg-accent-hover" : "border border-red-500/40 text-red-400 hover:bg-red-500/10"}`}
          disabled={busy}
          onClick={() => save(!vault.isPaused)}
        >{vault.isPaused ? "Unpause" : "Pause vault"}</button>
      </div>
    </Card>
  );
}

function Stat({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`font-semibold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}
