"use client";
import Card from "./Card";
import { displayRecipient, explorerTx } from "@/client/config";

export interface AuditEntry {
  id: string;
  ts: string;
  status: "CONFIRMED" | "BLOCKED";
  recipientLabel: string;
  amountSol: number;
  detail: string;
  sig?: string;
}

export default function AuditLogCard({ entries }: { entries: AuditEntry[] }) {
  return (
    <Card title="Activity">
      {entries.length === 0 ? (
        <p className="text-sm text-muted">
          Nothing yet. Payments you send or that get blocked will show here.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((e) => {
            const ok = e.status === "CONFIRMED";
            return (
              <li key={e.id} className="py-3 text-sm first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${ok ? "text-emerald-400" : "text-red-400"}`}>{ok ? "Sent" : "Blocked"}</span>
                    <span className="font-medium text-ink">{e.amountSol} SOL → <span title={e.recipientLabel}>{displayRecipient(e.recipientLabel)}</span></span>
                  </div>
                  <span className="text-xs text-muted tabular-nums">{e.ts}</span>
                </div>
                <p className="mt-1.5 text-xs text-muted">{e.detail}</p>
                {e.sig && (
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <code className="truncate text-muted" title={e.sig}>{e.sig.slice(0, 8)}…{e.sig.slice(-8)}</code>
                    {!e.sig.startsWith("KasaDemo") && (
                      <a href={explorerTx(e.sig)} target="_blank" rel="noreferrer" className="text-accent underline">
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
