"use client";
import { useState } from "react";
import { useWallet } from "@/client/wallet";
import WalletConnectButton from "@/components/WalletConnectButton";
import VaultSetupCard from "@/components/VaultSetupCard";
import PolicyLimitsForm from "@/components/PolicyLimitsForm";
import ContactsList from "@/components/ContactsList";
import VoiceCopilotPanel from "@/components/VoiceCopilotPanel";
import RiskReportCard from "@/components/RiskReportCard";
import AuditLogCard, { type AuditEntry } from "@/components/AuditLogCard";
import Card, { btnCls } from "@/components/Card";
import { useDemoWallet } from "@/components/Providers";
import { useVault } from "@/hooks/useVault";
import { simulateAndCheck } from "@/client/api";
import { isMock } from "@/client/vault";
import type { SimulateRequest, SimulateResult } from "@/types/kasapay";

export default function Home() {
  const { publicKey } = useWallet();
  const { setDemoActive } = useDemoWallet();
  const { ctx, vault, loading, error, refresh } = useVault();
  const [result, setResult] = useState<SimulateResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const ownerAddr = ctx?.owner.toBase58() ?? publicKey?.toBase58();

  async function runCheck(args: Omit<SimulateRequest, "ownerPubkey">) {
    if (!ownerAddr) return;
    setChecking(true); setCheckError(null);
    try {
      const res = { ...(await simulateAndCheck({ ...args, ownerPubkey: ownerAddr }, isMock(ctx ?? {}))), targetUrlOrToken: args.targetUrlOrToken };
      setResult(res);
      setResultKey((k) => k + 1);
      if (!res.allowed) {
        setAudit((prev) => [
          {
            id: crypto.randomUUID(),
            ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            status: "BLOCKED",
            recipientLabel: res.recipientLabel,
            amountSol: res.amountSol,
            detail: res.blockReasons?.join(" · ") || res.voiceSummary,
          },
          ...prev,
        ]);
      }
    } catch (e) {
      setCheckError(String((e as Error).message ?? e));
    } finally {
      setChecking(false);
    }
  }

  function handleExecuted(sig: string, res: SimulateResult) {
    setAudit((prev) => [
      {
        id: crypto.randomUUID(),
        ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        status: "CONFIRMED",
        recipientLabel: res.recipientLabel,
        amountSol: res.amountSol,
        detail: "Passed Policy Vault + Firecrawl checks and executed.",
        sig,
      },
      ...prev,
    ]);
    refresh();
  }

  function handleResetDemo() {
    setResult(null);
    setAudit([]);
    refresh();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Kasa<span className="text-violet-400">Pay</span>
          </h1>
          <p className="text-sm text-zinc-400">
            Speak to pay. Your limits are enforced on-chain by a Solana Policy Vault.
          </p>
        </div>
        <WalletConnectButton onResetDemo={handleResetDemo} />
      </header>

      <div className="mb-6 grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs text-zinc-300 sm:grid-cols-3">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/20 text-violet-300 font-semibold">1</span>
          <span><strong>Vapi + Firecrawl:</strong> Intent &amp; live scam check</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/20 text-violet-300 font-semibold">2</span>
          <span><strong>Pre-Flight Sim:</strong> Balance &amp; tx preview</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">3</span>
          <span><strong>Anchor Vault PDA:</strong> Hard on-chain limits</span>
        </div>
      </div>

      {!ctx ? (
        <Card className="mx-auto max-w-lg text-center">
          <h2 className="mb-2 text-lg font-semibold">Connect a Devnet Wallet or Launch Demo</h2>
          <p className="mb-5 text-sm text-zinc-400">
            Connect Phantom/Solflare on Devnet, or launch the 1-click Demo Wallet to test the full Policy Vault &amp; Voice Copilot flow immediately.
          </p>
          <button onClick={() => setDemoActive(true)} className={`${btnCls} w-full sm:w-auto`}>
            Launch Demo Wallet (5.000 SOL)
          </button>
        </Card>
      ) : (
        <main className="grid gap-6 md:grid-cols-2">
          <div className="space-y-6">
            {error && <Card><p role="alert" className="text-sm text-red-400">{error}</p></Card>}
            {loading && !vault ? (
              <Card><p className="text-sm text-zinc-500">Loading vault…</p></Card>
            ) : vault ? (
              <PolicyLimitsForm key={`${vault.dailyLimit}-${vault.perTxLimit}-${vault.spentToday}-${vault.isPaused}`} ctx={ctx} vault={vault} onChange={refresh} />
            ) : (
              <VaultSetupCard ctx={ctx} onDone={refresh} />
            )}
            <ContactsList mock={isMock(ctx ?? {})} />
          </div>
          <div className="space-y-6">
            <VoiceCopilotPanel ownerPubkey={ctx.owner.toBase58()} onCheck={runCheck} lastResult={result} />
            {checking && <Card><p className="text-sm text-zinc-400">Simulating transaction &amp; running Firecrawl risk check…</p></Card>}
            {checkError && <Card><p role="alert" className="text-sm text-red-400">{checkError}</p></Card>}
            {result && !checking && <RiskReportCard key={resultKey} result={result} ctx={ctx} onExecuted={handleExecuted} />}
            <AuditLogCard entries={audit} />
          </div>
        </main>
      )}
    </div>
  );
}
