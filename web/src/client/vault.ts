// Vault transactions. Mock/demo path works today; real Anchor tx builders plug in after Handoff 1.
import type { SimpleConnection, SimplePubkey, WalletContextState } from "@/client/wallet";
import type { VaultView } from "../types/kasapay";
import { USE_MOCKS } from "./config";
import { mockExecute, mockFetchVault, mockSaveVault } from "./mocks";

export interface VaultCtx {
  connection: SimpleConnection;
  wallet: WalletContextState;
  owner: SimplePubkey;
}

const notReady = () => {
  throw new Error("Real vault client not wired yet — waiting on IDL + Anchor tx builders (set NEXT_PUBLIC_USE_MOCKS=true).");
};

export async function fetchVault(ctx: VaultCtx): Promise<VaultView | null> {
  if (USE_MOCKS) return mockFetchVault(ctx.owner.toBase58());
  return notReady();
}

export async function initializeAndDeposit(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, depositLamports: number): Promise<string> {
  if (USE_MOCKS) {
    mockSaveVault({
      owner: ctx.owner.toBase58(),
      dailyLimit,
      perTxLimit,
      spentToday: 0,
      lastResetTs: Math.floor(Date.now() / 1000),
      isPaused: false,
      treasuryLamports: depositLamports,
    });
    return "KasaDemoInit";
  }
  return notReady();
}

export async function updatePolicy(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, isPaused: boolean): Promise<string> {
  if (USE_MOCKS) {
    const v = await mockFetchVault(ctx.owner.toBase58());
    if (!v) throw new Error("No vault");
    mockSaveVault({ ...v, dailyLimit, perTxLimit, isPaused });
    return "KasaDemoUpdate";
  }
  return notReady();
}

/** Approve & Sign: prepare-tx -> wallet signs -> confirm. Returns signature. */
export async function executeTransfer(ctx: VaultCtx, _recipientPubkey: string, amountSol: number): Promise<string> {
  if (USE_MOCKS) return mockExecute(ctx.owner.toBase58(), amountSol);
  return notReady();
}
