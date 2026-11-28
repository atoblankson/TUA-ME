"use client";
import { useEffect, useState } from "react";
import Card from "./Card";
import { shortAddr } from "@/client/config";
import type { Contact } from "@/types/kasapay";
import { getContacts } from "@/client/api";

export default function ContactsList({ mock }: { mock: boolean }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { getContacts(mock).then(setContacts).catch((e) => setError(String(e.message ?? e))); }, [mock]);

  return (
    <Card title="Trusted contacts">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <ul className="divide-y divide-line">
        {contacts.map((c) => (
          <li key={c.pubkey} className="flex items-center justify-between py-2.5 text-sm">
            <span className="font-medium text-ink">{c.name}</span>
            <code className="text-xs text-muted" title={c.pubkey}>{shortAddr(c.pubkey)}</code>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">Say a contact’s name when paying, e.g. “Send 0.1 SOL to Kwame”.</p>
    </Card>
  );
}
