import { PublicKey } from '@solana/web3.js';

const encoder = new TextEncoder();

export function deriveVaultPdas(owner, programId) {
  const derive = (seed) =>
    PublicKey.findProgramAddressSync([encoder.encode(seed), owner.toBytes()], programId)[0];
  return { state: derive('vault_state'), treasury: derive('vault_treasury') };
}
