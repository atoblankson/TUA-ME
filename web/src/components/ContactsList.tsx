"use client";
import { useEffect, useState } from "react";
import Card, { btnCls, inputCls } from "./Card";
import { shortAddr } from "@/client/config";
import type { Contact } from "@/types/kasapay";
import { addContact, deleteContact, getContacts } from "@/client/api";

export default function ContactsList({ mock }: { mock: boolean }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingName, setConfirmingName] = useState<string | null>(null);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getContacts(mock)
      .then(setContacts)
      .catch((e) => setError(String(e.message ?? e)));
  }, [mock]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await addContact(name, address, mock);
      setContacts(updated);
      setSavedMsg(`Saved ${name.trim()}.`);
      setName("");
      setAddress("");
    } catch (err) {
      setError(String((err as Error).message ?? err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(contactName: string) {
    setDeletingName(contactName);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await deleteContact(contactName, mock);
      setContacts(updated);
      setConfirmingName(null);
      setSavedMsg(`Removed ${contactName}.`);
    } catch (err) {
      setError(String((err as Error).message ?? err));
    } finally {
      setDeletingName(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card title="Add trusted contact" className="animate-slide-up">
        <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <label className="text-sm font-medium text-ink">
            Name
            <input
              className={inputCls}
              placeholder="e.g. Kofi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-medium text-ink">
            Solana address
            <input
              className={`${inputCls} font-mono text-xs`}
              placeholder="Paste Devnet wallet address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </label>
          <button type="submit" disabled={busy} className={`${btnCls} sm:mb-0.5`}>
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
        {savedMsg && <p className="mt-2.5 text-xs font-medium text-emerald-600">{savedMsg}</p>}
        {error && <p role="alert" className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}
      </Card>

      <Card title="Trusted contacts" className="animate-slide-up">
        {contacts.length === 0 ? (
          <p className="text-sm text-muted">No contacts saved yet. Add one above.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {contacts.map((c) => {
              const isConfirming = confirmingName === c.name;
              const isDeleting = deletingName === c.name;
              return (
                <li key={`${c.name}-${c.pubkey}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-pink-100 to-teal-100 text-xs font-bold text-pink-700">
                      {c.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-medium text-ink">{c.name}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <code className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600" title={c.pubkey}>
                      {shortAddr(c.pubkey)}
                    </code>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(c.name)}
                          className="rounded-full bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-rose-600 disabled:opacity-50"
                        >
                          {isDeleting ? "Deleting…" : "Confirm"}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmingName(null)}
                          className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingName(c.name)}
                        aria-label={`Delete ${c.name}`}
                        title={`Delete ${c.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 focus-visible:outline-2 focus-visible:outline-pink-500"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted">Say a contact’s name when paying, e.g. “Send 0.1 SOL to Kwame”.</p>
      </Card>
    </div>
  );
}
