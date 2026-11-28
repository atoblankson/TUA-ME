export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC ?? "https://api.devnet.solana.com";
export const PROGRAM_ID = process.env.NEXT_PUBLIC_PROGRAM_ID ?? "";
export const VAPI_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY ?? "";
export const VAPI_ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ?? "";
// Mocks stay on until the program is deployed (Handoff 1), or force with NEXT_PUBLIC_USE_MOCKS=true/false.
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS
  ? process.env.NEXT_PUBLIC_USE_MOCKS === "true"
  : !PROGRAM_ID;

export const LAMPORTS_PER_SOL = 1_000_000_000;
export const toSol = (lamports: number) => lamports / LAMPORTS_PER_SOL;
export const toLamports = (sol: number) => Math.round(sol * LAMPORTS_PER_SOL);
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
