"use client";
import { useEffect, useState } from "react";
import Card from "./Card";
import type { Contact } from "@/types/kasapay";
import { getContacts } from "@/client/api";

export default function ContactsList({ mock }: { mock: boolean }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { getContacts(mock).then(setContacts).catch((e) => setError(String(e.message ?? e))); }, [mock]);

  return (
    <Card title="Trusted contacts">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <ul className="space-y-2">
        {contacts.map((c) => (
          <li key={c.pubkey} className="flex items-center justify-between rounded-lg bg-zinc-950 px-3 py-2 text-sm">
            <span className="font-medium text-zinc-100">{c.name}</span>
            <code className="text-xs text-zinc-500" title={c.pubkey}>{c.pubkey.slice(0, 4)}…{c.pubkey.slice(-4)}</code>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-zinc-500">Say a name, e.g. “Send 0.1 SOL to Kwame”.</p>
    </Card>
  );
}
