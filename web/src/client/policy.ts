// Mirrors execute_transfer checks in kasapay_vault (architecture.md §3.3) for UI display + mocks.
// The program is the source of truth; this is only a preview.
import type { VaultView } from "../types/kasapay";

export const DAY_SECONDS = 86_400;

/** spent_today as the program would see it right now (24h window reset applied). */
export function effectiveSpent(v: VaultView, nowSec: number): number {
  return nowSec - v.lastResetTs >= DAY_SECONDS ? 0 : v.spentToday;
}

export function remainingDaily(v: VaultView, nowSec: number): number {
  return Math.max(0, v.dailyLimit - effectiveSpent(v, nowSec));
}

/** Returns block reasons; empty array means the transfer would pass. Order matches the program. */
export function checkTransfer(v: VaultView, amount: number, nowSec: number): string[] {
  const reasons: string[] = [];
  if (v.isPaused) reasons.push("Vault is paused");
  if (amount > v.perTxLimit) reasons.push("Exceeds per-transaction limit");
  if (effectiveSpent(v, nowSec) + amount > v.dailyLimit) reasons.push("Exceeds daily limit");
  if (amount > v.treasuryLamports) reasons.push("Insufficient vault balance");
  return reasons;
}

/** Map Anchor program errors to plain English. */
export function programErrorMessage(err: unknown): string {
  const s = String((err as { message?: string })?.message ?? err);
  if (s.includes("ExceedsPerTxLimit")) return "Blocked on-chain: amount exceeds your per-transaction limit.";
  if (s.includes("ExceedsDailyLimit")) return "Blocked on-chain: amount exceeds your daily limit.";
  if (s.includes("InsufficientTreasury")) return "There's no spendable SOL in your vault.";
  if (s.includes("VaultPaused")) return "Blocked on-chain: your vault is paused.";
  if (s.includes("User rejected")) return "You cancelled the signature in your wallet.";
  return s;
}
