# KasaPay — System Architecture (`architecture.md`)

This document defines the technical architecture for **KasaPay**, a voice-first safe Solana copilot backed by an on-chain **Policy Vault** (Anchor/Rust on Solana Devnet), **Vapi** voice AI, **Firecrawl** live risk intelligence, and a **Next.js** frontend.

---

## 1. High-Level System Overview

```mermaid
flowchart TB
    subgraph Client["Frontend (Next.js + Solana Wallet Adapter) — Theophilus"]
        UI["Vault Dashboard & Risk Cards"]
        Wallet["Wallet Adapter (Phantom / Solflare)"]
        VapiSDK["Vapi Web SDK (Mic + Audio Stream)"]
    end

    subgraph Voice["Voice & AI Orchestration"]
        VapiCloud["Vapi Voice AI"]
    end

    subgraph Backend["Next.js API Routes (Backend) — Stephen"]
        SimAPI["POST /api/vapi/simulate-and-check"]
        PrepAPI["POST /api/vapi/prepare-tx"]
        ContactsAPI["GET/POST /api/contacts"]
        RiskEngine["Firecrawl Risk & Reputation Engine"]
        SolanaRPC["Solana Web3 / Anchor Client (Devnet)"]
    end

    subgraph OnChain["Solana Devnet — Stephen"]
        Program["kasapay_vault (Anchor Rust Program)"]
        VaultPDA["Vault PDA (SOL + Policy State)"]
    end

    subgraph External["External Services"]
        Firecrawl["Firecrawl API / Alexandria"]
    end

    UI <--> Wallet
    UI <--> VapiSDK
    VapiSDK <--> VapiCloud
    VapiCloud -->|Tool Call 1| SimAPI
    VapiCloud -->|Tool Call 2| PrepAPI
    SimAPI --> RiskEngine
    RiskEngine --> Firecrawl
    SimAPI --> SolanaRPC
    PrepAPI --> SolanaRPC
    SolanaRPC <--> Program
    Program <--> VaultPDA
    Wallet -->|User Signs & Sends Tx| Program
```

### Core Design Principle: Defense in Depth
1. **AI & Backend Layer (Pre-Flight Protection):** Vapi + Firecrawl + `simulateTransaction` catch scams, unknown recipients, and limit breaches *before* the user ever sees a wallet popup, explaining everything in plain English.
2. **On-Chain Layer (Hard Enforcement):** Even if the frontend or AI is bypassed or prompt-injected, the **Anchor Rust program (`kasapay_vault`)** enforces `per_tx_limit`, `daily_limit`, `spent_today`, and `allowed_programs` directly on Solana Devnet.

---

## 2. Repository Structure (Monorepo)

```text
PROJECTPAYLINK/
├── project.md                  # Plain-English project brief
├── architecture.md             # This file
├── roadmap.md                  # PRD, milestones, and team task split
├── README.md                   # Public hackathon README + Devnet Program ID
├── anchor/                     # Solana Rust / Anchor workspace (Stephen)
│   ├── Anchor.toml
│   ├── programs/
│   │   └── kasapay_vault/
│   │       └── src/
│   │           ├── lib.rs      # Program entrypoint & instructions
│   │           ├── state.rs    # Vault PDA account struct
│   │           ├── errors.rs   # Custom policy error codes
│   │           └── events.rs   # On-chain audit events
│   └── tests/
│       └── kasapay_vault.ts    # Anchor TypeScript integration tests
└── web/                        # Next.js App Router (Theophilus + Stephen)
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx                    # Main KasaPay Dashboard
    │   │   ├── layout.tsx                  # WalletProvider + Theme
    │   │   └── api/
    │   │       ├── vapi/
    │   │       │   ├── simulate-and-check/route.ts
    │   │       │   └── prepare-tx/route.ts
    │   │       ├── risk/check/route.ts
    │   │       └── contacts/route.ts
    │   ├── components/                     # Frontend UI (Theophilus)
    │   │   ├── WalletConnectButton.tsx
    │   │   ├── VaultSetupCard.tsx
    │   │   ├── PolicyLimitsForm.tsx
    │   │   ├── VoiceCopilotPanel.tsx
    │   │   ├── RiskReportCard.tsx
    │   │   └── TransactionApproveModal.tsx
    │   └── lib/
    │       ├── anchor/                     # IDL + PDA helpers (Stephen)
    │       ├── firecrawl.ts                # Firecrawl client (Stephen)
    │       └── contacts.ts                 # Contact resolver (Stephen)
    └── package.json
```

---

## 3. On-Chain Architecture (`kasapay_vault` Anchor Program)

### 3.1 PDA Design
- **Vault PDA Seeds:** `["vault", owner.key().as_ref()]`
  - Holds both the policy configuration and the user's deposited SOL (or a companion `vault_authority` / `vault_sol` PDA if separating data from lamports for rent-exempt clarity—recommended: store policy in `VaultState` PDA `["vault_state", owner]` and hold SOL in `VaultTreasury` PDA `["vault_treasury", owner]` so `SystemProgram::transfer` from the treasury PDA is clean and never risks draining account rent).

### 3.2 `VaultState` Account Layout
| Field | Type | Size | Description |
|---|---|---|---|
| `owner` | `Pubkey` | 32 | Wallet that owns the vault & signs transfers/policy updates |
| `daily_limit` | `u64` | 8 | Max lamports allowed in a 24h (`86_400s`) window |
| `per_tx_limit` | `u64` | 8 | Max lamports allowed in a single transaction |
| `spent_today` | `u64` | 8 | Lamports spent since `last_reset_ts` |
| `last_reset_ts` | `i64` | 8 | Unix timestamp of last 24h window reset |
| `is_paused` | `bool` | 1 | Emergency kill-switch to freeze all outgoing transfers |
| `bump` | `u8` | 1 | PDA bump seed |

### 3.3 Program Instructions
1. **`initialize_vault(daily_limit: u64, per_tx_limit: u64)`**
   - Creates `VaultState` PDA for `owner`.
   - Validates `per_tx_limit > 0` and `per_tx_limit <= daily_limit`.
   - Sets `last_reset_ts = Clock::get()?.unix_timestamp`.
2. **`deposit(amount: u64)`**
   - Transfers `amount` lamports from `owner` to `VaultTreasury` PDA via `system_program::transfer`.
3. **`update_policy(daily_limit: u64, per_tx_limit: u64, is_paused: bool)`**
   - Signer must be `owner`.
   - Updates limits and pause state.
4. **`execute_transfer(amount: u64)`** *(Accounts: `owner` [signer], `vault_state`, `vault_treasury`, `recipient`, `system_program`)*
   - Rejects if `vault_state.is_paused == true` (`ErrorCode::VaultPaused`).
   - Rejects if `amount > vault_state.per_tx_limit` (`ErrorCode::ExceedsPerTxLimit`).
   - Checks `Clock::get()?.unix_timestamp`: if `now - last_reset_ts >= 86_400`, resets `spent_today = 0` and `last_reset_ts = now`.
   - Rejects if `spent_today + amount > vault_state.daily_limit` (`ErrorCode::ExceedsDailyLimit`).
   - Increments `spent_today += amount` and transfers `amount` lamports from `VaultTreasury` PDA to `recipient` using PDA signer seeds.
   - Emits `TransferExecuted { owner, recipient, amount, remaining_daily }`.
5. **`withdraw_all()`**
   - Emergency exit for `owner` to reclaim all funds above rent-exempt minimum from `VaultTreasury`.

---

## 4. Backend & Voice Tool API Contracts (`Next.js API Routes`)

### 4.1 `POST /api/vapi/simulate-and-check`
Called by **Vapi** when the user speaks a payment or check command.
- **Request Body:**
  ```json
  {
    "ownerPubkey": "7xK...9mP",
    "recipientInput": "Kwame",
    "amountSol": 0.1,
    "targetUrlOrToken": "optional-url-or-mint"
  }
  ```
- **Backend Steps:**
  1. Resolve `recipientInput` via contact book (e.g., `"Kwame"` -> pubkey) or validate as base58 Solana address.
  2. Fetch `VaultState` & `VaultTreasury` balance from Solana Devnet.
  3. Check policy math (`amount <= per_tx_limit`, `spent_today + amount <= daily_limit`, `!is_paused`, sufficient treasury balance).
  4. Build an unsigned `execute_transfer` transaction and run `connection.simulateTransaction(tx)`.
  5. If `targetUrlOrToken` is provided (or unknown recipient), call **Firecrawl** to check web/protocol reputation and surface risk flags.
- **Response Body:**
  ```json
  {
    "allowed": true,
    "riskLevel": "LOW",
    "resolvedRecipient": "9aB...3xQ",
    "recipientLabel": "Kwame (Saved Contact)",
    "amountSol": 0.1,
    "remainingDailySol": 0.9,
    "simulationSuccess": true,
    "firecrawlNotes": "No scam indicators found.",
    "voiceSummary": "This will send 0.1 SOL to Kwame. It is within your 1 SOL daily limit. Tap Approve on your screen to sign."
  }
  ```

### 4.2 `POST /api/vapi/prepare-tx`
Called when the user confirms or the UI requests the signable transaction.
- **Request Body:** `{ "ownerPubkey": "...", "recipientPubkey": "...", "amountSol": 0.1 }`
- **Response Body:** `{ "serializedTx": "<base64-versioned-or-legacy-tx>", "blockhash": "..." }`
- **Frontend Action:** Deserializes `serializedTx`, passes to `wallet.sendTransaction(tx, connection)`, and displays the Solana Explorer devnet link.

### 4.3 `GET/POST /api/contacts`
- Simple JSON/local or Supabase-backed contact book mapping human names (`"Kwame"`, `"Ama"`) to devnet public keys so voice commands work naturally.

---

## 5. Frontend Architecture (`Next.js + Solana Wallet Adapter`)

- **State Flow:**
  1. **Wallet Connected:** Fetches `VaultState` + `VaultTreasury` balance on devnet. If no vault exists, prompts **Vault Setup Card** (`initialize_vault` + initial `deposit`).
  2. **Voice Copilot Panel:** Embeds Vapi Web SDK (`@vapi-ai/web`). Displays live transcript, speaking/listening state, and pushes tool-call results into the UI state.
  3. **Risk & Confirmation Card:** Whenever `simulate-and-check` returns, renders a visual breakdown:
     - **Green Card (`allowed: true`):** Shows recipient, amount, remaining daily limit, Firecrawl status, and an **Approve & Sign** button.
     - **Red Blocked Card (`allowed: false`):** Shows exact guardrail breached (e.g., `Exceeds 0.5 SOL per-tx limit`), disables signing, and logs the blocked attempt.

---

## 6. Security & Hackathon Verification Guarantees
- **No Private Keys on Server:** The backend only builds *unsigned* transactions and runs simulations. Only the user's browser wallet (`owner`) can sign `execute_transfer`.
- **On-Chain Truth:** Even if an attacker calls `POST /api/vapi/prepare-tx` directly with `amountSol: 100`, the Anchor program on devnet rejects the transaction with `ErrorCode::ExceedsPerTxLimit` or `ErrorCode::ExceedsDailyLimit`.
