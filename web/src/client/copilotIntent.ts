export type CopilotIntent =
  | { kind: "send"; amountSol: number; recipientInput: string; targetUrlOrToken?: string }
  | { kind: "balance" }
  | { kind: "limits" }
  | { kind: "risk_check"; target: string }
  | { kind: "pause_vault" }
  | { kind: "resume_vault" }
  | { kind: "contacts" }
  | { kind: "help" }
  | { kind: "unknown" };

const SEND_RE =
  /^(?:please\s+)?(?:send|pay|transfer)\s+([\d.]+)\s*sol\s+to\s+(.+?)(?:\s+(?:via|on|at)\s+(\S+?))?[.!?]*\s*$/i;

const RISK_URL_OR_PHRASE_RE =
  /^(?:is\s+(\S+)\s+(?:safe|legit|real|a\s+scam|phishing|trustworthy)|(?:check|scan|verify)\s+(?:site|link|url|domain|token)?\s*(\S+))[.!?]*\s*$/i;

export function parseCopilotIntent(raw: string): CopilotIntent {
  const text = raw.trim();
  if (!text) return { kind: "unknown" };

  const sendMatch = text.match(SEND_RE);
  if (sendMatch) {
    const amountSol = Number(sendMatch[1]);
    if (Number.isFinite(amountSol) && amountSol > 0) {
      return {
        kind: "send",
        amountSol,
        recipientInput: sendMatch[2].trim(),
        ...(sendMatch[3] ? { targetUrlOrToken: sendMatch[3] } : {}),
      };
    }
  }

  const lower = text.toLowerCase();

  if (/\b(pause|lock|freeze)\b.*\b(vault|payments|wallet|transfers)\b|\bstop\s+payments\b/i.test(lower)) {
    return { kind: "pause_vault" };
  }
  if (/\b(resume|unpause|unlock|unfreeze)\b.*\b(vault|payments|wallet|transfers)\b/i.test(lower)) {
    return { kind: "resume_vault" };
  }
  if (/\b(who\s+are\s+my\s+contacts|my\s+contacts|list\s+contacts|show\s+contacts|saved\s+contacts)\b/i.test(lower)) {
    return { kind: "contacts" };
  }
  if (
    /\b(limit|limits|allowance|daily\s+cap|per[- ]tx|how\s+much\s+can\s+i\s+spend|how\s+much\s+(?:is\s+)?left\s+today|remaining\s+(?:daily|limit|today))\b/i.test(
      lower,
    )
  ) {
    return { kind: "limits" };
  }
  if (/\b(balance|how\s+much\s+(?:sol|money|funds)\s+(?:do\s+i\s+have|is\s+in)|what'?s\s+in\s+my\s+(?:vault|wallet))\b/i.test(lower)) {
    return { kind: "balance" };
  }

  if (/\b(what\s+can\s+(?:you|it)\s+do|what\s+do\s+you\s+do|how\s+can\s+you\s+help|who\s+are\s+you|what\s+are\s+your\s+(?:features|commands)|help)\b/i.test(lower)) {
    return { kind: "help" };
  }

  const riskMatch = text.match(RISK_URL_OR_PHRASE_RE);
  const target = (riskMatch?.[1] ?? riskMatch?.[2] ?? "").replace(/[?!.,]+$/, "");
  if (target) {
    return { kind: "risk_check", target };
  }

  return { kind: "unknown" };
}
