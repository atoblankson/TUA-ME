import { InputError, publicKey } from '../../../lib/anchor/vault.js';
import { contactStore, listContacts, validSecret } from '../../../lib/contacts.js';

export async function GET() {
  try {
    return Response.json({ contacts: await listContacts() });
  } catch {
    return Response.json({ error: 'Contacts are unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  if (!validSecret(request.headers.get('authorization'), process.env.CONTACTS_ADMIN_TOKEN && 'Bearer ' + process.env.CONTACTS_ADMIN_TOKEN)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 64) return Response.json({ error: 'Enter a contact name of up to 64 characters.' }, { status: 400 });
  try {
    const address = publicKey(body.address).toBase58();
    const response = await contactStore('?on_conflict=name_key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ name_key: name.toLowerCase(), name, address }),
    });
    if (!response) return Response.json({ error: 'Contact storage is unavailable.' }, { status: 503 });
    return Response.json({ name, address });
  } catch (error) {
    const invalid = error instanceof InputError;
    return Response.json({ error: invalid ? error.message : 'Unable to save contact.' }, { status: invalid ? 400 : 503 });
  }
}
