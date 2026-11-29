import { InputError } from '../../../../lib/anchor/vault.js';
import { validVapiRequest } from '../../../../lib/contacts.js';
import { preflight } from '../../../../lib/preflight.js';

const fallback = 'The vault or reputation service is temporarily unavailable. Please try again.';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  if (body.message) {
    if (!validVapiRequest(request)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const calls = body.message.toolCallList ?? body.message.toolCalls;
    if (body.message.type !== 'tool-calls' || !Array.isArray(calls)) return Response.json({ results: [] });
    const ownerPubkey =
      body.message.call?.assistantOverrides?.variableValues?.ownerPubkey ??
      body.message.assistantOverrides?.variableValues?.ownerPubkey;
    const results = await Promise.all(calls.map(async (call) => {
      try {
        if (call.function?.name !== 'simulate_and_check_risk') throw new InputError('Unknown tool.');
        const args = call.function.arguments;
        const input = typeof args === 'string' ? JSON.parse(args) : args;
        const { report } = await preflight({ ...input, ownerPubkey });
        return { toolCallId: call.id, result: JSON.stringify(report) };
      } catch (error) {
        return { toolCallId: call.id, error: error instanceof InputError ? error.message : fallback };
      }
    }));
    return Response.json({ results });
  }
  try {
    const { report } = await preflight(body);
    return Response.json(report);
  } catch (error) {
    const invalid = error instanceof InputError;
    return Response.json({
      allowed: false, riskLevel: 'HIGH', simulationSuccess: false,
      voiceSummary: invalid ? error.message : fallback,
    }, { status: invalid ? 400 : 503 });
  }
}
