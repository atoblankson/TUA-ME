use anchor_lang::prelude::*;

#[error_code]
pub enum VaultError {
    #[msg("The per-transaction limit must be positive and at most the daily limit.")]
    InvalidLimits,
    #[msg("The deposit amount must be positive.")]
    InvalidDepositAmount,
    #[msg("The deposit amount plus the treasury rent reserve exceeds the supported range.")]
    DepositOverflow,
    #[msg("The vault is paused.")]
    VaultPaused,
    #[msg("The transfer amount must be positive.")]
    InvalidTransferAmount,
    #[msg("The transfer exceeds the per-transfer limit.")]
    ExceedsPerTxLimit,
    #[msg("The transfer exceeds the remaining daily allowance.")]
    ExceedsDailyLimit,
    #[msg("The treasury has insufficient spendable SOL.")]
    InsufficientTreasury,
    #[msg("The recipient cannot be the treasury.")]
    InvalidRecipient,
    #[msg("A vault transfer must be a top-level instruction.")]
    TransferMustBeTopLevel,
    #[msg("A transaction can send at most one payment from the same vault.")]
    RepeatedTransfer,
}
