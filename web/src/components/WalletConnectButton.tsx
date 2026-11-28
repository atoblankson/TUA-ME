"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@/client/wallet";
import { shortAddr, toSol, USE_MOCKS } from "@/client/config";
import { DEMO_WALLET_PUBKEY, useDemoWallet } from "@/components/Providers";
import { mockClearVault, mockWalletLamports } from "@/client/mocks";
import type { VaultView } from "@/types/kasapay";

/** `vault` is passed only so balances refresh after deposits/payments. */
export default function WalletConnectButton({ onResetDemo, vault }: { onResetDemo?: () => void; vault?: VaultView | null }) {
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
    <div className="flex flex-col items-end gap-1.5">
      <div className="glass-panel flex flex-wrap items-center gap-2 rounded-full px-3 py-1.5 text-xs sm:text-sm">
        <span className="flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
          {USE_MOCKS || demoActive ? "Devnet · demo" : "Devnet"}
        </span>

        {shownBalance !== null && (
          <span className="px-1 font-semibold tabular-nums text-ink">{shownBalance.toFixed(3)} SOL</span>
        )}

        {publicKey ? (
          <>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-700">
              {shortAddr(publicKey.toBase58())}
            </span>
            <button
              type="button"
              onClick={disconnect}
              className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-pink-500"
              title="Disconnect wallet"
            >
              Disconnect
            </button>
          </>
        ) : demoActive ? (
          <>
            <button
              type="button"
              onClick={resetDemo}
              className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-ink"
              title="Clear the demo vault and start over"
            >
              Reset demo
            </button>
            <button
              type="button"
              onClick={() => setDemoActive(false)}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-slate-200"
            >
              Exit demo
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleConnect}
            disabled={connecting}
            className="flex items-center gap-2 rounded-full bg-white py-1 pl-3 pr-1.5 text-xs font-semibold text-ink shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-pink-500 disabled:opacity-50 sm:text-sm"
          >
            <span>{connecting ? "Connecting…" : "Connect Wallet"}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-purple-500 text-white">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </span>
          </button>
        )}
      </div>
      {err && <p role="alert" className="rounded-xl bg-amber-50/95 px-3 py-1 text-xs font-medium text-amber-700 shadow-xs">{err}</p>}
    </div>
  );
}
