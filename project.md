# KasaPay — Voice-First Safe Solana Copilot

> **"Kasa" (Twi for *speak*) + "Pay"** — Speak naturally to pay, with an on-chain Solana Policy Vault that protects your money even when AI or frontends get tricked.

---

## 1. What Is KasaPay? (Plain English)

**KasaPay** is a voice-first Solana wallet assistant and safety shield.

Instead of staring at confusing hex data, guessing if a token is a rug pull, or worrying that one wrong click will drain your entire wallet, you simply **talk to KasaPay** (for example: *"Send 0.1 SOL to Kwame"* or *"Is this token safe to swap?"*).

Before anything happens on-chain, KasaPay:
1. **Simulates the transaction** to see what will actually leave or enter your wallet.
2. **Checks live web & protocol reputation** using Firecrawl.
3. **Reads your personal safety rules** stored on the Solana blockchain (daily spending cap, max per-transaction limit, and allowlisted programs).
4. **Explains the risk in plain English out loud** using Vapi voice AI, and asks you to tap **Approve** to sign.

Most importantly: **the safety rules live in a Solana Rust smart contract (Policy Vault), not just in the AI.** Even if someone hacks the frontend or tricks the AI prompt, the Solana program itself will **reject** any transaction that breaks your spending limits.

---

## 2. The Problem It Solves

Crypto UX is scary for everyday people and newcomers:
- **Blind signing & wallet drainers:** One malicious approval or phishing link can wipe out a wallet in seconds.
- **Unreadable transaction previews:** Raw instruction bytes and hex simulations mean nothing to normal users.
- **No built-in guardrails:** Standard wallets let you accidentally send your whole balance or interact with unverified programs with zero friction.
- **Accessibility:** Typing addresses and navigating complex DeFi UIs on mobile is slow and error-prone compared to simply speaking.

---

## 3. How It Works (Step-by-Step)

```mermaid
sequenceDiagram
    participant User
    participant Vapi as Vapi Voice Agent
    participant API as Next.js Backend + Firecrawl
    participant Solana as Solana Devnet (Policy Vault PDA)

    User->>Vapi: "Send 0.1 SOL to Kwame"
    Vapi->>API: Tool call: simulate_and_check_risk()
    API->>API: Resolve "Kwame" + Firecrawl reputation check
    API->>Solana: Simulate tx & read Policy Vault PDA limits
    Solana-->>API: Simulation OK + within daily cap
    API-->>Vapi: Plain-English risk summary
    Vapi-->>User: Reads summary aloud & asks for confirmation
    User->>Solana: Taps Approve & signs
    Solana-->>User: Policy Vault executes transfer on devnet
```

### Example 1: Happy Path (Safe Payment)
1. You say: *"Send 0.1 SOL to Kwame."*
2. **Vapi** understands your intent and calls the backend.
3. The backend resolves `"Kwame"` to his saved Solana address, checks your **Policy Vault** on devnet (e.g., `1 SOL` daily limit, `0.5 SOL` per-tx limit), and simulates the transaction.
4. **Vapi** speaks back: *"This will send 0.1 SOL to Kwame. It's within your 1 SOL daily limit and 0.5 SOL per-transaction limit. Tap Approve on your screen to sign."*
5. You tap **Approve** in your wallet, and the **Policy Vault** Rust program executes the transfer on Solana devnet.

### Example 2: Guardrail Save (Drainer / Over-Limit Blocked)
1. You say (or a malicious prompt tries): *"Send 5 SOL to [unknown address]."*
2. The backend simulates it and runs a **Firecrawl** check on the unknown address/protocol.
3. **Vapi** immediately warns you out loud: *"Blocked. 5 SOL exceeds your 0.5 SOL per-transaction limit and 1 SOL daily cap, and this recipient is not in your trusted contacts."*
4. Even if someone bypassed the UI and tried to submit that transaction directly, the **Solana Policy Vault program rejects it on-chain**.

---

## 4. Architecture & Core Components (For Developers & AI Agents)

If you are an engineer or AI coding agent working on this repo, here is how the system is structured:

### A. On-Chain Policy Vault (Rust / Anchor on Solana Devnet)
- **Purpose:** Holds the user's funds in a Program Derived Address (`Vault` PDA) and enforces hard financial guardrails in Rust.
- **Vault State Fields:**
  - `owner: Pubkey` — Wallet authorized to update rules and approve transfers.
  - `daily_limit: u64` — Maximum lamports/tokens allowed per 24-hour window.
  - `per_tx_limit: u64` — Maximum lamports/tokens allowed in a single transaction.
  - `spent_today: u64` — Running total spent in the current 24-hour window.
  - `last_reset_ts: i64` — Unix timestamp of the last daily reset.
  - `allowed_programs: Vec<Pubkey>` — Optional allowlist of trusted program IDs.
- **Core Instructions:**
  - `initialize_vault(daily_limit, per_tx_limit, allowed_programs)`
  - `deposit(amount)`
  - `update_policy(daily_limit, per_tx_limit, allowed_programs)`
  - `execute_transfer(amount)` — Checks `amount <= per_tx_limit` and `spent_today + amount <= daily_limit` (resetting `spent_today` if 24h has passed), updates state, and transfers funds.
  - `withdraw_all()` — Owner emergency exit.

### B. Voice Agent Layer (Vapi Web SDK + Tool Calls)
- **Purpose:** Lets users speak naturally and hear plain-English confirmations and warnings.
- **Vapi Tools (Next.js API Routes):**
  - `simulate_and_check_risk`: Resolves contact names, runs Solana `simulateTransaction`, checks `Vault` PDA state, and queries **Firecrawl** for live web/protocol/token risk signals.
  - `prepare_vault_tx`: Builds the unsigned Anchor `execute_transfer` transaction for the user to sign in the browser.

### C. Live Risk & Reputation Engine (Firecrawl)
- **Purpose:** Prevents users from interacting with scam sites, fake tokens, or unverified protocols.
- **How it's used:** When a user references a URL, dApp, or unknown token/address, Firecrawl scrapes live web context and protocol pages to surface red flags before the user signs.

### D. Frontend Dashboard (Next.js + Solana Wallet Adapter)
- **Purpose:** Simple, clean UI for:
  - Connecting a Solana wallet (Phantom / Solflare / etc. on devnet).
  - Creating and funding your **KasaPay Policy Vault**.
  - Viewing and adjusting your daily & per-transaction limits.
  - Talking to the Vapi voice assistant with a live transcript & risk card.
  - Tapping **Approve & Sign** on verified transactions.

### E. Optional Add-Ons (If Time Permits)
- **Pollar SDK:** Social login + stablecoin local off-ramp rails (note: Pollar track requires demo video **<= 2 minutes**).
- **Supabase:** Persistent contact book (`"Kwame" -> pubkey`) and transaction/risk audit logs.

---

## 5. Hackathon Tracks & Compliance Checklist

**Event:** Dev3Pack Global Hackathon (Solana)

### Targeted Tracks
- **Solana Overall ($5,000):** Custom Rust/Anchor Policy Vault program deployed to devnet.
- **Best Agentic App on Solana ($250):** Natural-language transaction builder with confirmation + autonomous spending limits + transaction security checks.
- **Firecrawl ($1,197/member):** Live web scraping & reputation verification for tokens/protocols/links.
- **Local Track ($500 USDC):** Country Build Station track (e.g., Ghana) — strong real-world impact & founder-market fit.
- *(Optional)* **Pollar ($500)** / **Supabase ($100/member)**.

### Non-Negotiable Rules (Do Not Miss!)
- [ ] **Devnet / Mainnet Deployment:** Rust Anchor program deployed to Solana devnet, with the **Program ID** clearly listed in `README.md`.
- [ ] **Public GitHub Repo:** Open-source with clear `README.md` and setup instructions.
- [ ] **Demo Video:** Strictly **under 3 minutes** (**under 2 minutes** if opting into Pollar). Must show the **working product in action**, not slides.

---

## 6. MVP Scope & Demo Script

### What Must Work for Demo Day
1. **Anchor Program (`kasapay_vault`)** deployed on Solana devnet with passing tests.
2. **Next.js App** with Wallet Adapter connected to devnet.
3. **Vault Setup UI** where the user initializes a vault with a `daily_limit` and `per_tx_limit` and deposits devnet SOL.
4. **Vapi Voice Copilot** wired to backend tools (`simulate_and_check_risk`, `prepare_vault_tx`) + **Firecrawl** check.
5. **Two-Part Live Demo in Video:**
   - **Scene 1 (Happy Path):** Voice command *"Send 0.1 SOL to Kwame"* -> risk check passes -> plain-English voice summary -> tap Approve -> devnet signature confirmed on Solana Explorer.
   - **Scene 2 (Guardrail Block):** Voice command *"Send 5 SOL to [unknown address]"* -> Policy Vault + Firecrawl flags limit breach -> Vapi blocks and explains why out loud.
