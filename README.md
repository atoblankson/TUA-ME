# KasaPay

KasaPay is a voice-first Solana wallet copilot that checks vault balances and
spending limits, screens links for scam risk, previews SOL transfers, and
enforces spending policies for funds deposited in an owner-controlled vault.

## Demo

### Quick look

A 16-second loop of KasaPay in action. It plays automatically.

<p align="center">
  <img src="docs/demo/kasapay-demo.gif" width="100%" alt="KasaPay in action: a laptop opening on the app, a voice payment being sent, the phone opening into its security layers, and a phishing payment being blocked" />
</p>

<p align="center"><sub>The laptop opens on KasaPay · a voice payment to Kwame goes through · the phone opens to show the layers that check every payment · a payment to a phishing site is blocked.</sub></p>

### Full walkthrough (2:24)

Every feature, narrated, on laptop and phone. Press play, then unmute (GitHub starts videos muted) to hear the narration and voice commands.

<p align="center">
  <video src="https://github.com/user-attachments/assets/51108e37-897d-4352-b019-ad20adba49f8" width="100%" controls></video>
</p>

<p align="center"><sub>
0:00 Why wallets need guardrails · 0:10 Meet KasaPay · 0:23 Laptop and phone · 0:31 Creating the Policy Vault ·
0:51 Asking for your balance · 1:04 Paying Kwame by voice · 1:29 Over the limit, blocked on-chain ·
1:41 A phishing site, blocked · 1:53 Limits · 2:05 Contacts and Activity
</sub></p>

## Try it yourself

1. Open **[kasapay-eight.vercel.app](https://kasapay-eight.vercel.app)** in Chrome on a laptop or phone.
2. Click **Try the demo wallet** (no wallet needed), or **Connect Wallet** to use your own Devnet wallet.
3. Set your spending limits and click **Create vault and deposit**.
4. Tap the orb and say a command, or type it in the box below the orb.

Commands to try:

| Say or type | What happens |
|---|---|
| `What's my balance?` | KasaPay reads back your vault and wallet balances |
| `Send 0.1 SOL to Kwame` | Within your limits: review the card, then **Approve and send** |
| `Send 5 SOL to <any address>` | Blocked: over your per-transaction and daily limits |
| `Send 0.2 SOL to Kwame via defex.cc` | Blocked: the site is flagged as a scam |
| `Pause my vault` | Stops all payments until you unpause it |

Tips:

- **Allow the microphone** when your browser asks. Chrome works best for voice.
- **No mic, or somewhere noisy?** Type your command instead, or tap one of the example chips under the orb.
- **Interrupt any time:** tap the orb while KasaPay is talking. Use the speaker button to mute spoken replies.
- **Nothing is sent without you:** every payment shows a card first, and only goes through after you tap **Approve and send**.
- **Start over:** **Reset** in the top bar clears the demo vault. **Replay walkthrough** in the sidebar shows the tour again.
- **Everything is on Devnet,** so no real money moves. The **Activity** tab lists every payment and every blocked attempt.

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
