"use client";
import Card from "./Card";
import { explorerTx } from "@/client/config";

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
    <Card title="Security & Transaction Audit Log">
      {entries.length === 0 ? (
        <p className="text-sm text-zinc-500">
          No activity yet. Run a voice command to see pre-flight checks, blocks, and on-chain executions.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {entries.map((e) => {
            const ok = e.status === "CONFIRMED";
            return (
              <li key={e.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ok ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
                      {ok ? "✓ CONFIRMED" : "✕ BLOCKED"}
                    </span>
                    <span className="font-medium text-zinc-100">{e.amountSol} SOL → {e.recipientLabel}</span>
                  </div>
                  <span className="text-xs text-zinc-500 tabular-nums">{e.ts}</span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">{e.detail}</p>
                {e.sig && (
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <code className="text-zinc-500">sig: {e.sig}</code>
                    {!e.sig.startsWith("KasaDemo") && (
                      <a href={explorerTx(e.sig)} target="_blank" rel="noreferrer" className="text-violet-400 underline">
                        Explorer ↗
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
