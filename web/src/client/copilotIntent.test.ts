import test from "node:test";
import assert from "node:assert/strict";
import { parseCopilotIntent } from "./copilotIntent.ts";

test("parses send commands with and without target URL", () => {
  assert.deepEqual(parseCopilotIntent("Send 0.1 SOL to Kwame"), {
    kind: "send",
    amountSol: 0.1,
    recipientInput: "Kwame",
  });
  assert.deepEqual(parseCopilotIntent("Pay 0.2 SOL to Kwame via fake-airdrop-solana.xyz"), {
    kind: "send",
    amountSol: 0.2,
    recipientInput: "Kwame",
    targetUrlOrToken: "fake-airdrop-solana.xyz",
  });
});

test("parses balance, limits, risk check, vault pause/resume, and contacts", () => {
  assert.deepEqual(parseCopilotIntent("What's my balance?"), { kind: "balance" });
  assert.deepEqual(parseCopilotIntent("How much can I spend today?"), { kind: "limits" });
  assert.deepEqual(parseCopilotIntent("Is fake-airdrop-solana.xyz safe?"), {
    kind: "risk_check",
    target: "fake-airdrop-solana.xyz",
  });
  assert.deepEqual(parseCopilotIntent("Check site solana-claim.io"), {
    kind: "risk_check",
    target: "solana-claim.io",
  });
  assert.deepEqual(parseCopilotIntent("Pause my vault"), { kind: "pause_vault" });
  assert.deepEqual(parseCopilotIntent("Resume my vault"), { kind: "resume_vault" });
  assert.deepEqual(parseCopilotIntent("Who are my contacts?"), { kind: "contacts" });
  assert.deepEqual(parseCopilotIntent("What can you do?"), { kind: "help" });
  assert.deepEqual(parseCopilotIntent("What can it do?"), { kind: "help" });
  assert.deepEqual(parseCopilotIntent("What's the weather in Accra?"), { kind: "unknown" });
});
