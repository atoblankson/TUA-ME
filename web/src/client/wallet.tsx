"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { RPC_URL } from "./config";

export class SimplePubkey {
  private readonly addr: string;
  constructor(addr: string) {
    this.addr = addr;
  }
  toBase58() {
    return this.addr;
  }
  toString() {
    return this.addr;
  }
}

export interface WalletContextState {
  publicKey: SimplePubkey | null;
  connected: boolean;
  connecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  /** Injected Phantom/Solflare signer; undefined for the demo wallet. */
  signTransaction?: <T>(tx: T) => Promise<T>;
}

export interface SimpleConnection {
  getBalance: (pubkey: SimplePubkey) => Promise<number>;
}

const WalletContext = createContext<WalletContextState>({
  publicKey: null,
  connected: false,
  connecting: false,
  connect: async () => {},
  disconnect: async () => {},
});

const ConnectionContext = createContext<{ connection: SimpleConnection }>({
  connection: {
    getBalance: async (pubkey) => {
      const res = await fetch(RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [pubkey.toBase58()] }),
      });
      const data = (await res.json()) as { result?: { value?: number } };
      return data.result?.value ?? 0;
    },
  },
});

export function useWallet() {
  return useContext(WalletContext);
}

export function useConnection() {
  return useContext(ConnectionContext);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [publicKey, setPublicKey] = useState<SimplePubkey | null>(null);
  const [connecting, setConnecting] = useState(false);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const provider = (window as any).solana || (window as any).solflare;
      if (!provider) {
        throw new Error("No Phantom/Solflare extension detected — use Launch Demo Wallet instead.");
      }
      const resp = await provider.connect();
      const addr = resp?.publicKey?.toBase58?.() ?? resp?.publicKey?.toString?.();
      if (addr) setPublicKey(new SimplePubkey(addr));
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const provider = (window as any).solana || (window as any).solflare;
    try { await provider?.disconnect?.(); } catch { /* ignore */ }
    setPublicKey(null);
  }, []);

  const signTransaction = useCallback(async <T,>(tx: T): Promise<T> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const provider = (window as any).solana || (window as any).solflare;
    if (!provider?.signTransaction) throw new Error("Wallet cannot sign transactions.");
    return provider.signTransaction(tx);
  }, []);

  return (
    <WalletContext.Provider value={{ publicKey, connected: !!publicKey, connecting, connect, disconnect, signTransaction: publicKey ? signTransaction : undefined }}>
      {children}
    </WalletContext.Provider>
  );
}
