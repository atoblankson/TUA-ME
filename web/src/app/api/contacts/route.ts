import { NextRequest, NextResponse } from "next/server";
import {
  addContact,
  getContacts,
  isValidSolanaAddress,
} from "@/lib/contacts";

export async function GET() {
  return NextResponse.json({ contacts: getContacts() });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      pubkey?: unknown;
    };

    if (typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "Contact name is required." },
        { status: 400 }
      );
    }

    if (
      typeof body.pubkey !== "string" ||
      !isValidSolanaAddress(body.pubkey)
    ) {
      return NextResponse.json(
        { error: "A valid Solana Devnet public key is required." },
        { status: 400 }
      );
    }

    const contact = addContact(body.name, body.pubkey);
    return NextResponse.json(
      { contact, contacts: getContacts() },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save contact.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
