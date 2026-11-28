import assert from 'node:assert/strict';
import test from 'node:test';
import { Keypair, SYSVAR_INSTRUCTIONS_PUBKEY } from '@solana/web3.js';
import { lamports, transferTransaction } from '../src/lib/anchor/vault.js';
import { POST as voiceWebhook } from '../src/app/api/vapi/simulate-and-check/route.js';
import { POST as vaultStatusWebhook } from '../src/app/api/vapi/vault-status/route.js';
import { POST as addContact } from '../src/app/api/contacts/route.js';
import vaultIdl from '../src/lib/anchor/kasapay_vault.json' with { type: 'json' };

test('converts decimal amounts without floating-point rounding', () => {
  assert.equal(lamports('0.1'), 100_000_000n);
  assert.equal(lamports('0.000000001'), 1n);
  assert.equal(lamports('18446744073.709551615'), 0xffffffffffffffffn);
});

test('builds one unsigned payment instruction with the instructions sysvar', async () => {
  const [owner, state, treasury, programId, recipient, blockhash] = Array.from({ length: 6 }, () => Keypair.generate().publicKey);
  const connection = {
    getLatestBlockhash: async () => ({ blockhash: blockhash.toBase58(), lastValidBlockHeight: 100 }),
  };
  const { transaction } = await transferTransaction({ owner, state, treasury, programId, connection }, recipient, 42n);
  assert(transaction.signatures[0].every((byte) => byte === 0));
  const { compiledInstructions, staticAccountKeys } = transaction.message;
  assert.equal(compiledInstructions.length, 1);
  const instruction = compiledInstructions[0];
  const idlInstruction = vaultIdl.instructions.find(({ name }) => name === 'execute_transfer');
  assert.deepEqual([...instruction.data.subarray(0, 8)], idlInstruction.discriminator);
  assert.equal(instruction.accountKeyIndexes.length, idlInstruction.accounts.length);
  assert.equal(Buffer.from(instruction.data).readBigUInt64LE(8), 42n);
  assert.deepEqual(
    [0, 1, 2, 3, 5].map((index) => staticAccountKeys[instruction.accountKeyIndexes[index]].toBase58()),
    [owner, state, treasury, recipient, SYSVAR_INSTRUCTIONS_PUBKEY].map((key) => key.toBase58()),
  );
});

test('rejects unauthenticated Vapi webhook and contact mutations', async () => {
  const request = (body) => new Request('http://localhost', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  assert.equal((await voiceWebhook(request({ message: { type: 'tool-calls' } }))).status, 401);
  assert.equal((await vaultStatusWebhook(request({ message: { type: 'tool-calls' } }))).status, 401);
  assert.equal((await addContact(request({ name: 'Kwame' }))).status, 401);
});

test('rejects invalid ownerPubkey on vault-status route', async () => {
  const req = new Request('http://localhost', {
    method: 'POST',
    body: JSON.stringify({ ownerPubkey: 'not-a-pubkey' }),
  });
  assert.equal((await vaultStatusWebhook(req)).status, 400);
});

test('rejects zero, fractional lamports, and amounts beyond u64', () => {
  for (const amount of ['0', '-1', '0.0000000001', '18446744073.709551616']) {
    assert.throws(() => lamports(amount));
  }
});
