"use client";
import Sidebar, { type NavTab } from "./Sidebar";
import WalletPill from "./WalletPill";
import type { VaultView } from "@/types/kasapay";

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activityCount: number;
  connected: boolean;
  onDisconnect: () => void;
  onResetDemo: () => void;
  onReplayTour?: () => void;
  vault?: VaultView | null;
  navDisabled?: boolean;
  children: React.ReactNode;
}

export default function AppShell({
  activeTab,
  onSelectTab,
  activityCount,
  connected,
  onDisconnect,
  onResetDemo,
  onReplayTour,
  vault,
  navDisabled = false,
  children,
}: AppShellProps) {
  return (
    <div className="relative z-10 min-h-screen md:pl-24">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        activityCount={activityCount}
        connected={connected}
        onDisconnect={onDisconnect}
        onReplayTour={onReplayTour}
        disabled={navDisabled}
      />

      {/* Top-right floating wallet pill on every screen */}
      <div className="fixed right-4 top-4 z-30 sm:right-6 sm:top-5">
        <WalletPill onResetDemo={onResetDemo} vault={vault} />
      </div>

      {children}
    </div>
  );
}
