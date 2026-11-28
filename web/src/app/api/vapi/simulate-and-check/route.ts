import { NextResponse } from "next/server";
import type { SimulateRequest, SimulateResult } from "@/types/kasapay";

const KNOWN_CONTACTS: Record<string, string> = {
  kwame: "9aBqX3yR7tW2mN5kP8vL4cJ6hF1dS0gE3xQzUoYiTnM",
  ama: "4hTnR8wQ2eY6uI9oP3aS5dF7gH1jK0lZxCvBnMqWeRt",
};

async function checkFirecrawlRisk(target: string): Promise<{ flagged: boolean; notes: string }> {
  const lower = target.toLowerCase();
  if (lower.includes("fake") || lower.includes("airdrop") || lower.includes("drain") || lower.includes("claim")) {
    return {
      flagged: true,
      notes: "Firecrawl alert: Phishing / unverified airdrop pattern detected.",
    };
  }

  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (apiKey && (lower.startsWith("http") || lower.includes("."))) {
    try {
      const url = lower.startsWith("http") ? target : `https://${target}`;
      const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ url, formats: ["markdown"] }),
      });
      if (res.ok) {
        const data = (await res.json()) as { data?: { markdown?: string } };
        const md = (data.data?.markdown ?? "").toLowerCase();
        const suspicious = md.includes("claim now") || md.includes("connect wallet to receive") || md.includes("seed phrase");
        return suspicious
          ? { flagged: true, notes: "Firecrawl live scan: Suspicious wallet-drainer language found." }
          : { flagged: false, notes: "Firecrawl live scan: No scam indicators found." };
      }
    } catch {
      // Fall through to deterministic check if network/API fails during demo
    }
  }

  return { flagged: false, notes: "Unknown recipient — no verified reputation data." };
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<SimulateRequest>;
  const recipientInput = (body.recipientInput ?? "").trim();
  const amountSol = Number(body.amountSol ?? 0);
  const contactKey = recipientInput.toLowerCase();
  const resolved = KNOWN_CONTACTS[contactKey] ?? null;

  const reasons: string[] = [];
  if (!(amountSol > 0)) reasons.push("Amount must be greater than 0");
  if (amountSol > 0.5) reasons.push("Exceeds 0.5 SOL per-transaction limit");
  if (amountSol > 1.0) reasons.push("Exceeds 1.0 SOL daily limit");

  let firecrawlNotes = "No scam indicators found.";
  if (!resolved) {
    const fc = await checkFirecrawlRisk(body.targetUrlOrToken ?? recipientInput);
    firecrawlNotes = fc.notes;
    reasons.push(fc.flagged ? "Flagged by Firecrawl risk engine" : "Recipient is not in your trusted contacts");
  }

  const allowed = reasons.length === 0;
  const result: SimulateResult = {
    allowed,
    riskLevel: allowed ? "LOW" : "HIGH",
    resolvedRecipient: resolved,
    recipientLabel: resolved ? `${recipientInput} (Saved Contact)` : recipientInput,
    amountSol,
    remainingDailySol: allowed ? Math.max(0, 1.0 - amountSol) : 1.0,
    simulationSuccess: allowed,
    firecrawlNotes,
    blockReasons: reasons,
    voiceSummary: allowed
      ? `This will send ${amountSol} SOL to ${recipientInput}. It is within your 1 SOL daily limit. Tap Approve on your screen to sign.`
      : `Blocked. ${reasons.join(". ")}.`,
  };

  return NextResponse.json(result);
}
