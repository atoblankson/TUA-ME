"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, useWallet, type WalletContextState } from "@/client/wallet";
import type { VaultView } from "@/types/kasapay";
import { fetchVault, type VaultCtx } from "@/client/vault";
import { DEMO_WALLET_PUBKEY, useDemoWallet } from "@/components/Providers";

export function useVault() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const { demoActive } = useDemoWallet();
  const [vault, setVault] = useState<VaultView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const owner = wallet.publicKey ?? (demoActive ? DEMO_WALLET_PUBKEY : null);

  const ctx: VaultCtx | null = useMemo(() => {
    if (!owner) return null;
    const effectiveWallet: WalletContextState = wallet.publicKey
      ? wallet
      : { ...wallet, publicKey: owner, connected: true };
    return { connection, wallet: effectiveWallet, owner, demo: !wallet.publicKey };
  }, [connection, wallet, owner]);

  const refresh = useCallback(async () => {
    if (!ctx) return setVault(null);
    setLoading(true);
    try {
      setVault(await fetchVault(ctx));
      setError(null);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setLoading(false);
    }
  }, [ctx]);

  // Loading the vault whenever the wallet changes is a real external sync, which this rule can't tell apart.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  return { ctx, vault, loading, error, refresh };
}
