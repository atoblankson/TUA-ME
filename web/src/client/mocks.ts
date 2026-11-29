// Stand-ins until Stephen's APIs + program land. Vault state persists in localStorage per owner.
import type { Contact, SimulateRequest, SimulateResult, VaultView } from "../types/kasapay";
import { checkTransfer, remainingDaily } from "./policy";
import { toLamports, toSol } from "./config";

export const MOCK_CONTACTS: Contact[] = [
  { name: "Kwame", pubkey: "9aBqX3yR7tW2mN5kP8vL4cJ6hF1dS0gE3xQzUoYiTnM" },
  { name: "Ama", pubkey: "4hTnR8wQ2eY6uI9oP3aS5dF7gH1jK0lZxCvBnMqWeRt" },
];

const CONTACTS_KEY = "kasapay.mockContacts";

export function mockListContacts(): Contact[] {
  if (typeof localStorage === "undefined") return MOCK_CONTACTS;
  const raw = localStorage.getItem(CONTACTS_KEY);
  if (raw === null) return MOCK_CONTACTS;
  return JSON.parse(raw) as Contact[];
}

export function mockAddContact(name: string, pubkey: string): Contact[] {
  const cleanName = name.trim();
  const cleanPubkey = pubkey.trim();
  const current = mockListContacts();
  const filtered = current.filter((c) => c.name.toLowerCase() !== cleanName.toLowerCase());
  const next = [...filtered, { name: cleanName, pubkey: cleanPubkey }];
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(next));
  }
  return next;
}

export function mockDeleteContact(name: string): Contact[] {
  const cleanName = name.trim().toLowerCase();
  const next = mockListContacts().filter((c) => c.name.toLowerCase() !== cleanName);
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(next));
  }
  return next;
}

const key = (owner: string) => `kasapay.mockVault.${owner}`;
const now = () => Math.floor(Date.now() / 1000);
const delay = (ms = 550) => new Promise((r) => setTimeout(r, ms));

export async function mockFetchVault(owner: string): Promise<VaultView | null> {
  const raw = localStorage.getItem(key(owner));
  return raw ? (JSON.parse(raw) as VaultView) : null;
}

export function mockSaveVault(v: VaultView) {
  localStorage.setItem(key(v.owner), JSON.stringify(v));
}

export function mockClearVault(owner: string) {
  localStorage.removeItem(key(owner));
  localStorage.removeItem(walletKey(owner));
}

// Demo wallet starts with 5 SOL; only deposits leave it (payments come out of the vault).
const DEMO_WALLET_LAMPORTS = 5_000_000_000;
const walletKey = (owner: string) => `kasapay.mockWallet.${owner}`;
export function mockWalletLamports(owner: string): number {
  if (typeof localStorage === "undefined") return DEMO_WALLET_LAMPORTS;
  return Number(localStorage.getItem(walletKey(owner)) ?? DEMO_WALLET_LAMPORTS);
}
/** Negative lamports credit the wallet (withdrawals). */
export function mockDebitWallet(owner: string, lamports: number) {
  localStorage.setItem(walletKey(owner), String(mockWalletLamports(owner) - lamports));
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export async function mockSimulate(req: SimulateRequest): Promise<SimulateResult> {
  await delay();
  const input = req.recipientInput.trim().replace(/[.!?,]+$/, "");
  const lower = input.toLowerCase();
  const contacts = mockListContacts();
  const contact =
    contacts.find((c) => c.name.toLowerCase() === lower || c.pubkey === input) ??
    (lower.length >= 3 && lower.length <= 24 ? contacts.find((c) => withinOneEdit(c.name.toLowerCase(), lower)) : undefined);
  const vault = await mockFetchVault(req.ownerPubkey);
  const amount = toLamports(req.amountSol);
  const reasons = vault ? checkTransfer(vault, amount, now()) : ["No vault set up yet"];

  const probe = (lower + " " + (req.targetUrlOrToken ?? "")).toLowerCase();
  const looksLikeScam =
    probe.includes("fake") || probe.includes("airdrop") || probe.includes("drain") || probe.includes("claim") || probe.includes(".xyz") || probe.includes("defex.cc");

  let firecrawlNotes = "No scam indicators found.";
  if (looksLikeScam) {
    // Flag scam targets even when paying a saved contact (Scene 3: "...to Kwame via fake-airdrop...").
    firecrawlNotes = "Firecrawl alert: Phishing / unverified airdrop pattern detected.";
    reasons.push("Flagged by Firecrawl risk engine");
  } else if (!contact) {
    firecrawlNotes = "Unknown recipient — no verified reputation data.";
    reasons.push("Recipient is not in your trusted contacts");
  }

  const allowed = reasons.length === 0;
  const remaining = vault ? toSol(remainingDaily(vault, now())) : 0;
  const perTxSol = vault ? toSol(vault.perTxLimit) : 0.5;
  const dailySol = vault ? toSol(vault.dailyLimit) : 1;

  return {
    allowed,
    riskLevel: allowed ? "LOW" : "HIGH",
    resolvedRecipient: contact?.pubkey ?? null,
    recipientLabel: contact ? `${contact.name} (Saved Contact)` : input,
    amountSol: req.amountSol,
    remainingDailySol: allowed ? Math.max(0, remaining - req.amountSol) : remaining,
    simulationSuccess: allowed,
    firecrawlNotes,
    blockReasons: reasons,
    voiceSummary: allowed
      ? `This will send ${req.amountSol} SOL to ${contact!.name}. It is within your ${dailySol} SOL daily limit and ${perTxSol} SOL per-transaction limit. Tap Approve on your screen to sign.`
      : `Blocked. ${reasons.join(". ")}.`,
  };
}

/** Pretend to sign+send: applies the transfer to the mock vault and returns a fake signature. */
export async function mockExecute(owner: string, amountSol: number): Promise<string> {
  await delay(900);
  const v = await mockFetchVault(owner);
  if (!v) throw new Error("No vault");
  const amount = toLamports(amountSol);
  const reasons = checkTransfer(v, amount, now());
  if (reasons.length) throw new Error(reasons.includes("Exceeds daily limit") ? "ExceedsDailyLimit" : "ExceedsPerTxLimit");
  const reset = now() - v.lastResetTs >= 86_400;
  mockSaveVault({
    ...v,
    spentToday: (reset ? 0 : v.spentToday) + amount,
    lastResetTs: reset ? now() : v.lastResetTs,
    treasuryLamports: v.treasuryLamports - amount,
  });
  return "KasaDemo" + Math.random().toString(36).slice(2, 12);
}
