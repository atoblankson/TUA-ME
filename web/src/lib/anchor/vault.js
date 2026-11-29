import { createHash } from 'node:crypto';
import { Connection, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, SystemProgram, TransactionInstruction, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { deriveVaultPdas } from './pdas.js';

const discriminator = (namespace, name) => createHash('sha256').update(namespace + ':' + name).digest().subarray(0, 8);

export class InputError extends Error {}

export function publicKey(value) {
  if (typeof value !== 'string') throw new InputError('A Solana address is required.');
  try {
    return new PublicKey(value.trim());
  } catch {
    throw new InputError('Enter a valid Solana address.');
  }
}

export function lamports(value) {
  const match = /^(\d{1,11})(?:\.(\d{1,9}))?$/.exec(String(value));
  if (!match) throw new InputError('Enter a positive SOL amount with up to nine decimal places.');
  const amount = BigInt(match[1]) * 1_000_000_000n + BigInt((match[2] ?? '').padEnd(9, '0'));
  if (amount === 0n || amount > 0xffffffffffffffffn) throw new InputError('The SOL amount is out of range.');
  return amount;
}

const DEFAULT_DEVNET_PROGRAM_ID = 'HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj';

export function vaultContext(ownerPubkey) {
  const owner = publicKey(ownerPubkey);
  const programId = new PublicKey(process.env.NEXT_PUBLIC_PROGRAM_ID || DEFAULT_DEVNET_PROGRAM_ID);
  const connection = new Connection(process.env.NEXT_PUBLIC_SOLANA_RPC || 'https://api.devnet.solana.com', {
    commitment: 'confirmed',
    disableRetryOnRateLimit: true,
    fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(4500) }),
  });
  return { owner, programId, connection, ...deriveVaultPdas(owner, programId) };
}

export function readPolicy(account, { programId, owner }) {
  const data = account?.data;
  if (!data || !account.owner.equals(programId) || data.length !== 74 ||
      !data.subarray(0, 8).equals(discriminator('account', 'VaultState')) ||
      !data.subarray(8, 40).equals(owner.toBuffer())) return null;
  return {
    daily: data.readBigUInt64LE(40),
    perTransfer: data.readBigUInt64LE(48),
    spent: data.readBigUInt64LE(56),
    resetAt: data.readBigInt64LE(64),
    paused: data[72] !== 0,
  };
}

export async function transferTransaction(context, recipient, amount) {
  const { connection, owner, state, treasury, programId } = context;
  if (recipient.equals(treasury) || recipient.equals(state)) throw new InputError('Choose a recipient outside the vault.');
  const data = Buffer.alloc(16);
  discriminator('global', 'execute_transfer').copy(data);
  data.writeBigUInt64LE(amount, 8);
  const keys = [
    { pubkey: owner, isSigner: true, isWritable: false },
    { pubkey: state, isSigner: false, isWritable: true },
    { pubkey: treasury, isSigner: false, isWritable: true },
    { pubkey: recipient, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
  ];
  const block = await connection.getLatestBlockhash('finalized');
  const message = new TransactionMessage({
    payerKey: owner,
    recentBlockhash: block.blockhash,
    instructions: [new TransactionInstruction({ programId, keys, data })],
  }).compileToV0Message();
  return { transaction: new VersionedTransaction(message), ...block };
}
