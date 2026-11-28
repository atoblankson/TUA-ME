"use client";
import { useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import type { VaultView } from "@/types/kasapay";
import { deposit, updatePolicy, withdrawAll, type VaultCtx } from "@/client/vault";
import { toLamports, toSol } from "@/client/config";
import { effectiveSpent, programErrorMessage } from "@/client/policy";

export default function PolicyLimitsForm({ ctx, vault, onChange }: { ctx: VaultCtx; vault: VaultView; onChange: () => void }) {
  const [daily, setDaily] = useState(String(toSol(vault.dailyLimit)));
  const [perTx, setPerTx] = useState(String(toSol(vault.perTxLimit)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [depositSol, setDepositSol] = useState("0.5");
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  // Form is re-keyed on every vault change, so "now" only needs reading once per mount.
  const [nowSec] = useState(() => Math.floor(Date.now() / 1000));
  const spent = effectiveSpent(vault, nowSec);
  const pct = vault.dailyLimit ? Math.min(100, (spent / vault.dailyLimit) * 100) : 0;
  const d = Number(daily), p = Number(perTx);
  const invalid = !(p > 0) || !(d >= p);

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await action(); onChange(); }
    catch (e) { setError(programErrorMessage(e)); }
    finally { setBusy(false); setConfirmWithdraw(false); }
  }
  const save = (isPaused: boolean, dl = vault.dailyLimit, pl = vault.perTxLimit) => run(() => updatePolicy(ctx, dl, pl, isPaused));
  const dep = Number(depositSol);
  const depositInvalid = !(dep > 0);
  const hasFunds = vault.treasuryLamports > 0;

  return (
    <Card title="Spending limits" className="animate-slide-up">
      <div className="mb-5 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Vault balance" value={`${toSol(vault.treasuryLamports).toFixed(3)} SOL`} />
        <Stat
          label="Status"
          value={vault.isPaused ? "Paused" : "Active"}
          tone={vault.isPaused ? "text-rose-600" : "text-emerald-600"}
        />
      </div>

      <div className="mb-1.5 flex justify-between text-sm text-ink">
        <span className="font-medium">Spent today</span>
        <span className="font-semibold tabular-nums">{toSol(spent)} / {toSol(vault.dailyLimit)} SOL</span>
      </div>
      <div
        className="mb-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200/80"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${pct >= 90 ? "bg-rose-500" : "bg-gradient-to-r from-pink-500 to-teal-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mb-5 text-xs text-muted">{toSol(vault.dailyLimit - spent)} SOL left today · per-tx max {toSol(vault.perTxLimit)} SOL</p>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-ink">Daily (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={daily} onChange={(e) => setDaily(e.target.value)} />
        </label>
        <label className="text-sm font-medium text-ink">Per-tx (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={perTx} onChange={(e) => setPerTx(e.target.value)} />
        </label>
      </div>
      {invalid && <p className="mt-2.5 text-sm text-amber-700">Per-tx limit must be &gt; 0 and ≤ daily limit.</p>}
      {error && <p role="alert" className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button className={`${btnCls} flex-1`} disabled={busy || invalid} onClick={() => save(vault.isPaused, toLamports(d), toLamports(p))}>
          Save limits
        </button>
        <button
          className={`flex-1 rounded-2xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
            vault.isPaused
              ? "bg-emerald-500 text-white hover:bg-emerald-600"
              : "border border-rose-200 bg-rose-50/80 text-rose-600 hover:bg-rose-100"
          }`}
          disabled={busy}
          onClick={() => save(!vault.isPaused)}
        >
          {vault.isPaused ? "Unpause" : "Pause vault"}
        </button>
      </div>

      <h3 className="mb-3 mt-6 border-t border-slate-200/70 pt-5 text-sm font-semibold text-ink">Funds</h3>
      <form
        className="flex items-end gap-3"
        onSubmit={(e) => { e.preventDefault(); if (!depositInvalid) run(() => deposit(ctx, toLamports(dep))); }}
      >
        <label className="flex-1 text-sm font-medium text-ink">Deposit (SOL)
          <input className={inputCls} type="number" step="0.01" min="0" value={depositSol} onChange={(e) => setDepositSol(e.target.value)} />
        </label>
        <button className={btnCls} disabled={busy || depositInvalid}>Deposit</button>
      </form>
      <div className="mt-3">
        {confirmWithdraw ? (
          <div role="group" aria-label="Confirm withdrawal" className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-sm">
            <span className="flex-1 text-ink">Move all {toSol(vault.treasuryLamports).toFixed(3)} SOL back to your wallet?</span>
            <button className="rounded-xl bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-500 disabled:opacity-50" disabled={busy} onClick={() => run(() => withdrawAll(ctx))}>
              {busy ? "Withdrawing…" : "Withdraw all"}
            </button>
            <button className="text-muted hover:text-ink" disabled={busy} onClick={() => setConfirmWithdraw(false)}>Cancel</button>
          </div>
        ) : (
          <button
            className="text-sm font-medium text-rose-600 underline-offset-4 hover:underline disabled:opacity-50 disabled:no-underline"
            disabled={busy || !hasFunds}
            onClick={() => setConfirmWithdraw(true)}
          >Withdraw all funds</button>
        )}
        <p className="mt-1 text-xs text-muted">Emergency exit. Works even while the vault is paused.</p>
      </div>
    </Card>
  );
}

function Stat({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/65 p-3.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 text-base font-semibold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}
