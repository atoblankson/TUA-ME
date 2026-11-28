import { timingSafeEqual } from 'node:crypto';
import { InputError, publicKey } from './anchor/vault.js';

export function validSecret(supplied, expected) {
  if (!supplied || !expected) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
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

export async function resolveContact(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 128) {
    throw new InputError('Specify a contact or a Solana address.');
  }
  const normalized = input.trim();
  const contact = (await listContacts()).find(({ name, address }) =>
    name.toLowerCase() === normalized.toLowerCase() || address === normalized);
  if (contact) return { key: publicKey(contact.address), label: contact.name + ' (Saved Contact)', saved: true };
  try {
    const key = publicKey(normalized);
    return { key, label: key.toBase58(), saved: false };
  } catch {
    throw new InputError('I could not find that contact. Check the name or enter a Solana address.');
  }
}
