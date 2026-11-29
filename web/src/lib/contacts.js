import { timingSafeEqual } from 'node:crypto';
import { InputError, publicKey } from './anchor/vault.js';

export function validSecret(supplied, expected) {
  if (!supplied || !expected) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validVapiRequest(request) {
  const expected = process.env.VAPI_WEBHOOK_SECRET?.trim();
  if (!expected) return false;
  const candidates = [
    request.headers.get('x-vapi-secret'),
    request.headers.get('authorization'),
  ]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .flatMap((v) => {
      const clean = v.trim();
      const stripped = clean.replace(/^Bearer\s+/i, '').trim();
      return stripped !== clean ? [clean, stripped] : [clean];
    });
  return candidates.some((supplied) => validSecret(supplied, expected));
}

export async function contactStore(path = '', init = {}) {
  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  const response = await fetch(new URL('/rest/v1/contacts' + path, SUPABASE_URL), {
    ...init,
    headers: { apikey: key, Authorization: 'Bearer ' + key, ...init.headers },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('Contact store unavailable');
  return response;
}

export async function listContacts() {
  const seeds = Object.entries({ Kwame: process.env.KWAME_DEVNET_ADDRESS, Ama: process.env.AMA_DEVNET_ADDRESS })
    .filter(([, address]) => address)
    .map(([name, address]) => ({ name, address: publicKey(address).toBase58() }));
  const response = await contactStore('?select=name,address&order=name');
  const contacts = new Map(seeds.map((contact) => [contact.name.toLowerCase(), contact]));
  for (const contact of response ? await response.json() : []) {
    contacts.set(contact.name.toLowerCase(), contact);
  }
  return [...contacts.values()];
}

function withinOneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export async function resolveContact(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 128) {
    throw new InputError('Specify a contact or a Solana address.');
  }
  const normalized = input.trim().replace(/[.!?,]+$/, '');
  const lower = normalized.toLowerCase();
  const all = await listContacts();
  const exact = all.find(({ name, address }) => name.toLowerCase() === lower || address === normalized);
  const fuzzy = exact ?? (lower.length >= 3 && lower.length <= 24
    ? all.find(({ name }) => withinOneEdit(name.toLowerCase(), lower))
    : undefined);
  if (fuzzy) return { key: publicKey(fuzzy.address), label: fuzzy.name + ' (Saved Contact)', saved: true };
  try {
    const key = publicKey(normalized);
    return { key, label: key.toBase58(), saved: false };
  } catch {
    throw new InputError('I could not find that contact. Check the name or enter a Solana address.');
  }
}
