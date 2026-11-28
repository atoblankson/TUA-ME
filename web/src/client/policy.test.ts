// Run: node --test src/client/policy.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTransfer, effectiveSpent, programErrorMessage } from "./policy.ts";

const SOL = 1_000_000_000;
const now = 1_800_000_000;
const v = { owner: "x", dailyLimit: 1 * SOL, perTxLimit: 0.5 * SOL, spentToday: 0.8 * SOL, lastResetTs: now - 100, isPaused: false, treasuryLamports: 2 * SOL };

test("happy path within limits", () => assert.deepEqual(checkTransfer(v, 0.1 * SOL, now), []));
test("per-tx limit", () => assert.ok(checkTransfer(v, 0.6 * SOL, now).includes("Exceeds per-transaction limit")));
test("daily limit", () => assert.deepEqual(checkTransfer(v, 0.3 * SOL, now), ["Exceeds daily limit"]));
test("24h reset clears spent", () => {
  const old = { ...v, lastResetTs: now - 86_400 };
  assert.equal(effectiveSpent(old, now), 0);
  assert.deepEqual(checkTransfer(old, 0.3 * SOL, now), []);
});
test("paused", () => assert.ok(checkTransfer({ ...v, isPaused: true }, 1, now).includes("Vault is paused")));
test("error mapping", () => assert.match(programErrorMessage(new Error("custom: ExceedsDailyLimit")), /daily limit/));
