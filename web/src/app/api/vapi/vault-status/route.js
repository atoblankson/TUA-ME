import { SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js';
import { InputError, readPolicy, vaultContext } from '../../../../lib/anchor/vault.js';
import { validVapiRequest } from '../../../../lib/contacts.js';

const fallback = 'The vault status service is temporarily unavailable. Please try again.';

async function readVaultStatus(ownerPubkey) {
  const context = vaultContext(ownerPubkey);
  const [accounts, rent] = await Promise.all([
    context.connection.getMultipleAccountsInfo([
      context.state,
      context.treasury,
      context.owner,
      SYSVAR_CLOCK_PUBKEY,
    ]),
    context.connection.getMinimumBalanceForRentExemption(0),
  ]);

  const policy = readPolicy(accounts[0], context);
  const walletSol = (accounts[2]?.lamports ?? 0) / 1e9;

  if (!policy) {
    return {
      initialized: false,
      vaultSol: 0,
      walletSol,
      dailyLimitSol: 0,
      perTxLimitSol: 0,
      remainingDailySol: 0,
      paused: false,
      voiceSummary: `You have ${walletSol.toFixed(3)} SOL in your wallet, and your Policy Vault is not initialized yet.`,
    };
  }

  const clock = accounts[3]?.data;
  if (!clock || clock.length < 40) throw new Error('Chain time unavailable');
  const unixTimestamp = clock.readBigInt64LE(32);
  const used = unixTimestamp - policy.resetAt < 86_400n ? policy.spent : 0n;
  const remaining = policy.daily > used ? policy.daily - used : 0n;
  const spendableLamports = Math.max(0, (accounts[1]?.lamports ?? 0) - rent);

  const vaultSol = spendableLamports / 1e9;
  const dailyLimitSol = Number(policy.daily) / 1e9;
  const perTxLimitSol = Number(policy.perTransfer) / 1e9;
  const remainingDailySol = Number(remaining) / 1e9;

  const pausedNote = policy.paused ? ' Your vault is currently paused.' : '';
  return {
    initialized: true,
    vaultSol,
    walletSol,
    dailyLimitSol,
    perTxLimitSol,
    remainingDailySol,
    paused: policy.paused,
    voiceSummary: `You have ${vaultSol.toFixed(3)} SOL in your Policy Vault and ${walletSol.toFixed(3)} SOL in your wallet, with ${remainingDailySol.toFixed(3)} SOL left in today's ${dailyLimitSol.toFixed(2)} SOL daily limit.${pausedNote}`,
  };
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid JSON' }, { status: 400 });

  if (body.message) {
    if (!validVapiRequest(request)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const calls = body.message.toolCallList ?? body.message.toolCalls;
    if (body.message.type !== 'tool-calls' || !Array.isArray(calls)) {
      return Response.json({ results: [] });
    }
    const ownerPubkey =
      body.message.call?.assistantOverrides?.variableValues?.ownerPubkey ??
      body.message.assistantOverrides?.variableValues?.ownerPubkey;
    const results = await Promise.all(
      calls.map(async (call) => {
        try {
          if (call.function?.name !== 'get_vault_status') throw new InputError('Unknown tool.');
          const status = await readVaultStatus(ownerPubkey);
          return { toolCallId: call.id, result: JSON.stringify(status) };
        } catch (error) {
          return {
            toolCallId: call.id,
            error: error instanceof InputError ? error.message : fallback,
          };
        }
      }),
    );
    return Response.json({ results });
  }

  try {
    return Response.json(await readVaultStatus(body.ownerPubkey));
  } catch (error) {
    const invalid = error instanceof InputError;
    return Response.json(
      { error: invalid ? error.message : fallback },
      { status: invalid ? 400 : 503 },
    );
  }
}
