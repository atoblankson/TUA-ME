"use client";
import { useCallback, useEffect, useRef } from "react";
import { driver, type DriveStep, type Driver } from "driver.js";

export type TourStage = "landing" | "main";

const STORAGE_KEYS: Record<TourStage, string> = {
  landing: "kasapay_tour_landing_seen",
  main: "kasapay_tour_main_seen",
};

const LANDING_STEPS: DriveStep[] = [
  {
    element: '[data-tour="landing-card"]',
    popover: {
      title: "Welcome to KasaPay",
      description:
        "Your voice-first Solana wallet. Check balances, screen scam links, and send SOL with on-chain spending limits protecting every transfer.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: '[data-tour="try-demo-btn"]',
    popover: {
      title: "Start in 1 click",
      description:
        "Launch an instant sandboxed demo wallet with pre-loaded SOL—no extension or real funds needed.",
      side: "top",
      align: "center",
    },
  },
  {
    element: '[data-tour="wallet-pill"]',
    popover: {
      title: "Or connect a Devnet wallet",
      description:
        "Prefer your own Solana wallet? Connect it here anytime to use real Devnet transactions.",
      side: "left",
      align: "start",
    },
  },
];

const MAIN_STEPS: DriveStep[] = [
  {
    element: '[data-tour="voice-orb"]',
    popover: {
      title: "Talk to your wallet",
      description:
        "Click the Voice Orb to speak naturally—ask for your balance, pay a contact, or pause your vault.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: '[data-tour="demo-chips"]',
    popover: {
      title: "Try 1-click scenarios",
      description:
        "Test safe payments, spending-limit blocks, and scam-link protection instantly with these quick prompts.",
      side: "top",
      align: "center",
    },
  },
  {
    element: '[data-tour="command-bar"]',
    popover: {
      title: "Type or speak any command",
      description:
        "Prefer typing? Enter any payment or balance request here, or toggle the mic on the right.",
      side: "top",
      align: "center",
    },
  },
  {
    element: '[data-tour="sidebar-nav"]',
    popover: {
      title: "Vault controls & history",
      description:
        "Switch between Pay, Spending Limits (daily & per-tx caps), Trusted Contacts, and your live Activity log.",
      side: "right",
      align: "center",
    },
  },
  {
    element: '[data-tour="mobile-nav"]',
    popover: {
      title: "Vault controls & history",
      description:
        "Switch between Pay, Spending Limits, Trusted Contacts, and your live Activity log from the bottom bar.",
      side: "top",
      align: "center",
    },
  },
  {
    element: '[data-tour="wallet-pill"]',
    popover: {
      title: "Balance & demo reset",
      description:
        "Monitor your live SOL balance, reset the demo vault to start fresh, or disconnect anytime.",
      side: "left",
      align: "start",
    },
  },
];

function isElementVisible(selector: string): boolean {
  const el = document.querySelector(selector);
  return el instanceof HTMLElement && el.getClientRects().length > 0;
}

function hasSeenTour(stage: TourStage): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS[stage]) === "1";
  } catch {
    return false;
  }
}

function markTourSeen(stage: TourStage): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS[stage], "1");
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useOnboardingTour(activeStage: TourStage | null) {
  const driverRef = useRef<Driver | null>(null);

  const destroyTour = useCallback(() => {
    if (driverRef.current) {
      driverRef.current.destroy();
      driverRef.current = null;
    }
  }, []);

  const startTour = useCallback(
    (stage: TourStage) => {
      if (typeof window === "undefined") return;
      destroyTour();

      const rawSteps = stage === "landing" ? LANDING_STEPS : MAIN_STEPS;
      const steps = rawSteps.filter(
        (step) => typeof step.element === "string" && isElementVisible(step.element),
      );
      if (steps.length === 0) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const instance = driver({
        showProgress: true,
        animate: !reducedMotion,
        smoothScroll: !reducedMotion,
        allowClose: true,
        stagePadding: 10,
        stageRadius: 22,
        overlayColor: "#1f2937",
        overlayOpacity: 0.48,
        popoverClass: "kasapay-tour-popover",
        nextBtnText: "Next",
        prevBtnText: "Back",
        doneBtnText: "Got it",
        progressText: "{{current}} of {{total}}",
        steps,
        onDestroyed: () => {
          markTourSeen(stage);
          if (driverRef.current === instance) {
            driverRef.current = null;
          }
        },
      });

      driverRef.current = instance;
      markTourSeen(stage);
      instance.drive();
    },
    [destroyTour],
  );

  useEffect(() => {
    if (!activeStage) {
      destroyTour();
      return;
    }
    if (hasSeenTour(activeStage)) return;

    const timer = window.setTimeout(() => {
      if (hasSeenTour(activeStage)) return;
      startTour(activeStage);
    }, 350);

    return () => {
      window.clearTimeout(timer);
      destroyTour();
    };
  }, [activeStage, startTour, destroyTour]);

  return { startTour, destroyTour };
}
