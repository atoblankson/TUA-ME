// Vault reads + transactions. Demo wallet / USE_MOCKS → localStorage mock; otherwise real kasapay_vault on devnet.
import { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction, VersionedTransaction } from "@solana/web3.js";
import type { SimpleConnection, SimplePubkey, WalletContextState } from "@/client/wallet";
import type { VaultView } from "../types/kasapay";
import { PROGRAM_ID, RPC_URL, USE_MOCKS } from "./config";
import { mockDebitWallet, mockExecute, mockFetchVault, mockSaveVault, mockWalletLamports } from "./mocks";
import { DISC, decodeVaultState, ixData } from "./vaultCodec";
import { prepareTx } from "./api";

export interface VaultCtx {
  connection: SimpleConnection;
  wallet: WalletContextState;
  owner: SimplePubkey;
  /** Demo wallet: always uses the mock vault. */
  demo?: boolean;
}

export const isMock = (ctx: Pick<VaultCtx, "demo">) => USE_MOCKS || !!ctx.demo;

let rpc: Connection | null = null;
const conn = () => (rpc ??= new Connection(RPC_URL, "confirmed"));
const enc = new TextEncoder();

function pdas(owner: PublicKey) {
  const program = new PublicKey(PROGRAM_ID);
  const derive = (seed: string) => PublicKey.findProgramAddressSync([enc.encode(seed), owner.toBytes()], program)[0];
  return { program, state: derive("vault_state"), treasury: derive("vault_treasury") };
}

const ix = (programId: PublicKey, keys: [PublicKey, boolean, boolean][], data: Uint8Array) =>
  new TransactionInstruction({
    programId,
    keys: keys.map(([pubkey, isSigner, isWritable]) => ({ pubkey, isSigner, isWritable })),
    data: Buffer.from(data),
  });

async function signSendConfirm(ctx: VaultCtx, tx: Transaction | VersionedTransaction, blockhash: string, lastValidBlockHeight: number) {
  if (!ctx.wallet.signTransaction) throw new Error("Connect Phantom or Solflare to sign.");
  const signed = await ctx.wallet.signTransaction(tx);
  const sig = await conn().sendRawTransaction(signed.serialize(), {
    preflightCommitment: "confirmed",
    maxRetries: 3,
  });
  const res = await conn().confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (res.value.err) throw new Error(`Transaction failed: ${JSON.stringify(res.value.err)}`);
  return sig;
}

async function sendIxs(ctx: VaultCtx, ixs: TransactionInstruction[]) {
  const owner = new PublicKey(ctx.owner.toBase58());
  // Use a finalized blockhash so load-balanced public Devnet RPC nodes all recognize it during preflight.
  const { blockhash, lastValidBlockHeight } = await conn().getLatestBlockhash("finalized");
  const tx = new Transaction({ feePayer: owner, blockhash, lastValidBlockHeight }).add(...ixs);
  return signSendConfirm(ctx, tx, blockhash, lastValidBlockHeight);
}

export async function fetchVault(ctx: VaultCtx): Promise<VaultView | null> {
  if (isMock(ctx)) return mockFetchVault(ctx.owner.toBase58());
  const { state, treasury } = pdas(new PublicKey(ctx.owner.toBase58()));
  const [[s, t], rent] = await Promise.all([
    conn().getMultipleAccountsInfo([state, treasury]),
    conn().getMinimumBalanceForRentExemption(0),
  ]);
  if (!s) return null;
  // Spendable balance excludes the treasury's rent reserve, matching the program.
  return decodeVaultState(s.data, ctx.owner.toBase58(), Math.max(0, (t?.lamports ?? 0) - rent));
}

export async function initializeAndDeposit(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, depositLamports: number): Promise<string> {
  if (isMock(ctx)) {
    if (depositLamports > mockWalletLamports(ctx.owner.toBase58())) throw new Error("Not enough SOL in the demo wallet.");
    mockDebitWallet(ctx.owner.toBase58(), depositLamports);
    mockSaveVault({
      owner: ctx.owner.toBase58(), dailyLimit, perTxLimit, spentToday: 0,
      lastResetTs: Math.floor(Date.now() / 1000), isPaused: false, treasuryLamports: depositLamports,
    });
    return "KasaDemoInit";
  }
  const owner = new PublicKey(ctx.owner.toBase58());
  const { program, state, treasury } = pdas(owner);
  const ixs = [ix(program, [[owner, true, true], [state, false, true], [SystemProgram.programId, false, false]],
    ixData(DISC.initialize_vault, [BigInt(dailyLimit), BigInt(perTxLimit)]))];
  if (depositLamports > 0) {
    ixs.push(ix(program, [[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]],
      ixData(DISC.deposit, [BigInt(depositLamports)])));
  }
  return sendIxs(ctx, ixs);
}

export async function updatePolicy(ctx: VaultCtx, dailyLimit: number, perTxLimit: number, isPaused: boolean): Promise<string> {
  if (isMock(ctx)) {
    const v = await mockFetchVault(ctx.owner.toBase58());
    if (!v) throw new Error("No vault");
    mockSaveVault({ ...v, dailyLimit, perTxLimit, isPaused });
    return "KasaDemoUpdate";
  }
  const owner = new PublicKey(ctx.owner.toBase58());
  const { program, state } = pdas(owner);
  return sendIxs(ctx, [ix(program, [[owner, true, false], [state, false, true]],
    ixData(DISC.update_policy, [BigInt(dailyLimit), BigInt(perTxLimit)], [isPaused]))]);
}

export async function deposit(ctx: VaultCtx, lamports: number): Promise<string> {
  if (!(lamports > 0)) throw new Error("Enter an amount above 0.");
  const owner58 = ctx.owner.toBase58();
  if (isMock(ctx)) {
    const v = await mockFetchVault(owner58);
    if (!v) throw new Error("No vault");
    if (lamports > mockWalletLamports(owner58)) throw new Error("Not enough SOL in the demo wallet.");
    mockDebitWallet(owner58, lamports);
    mockSaveVault({ ...v, treasuryLamports: v.treasuryLamports + lamports });
    return "KasaDemoDeposit";
  }
  const owner = new PublicKey(owner58);
  const { program, state, treasury } = pdas(owner);
  return sendIxs(ctx, [ix(program, [[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]],
    ixData(DISC.deposit, [BigInt(lamports)]))]);
}

/** Emergency exit: returns all spendable SOL to the owner. Works even while paused; the rent reserve stays. */
export async function withdrawAll(ctx: VaultCtx): Promise<string> {
  const owner58 = ctx.owner.toBase58();
  if (isMock(ctx)) {
    const v = await mockFetchVault(owner58);
    if (!v || v.treasuryLamports <= 0) throw new Error("InsufficientTreasury");
    mockDebitWallet(owner58, -v.treasuryLamports);
    mockSaveVault({ ...v, treasuryLamports: 0 });
    return "KasaDemoWithdraw";
  }
  const owner = new PublicKey(owner58);
  const { program, state, treasury } = pdas(owner);
  return sendIxs(ctx, [ix(program, [[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]],
    ixData(DISC.withdraw_all, []))]);
}

/** Approve & Sign: Stephen's prepare-tx re-checks policy and returns an unsigned v0 tx; wallet signs; we confirm. */
export async function executeTransfer(ctx: VaultCtx, recipientPubkey: string, amountSol: number, targetUrlOrToken?: string): Promise<string> {
  if (isMock(ctx)) return mockExecute(ctx.owner.toBase58(), amountSol);
  const res = await prepareTx({ ownerPubkey: ctx.owner.toBase58(), recipientPubkey, amountSol, targetUrlOrToken });
  const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(res.serializedTx), (c) => c.charCodeAt(0)));
  return signSendConfirm(ctx, tx, res.blockhash, res.lastValidBlockHeight);
}
