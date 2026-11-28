import { InputError, publicKey } from '../../../../lib/anchor/vault.js';
import { preflight } from '../../../../lib/preflight.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  try {
    const recipientPubkey = publicKey(body.recipientPubkey).toBase58();
    const { report, prepared } = await preflight({ ...body, recipientInput: recipientPubkey });
    if (!report.allowed) return Response.json(report, { status: 409 });
    if (report.resolvedRecipient !== recipientPubkey) {
      return Response.json({ error: 'Recipient mismatch.' }, { status: 409 });
    }
    const { transaction, blockhash, lastValidBlockHeight } = prepared;
    return Response.json({
      serializedTx: Buffer.from(transaction.serialize()).toString('base64'),
      blockhash,
      lastValidBlockHeight,
    });
  } catch (error) {
    const invalid = error instanceof InputError;
    return Response.json({ error: invalid ? error.message : 'Unable to prepare the transfer.' }, { status: invalid ? 400 : 503 });
  }
}
