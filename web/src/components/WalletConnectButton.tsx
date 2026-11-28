"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@/client/wallet";
import { toSol, USE_MOCKS } from "@/client/config";
import { DEMO_WALLET_PUBKEY, useDemoWallet } from "@/components/Providers";
import { mockClearVault } from "@/client/mocks";

export default function WalletConnectButton({ onResetDemo }: { onResetDemo?: () => void }) {
  const { connection } = useConnection();
  const { publicKey, connect, disconnect, connecting } = useWallet();
  const { demoActive, setDemoActive } = useDemoWallet();
  const [balance, setBalance] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return setBalance(demoActive ? 5.0 : null);
    connection.getBalance(publicKey).then((b) => setBalance(toSol(b))).catch(() => setBalance(null));
  }, [connection, publicKey, demoActive]);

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
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2.5">
        {USE_MOCKS && (
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
            Demo / Mock Mode
          </span>
        )}
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
          Devnet
        </span>
        {balance !== null && (
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-sm tabular-nums text-zinc-200">
            {balance.toFixed(3)} SOL
          </span>
        )}
        {publicKey ? (
          <button
            onClick={disconnect}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            {publicKey.toBase58().slice(0, 4)}…{publicKey.toBase58().slice(-4)} (Disconnect)
          </button>
        ) : demoActive ? (
          <>
            <button
              onClick={resetDemo}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              title="Clear demo vault to re-record from Vault Setup"
            >
              Reset Vault
            </button>
            <button
              onClick={() => setDemoActive(false)}
              className="rounded-lg border border-violet-500/40 bg-violet-600/20 px-3 py-2 text-xs font-medium text-violet-300 hover:bg-violet-600/30"
            >
              Demo Wallet Active (Exit)
            </button>
          </>
        ) : (
          <button
            onClick={handleConnect}
            disabled={connecting}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
          >
            {connecting ? "Connecting…" : "Connect Wallet"}
          </button>
        )}
      </div>
      {err && <p className="text-xs text-amber-400">{err}</p>}
    </div>
  );
}
