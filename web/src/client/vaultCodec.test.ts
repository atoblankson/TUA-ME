// Run: node --test src/client/vaultCodec.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { DISC, decodeVaultState, ixData } from "./vaultCodec.ts";

test("ixData encodes discriminator, u64 LE and bool", () => {
  const d = ixData(DISC.update_policy, [1_000_000_000n, 500_000_000n], [true]);
  assert.equal(d.length, 25);
  assert.deepEqual([...d.slice(0, 8)], [...DISC.update_policy]);
  assert.equal(new DataView(d.buffer).getBigUint64(8, true), 1_000_000_000n);
  assert.equal(new DataView(d.buffer).getBigUint64(16, true), 500_000_000n);
  assert.equal(d[24], 1);
});

test("decodeVaultState round-trips the 74-byte layout", () => {
  const b = new Uint8Array(74);
  b.set(DISC.VaultState, 0);
  const dv = new DataView(b.buffer);
  dv.setBigUint64(40, 1_000_000_000n, true);
  dv.setBigUint64(48, 500_000_000n, true);
  dv.setBigUint64(56, 100_000_000n, true);
  dv.setBigInt64(64, 1_800_000_000n, true);
  b[72] = 1;
  assert.deepEqual(decodeVaultState(b, "o", 42), {
    owner: "o", dailyLimit: 1e9, perTxLimit: 5e8, spentToday: 1e8, lastResetTs: 1_800_000_000, isPaused: true, treasuryLamports: 42,
  });
});

test("decodeVaultState rejects wrong discriminator or size", () => {
  assert.equal(decodeVaultState(new Uint8Array(74), "o", 0), null);
  assert.equal(decodeVaultState(new Uint8Array(10), "o", 0), null);
});
