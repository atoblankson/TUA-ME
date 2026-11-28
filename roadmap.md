# KasaPay — MVP PRD & Hackathon Roadmap (`roadmap.md`)

**Project:** KasaPay (*Kasa* = speak in Twi + *Pay*)  
**Hackathon:** Dev3Pack Global Hackathon (Nov 27–29, 2026)  
**Team Roles:**
- **Nana:** Frontend Lead (Next.js UI, Solana Wallet Adapter, Vapi Web SDK integration, Demo Recording)
- **Stephen:** Backend & Blockchain Lead (Anchor Rust `kasapay_vault` Program, Devnet Deployment, Next.js API Routes, Firecrawl Risk Engine)
- **Theophilus:** Voice AI Agent Support (assisting Stephen with Vapi voice AI agent & backend integration)

---

## 1. Mini PRD (Product Requirements Document)

### 1.1 Target User & Core Value
Everyday Solana users and newcomers who want to send funds or interact with protocols using **natural voice commands** without risking wallet drainers, blind-signing mistakes, or accidental overspending.

### 1.2 Functional Requirements (MVP)
| ID | Requirement | Acceptance Criteria | Owner |
|---|---|---|---|
| **FR-1** | **Wallet Connection** | User can connect Phantom/Solflare on Solana Devnet and see their SOL balance. | Nana |
| **FR-2** | **Policy Vault Setup** | User can initialize an on-chain `Vault` PDA with a `daily_limit` and `per_tx_limit`, and deposit devnet SOL into it. | Stephen (Program) + Nana (UI) |
| **FR-3** | **Policy Management** | User can view `spent_today`, remaining daily allowance, and update limits or pause the vault. | Stephen + Nana |
| **FR-4** | **Voice Command Input** | User can click "Talk to KasaPay", speak *"Send 0.1 SOL to Kwame"*, and see live speech transcript. | Nana |
| **FR-5** | **Simulation & Firecrawl Check** | Backend resolves contact name, checks `VaultState` limits, runs `simulateTransaction`, and queries Firecrawl for risk signals. | Stephen (+ Theophilus) |
| **FR-6** | **Plain-English Voice Summary** | Vapi reads the risk & policy result out loud and triggers a visual **Risk Report Card** in the UI. | Nana + Stephen |
| **FR-7** | **Approve & Execute (Happy Path)** | User clicks **Approve & Sign**, wallet signs `execute_transfer`, and UI shows confirmed Devnet Explorer link. | Nana |
| **FR-8** | **Guardrail Block (Safety Path)** | Over-limit or paused transfer is flagged by Vapi + blocked on-chain by Anchor (`ExceedsPerTxLimit` / `ExceedsDailyLimit`). | Stephen + Nana |

### 1.3 Non-Negotiable Hackathon Requirements
- **Solana Rust Program:** Deployed to **Devnet**, Program ID documented in `README.md`.
- **Public GitHub Repo:** Clean `README.md`, `project.md`, `architecture.md`, and local setup instructions.
- **Demo Video:** Strictly **under 3 minutes** (show working product, no slide deck).

---

## 2. MVP Milestones & Timeline (Nov 28 – Nov 29, 2026)

### Milestone 1: Foundation & Contracts (Hours 1–4)
**Goal:** Anchor program compiles, passes tests, and deploys to Solana Devnet; Next.js app boots with Wallet Adapter.
- **Stephen (Backend / On-Chain):**
  - [ ] Scaffold Anchor project (`anchor init kasapay_vault`) inside `anchor/`.
  - [ ] Implement `VaultState` & `VaultTreasury` PDAs in `state.rs` and `lib.rs` (`initialize_vault`, `deposit`, `update_policy`, `execute_transfer`, `withdraw_all`).
  - [ ] Write Anchor tests covering: happy-path transfer, `ExceedsPerTxLimit`, `ExceedsDailyLimit`, and 24h reset logic.
  - [ ] Deploy to **Solana Devnet** and export IDL + Program ID to `web/src/lib/anchor/`.
- **Nana (Frontend):**
  - [ ] Scaffold Next.js App Router + Tailwind CSS inside `web/`.
  - [ ] Configure `@solana/wallet-adapter-react` (Devnet) + `WalletConnectButton`.
  - [ ] Build core layout: Header (wallet + network badge), Left column (Vault & Policy panel), Right column (Voice Copilot & Risk Card).

> **Handoff 1:** Stephen shares the Devnet `PROGRAM_ID` and `kasapay_vault.json` IDL with Nana.

---

### Milestone 2: Core Backend APIs & Vault UI (Hours 5–9)
**Goal:** User can create a vault, deposit devnet SOL, and update limits from the browser; backend simulation & Firecrawl APIs work.
- **Stephen (Backend):**
  - [ ] Build `web/src/lib/contacts.ts` + `GET/POST /api/contacts` (pre-seeded with `"Kwame"` and `"Ama"` devnet addresses + ability to add new ones).
  - [ ] Build `web/src/lib/firecrawl.ts` to query Firecrawl API for URL/token/protocol reputation checks.
  - [ ] Build `POST /api/vapi/simulate-and-check` (contact resolution + Vault PDA read + `simulateTransaction` + Firecrawl + plain-English `voiceSummary`).
  - [ ] Build `POST /api/vapi/prepare-tx` (returns base64 unsigned `execute_transfer` tx).
- **Nana (Frontend):**
  - [ ] Build `VaultSetupCard.tsx` (inputs for Daily Limit & Per-Tx Limit + Initial Deposit).
  - [ ] Build `PolicyLimitsForm.tsx` (live `spent_today` progress bar, Pause/Unpause toggle, Update Limits).
  - [ ] Build `ContactsDrawer` or simple contact list UI so users can see `"Kwame"` -> address.

> **Handoff 2:** Stephen shares API request/response shapes (from `architecture.md` §4) and test `curl` examples; Nana wires Vault UI to Devnet.

---

### Milestone 3: Voice Copilot & End-to-End Integration (Hours 10–14)
**Goal:** Speaking into the browser triggers Vapi → Backend → Risk Card → Wallet Sign → Devnet Confirmation.
- **Nana (Frontend):**
  - [ ] Integrate `@vapi-ai/web` in `VoiceCopilotPanel.tsx` (Start/Stop call button, mic visualizer, live transcript).
  - [ ] Build `RiskReportCard.tsx` (Green = Safe to Sign + **Approve & Sign** button; Red = Blocked by Policy/Risk with exact reason).
  - [ ] Wire **Approve & Sign** button to `POST /api/vapi/prepare-tx` → `wallet.sendTransaction()` → show Solana Explorer devnet link.
- **Stephen & Theophilus (Backend & Voice AI Agent Config):**
  - [ ] Configure Vapi Assistant system prompt + custom tool definitions pointing to `/api/vapi/simulate-and-check` (via ngrok/deployed URL for Vapi webhooks).
  - [ ] Add error handling & fallback responses so Vapi never hangs if a contact isn't found or RPC is slow.
  - [ ] Verify end-to-end on-chain block: confirm Anchor rejects an over-limit tx even if called directly.

---

### Milestone 4: Polish, Deployment & Submission (Hours 15–18)
**Goal:** Live public URL, clean GitHub repo, and a killer <3-minute demo video submitted on Dev3Pack.
- **Both (Nana + Stephen):**
  - [ ] Deploy `web/` to **Vercel** (set env vars: `FIRECRAWL_API_KEY`, `VAPI_PUBLIC_KEY`, `NEXT_PUBLIC_PROGRAM_ID`, `NEXT_PUBLIC_SOLANA_RPC`).
  - [ ] Update Vapi tool webhook URLs from `ngrok` to the live Vercel URL.
- **Stephen:**
  - [ ] Finalize `README.md` with: KasaPay overview, **Devnet Program ID**, setup instructions, and architecture diagram.
  - [ ] Double-check GitHub repo is **public** and contains all Anchor + Next.js code.
- **Nana:**
  - [ ] Record the **< 3 minute Demo Video** (target ~2:15):
    1. **0:00–0:25:** Intro & problem (blind signing + no guardrails).
    2. **0:25–0:55:** Show Vault setup (`1 SOL` daily limit, `0.5 SOL` per-tx limit) on Devnet.
    3. **0:55–1:40:** **Happy Path** — Speak *"Send 0.1 SOL to Kwame"* → Vapi reads risk summary → Tap Approve → Show confirmed Devnet Explorer tx.
    4. **1:40–2:15:** **Guardrail Block** — Speak *"Send 5 SOL to [unknown address]"* → Vapi + Policy Vault blocks it & explains why.
  - [ ] Submit project on `app.dev3pack.xyz/hackathon/member/dashboard/project` (select **Solana Overall**, **Best Agentic App**, **Firecrawl**, and **Local Track**).

---

## 3. Quick Task Summary by Person

| Person | Owns | Key Deliverables |
|---|---|---|
| **Nana (Frontend)** | `web/src/components/*`, `web/src/app/page.tsx`, Vapi Web SDK, Wallet UX, Demo Video | Wallet connect, Vault setup & limits UI, Voice Copilot panel, Risk Report card, Approve & Sign flow, <3m Demo Video |
| **Stephen (Backend & Solana)** | `anchor/*`, `web/src/app/api/*`, `web/src/lib/*`, Vapi Tools, Firecrawl, `README.md` | `kasapay_vault` Rust program on Devnet, Anchor tests, `simulate-and-check` & `prepare-tx` APIs, Firecrawl integration, Vapi assistant setup |
| **Theophilus (Voice AI Agent Support)** | Vapi Assistant & AI Agent workflows | Assisting Stephen with Vapi voice AI agent prompts, tool definitions, and agent orchestration |
