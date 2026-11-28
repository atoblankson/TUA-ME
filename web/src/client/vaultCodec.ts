// Byte layout for kasapay_vault (IDL in src/lib/anchor/kasapay_vault.json). Pure: no browser/Node APIs.
import type { VaultView } from "../types/kasapay";

export const DISC = {
  VaultState: [228, 196, 82, 165, 98, 210, 235, 152],
  initialize_vault: [48, 191, 163, 44, 71, 129, 63, 164],
  deposit: [242, 35, 198, 137, 82, 225, 242, 182],
  update_policy: [212, 245, 246, 7, 163, 151, 18, 57],
  withdraw_all: [96, 246, 166, 130, 229, 50, 43, 70],
} as const;

export const VAULT_STATE_LEN = 74;

/** Anchor ix data: 8-byte discriminator + little-endian u64 args (+ bools as 1 byte). */
export function ixData(disc: readonly number[], u64s: bigint[], bools: boolean[] = []): Uint8Array {
  const out = new Uint8Array(8 + u64s.length * 8 + bools.length);
  out.set(disc, 0);
  const dv = new DataView(out.buffer);
  u64s.forEach((v, i) => dv.setBigUint64(8 + i * 8, v, true));
  bools.forEach((b, i) => (out[8 + u64s.length * 8 + i] = b ? 1 : 0));
  return out;
}

/** Decode VaultState account bytes; null if not a VaultState. Owner bytes are not checked here (PDA already binds owner). */
export function decodeVaultState(data: Uint8Array, owner: string, treasuryLamports: number): VaultView | null {
  if (data.length !== VAULT_STATE_LEN || DISC.VaultState.some((b, i) => data[i] !== b)) return null;
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    owner,
    dailyLimit: Number(dv.getBigUint64(40, true)),
    perTxLimit: Number(dv.getBigUint64(48, true)),
    spentToday: Number(dv.getBigUint64(56, true)),
    lastResetTs: Number(dv.getBigInt64(64, true)),
    isPaused: data[72] !== 0,
    treasuryLamports,
  };
}
