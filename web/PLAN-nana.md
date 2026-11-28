# Frontend Implementation Plan (Nana)

**Owner:** Nana (Frontend Lead) · **Source:** `roadmap.md`, `architecture.md`
**Scope:** everything in `web/` except `app/api/*` and `lib/*` (Stephen), plus the demo video and submission.

**Main risk:** every milestone depends on a handoff from Stephen. Build against mocks first and switch to the real code when each handoff arrives.

## Phase 0 — Team decisions (agreed)
1. **`web/` scaffold: Nana.** Nana creates `web/` first. Stephen adds `app/api/*` and `lib/*` inside it afterwards.
2. **Shared types.** `web/src/types/kasapay.ts` holds `SimulateResult` and `PrepareTxResponse`, copied from `architecture.md` §4. Nana's mocks and Stephen's routes both use these types.
3. **How tool results reach the Risk Card: option (a).** Vapi calls the tool from its own servers, so the browser never receives the result. The fix: when the Vapi Web SDK reports a `simulate_and_check_risk` tool call, the UI sends the same inputs to `/api/vapi/simulate-and-check` itself and renders the response.
4. **Transaction building: Theophilus.** Theophilus builds the transactions: `initialize_vault`, `deposit`, `update_policy` and `execute_transfer` (through `prepare-tx`). Nana's UI calls his functions, signs with the wallet and shows the result.

## Phase 1 — Foundation (hours 1–4) → FR-1
- Scaffold `web/`: Next.js App Router, TypeScript, Tailwind.
- Install `@solana/web3.js`, `@solana/wallet-adapter-{react,react-ui,wallets}`, `@coral-xyz/anchor`, `@vapi-ai/web`.
- `layout.tsx`: Connection, Wallet and WalletModal providers for devnet, in a client-side (`'use client'`) wrapper.
- `WalletConnectButton.tsx`: the wallet adapter's built-in button, a Devnet badge and the SOL balance.
- `page.tsx`: header, then two columns. Left: Vault & Policy. Right: Voice & Risk.
- `lib/mocks.ts`: fake vault state, one allowed `SimulateResult` and one blocked.
- **Done when:** Phantom connects on devnet and the balance shows.

## Phase 2 — Vault UI (hours 5–9) → FR-2, FR-3
- `useVault()` hook: works out the `["vault_state", owner]` and `["vault_treasury", owner]` addresses, reads the vault with `fetchNullable` (no vault yet → `null`, show the setup card). Uses mocks until the IDL arrives.
- `VaultSetupCard.tsx`: daily limit, per-tx limit and deposit inputs. Checks per-tx ≤ daily before calling Theophilus's init + deposit transaction.
- `PolicyLimitsForm.tsx`: a `spent_today / daily_limit` progress bar, the remaining allowance, Update Limits and a Pause toggle. Show spent as 0 once 24h have passed since `last_reset_ts`, matching the on-chain reset.
- `ContactsList`: reads `GET /api/contacts` (mocked until Stephen ships it).
- **Handoff 1:** put the IDL in `lib/anchor/`, set `NEXT_PUBLIC_PROGRAM_ID`, remove the vault mocks.
- **Done when:** a vault is created, funded and updated on devnet from the browser.

## Phase 3 — Voice + signing (hours 10–14) → FR-4, FR-6, FR-7, FR-8
- `VoiceCopilotPanel.tsx`: Start/Stop call buttons, listening/speaking state, mic meter, live transcript (from the SDK's `message` events).
- Env var: the browser can only read `NEXT_PUBLIC_*` variables, so the key must be named **`NEXT_PUBLIC_VAPI_PUBLIC_KEY`**, not `VAPI_PUBLIC_KEY` as `roadmap.md` has it.
- When a tool-call event arrives, fetch the result as in decision 3 and render `RiskReportCard`.
- `RiskReportCard.tsx`:
  - **Green:** recipient, amount, remaining allowance, Firecrawl notes and an **Approve & Sign** button.
  - **Red:** the exact reason for the block, signing disabled.
- Approve & Sign: call `prepare-tx`, decode the transaction, call `sendTransaction`, confirm, then show `https://explorer.solana.com/tx/<sig>?cluster=devnet` and refresh `useVault`.
- Show program errors in plain English: `ExceedsPerTxLimit`, `ExceedsDailyLimit` and `VaultPaused` (the FR-8 on-chain block).
- **Done when:** both demo scenes work end to end, live.

## Phase 4 — Ship (hours 15–18)
- Deploy to Vercel with Stephen and set the env vars (including the `NEXT_PUBLIC_` key name above).
- Polish: loading and empty states; test on the screen you'll record on.
- Rehearse, then record at least 2 takes of the demo: under 3:00, aim for about 2:15. Check that the 0.5 / 1 SOL limits match the live vault.
- Submit on Dev3Pack: Solana Overall, Best Agentic App, Firecrawl, Local Track.

**Cut first if short on time:** the mic meter and adding new contacts (use the pre-seeded Kwame and Ama).
**Never cut:** FR-1, FR-2, FR-7, FR-8 and the video.
