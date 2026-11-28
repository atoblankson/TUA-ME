"use client";
import Card from "./Card";
import { displayRecipient, explorerTx } from "@/client/config";

export interface AuditEntry {
  id: string;
  ts: string;
  status: "CONFIRMED" | "BLOCKED" | "POLICY";
  recipientLabel: string;
  amountSol: number;
  detail: string;
  sig?: string;
}

export default function AuditLogCard({ entries }: { entries: AuditEntry[] }) {
  return (
    <Card title="Activity" className="animate-slide-up">
      {entries.length === 0 ? (
        <p className="text-sm text-muted">
          Nothing yet. Payments you send or that get blocked will show here.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {entries.map((e) => {
            const ok = e.status === "CONFIRMED";
            const policy = e.status === "POLICY";
            return (
              <li key={e.id} className="py-3.5 text-sm first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        policy
                          ? "bg-amber-100 text-amber-800"
                          : ok
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {policy ? "Policy" : ok ? "Sent" : "Blocked"}
                    </span>
                    <span className="font-medium text-ink">
                      {policy ? (
                        e.recipientLabel
                      ) : (
                        <>
                          {e.amountSol} SOL → <span title={e.recipientLabel}>{displayRecipient(e.recipientLabel)}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <span className="text-xs tabular-nums text-muted">{e.ts}</span>
                </div>
                <p className="mt-1.5 text-xs text-muted">{e.detail}</p>
                {e.sig && (
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <code className="truncate rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-slate-600" title={e.sig}>
                      {e.sig.slice(0, 8)}…{e.sig.slice(-8)}
                    </code>
                    {!e.sig.startsWith("KasaDemo") && (
                      <a href={explorerTx(e.sig)} target="_blank" rel="noreferrer" className="font-medium text-pink-600 underline underline-offset-4 hover:text-pink-700">
                        View on Explorer
                      </a>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
