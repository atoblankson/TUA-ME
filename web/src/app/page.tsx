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
import { btnCls } from "@/components/Card";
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
  const [tab, setTab] = useState<"pay" | "limits" | "contacts" | "activity">("pay");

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
        detail: "Within your limits and the recipient checked out.",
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

  const tabs = [
    { id: "pay", label: "Pay" },
    { id: "limits", label: "Limits" },
    { id: "contacts", label: "Contacts" },
    { id: "activity", label: audit.length ? `Activity (${audit.length})` : "Activity" },
  ] as const;

  return (
    <>
    <div aria-hidden="true" className="h-0.5 bg-gradient-to-r from-violet to-accent" />
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-4 py-5">
        <span className="text-lg font-semibold tracking-tight">KasaPay</span>
        <WalletConnectButton onResetDemo={handleResetDemo} vault={vault} />
      </header>

      {!ctx ? (
        <section className="mx-auto mt-16 max-w-md text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">Pay by voice, within limits you set.</h1>
          <p className="mt-3 text-muted">
            Your spending limits live on Solana. KasaPay checks every payment against them, and against known scam sites, before you sign.
          </p>
          <button onClick={() => setDemoActive(true)} className={`${btnCls} mt-8 w-full sm:w-auto`}>
            Try the demo wallet
          </button>
          <p className="mt-3 text-sm text-muted">Or connect a Devnet wallet above.</p>
        </section>
      ) : loading && !vault ? (
        <p className="mt-10 text-sm text-muted">Loading your vault…</p>
      ) : !vault ? (
        <div className="mx-auto mt-6 max-w-md space-y-4">
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <VaultSetupCard ctx={ctx} onDone={refresh} />
        </div>
      ) : (
        <>
          <nav aria-label="Sections" className="mb-6 flex gap-1 border-b border-line">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium ${tab === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.label}
              </button>
            ))}
          </nav>
          {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
          <main className="space-y-5">
            <div hidden={tab !== "pay"} className="space-y-5">
                <VoiceCopilotPanel ownerPubkey={ctx.owner.toBase58()} onCheck={runCheck} lastResult={result} checking={checking} />
                {checkError && <p role="alert" className="text-sm text-red-400">{checkError}</p>}
                {result && !checking && <RiskReportCard key={resultKey} result={result} ctx={ctx} onExecuted={handleExecuted} />}
            </div>
            <div hidden={tab !== "limits"}>
              <PolicyLimitsForm key={`${vault.dailyLimit}-${vault.perTxLimit}-${vault.spentToday}-${vault.isPaused}`} ctx={ctx} vault={vault} onChange={refresh} />
            </div>
            <div hidden={tab !== "contacts"}><ContactsList mock={isMock(ctx ?? {})} /></div>
            <div hidden={tab !== "activity"}><AuditLogCard entries={audit} /></div>
          </main>
        </>
      )}
    </div>
    </>
  );
}
