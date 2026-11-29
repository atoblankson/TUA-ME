# KasaPay

KasaPay is a voice-first Solana wallet copilot that checks vault balances and
spending limits, screens links for scam risk, previews SOL transfers, and
enforces spending policies for funds deposited in an owner-controlled vault.

## Demo

![KasaPay in action: a laptop opening on the app, a voice payment, the phone cutaway and a blocked phishing payment](docs/demo/kasapay-demo.gif)

[![Watch the KasaPay demo](docs/demo/kasapay-demo.jpg)](docs/demo/kasapay-demo.mp4)

▶ **[Watch the demo video (2:24)](docs/demo/kasapay-demo.mp4)** · [play in a browser tab](https://github.com/atoblankson/TUA-ME/raw/main/docs/demo/kasapay-demo.mp4)

A voice payment within limits, an over-limit transfer blocked on-chain, a phishing site flagged before signing, and the Limits, Contacts and Activity screens, shown on laptop and phone.

## Anchor

Devnet Program ID: `HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj`.
[View the program on Solana Explorer](https://explorer.solana.com/address/HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj?cluster=devnet).

Run `anchor build` and `anchor test` from `anchor/` with Anchor 1.2.2 and
the Solana build toolchain. Run `cargo test --manifest-path anchor/Cargo.toml`
from the repo root for the Rust policy unit tests. Before deploying, sync the program ID to the
deployment keypair with `anchor keys sync`, rebuild, then use
`anchor deploy --provider.cluster devnet`. Set the resulting Devnet ID in
`NEXT_PUBLIC_PROGRAM_ID` and share the generated
`anchor/target/idl/kasapay_vault.json` with the frontend by replacing
`web/src/lib/anchor/kasapay_vault.json`. The checked-in IDL uses the Devnet
program address above.

The program allows one payment per vault in a transaction and tracks spending over
a 24-hour window. The owner can pause transfers or withdraw the treasury's
spendable balance through the emergency exit. The treasury rent reserve is
excluded from the spendable balance.

## Web API

From `web/`, copy `.env.example` to `.env.local`, run `npm install`, and
start `npm run dev`. Supply two team-approved Devnet addresses to seed
Kwame and Ama. The optional contact store uses `web/contacts.sql` and the
Supabase service role on the server. Contact writes require the admin token.
Use `web/vapi/tool.json` and `web/vapi/assistant.md` to configure Vapi.

- `GET /api/contacts` lists the shared demo contacts.
- `POST /api/vapi/simulate-and-check` checks a proposed transfer.
- `POST /api/vapi/prepare-tx` repeats preflight and returns an unsigned transaction.
- `POST /api/risk/check` searches Firecrawl for reported risk signals.

For a browser preflight, send
`{ "ownerPubkey": "<connected wallet>", "recipientInput": "Kwame", "amountSol": "0.1" }`.
After the user chooses to approve, send
`{ "ownerPubkey": "<connected wallet>", "recipientPubkey": "<resolvedRecipient>", "amountSol": "0.1" }`
to `prepare-tx`. Include the original `targetUrlOrToken` if the proposal
specified one. The wallet adapter can deserialize the returned base64 bytes
with `VersionedTransaction.deserialize`. The browser sends the signed
transaction and confirms using the returned blockhash and last valid block
height. Run `npm test` from `web/` for the backend tests.

See [the architecture](architecture.md) and [the roadmap](roadmap.md).
