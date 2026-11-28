// Shared contract with Stephen's API routes (architecture.md §4). Keep in sync.

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface SimulateRequest {
  ownerPubkey: string;
  recipientInput: string;
  amountSol: number;
  targetUrlOrToken?: string;
}

export interface SimulateResult {
  allowed: boolean;
  riskLevel: RiskLevel;
  resolvedRecipient: string | null;
  recipientLabel: string;
  amountSol: number;
  remainingDailySol: number;
  simulationSuccess: boolean;
  firecrawlNotes: string;
  voiceSummary: string;
  /** Human-readable reasons when allowed === false. Optional extension; UI falls back to voiceSummary. */
  blockReasons?: string[];
  /** Echoed from the request so prepare-tx gets the same reputation target. */
  targetUrlOrToken?: string;
}

export interface PrepareTxRequest {
  ownerPubkey: string;
  recipientPubkey: string;
  amountSol: number;
  targetUrlOrToken?: string;
}

export interface PrepareTxResponse {
  serializedTx: string; // base64
  blockhash: string;
  lastValidBlockHeight: number;
}

export interface Contact {
  name: string;
  pubkey: string;
}

/** VaultState as the UI sees it; amounts in lamports. */
export interface VaultView {
  owner: string;
  dailyLimit: number;
  perTxLimit: number;
  spentToday: number;
  lastResetTs: number; // unix seconds
  isPaused: boolean;
  treasuryLamports: number;
}
