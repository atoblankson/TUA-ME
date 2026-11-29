export const DEFAULT_DEVNET_PROGRAM_ID = "HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj";
export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
export const PROGRAM_ID = process.env.NEXT_PUBLIC_PROGRAM_ID || DEFAULT_DEVNET_PROGRAM_ID;
export const VAPI_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY ?? "";
export const VAPI_ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ?? "";
// Mocks only turn on when NEXT_PUBLIC_USE_MOCKS=true (or for the explicit Demo Wallet).
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

export const LAMPORTS_PER_SOL = 1_000_000_000;
export const toSol = (lamports: number) => lamports / LAMPORTS_PER_SOL;
export const toLamports = (sol: number) => Math.round(sol * LAMPORTS_PER_SOL);
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

const BASE58_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const shortAddr = (a: string) => (BASE58_ADDR.test(a) ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
export const isSavedLabel = (label: string) => label.endsWith(" (Saved Contact)");
/** "Kwame (Saved Contact)" → "Kwame"; raw addresses → "6Fu1…hZ5". */
export const displayRecipient = (label: string) => shortAddr(label.replace(/ \(Saved Contact\)$/, ""));
