export interface Contact {
  name: string;
  pubkey: string;
  isDefault?: boolean;
}

const SOLANA_BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const DEFAULT_CONTACTS: Contact[] = [
  {
    name: "Kwame",
    pubkey: "GP73m1niKJQ64r6gXQGgPP1yCARpWSyeoQAm9gM5vwmj",
    isDefault: true,
  },
  {
    name: "Ama",
    pubkey: "FxQes94TVjPo81jststNiV2hNHUd9d4EwqpyedzR4KU1",
    isDefault: true,
  },
];

// In-memory store pre-seeded with default Devnet contacts.
const contacts: Contact[] = DEFAULT_CONTACTS.map((contact) => ({ ...contact }));

export function isValidSolanaAddress(address: string): boolean {
  return SOLANA_BASE58_REGEX.test(address.trim());
}

export function getContacts(): Contact[] {
  return contacts.map((contact) => ({ ...contact }));
}

export function addContact(name: string, pubkey: string): Contact {
  const cleanName = name.trim();
  const cleanPubkey = pubkey.trim();

  if (!cleanName) {
    throw new Error("Contact name is required.");
  }
  if (!isValidSolanaAddress(cleanPubkey)) {
    throw new Error("Invalid Solana public key format.");
  }

  const existing = contacts.find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    existing.pubkey = cleanPubkey;
    return { ...existing };
  }

  const created: Contact = { name: cleanName, pubkey: cleanPubkey };
  contacts.push(created);
  return { ...created };
}

export function resolveContact(input: string): Contact | null {
  const clean = input.trim().toLowerCase();
  if (!clean) return null;

  const match =
    contacts.find((c) => c.name.toLowerCase() === clean) ??
    contacts.find((c) => c.pubkey.toLowerCase() === clean);

  return match ? { ...match } : null;
}
