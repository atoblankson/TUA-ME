use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct VaultState {
    pub owner: Pubkey,
    pub daily_limit: u64,
    pub per_tx_limit: u64,
    pub spent_today: u64,
    pub last_reset_ts: i64,
    pub is_paused: bool,
    pub bump: u8,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vault() -> VaultState {
        VaultState {
            owner: Pubkey::default(),
            daily_limit: 100,
            per_tx_limit: 60,
            spent_today: 0,
            last_reset_ts: 1_000,
            is_paused: false,
            bump: 0,
        }
    }

    #[test]
    fn transfer_and_window_boundary() {
        let mut vault = vault();
        vault.record_transfer(1_000, 60).unwrap();
        vault.record_transfer(1_000, 40).unwrap();
        assert_eq!(vault.spent_today, 100);
        let error = vault.record_transfer(87_399, 1).unwrap_err();
        assert!(error.to_string().contains("ExceedsDailyLimit"));
        assert_eq!(vault.spent_today, 100);
        vault.record_transfer(87_400, 60).unwrap();
        assert_eq!((vault.spent_today, vault.last_reset_ts), (60, 87_400));
    }

    #[test]
    fn rejects_over_limit_and_paused_transfers() {
        let mut vault = vault();
        let error = vault.record_transfer(1_000, 61).unwrap_err();
        assert!(error.to_string().contains("ExceedsPerTxLimit"));
        vault.is_paused = true;
        let error = vault.record_transfer(1_000, 1).unwrap_err();
        assert!(error.to_string().contains("VaultPaused"));
        assert_eq!(vault.spent_today, 0);
    }
}

impl VaultState {
    pub const SEED: &'static [u8] = b"vault_state";

    pub fn record_transfer(&mut self, now: i64, amount: u64) -> Result<()> {
        use crate::errors::VaultError;
        require!(!self.is_paused, VaultError::VaultPaused);
        require!(amount > 0, VaultError::InvalidTransferAmount);
        require!(amount <= self.per_tx_limit, VaultError::ExceedsPerTxLimit);
        let reset = now.saturating_sub(self.last_reset_ts) >= 86_400;
        let spent = if reset { 0 } else { self.spent_today };
        let total = spent.checked_add(amount).ok_or(VaultError::ExceedsDailyLimit)?;
        require!(total <= self.daily_limit, VaultError::ExceedsDailyLimit);
        if reset {
            self.last_reset_ts = now;
        }
        self.spent_today = total;
        Ok(())
    }
}
