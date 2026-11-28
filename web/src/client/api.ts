// Calls Stephen's API routes, or mocks until they exist.
import type { Contact, PrepareTxRequest, PrepareTxResponse, SimulateRequest, SimulateResult } from "../types/kasapay";
import { USE_MOCKS } from "./config";
import { MOCK_CONTACTS, mockSimulate } from "./mocks";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${url} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export const simulateAndCheck = (req: SimulateRequest): Promise<SimulateResult> =>
  USE_MOCKS ? mockSimulate(req) : post("/api/vapi/simulate-and-check", req);

export const prepareTx = (req: PrepareTxRequest): Promise<PrepareTxResponse> =>
  post("/api/vapi/prepare-tx", req);

export async function getContacts(): Promise<Contact[]> {
  if (USE_MOCKS) return MOCK_CONTACTS;
  const res = await fetch("/api/contacts");
  if (!res.ok) throw new Error(`contacts failed: ${res.status}`);
  return res.json();
}
