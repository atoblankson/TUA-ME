import { NextResponse } from "next/server";
import type { Contact } from "@/types/kasapay";

const CONTACTS: Contact[] = [
  { name: "Kwame", pubkey: "9aBqX3yR7tW2mN5kP8vL4cJ6hF1dS0gE3xQzUoYiTnM" },
  { name: "Ama", pubkey: "4hTnR8wQ2eY6uI9oP3aS5dF7gH1jK0lZxCvBnMqWeRt" },
];

export async function GET() {
  return NextResponse.json(CONTACTS);
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<Contact>;
  if (!body.name?.trim() || !body.pubkey?.trim()) {
    return NextResponse.json({ error: "name and pubkey are required" }, { status: 400 });
  }
  const contact: Contact = { name: body.name.trim(), pubkey: body.pubkey.trim() };
  if (!CONTACTS.some((c) => c.name.toLowerCase() === contact.name.toLowerCase())) {
    CONTACTS.push(contact);
  }
  return NextResponse.json(contact, { status: 201 });
}
