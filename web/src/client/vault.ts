// Vault transactions. Decision 4 (PLAN-nana.md): Theophilus owns the real Anchor tx builders.
// UI calls only these functions; the mock path works today, the real path plugs in after Handoff 1.
import type { Connection, PublicKey } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import type { VaultView } from "../types/kasapay";
import { USE_MOCKS } from "./config";
import { mockExecute, mockFetchVault, mockSaveVault } from "./mocks";

export interface VaultCtx {
  connection: Connection;
  wallet: WalletContextState;
  owner: PublicKey;
}

const notReady = () => {
  throw new Error("Real vault client not wired yet — waiting on IDL + Theophilus's tx builders (set NEXT_PUBLIC_USE_MOCKS=true).");
};

export async function fetchVault(ctx: VaultCtx): Promise<VaultView | null> {
  if (USE_MOCKS) return mockFetchVault(ctx.owner.toBase58());
  return notReady();
}

export async function initializeAndDeposit(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, depositLamports: number): Promise<string> {
  if (USE_MOCKS) {
    mockSaveVault({
      owner: ctx.owner.toBase58(), dailyLimit, perTxLimit, spentToday: 0,
      lastResetTs: Math.floor(Date.now() / 1000), isPaused: false, treasuryLamports: depositLamports,
    });
    return "MOCK-init";
  }
  return notReady();
}

export async function updatePolicy(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, isPaused: boolean): Promise<string> {
  if (USE_MOCKS) {
    const v = await mockFetchVault(ctx.owner.toBase58());
    if (!v) throw new Error("No vault");
    mockSaveVault({ ...v, dailyLimit, perTxLimit, isPaused });
    return "MOCK-update";
  }
  return notReady();
}

/** Approve & Sign: prepare-tx (Stephen) → wallet signs → confirm. Returns signature. */
export async function executeTransfer(ctx: VaultCtx, recipientPubkey: string, amountSol: number): Promise<string> {
  if (USE_MOCKS) return mockExecute(ctx.owner.toBase58(), amountSol);
  const { prepareTx } = await import("./api");
  const { VersionedTransaction, Transaction } = await import("@solana/web3.js");
  const { serializedTx } = await prepareTx({ ownerPubkey: ctx.owner.toBase58(), recipientPubkey, amountSol });
  const bytes = Uint8Array.from(atob(serializedTx), (c) => c.charCodeAt(0));
  let tx;
  try { tx = VersionedTransaction.deserialize(bytes); } catch { tx = Transaction.from(bytes); }
  const sig = await ctx.wallet.sendTransaction(tx, ctx.connection);
  const res = await ctx.connection.confirmTransaction(sig, "confirmed");
  if (res.value.err) throw new Error(JSON.stringify(res.value.err));
  return sig;
}
