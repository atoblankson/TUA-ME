use anchor_lang::prelude::*;
use anchor_lang::compat::solana_instructions_sysvar::{
    load_current_index_checked, load_instruction_at_checked, ID as INSTRUCTIONS_ID,
};
use anchor_lang::solana_program::instruction::{get_stack_height, TRANSACTION_LEVEL_STACK_HEIGHT};
use anchor_lang::system_program::{self, Transfer};
use anchor_lang::Discriminator;

pub mod errors;
pub mod state;

use errors::VaultError;
use state::VaultState;

const VAULT_TREASURY_SEED: &[u8] = b"vault_treasury";

declare_id!("HDsVa4XLb93EaX3o2hoaUPkpjn3GkCWwD9Jfi6bJUtSj");

#[program]
pub mod kasapay_vault {
    use super::*;

    pub fn initialize_vault(
        ctx: Context<InitializeVault>,
        daily_limit: u64,
        per_tx_limit: u64,
    ) -> Result<()> {
        require!(
            per_tx_limit > 0 && per_tx_limit <= daily_limit,
            VaultError::InvalidLimits
        );

        ctx.accounts.vault_state.set_inner(VaultState {
            owner: ctx.accounts.owner.key(),
            daily_limit,
            per_tx_limit,
            spent_today: 0,
            last_reset_ts: Clock::get()?.unix_timestamp,
            is_paused: false,
            bump: ctx.bumps.vault_state,
        });
        Ok(())
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::InvalidDepositAmount);

        let treasury = &ctx.accounts.vault_treasury;
        let rent_reserve = Rent::get()?
            .minimum_balance(0)
            .saturating_sub(treasury.get_lamports());
        let total = amount
            .checked_add(rent_reserve)
            .ok_or(VaultError::DepositOverflow)?;

        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.owner.to_account_info(),
                    to: treasury.to_account_info(),
                },
            ),
            total,
        )
    }

    pub fn update_policy(ctx: Context<UpdatePolicy>, daily_limit: u64, per_tx_limit: u64, is_paused: bool) -> Result<()> {
        require!(per_tx_limit > 0 && per_tx_limit <= daily_limit, VaultError::InvalidLimits);
        let vault = &mut ctx.accounts.vault_state;
        vault.daily_limit = daily_limit;
        vault.per_tx_limit = per_tx_limit;
        vault.is_paused = is_paused;
        Ok(())
    }

    pub fn execute_transfer(ctx: Context<ExecuteTransfer>, amount: u64) -> Result<()> {
        require!(
            get_stack_height() == TRANSACTION_LEVEL_STACK_HEIGHT,
            VaultError::TransferMustBeTopLevel
        );
        let instructions = ctx.accounts.instructions.to_account_info();
        let current = load_current_index_checked(&instructions)?;
        let state_key = ctx.accounts.vault_state.key();
        for index in 0..usize::from(current) {
            let previous = load_instruction_at_checked(index, &instructions)?;
            let transfers_from_this_vault = previous.program_id == crate::ID
                && previous.data.starts_with(instruction::ExecuteTransfer::DISCRIMINATOR)
                && previous.accounts.get(1).is_some_and(|account| account.pubkey == state_key);
            require!(!transfers_from_this_vault, VaultError::RepeatedTransfer);
        }

        let vault = &mut ctx.accounts.vault_state;
        let now = Clock::get()?.unix_timestamp;
        vault.record_transfer(now, amount)?;
        let treasury = &ctx.accounts.vault_treasury;
        require!(amount <= spendable(treasury)?, VaultError::InsufficientTreasury);
        let owner = ctx.accounts.owner.key();
        let bump = [ctx.bumps.vault_treasury];
        let seeds = &[VAULT_TREASURY_SEED, owner.as_ref(), &bump];
        system_program::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                Transfer { from: treasury.to_account_info(), to: ctx.accounts.recipient.to_account_info() },
                &[seeds],
            ),
            amount,
        )?;
        emit!(TransferExecuted {
            owner,
            recipient: ctx.accounts.recipient.key(),
            amount,
            remaining_daily: vault.daily_limit - vault.spent_today,
        });
        Ok(())
    }

    pub fn withdraw_all(ctx: Context<Deposit>) -> Result<()> {
        let treasury = &ctx.accounts.vault_treasury;
        let amount = spendable(treasury)?;
        require!(amount > 0, VaultError::InsufficientTreasury);
        let owner = ctx.accounts.owner.key();
        let bump = [ctx.bumps.vault_treasury];
        let seeds = &[VAULT_TREASURY_SEED, owner.as_ref(), &bump];
        system_program::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                Transfer { from: treasury.to_account_info(), to: ctx.accounts.owner.to_account_info() },
                &[seeds],
            ),
            amount,
        )
    }
}

fn spendable(treasury: &SystemAccount<'_>) -> Result<u64> {
    Ok(treasury.get_lamports().saturating_sub(Rent::get()?.minimum_balance(0)))
}

#[event]
pub struct TransferExecuted {
    pub owner: Pubkey,
    pub recipient: Pubkey,
    pub amount: u64,
    pub remaining_daily: u64,
}

#[derive(Accounts)]
pub struct UpdatePolicy<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [VaultState::SEED, owner.key().as_ref()], bump = vault_state.bump, has_one = owner)]
    pub vault_state: Account<'info, VaultState>,
}

#[derive(Accounts)]
pub struct ExecuteTransfer<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [VaultState::SEED, owner.key().as_ref()], bump = vault_state.bump, has_one = owner)]
    pub vault_state: Account<'info, VaultState>,
    #[account(mut, seeds = [VAULT_TREASURY_SEED, owner.key().as_ref()], bump)]
    pub vault_treasury: SystemAccount<'info>,
    #[account(mut, constraint = recipient.key() != vault_treasury.key() @ VaultError::InvalidRecipient)]
    pub recipient: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: This is the runtime-provided instructions sysvar.
    #[account(address = INSTRUCTIONS_ID)]
    pub instructions: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct InitializeVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        init,
        payer = owner,
        space = 8 + VaultState::INIT_SPACE,
        seeds = [VaultState::SEED, owner.key().as_ref()],
        bump,
    )]
    pub vault_state: Account<'info, VaultState>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        seeds = [VaultState::SEED, owner.key().as_ref()],
        bump = vault_state.bump,
        has_one = owner,
    )]
    pub vault_state: Account<'info, VaultState>,
    #[account(
        mut,
        seeds = [VAULT_TREASURY_SEED, owner.key().as_ref()],
        bump,
    )]
    pub vault_treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}
