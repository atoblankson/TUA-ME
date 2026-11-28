// Calls Stephen's API routes (web/src/app/api), Supabase contacts, or mocks for the demo wallet / USE_MOCKS.
import { PublicKey } from "@solana/web3.js";
import type { Contact, PrepareTxRequest, PrepareTxResponse, SimulateRequest, SimulateResult } from "../types/kasapay";
import { USE_MOCKS } from "./config";
import { mockAddContact, mockDeleteContact, mockListContacts, mockSimulate } from "./mocks";
import { createClient, hasSupabaseClient } from "@/utils/supabase/client";

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

const toSolString = (n: number) => n.toFixed(9).replace(/\.?0+$/, "");

export async function simulateAndCheck(req: SimulateRequest, mock = USE_MOCKS): Promise<SimulateResult> {
  if (mock) return mockSimulate(req);
  const { ok, status, data } = await postJson("/api/vapi/simulate-and-check", { ...req, amountSol: toSolString(req.amountSol) });
  // On 400/503 the backend still returns a blocked report; render it instead of throwing.
  if (ok || typeof data.allowed === "boolean") {
    return {
      resolvedRecipient: null, recipientLabel: req.recipientInput, amountSol: req.amountSol,
      remainingDailySol: 0, firecrawlNotes: "", simulationSuccess: false, riskLevel: "HIGH",
      ...data,
    } as SimulateResult;
  }
  throw new Error(data.error ?? `Risk check failed (${status})`);
}

export async function prepareTx(req: PrepareTxRequest): Promise<PrepareTxResponse> {
  const { ok, status, data } = await postJson("/api/vapi/prepare-tx", { ...req, amountSol: toSolString(req.amountSol) });
  if (!ok) throw new Error(data.voiceSummary ?? data.error ?? `Could not prepare the transfer (${status})`);
  return data;
}

export interface RiskCheckResponse {
  status: "flagged" | "inconclusive" | "unavailable" | "not_requested";
  notes: string;
}

export async function checkRisk(target: string, mock = USE_MOCKS): Promise<RiskCheckResponse> {
  const clean = target.trim();
  if (mock) {
    const probe = clean.toLowerCase();
    const suspicious =
      probe.includes("fake") || probe.includes("airdrop") || probe.includes("drain") || probe.includes("claim") || probe.includes(".xyz");
    return suspicious
      ? { status: "flagged", notes: "Firecrawl alert: Phishing / unverified airdrop pattern detected." }
      : { status: "inconclusive", notes: "No reported scam warnings found for this target, though it remains unverified." };
  }
  const { ok, status, data } = await postJson("/api/risk/check", { target: clean });
  if (!ok) throw new Error(data.error ?? `Reputation check failed (${status})`);
  return data as RiskCheckResponse;
}

export async function getContacts(mock = USE_MOCKS): Promise<Contact[]> {
  if (mock) return mockListContacts();
  const merged = new Map<string, Contact>();
  try {
    const res = await fetch("/api/contacts");
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      for (const c of (data.contacts ?? []) as { name: string; address: string }[]) {
        merged.set(c.name.toLowerCase(), { name: c.name, pubkey: c.address });
      }
    }
  } catch { /* ignore if backend route unavailable */ }

  if (hasSupabaseClient()) {
    try {
      const supabase = createClient();
      const { data } = await supabase.from("contacts").select("name, address").order("name");
      for (const row of data ?? []) {
        merged.set(row.name.toLowerCase(), { name: row.name, pubkey: row.address });
      }
    } catch { /* table or RLS may not be initialized yet */ }
  }
  return [...merged.values()];
}

export async function addContact(name: string, address: string, mock = USE_MOCKS): Promise<Contact[]> {
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 64) {
    throw new Error("Enter a contact name of up to 64 characters.");
  }
  let validPubkey: string;
  try {
    validPubkey = new PublicKey(address.trim()).toBase58();
  } catch {
    throw new Error("Enter a valid Solana wallet address.");
  }

  if (mock) {
    return mockAddContact(cleanName, validPubkey);
  }

  if (hasSupabaseClient()) {
    const supabase = createClient();
    const { error } = await supabase
      .from("contacts")
      .upsert(
        { name_key: cleanName.toLowerCase(), name: cleanName, address: validPubkey },
        { onConflict: "name_key" },
      );
    if (error) {
      throw new Error(error.message || "Could not save contact to Supabase.");
    }
    return getContacts(false);
  }

  return mockAddContact(cleanName, validPubkey);
}

export async function deleteContact(name: string, mock = USE_MOCKS): Promise<Contact[]> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Missing contact name.");

  if (mock) {
    return mockDeleteContact(cleanName);
  }

  if (hasSupabaseClient()) {
    const supabase = createClient();
    const { error } = await supabase
      .from("contacts")
      .delete()
      .eq("name_key", cleanName.toLowerCase());
    if (error) {
      throw new Error(error.message || "Could not delete contact from Supabase.");
    }
    return getContacts(false);
  }

  return mockDeleteContact(cleanName);
}
