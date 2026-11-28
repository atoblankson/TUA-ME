"use client";
import { createContext, useContext, useState } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import "@solana/wallet-adapter-react-ui/styles.css";
import { RPC_URL } from "@/client/config";

export const DEMO_WALLET_PUBKEY = new PublicKey("11111111111111111111111111111111");

interface DemoWalletContextValue {
  demoActive: boolean;
  setDemoActive: (v: boolean) => void;
}

const DemoWalletContext = createContext<DemoWalletContextValue>({
  demoActive: false,
  setDemoActive: () => {},
});

export function useDemoWallet() {
  return useContext(DemoWalletContext);
}

// Phantom/Solflare register via Wallet Standard, so no adapter list is needed.
export default function Providers({ children }: { children: React.ReactNode }) {
  const [demoActive, setDemoActive] = useState(false);

  return (
    <DemoWalletContext.Provider value={{ demoActive, setDemoActive }}>
      <ConnectionProvider endpoint={RPC_URL}>
        <WalletProvider wallets={[]} autoConnect>
          <WalletModalProvider>{children}</WalletModalProvider>
        </WalletProvider>
      </ConnectionProvider>
    </DemoWalletContext.Provider>
  );
}
