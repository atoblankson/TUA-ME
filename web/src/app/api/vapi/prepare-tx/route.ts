import { NextResponse } from "next/server";
import type { PrepareTxRequest, PrepareTxResponse } from "@/types/kasapay";

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<PrepareTxRequest>;
  if (!body.ownerPubkey || !body.recipientPubkey || typeof body.amountSol !== "number") {
    return NextResponse.json({ error: "ownerPubkey, recipientPubkey, and amountSol are required" }, { status: 400 });
  }

  // In full Devnet mode, this builds an unsigned Anchor execute_transfer tx.
  // For demo / mock mode, return a deterministic placeholder payload.
  const res: PrepareTxResponse = {
    serializedTx: Buffer.from(`kasapay:${body.ownerPubkey}:${body.recipientPubkey}:${body.amountSol}`).toString("base64"),
    blockhash: "DemoBlockhash1111111111111111111111111111111",
  };
  return NextResponse.json(res);
}
