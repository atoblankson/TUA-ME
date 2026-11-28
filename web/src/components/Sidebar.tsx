"use client";

export type NavTab = "pay" | "limits" | "contacts" | "activity";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activityCount: number;
  connected: boolean;
  onDisconnect: () => void;
  onReplayTour?: () => void;
  disabled?: boolean;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  activityCount,
  connected,
  onDisconnect,
  onReplayTour,
  disabled = false,
}: SidebarProps) {
  const items: { id: NavTab; label: string; badge?: number; icon: React.ReactNode }[] = [
    {
      id: "pay",
      label: "Pay",
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l1.8 4.4L18.2 9.2l-4.4 1.8L12 15.4l-1.8-4.4L5.8 9.2l4.4-1.8L12 3z" />
          <path d="M19 15.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8.8-1.7z" />
        </svg>
      ),
    },
    {
      id: "limits",
      label: "Limits",
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z" />
          <path d="M9.5 12l1.8 1.8L15 10" />
        </svg>
      ),
    },
    {
      id: "contacts",
      label: "Contacts",
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: "activity",
      label: activityCount ? `Activity (${activityCount})` : "Activity",
      badge: activityCount,
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ),
    },
  ];

  return (
    <>
      {/* Desktop full-height floating glass rail */}
      <aside
        aria-label="Primary navigation"
        className="glass-panel fixed bottom-4 left-4 top-4 z-30 hidden w-16 flex-col items-center justify-between rounded-[22px] py-4 md:flex"
      >
        {/* Top KasaPay logo mark */}
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-gradient-to-br from-slate-100 via-white to-pink-100 shadow-xs"
          title="KasaPay"
        >
          <span className="bg-gradient-to-br from-slate-700 to-slate-500 bg-clip-text text-base font-bold tracking-tight text-transparent">
            K
          </span>
        </div>

        {/* Middle vertically centered nav icons */}
        <nav data-tour="sidebar-nav" className="flex flex-col items-center gap-2.5">
          {items.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectTab(item.id)}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`group relative flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-pink-500 disabled:pointer-events-none disabled:opacity-40 ${
                  active
                    ? "bg-gradient-to-br from-[#FFD6E4] via-[#FDE2E4] to-[#FFEBD2] text-ink shadow-xs"
                    : "text-slate-500 hover:bg-white/75 hover:text-ink"
                }`}
              >
                {item.icon}
                {item.badge ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-500 px-1 text-[10px] font-bold text-white shadow-xs">
                    {item.badge}
                  </span>
                ) : null}
                <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-xl bg-slate-800/90 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Bottom tour & disconnect controls */}
        <div className="flex flex-col items-center gap-2">
          {onReplayTour && (
            <button
              type="button"
              onClick={onReplayTour}
              aria-label="Replay walkthrough"
              className="group relative flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/75 hover:text-ink focus-visible:outline-2 focus-visible:outline-pink-500"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-xl bg-slate-800/90 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                Replay tour
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onDisconnect}
            disabled={!connected}
            aria-label="Disconnect wallet"
            className="group relative flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 focus-visible:outline-2 focus-visible:outline-pink-500 disabled:pointer-events-none disabled:opacity-35"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-xl bg-slate-800/90 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
              Disconnect wallet
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile bottom floating nav pill */}
      <nav
        data-tour="mobile-nav"
        aria-label="Mobile navigation"
        className="glass-panel fixed bottom-3 left-4 right-4 z-30 flex items-center justify-around rounded-[22px] px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-10 w-11 items-center justify-center rounded-full transition disabled:opacity-40 ${
                active
                  ? "bg-gradient-to-br from-[#FFD6E4] to-[#FFEBD2] text-ink shadow-xs"
                  : "text-slate-500"
              }`}
            >
              {item.icon}
              {item.badge ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-500 px-1 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
        {onReplayTour && (
          <button
            type="button"
            onClick={onReplayTour}
            aria-label="Replay walkthrough"
            className="flex h-10 w-11 items-center justify-center rounded-full text-slate-400 hover:text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </button>
        )}
        {connected && (
          <button
            type="button"
            onClick={onDisconnect}
            aria-label="Disconnect wallet"
            className="flex h-10 w-11 items-center justify-center rounded-full text-slate-400 hover:text-rose-500"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        )}
      </nav>
    </>
  );
}
