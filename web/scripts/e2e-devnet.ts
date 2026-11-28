// Full-stack devnet check: throwaway wallet → real vault → Stephen's APIs → on-chain guardrails.
// Run with the app running:  BASE_URL=http://localhost:3000 node --env-file=.env.local scripts/e2e-devnet.ts
import assert from "node:assert/strict";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionInstruction, VersionedTransaction } from "@solana/web3.js";
import { DISC, decodeVaultState, ixData } from "../src/client/vaultCodec.ts";
import { transferTransaction, vaultContext } from "../src/lib/anchor/vault.js";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const conn = new Connection(process.env.NEXT_PUBLIC_SOLANA_RPC!, "confirmed");
const program = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID!);
const kp = process.env.E2E_SECRET ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(process.env.E2E_SECRET))) : Keypair.generate();
const owner = kp.publicKey;
const pda = (seed: string) => PublicKey.findProgramAddressSync([Buffer.from(seed), owner.toBuffer()], program)[0];
const state = pda("vault_state"), treasury = pda("vault_treasury");
const ix = (keys: [PublicKey, boolean, boolean][], data: Uint8Array) =>
  new TransactionInstruction({ programId: program, keys: keys.map(([pubkey, isSigner, isWritable]) => ({ pubkey, isSigner, isWritable })), data: Buffer.from(data) });
const post = async (path: string, body: unknown) => {
  const r = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
async function send(...ixs: TransactionInstruction[]) {
  const tx = new Transaction().add(...ixs);
  return conn.sendTransaction(tx, [kp]).then(async (sig) => { await conn.confirmTransaction(sig, "confirmed"); return sig; });
}
async function vault() {
  const [s, t] = await conn.getMultipleAccountsInfo([state, treasury]);
  return decodeVaultState(s!.data, owner.toBase58(), t?.lamports ?? 0)!;
}
const step = (m: string) => console.log("•", m);

console.log("owner", owner.toBase58());
if ((await conn.getBalance(owner)) < 1.2 * LAMPORTS_PER_SOL) {
  step("airdrop 1.5 SOL");
  await conn.confirmTransaction(await conn.requestAirdrop(owner, 1.5 * LAMPORTS_PER_SOL), "confirmed");
}

if (await conn.getAccountInfo(state)) {
  step("vault exists — reset policy to daily 1 / per-tx 0.5, unpaused");
  await send(ix([[owner, true, false], [state, false, true]], ixData(DISC.update_policy, [1_000_000_000n, 500_000_000n], [false])));
} else {
  step("initialize_vault (daily 1, per-tx 0.5) + deposit 1 SOL");
  await send(
    ix([[owner, true, true], [state, false, true], [SystemProgram.programId, false, false]], ixData(DISC.initialize_vault, [1_000_000_000n, 500_000_000n])),
    ix([[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]], ixData(DISC.deposit, [1_000_000_000n])),
  );
}
let v = await vault();
assert.equal(v.dailyLimit, 1e9); assert.equal(v.perTxLimit, 5e8); assert.equal(v.isPaused, false);
const spentBefore = v.spentToday;

step("contacts API lists Kwame");
const contacts = (await (await fetch(BASE + "/api/contacts")).json()).contacts;
const kwame = contacts.find((c: { name: string }) => c.name === "Kwame");
assert.ok(kwame, "Kwame missing from /api/contacts");

step("Scene 1: simulate 0.1 SOL to Kwame → allowed");
const ok = await post("/api/vapi/simulate-and-check", { ownerPubkey: owner.toBase58(), recipientInput: "Kwame", amountSol: "0.1" });
assert.equal(ok.body.allowed, true, JSON.stringify(ok.body));
assert.equal(ok.body.resolvedRecipient, kwame.address);

step("prepare-tx → sign → send → confirmed");
const prep = await post("/api/vapi/prepare-tx", { ownerPubkey: owner.toBase58(), recipientPubkey: kwame.address, amountSol: "0.1" });
assert.equal(prep.status, 200, JSON.stringify(prep.body));
const tx = VersionedTransaction.deserialize(Buffer.from(prep.body.serializedTx, "base64"));
tx.sign([kp]);
const sig = await conn.sendRawTransaction(tx.serialize());
await conn.confirmTransaction({ signature: sig, blockhash: prep.body.blockhash, lastValidBlockHeight: prep.body.lastValidBlockHeight }, "confirmed");
v = await vault();
assert.equal(v.spentToday, spentBefore + 1e8);
console.log("  explorer: https://explorer.solana.com/tx/" + sig + "?cluster=devnet");

step("Scene 2: simulate 5 SOL to unknown address → blocked");
const bad = await post("/api/vapi/simulate-and-check", { ownerPubkey: owner.toBase58(), recipientInput: Keypair.generate().publicKey.toBase58(), amountSol: "5" });
assert.equal(bad.body.allowed, false); console.log("  voiceSummary:", bad.body.voiceSummary);

step("prepare-tx refuses an over-limit transfer (409)");
const badPrep = await post("/api/vapi/prepare-tx", { ownerPubkey: owner.toBase58(), recipientPubkey: kwame.address, amountSol: "0.6" });
assert.equal(badPrep.status, 409);

step("bypass API: send 0.6 SOL execute_transfer directly → program rejects ExceedsPerTxLimit");
const direct = await transferTransaction(vaultContext(owner.toBase58()), new PublicKey(kwame.address), 600_000_000n);
direct.transaction.sign([kp]);
await assert.rejects(conn.sendRawTransaction(direct.transaction.serialize()), (e: Error & { logs?: string[] }) =>
  /ExceedsPerTxLimit/.test(String(e.message) + (e.logs ?? []).join("\n")));

step("update_policy pause → simulate reports paused");
await send(ix([[owner, true, false], [state, false, true]], ixData(DISC.update_policy, [1_000_000_000n, 500_000_000n], [true])));
assert.equal((await vault()).isPaused, true);
const paused = await post("/api/vapi/simulate-and-check", { ownerPubkey: owner.toBase58(), recipientInput: "Kwame", amountSol: "0.1" });
assert.equal(paused.body.allowed, false); assert.match(paused.body.voiceSummary, /paused/);

step("deposit 0.2 SOL → treasury grows by exactly 0.2");
const depositIx = (lamports: bigint) =>
  ix([[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]], ixData(DISC.deposit, [lamports]));
const t0 = (await vault()).treasuryLamports;
await send(depositIx(200_000_000n));
assert.equal((await vault()).treasuryLamports, t0 + 2e8);

step("withdraw_all while paused → only rent reserve left, SOL back in wallet");
const rent = await conn.getMinimumBalanceForRentExemption(0);
const w0 = await conn.getBalance(owner);
const spendable = (await vault()).treasuryLamports - rent;
await send(ix([[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]], ixData(DISC.withdraw_all, [])));
assert.equal((await vault()).treasuryLamports, rent);
assert.ok((await conn.getBalance(owner)) - w0 >= spendable - 10_000, "wallet should receive the withdrawn SOL minus the fee");

step("withdraw_all on an empty vault → InsufficientTreasury");
await assert.rejects(send(ix([[owner, true, true], [state, false, false], [treasury, false, true], [SystemProgram.programId, false, false]], ixData(DISC.withdraw_all, []))),
  (e: Error & { logs?: string[] }) => /InsufficientTreasury/.test(String(e.message) + (e.logs ?? []).join("\n")));

step("re-fund 1 SOL so the next run has a working vault");
await send(depositIx(1_000_000_000n));

console.log("\n✓ devnet end-to-end passed");
