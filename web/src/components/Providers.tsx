"use client";
import { createContext, useContext, useState } from "react";
import { SimplePubkey, WalletProvider } from "@/client/wallet";

export const DEMO_WALLET_PUBKEY = new SimplePubkey("Demo7xK9mP3vL4cJ6hF1dS0gE3xQzUoYiTnM9aBqX3yR");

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

export default function Providers({ children }: { children: React.ReactNode }) {
  const [demoActive, setDemoActive] = useState(false);

  return (
    <DemoWalletContext.Provider value={{ demoActive, setDemoActive }}>
      <WalletProvider>{children}</WalletProvider>
    </DemoWalletContext.Provider>
  );
}
