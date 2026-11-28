# Handoff for Stephen: redeploy `kasapay_vault` to devnet

**From:** Nana (frontend) · **Date:** 2026-11-28 · **Blocking:** the full devnet end-to-end test and the demo's happy path

## TL;DR
The program deployed at `HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj` is an **old build**. It only has
`initialize_vault` and `deposit`. The source on `stephen-backend` (`anchor/programs/kasapay_vault/src/lib.rs`)
has all five instructions. Rebuild and **upgrade the same program ID** on devnet. No code changes are needed.

## Evidence
Every transfer fails simulation, so `/api/vapi/simulate-and-check` returns `"The transfer failed simulation."`
for a valid 0.1 SOL payment to Kwame. Program logs:

```
Program HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj invoke [1]
Program log: AnchorError occurred. Error Code: InstructionFallbackNotFound. Error Number: 101.
```

Probing each instruction discriminator from `web/src/lib/anchor/kasapay_vault.json` against the deployed binary:

| Instruction | Discriminator (IDL = sha256("global:<name>")[..8]) | Deployed program |
|---|---|---|
| `initialize_vault` | `[48,191,163,44,71,129,63,164]` | ✅ recognised |
| `deposit` | `[242,35,198,137,82,225,242,182]` | ✅ recognised |
| `execute_transfer` | `[233,126,160,184,235,206,31,119]` | ❌ `InstructionFallbackNotFound` |
| `update_policy` | `[212,245,246,7,163,151,18,57]` | ❌ `InstructionFallbackNotFound` |
| `withdraw_all` | `[96,246,166,130,229,50,43,70]` | ❌ `InstructionFallbackNotFound` |

The IDL discriminators and `vault.js`'s computed ones match exactly, so the backend and frontend are correct.
`declare_id!`, `Anchor.toml` `[programs.devnet]` and `.env.example` all already use `HDsVa4…UtSj`.
Programdata last deploy slot: `527309482`.

## What to do
From the repo root, on `stephen-backend` (or `ui_type_shii`, which has the same `anchor/` tree):

```bash
cd anchor
solana config set --url devnet
solana address            # must be the program's upgrade authority
solana program show HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj   # check "Authority" matches the line above
anchor build              # Anchor 1.2.2 (see [toolchain] in Anchor.toml)
anchor test               # or: cargo test --manifest-path Cargo.toml   (policy unit tests)
anchor deploy --provider.cluster devnet     # upgrades in place; keeps the same program ID
```

Notes:
- **Keep the program ID.** Don't run `anchor keys sync` against a new keypair. It would change the ID, and the
  frontend, the backend `.env`, the README and the IDL all depend on `HDsVa4…UtSj`.
- The upgrade needs enough devnet SOL in the authority wallet to cover the program buffer, roughly the
  `.so` size × rent. Run `solana program show` first to see the current data length.
- If `anchor build` emits a new IDL, copy `anchor/target/idl/kasapay_vault.json` over
  `web/src/lib/anchor/kasapay_vault.json`. The discriminators should not change, so the frontend doesn't need edits.
- `VaultState` layout must stay at **74 bytes**:
  `disc(8) owner(32) daily(8) per_tx(8) spent(8) reset_ts(8) paused(1) bump(1)`. Both `web/src/lib/anchor/vault.js`
  (`readPolicy`) and `web/src/client/vaultCodec.ts` decode that exact layout. Existing vaults created by the old
  build use it too.

## How to verify (done when all pass)
1. All five instructions are recognised. Rerun the probe; each should now fail with an account error
   (e.g. `AccountNotEnoughKeys`), not `InstructionFallbackNotFound`.
2. Full-stack test (Nana runs this; the test wallet is already funded and has a vault):
   ```bash
   cd web && npm run build && npx next start -p 3123 &
   BASE_URL=http://localhost:3123 E2E_SECRET='<test wallet JSON>' node --env-file=.env.local scripts/e2e-devnet.ts
   ```
   It should end with `✓ devnet end-to-end passed`. It covers: update_policy, simulate (allowed),
   prepare-tx → sign → confirm, simulate 5 SOL (blocked), prepare-tx 409, a direct `execute_transfer`
   of 0.6 SOL rejected on-chain with `ExceedsPerTxLimit`, and pause.
3. Reply to Nana with the new deploy signature / slot.

## Side notes from integration (non-blocking)
- `checkReputation` returns `unavailable` when Firecrawl errors or times out, and preflight then **blocks** the
  payment if a `targetUrlOrToken` was given. That's fine for safety, but expect "Reputation lookup is unavailable"
  on a flaky network during the demo.
- `GET /api/contacts` returns `{ contacts: [{ name, address }] }`. The frontend maps `address → pubkey`, so
  keep that shape.
- `KWAME_DEVNET_ADDRESS` / `AMA_DEVNET_ADDRESS` in Nana's `web/.env.local` are freshly generated placeholders.
  Share the team-approved ones if you have them.

## ✅ Resolved — 2026-11-28
Stephen upgraded the program in place at slot `527363664` (same ID `HDsVa4…UtSj`).
`scripts/e2e-devnet.ts` passed end-to-end against it with test wallet `JbtY2GvCVaBQYh5pDF3b3yWGQHdqSyJ6RP7EYc3ciy4`:
signed transfer confirmed —
[3RwKgDyy…bZ7G](https://explorer.solana.com/tx/3RwKgDyy875gP1vKUvJMfKT7Z2rN36HWuBK6KG2HpGQFu8Ri7mkM4dHkMvdp1FqXuBB7CcRntp4xr4ELQBWkbZ7G?cluster=devnet);
API blocks 5 SOL; prepare-tx returns 409 over-limit; direct 0.6 SOL `execute_transfer` rejected on-chain
with `ExceedsPerTxLimit`; pause blocks payments. Recipients now use the team addresses
(Kwame `GP73…vwmj`, Ama `FxQe…4KU1`).
