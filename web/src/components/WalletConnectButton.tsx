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

  const ghost = "rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink hover:bg-canvas";
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted">{USE_MOCKS || demoActive ? "Devnet · demo" : "Devnet"}</span>
        {shownBalance !== null && <span className="tabular-nums text-ink">{shownBalance.toFixed(3)} SOL</span>}
        {publicKey ? (
          <button onClick={disconnect} className={ghost} title="Disconnect wallet">
            {shortAddr(publicKey.toBase58())} · Disconnect
          </button>
        ) : demoActive ? (
          <>
            <button onClick={resetDemo} className="text-muted underline-offset-4 hover:text-ink hover:underline" title="Clear the demo vault and start over">
              Reset demo
            </button>
            <button onClick={() => setDemoActive(false)} className={ghost}>Exit demo</button>
          </>
        ) : (
          <button onClick={handleConnect} disabled={connecting} className="rounded-lg bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50">
            {connecting ? "Connecting…" : "Connect wallet"}
          </button>
        )}
      </div>
      {err && <p role="alert" className="text-xs text-amber-400">{err}</p>}
    </div>
  );
}
