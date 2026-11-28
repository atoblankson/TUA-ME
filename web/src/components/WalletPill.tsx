"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@/client/wallet";
import { shortAddr, toSol, USE_MOCKS } from "@/client/config";
import { DEMO_WALLET_PUBKEY, useDemoWallet } from "@/components/Providers";
import { mockClearVault, mockWalletLamports } from "@/client/mocks";
import type { VaultView } from "@/types/kasapay";

/** `vault` is passed only so balances refresh after deposits/payments. */
export default function WalletPill({ onResetDemo, vault }: { onResetDemo?: () => void; vault?: VaultView | null }) {
  const { connection } = useConnection();
  const { publicKey, connect, disconnect, connecting } = useWallet();
  const { demoActive, setDemoActive } = useDemoWallet();
  const [balance, setBalance] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return;
    connection.getBalance(publicKey).then((b) => setBalance(toSol(b))).catch(() => setBalance(null));
  }, [connection, publicKey, vault]);

  const shownBalance = publicKey ? balance : demoActive ? toSol(mockWalletLamports(DEMO_WALLET_PUBKEY.toBase58())) : null;

  function resetDemo() {
    mockClearVault(DEMO_WALLET_PUBKEY.toBase58());
    onResetDemo?.();
  }

  async function handleConnect() {
    setErr(null);
    try {
      await connect();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  }

  return (
    <div data-tour="wallet-pill" className="flex flex-col items-end gap-1.5">
      {publicKey ? (
        <div className="glass-panel flex flex-wrap items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>{USE_MOCKS ? "Devnet · demo" : "Devnet"}</span>
          </span>
          {shownBalance !== null && (
            <span className="font-semibold tabular-nums">{shownBalance.toFixed(3)} SOL</span>
          )}
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
            {shortAddr(publicKey.toBase58())}
          </span>
          <button
            type="button"
            onClick={disconnect}
            className="rounded-full px-2 py-0.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-pink-500"
            title="Disconnect wallet"
          >
            Disconnect
          </button>
        </div>
      ) : demoActive ? (
        <div className="glass-panel flex flex-wrap items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Devnet · demo</span>
          </span>
          {shownBalance !== null && (
            <span className="font-semibold tabular-nums">{shownBalance.toFixed(3)} SOL</span>
          )}
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
            {`${DEMO_WALLET_PUBKEY.toBase58().slice(0, 4)}…${DEMO_WALLET_PUBKEY.toBase58().slice(-4)}`}
          </span>
          <button
            type="button"
            onClick={resetDemo}
            className="text-slate-500 underline-offset-4 hover:text-ink hover:underline"
            title="Clear the demo vault and start over"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setDemoActive(false)}
            className="rounded-full bg-white/80 px-2.5 py-0.5 text-ink transition hover:bg-white"
          >
            Disconnect
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleConnect}
          disabled={connecting}
          className="glass-panel flex items-center gap-2 rounded-full py-2 pl-2.5 pr-4 text-xs font-semibold text-ink transition hover:-translate-y-0.5 hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-pink-500 disabled:opacity-50 sm:text-[13px]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-700">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </span>
          <span>{connecting ? "Connecting…" : "Connect Wallet"}</span>
        </button>
      )}
      {err && <p role="alert" className="rounded-xl bg-amber-50/95 px-3 py-1 text-xs font-medium text-amber-700 shadow-xs">{err}</p>}
    </div>
  );
}
