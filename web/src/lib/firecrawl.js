export async function checkReputation(target) {
  if (!target) return { status: 'not_requested', notes: 'No reputation target was supplied.' };
  if (!process.env.FIRECRAWL_API_KEY) return { status: 'unavailable', notes: 'Reputation lookup is unavailable.' };
  try {
    const response = await fetch('https://api.firecrawl.dev/v2/search', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.FIRECRAWL_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: JSON.stringify(target) + ' Solana scam phishing impersonation warning', limit: 3 }),
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) throw new Error('Search failed');
    const body = await response.json();
    if (!body.success || !Array.isArray(body.data?.web)) throw new Error('Search returned an invalid response');
    const hits = body.data.web.filter((item) =>
      (item.title + ' ' + item.description).toLowerCase().includes(target.toLowerCase()) &&
      /\b(phishing|impersonation|scam|drainer)\b/i.test(item.title + ' ' + item.description));
    return hits.length
      ? { status: 'flagged', notes: 'Search results mention potential fraud or phishing for this target.' }
      : { status: 'inconclusive', notes: 'Search found no matching warning. The target remains unverified.' };
  } catch {
    return { status: 'unavailable', notes: 'Reputation lookup is unavailable.' };
  }
}
