// Calls Stephen's API routes (web/src/app/api), or the mocks for the demo wallet / USE_MOCKS.
import type { Contact, PrepareTxRequest, PrepareTxResponse, SimulateRequest, SimulateResult } from "../types/kasapay";
import { USE_MOCKS } from "./config";
import { MOCK_CONTACTS, mockSimulate } from "./mocks";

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

export async function getContacts(mock = USE_MOCKS): Promise<Contact[]> {
  if (mock) return MOCK_CONTACTS;
  const res = await fetch("/api/contacts");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Contacts unavailable (${res.status})`);
  return (data.contacts ?? []).map((c: { name: string; address: string }) => ({ name: c.name, pubkey: c.address }));
}
