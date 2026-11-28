"use client";
import { useState } from "react";
import { useWallet } from "@/client/wallet";
import VaultSetupCard from "@/components/VaultSetupCard";
import PolicyLimitsForm from "@/components/PolicyLimitsForm";
import ContactsList from "@/components/ContactsList";
import VoiceCopilotPanel from "@/components/VoiceCopilotPanel";
import AuditLogCard, { type AuditEntry } from "@/components/AuditLogCard";
import AppShell from "@/components/AppShell";
import type { NavTab } from "@/components/Sidebar";
import { useDemoWallet } from "@/components/Providers";
import { useVault } from "@/hooks/useVault";
import { useOnboardingTour, type TourStage } from "@/hooks/useOnboardingTour";
import { simulateAndCheck } from "@/client/api";
import { isMock } from "@/client/vault";
import type { SimulateRequest, SimulateResult } from "@/types/kasapay";

export default function Home() {
  const { publicKey, disconnect } = useWallet();
  const { demoActive, setDemoActive } = useDemoWallet();
  const { ctx, vault, loading, error, refresh } = useVault();
  const [result, setResult] = useState<SimulateResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [tab, setTab] = useState<NavTab>("pay");

  const tourStage: TourStage | null = !ctx
    ? "landing"
    : vault && tab === "pay"
      ? "main"
      : null;
  const { startTour } = useOnboardingTour(tourStage);

  function handleReplayTour() {
    if (!ctx) {
      startTour("landing");
      return;
    }
    if (!vault) return;
    if (tab !== "pay") {
      setTab("pay");
      window.setTimeout(() => startTour("main"), 50);
    } else {
      startTour("main");
    }
  }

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

  function handlePolicyToggled(paused: boolean, sig: string) {
    setAudit((prev) => [
      {
        id: crypto.randomUUID(),
        ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        status: "POLICY",
        recipientLabel: paused ? "Vault paused" : "Vault resumed",
        amountSol: 0,
        detail: paused
          ? "Outgoing transfers locked on-chain via voice command."
          : "Transfers within your limits resumed via voice command.",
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

  function handleDisconnect() {
    if (publicKey) disconnect();
    if (demoActive) setDemoActive(false);
  }

  return (
    <AppShell
      activeTab={tab}
      onSelectTab={setTab}
      activityCount={audit.length}
      connected={!!publicKey || demoActive}
      onDisconnect={handleDisconnect}
      onResetDemo={handleResetDemo}
      onReplayTour={!ctx || vault ? handleReplayTour : undefined}
      vault={vault}
      navDisabled={!vault}
    >
      {!ctx ? (
        <section className="flex min-h-screen items-center justify-center px-4 pb-20 md:pb-6">
          <div data-tour="landing-card" className="glass-panel max-w-md rounded-[28px] p-8 text-center sm:p-10">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#E879C8] via-[#F3A6E0] to-[#4FD1D9] text-white shadow-lg shadow-pink-500/20">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-balance text-ink sm:text-4xl">
              Talk to your Solana wallet, within limits you set.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Check balances, screen scam links, and send SOL by voice — with spending limits enforced on Solana before you sign.
            </p>
            <button
              data-tour="try-demo-btn"
              onClick={() => setDemoActive(true)}
              className="mt-7 w-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#EC4899] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-pink-500/25 transition hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
            >
              Try the demo wallet
            </button>
            <p className="mt-3 text-xs text-muted">Or connect a Devnet wallet top-right.</p>
          </div>
        </section>
      ) : loading && !vault ? (
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="glass-panel rounded-[24px] px-6 py-4 text-sm text-muted">
            Loading your vault…
          </div>
        </div>
      ) : !vault ? (
        <div className="flex min-h-screen items-center justify-center px-4 pb-24 pt-20 md:py-6">
          <div className="w-full max-w-md space-y-4">
            {error && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-2 text-sm text-rose-600">{error}</p>}
            <VaultSetupCard ctx={ctx} onDone={refresh} />
          </div>
        </div>
      ) : (
        <main>
          {error && (
            <div className="mx-auto max-w-[900px] px-4 pt-16">
              <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-2 text-sm text-rose-600">{error}</p>
            </div>
          )}

          <div hidden={tab !== "pay"}>
            <VoiceCopilotPanel
              ownerPubkey={ctx.owner.toBase58()}
              ctx={ctx}
              vault={vault}
              onVaultChanged={refresh}
              onPolicyToggled={handlePolicyToggled}
              onClearResult={() => {
                setResult(null);
                setCheckError(null);
              }}
              onCheck={runCheck}
              lastResult={result}
              resultKey={resultKey}
              checkError={checkError}
              onExecuted={handleExecuted}
              checking={checking}
              onNavigate={setTab}
            />
          </div>

          <div hidden={tab !== "limits"} className="mx-auto max-w-[900px] px-4 pb-28 pt-20 md:pb-12">
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Spending Limits</h1>
            <PolicyLimitsForm
              key={`${vault.dailyLimit}-${vault.perTxLimit}-${vault.spentToday}-${vault.isPaused}`}
              ctx={ctx}
              vault={vault}
              onChange={refresh}
            />
          </div>

          <div hidden={tab !== "contacts"} className="mx-auto max-w-[900px] px-4 pb-28 pt-20 md:pb-12">
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Trusted Contacts</h1>
            <ContactsList mock={isMock(ctx ?? {})} />
          </div>

          <div hidden={tab !== "activity"} className="mx-auto max-w-[900px] px-4 pb-28 pt-20 md:pb-12">
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Activity</h1>
            <AuditLogCard entries={audit} />
          </div>
        </main>
      )}
    </AppShell>
  );
}
