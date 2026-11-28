import { checkReputation } from '../../../../lib/firecrawl.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const target = typeof body?.target === 'string' ? body.target.trim() : '';
  if (!target || target.length > 256) return Response.json({ error: 'Enter a reputation target of up to 256 characters.' }, { status: 400 });
  return Response.json(await checkReputation(target));
}
