import { SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js';
import { InputError, lamports, readPolicy, transferTransaction, vaultContext } from './anchor/vault.js';
import { resolveContact } from './contacts.js';
import { checkReputation } from './firecrawl.js';

export async function preflight(input) {
  const { ownerPubkey, recipientInput, amountSol, targetUrlOrToken } = input ?? {};
  if (targetUrlOrToken != null && (typeof targetUrlOrToken !== 'string' || targetUrlOrToken.length > 256)) {
    throw new InputError('Enter a reputation target of at most 256 characters.');
  }
  const amount = lamports(amountSol);
  const context = vaultContext(ownerPubkey);
  const { key, label, saved } = await resolveContact(recipientInput);
  const reputationLookup = checkReputation(targetUrlOrToken?.trim() || (saved ? '' : key.toBase58()));
  const [accounts, rent] = await Promise.all([
    context.connection.getMultipleAccountsInfo([context.state, context.treasury, SYSVAR_CLOCK_PUBKEY]),
    context.connection.getMinimumBalanceForRentExemption(0),
  ]);
  const policy = readPolicy(accounts[0], context);
  const clock = accounts[2]?.data;
  if (!clock || clock.length < 40) throw new Error('Chain time unavailable');
  const unixTimestamp = clock.readBigInt64LE(32);
  const used = policy && unixTimestamp - policy.resetAt < 86_400n ? policy.spent : 0n;
  const remaining = policy && policy.daily > used ? policy.daily - used : 0n;
  let reason;
  if (!policy) reason = 'Create your vault before sending SOL.';
  else if (policy.paused) reason = 'Your vault is paused.';
  else if (amount > policy.perTransfer) reason = 'This exceeds your per-transfer limit.';
  else if (amount > remaining) reason = 'This exceeds your remaining daily allowance.';
  else if (amount > BigInt(Math.max(0, (accounts[1]?.lamports ?? 0) - rent))) reason = 'Your vault has insufficient spendable SOL.';
  let simulationSuccess = false;
  let prepared;
  if (!reason) {
    prepared = await transferTransaction(context, key, amount);
    const { value } = await context.connection.simulateTransaction(prepared.transaction, { sigVerify: false });
    simulationSuccess = value.err == null;
    if (!simulationSuccess) reason = 'The transfer failed simulation.';
  }
  const reputation = await reputationLookup;
  if (!reason && reputation.status === 'flagged') reason = reputation.notes;
  if (!reason && !saved) reason = 'This address is not a saved contact. Verify it and add it before sending.';
  if (!reason && reputation.status === 'unavailable') reason = reputation.notes;

  return {
    prepared,
    report: {
      allowed: !reason,
      riskLevel: reason ? 'HIGH' : reputation.status === 'inconclusive' ? 'MEDIUM' : 'LOW',
      resolvedRecipient: key.toBase58(),
      recipientLabel: label,
      amountSol: Number(amountSol),
      remainingDailySol: Number(reason ? remaining : remaining - amount) / 1e9,
      simulationSuccess,
      firecrawlNotes: reputation.notes,
      voiceSummary: reason || ('This would send ' + amountSol + ' SOL to ' + label + '. Review and approve on screen.'),
    },
  };
}
