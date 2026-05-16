#![no_std]

mod errors;
mod escrow;
mod events;
mod storage;
mod types;

#[cfg(test)]
mod tests;

use soroban_sdk::{contract, contractimpl, Address, Env, Vec};

use errors::InvoiceError;
use escrow::{deposit_to_escrow, refund_to_client, release_to_freelancer};
use storage::*;
use types::{
    Dispute, Invoice, InvoiceStatus, InvoiceSummary, Milestone, MilestoneInput, PlatformStats,
};

pub const MAX_TITLE_LEN: u32 = 64;
pub const MAX_DESC_LEN: u32 = 256;
pub const MAX_FEE_RATE: u32 = 500; // 5%

#[contract]
pub struct InvoiceContract;

#[contractimpl]
impl InvoiceContract {
    // ── Admin ─────────────────────────────────────────────────────────────────

    /// One-time contract initialization.
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        fee_rate: u32,
        fee_recipient: Address,
    ) -> Result<(), InvoiceError> {
        if is_initialized(&env) {
            return Err(InvoiceError::AlreadyInitialized);
        }
        if fee_rate > MAX_FEE_RATE {
            return Err(InvoiceError::InvalidFeeRate);
        }
        admin.require_auth();

        set_admin(&env, &admin);
        set_token(&env, &token);
        set_fee_rate(&env, fee_rate);
        set_fee_recipient(&env, &fee_recipient);
        set_initialized(&env);
        set_paused(&env, false);

        Ok(())
    }

    /// Update the protocol fee rate (admin only, max 500 bps).
    pub fn set_fee_rate(env: Env, fee_rate: u32) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        let admin = get_admin(&env);
        admin.require_auth();
        if fee_rate > MAX_FEE_RATE {
            return Err(InvoiceError::InvalidFeeRate);
        }
        set_fee_rate(&env, fee_rate);
        Ok(())
    }

    /// Update the fee recipient address (admin only).
    pub fn set_fee_recipient(env: Env, recipient: Address) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        let admin = get_admin(&env);
        admin.require_auth();
        set_fee_recipient(&env, &recipient);
        Ok(())
    }

    /// Pause the contract (admin only).
    pub fn pause(env: Env) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        let admin = get_admin(&env);
        admin.require_auth();
        set_paused(&env, true);
        Ok(())
    }

    /// Unpause the contract (admin only).
    pub fn unpause(env: Env) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        let admin = get_admin(&env);
        admin.require_auth();
        set_paused(&env, false);
        Ok(())
    }

    /// Return aggregate platform statistics.
    pub fn get_platform_stats(env: Env) -> Result<PlatformStats, InvoiceError> {
        Self::require_initialized(&env)?;
        let total_invoices = get_invoice_count(&env);
        let mut total_funded: i128 = 0;
        let mut total_released: i128 = 0;
        let mut active_invoices: u32 = 0;
        let mut completed_invoices: u32 = 0;
        let mut disputed_invoices: u32 = 0;

        for id in 1..=total_invoices {
            if let Some(inv) = get_invoice(&env, id) {
                total_funded += inv.funded_amount;
                total_released += inv.released_amount;
                match inv.status {
                    InvoiceStatus::Funded
                    | InvoiceStatus::InProgress
                    | InvoiceStatus::UnderReview => active_invoices += 1,
                    InvoiceStatus::Completed => completed_invoices += 1,
                    InvoiceStatus::Disputed => {
                        active_invoices += 1;
                        disputed_invoices += 1;
                    }
                    _ => {}
                }
            }
        }

        Ok(PlatformStats {
            total_invoices,
            total_funded,
            total_released,
            active_invoices,
            completed_invoices,
            disputed_invoices,
        })
    }

    // ── Invoice Lifecycle ─────────────────────────────────────────────────────

    /// Freelancer creates a new invoice, optionally with milestones.
    pub fn create_invoice(
        env: Env,
        client: Address,
        token: Address,
        title: soroban_sdk::String,
        description: soroban_sdk::String,
        total_amount: i128,
        due_date: u64,
        milestones: Vec<MilestoneInput>,
    ) -> Result<u64, InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        // The caller is the freelancer
        let freelancer = env.invoker();
        freelancer.require_auth();

        // Validate inputs
        if title.len() > MAX_TITLE_LEN {
            return Err(InvoiceError::TitleTooLong);
        }
        if description.len() > MAX_DESC_LEN {
            return Err(InvoiceError::DescriptionTooLong);
        }
        if total_amount <= 0 {
            return Err(InvoiceError::InvalidAmount);
        }
        let now = env.ledger().timestamp();
        if due_date <= now {
            return Err(InvoiceError::DueDateInPast);
        }

        // Validate milestone amounts sum to total
        let milestone_count = milestones.len();
        if milestone_count > 0 {
            let mut sum: i128 = 0;
            for i in 0..milestone_count {
                let m = milestones.get(i).unwrap();
                if m.amount <= 0 {
                    return Err(InvoiceError::InvalidAmount);
                }
                sum += m.amount;
            }
            if sum != total_amount {
                return Err(InvoiceError::InvalidMilestoneCount);
            }
        }

        let id = increment_invoice_count(&env);

        let invoice = Invoice {
            id,
            freelancer: freelancer.clone(),
            client: client.clone(),
            token,
            title,
            description,
            total_amount,
            funded_amount: 0,
            released_amount: 0,
            status: InvoiceStatus::Draft,
            created_at: now,
            due_date,
            milestone_count,
        };
        set_invoice(&env, &invoice);

        // Store milestones
        for i in 0..milestone_count {
            let m = milestones.get(i).unwrap();
            let milestone = Milestone {
                invoice_id: id,
                index: i,
                title: m.title,
                amount: m.amount,
                released: false,
                submitted: false,
                approved: false,
            };
            set_milestone(&env, &milestone);
        }

        // Update indexes
        push_freelancer_invoice(&env, &freelancer, id);
        push_client_invoice(&env, &client, id);

        events::invoice_created(&env, id, &freelancer, &client, total_amount);

        Ok(id)
    }

    /// Client deposits total_amount into escrow (Draft → Funded).
    pub fn fund_invoice(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let client = env.invoker();
        client.require_auth();

        if client != invoice.client {
            return Err(InvoiceError::NotClient);
        }
        if invoice.status != InvoiceStatus::Draft {
            return Err(InvoiceError::InvalidStatus);
        }

        deposit_to_escrow(&env, &client, &invoice.token, invoice.total_amount);

        invoice.funded_amount = invoice.total_amount;
        invoice.status = InvoiceStatus::Funded;
        set_invoice(&env, &invoice);

        events::invoice_funded(&env, invoice_id, &client, invoice.total_amount);

        Ok(())
    }

    /// Freelancer marks work as started (Funded → InProgress).
    pub fn start_work(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let freelancer = env.invoker();
        freelancer.require_auth();

        if freelancer != invoice.freelancer {
            return Err(InvoiceError::NotFreelancer);
        }
        if invoice.status != InvoiceStatus::Funded {
            return Err(InvoiceError::InvalidStatus);
        }

        invoice.status = InvoiceStatus::InProgress;
        set_invoice(&env, &invoice);

        events::work_started(&env, invoice_id, &freelancer);

        Ok(())
    }

    /// Freelancer submits all work for review (InProgress → UnderReview).
    pub fn submit_work(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let freelancer = env.invoker();
        freelancer.require_auth();

        if freelancer != invoice.freelancer {
            return Err(InvoiceError::NotFreelancer);
        }
        if invoice.status != InvoiceStatus::InProgress {
            return Err(InvoiceError::InvalidStatus);
        }

        invoice.status = InvoiceStatus::UnderReview;
        set_invoice(&env, &invoice);

        events::work_submitted(&env, invoice_id, &freelancer);

        Ok(())
    }

    /// Freelancer submits a specific milestone for review.
    pub fn submit_milestone(
        env: Env,
        invoice_id: u64,
        milestone_index: u32,
    ) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let invoice = Self::load_invoice(&env, invoice_id)?;
        let freelancer = env.invoker();
        freelancer.require_auth();

        if freelancer != invoice.freelancer {
            return Err(InvoiceError::NotFreelancer);
        }
        if invoice.status != InvoiceStatus::InProgress
            && invoice.status != InvoiceStatus::Funded
        {
            return Err(InvoiceError::InvalidStatus);
        }

        let mut milestone = get_milestone(&env, invoice_id, milestone_index)
            .ok_or(InvoiceError::MilestoneNotFound)?;

        if milestone.approved {
            return Err(InvoiceError::MilestoneAlreadyApproved);
        }

        milestone.submitted = true;
        set_milestone(&env, &milestone);

        events::milestone_submitted(&env, invoice_id, milestone_index);

        Ok(())
    }

    /// Client approves the full invoice and releases all remaining funds (UnderReview → Completed).
    pub fn approve_invoice(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let client = env.invoker();
        client.require_auth();

        if client != invoice.client {
            return Err(InvoiceError::NotClient);
        }
        if invoice.status != InvoiceStatus::UnderReview {
            return Err(InvoiceError::InvalidStatus);
        }

        let releasable = invoice.funded_amount - invoice.released_amount;
        let net = release_to_freelancer(&env, &invoice, releasable);

        invoice.released_amount += releasable;
        invoice.status = InvoiceStatus::Completed;
        set_invoice(&env, &invoice);

        events::invoice_approved(&env, invoice_id, net);

        Ok(())
    }

    /// Client approves a single milestone and releases its funds.
    pub fn approve_milestone(
        env: Env,
        invoice_id: u64,
        milestone_index: u32,
    ) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let client = env.invoker();
        client.require_auth();

        if client != invoice.client {
            return Err(InvoiceError::NotClient);
        }
        if invoice.status != InvoiceStatus::InProgress
            && invoice.status != InvoiceStatus::Funded
            && invoice.status != InvoiceStatus::UnderReview
        {
            return Err(InvoiceError::InvalidStatus);
        }

        let mut milestone = get_milestone(&env, invoice_id, milestone_index)
            .ok_or(InvoiceError::MilestoneNotFound)?;

        if milestone.approved {
            return Err(InvoiceError::MilestoneAlreadyApproved);
        }
        if !milestone.submitted {
            return Err(InvoiceError::MilestoneNotSubmitted);
        }

        let net = release_to_freelancer(&env, &invoice, milestone.amount);

        milestone.approved = true;
        milestone.released = true;
        set_milestone(&env, &milestone);

        invoice.released_amount += milestone.amount;

        // If all milestones are approved, mark invoice completed
        let all_approved = Self::all_milestones_approved(&env, &invoice);
        if all_approved {
            invoice.status = InvoiceStatus::Completed;
        }
        set_invoice(&env, &invoice);

        events::milestone_approved(&env, invoice_id, milestone_index, net);

        Ok(())
    }

    /// Cancel an invoice before it is funded (Draft only).
    pub fn cancel_invoice(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let caller = env.invoker();
        caller.require_auth();

        if caller != invoice.freelancer && caller != invoice.client {
            return Err(InvoiceError::NotParty);
        }
        if invoice.status != InvoiceStatus::Draft {
            return Err(InvoiceError::InvalidStatus);
        }

        invoice.status = InvoiceStatus::Cancelled;
        set_invoice(&env, &invoice);

        events::invoice_cancelled(&env, invoice_id);

        Ok(())
    }

    /// Admin or client refunds a funded invoice back to the client.
    pub fn refund_invoice(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let caller = env.invoker();
        caller.require_auth();

        let admin = get_admin(&env);
        if caller != invoice.client && caller != admin {
            return Err(InvoiceError::NotClient);
        }

        if invoice.status != InvoiceStatus::Funded
            && invoice.status != InvoiceStatus::InProgress
        {
            return Err(InvoiceError::InvalidStatus);
        }

        let refund_amount = invoice.funded_amount - invoice.released_amount;
        refund_to_client(&env, &invoice, refund_amount);

        invoice.status = InvoiceStatus::Refunded;
        set_invoice(&env, &invoice);

        events::invoice_refunded(&env, invoice_id, refund_amount);

        Ok(())
    }

    // ── Disputes ──────────────────────────────────────────────────────────────

    /// Freelancer or client raises a dispute (→ Disputed).
    pub fn raise_dispute(
        env: Env,
        invoice_id: u64,
        reason: soroban_sdk::String,
    ) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        Self::require_not_paused(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let caller = env.invoker();
        caller.require_auth();

        if caller != invoice.freelancer && caller != invoice.client {
            return Err(InvoiceError::NotParty);
        }

        // Can only dispute funded/active invoices
        if invoice.status != InvoiceStatus::Funded
            && invoice.status != InvoiceStatus::InProgress
            && invoice.status != InvoiceStatus::UnderReview
        {
            return Err(InvoiceError::InvalidStatus);
        }

        // Check no existing dispute
        if get_dispute(&env, invoice_id).is_some() {
            return Err(InvoiceError::DisputeAlreadyExists);
        }

        let dispute = Dispute {
            invoice_id,
            raised_by: caller.clone(),
            reason,
            raised_at: env.ledger().timestamp(),
            resolved: false,
            resolution: soroban_sdk::String::from_str(&env, ""),
            refund_pct: 0,
        };
        set_dispute(&env, &dispute);

        invoice.status = InvoiceStatus::Disputed;
        set_invoice(&env, &invoice);

        events::dispute_raised(&env, invoice_id, &caller);

        Ok(())
    }

    /// Admin resolves a dispute: refund_pct% back to client, rest to freelancer.
    pub fn resolve_dispute(
        env: Env,
        invoice_id: u64,
        refund_pct: u32,
        resolution: soroban_sdk::String,
    ) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;

        let mut invoice = Self::load_invoice(&env, invoice_id)?;
        let admin = get_admin(&env);
        admin.require_auth();

        if invoice.status != InvoiceStatus::Disputed {
            return Err(InvoiceError::InvalidStatus);
        }
        if refund_pct > 100 {
            return Err(InvoiceError::InvalidRefundPct);
        }

        let mut dispute = get_dispute(&env, invoice_id)
            .ok_or(InvoiceError::DisputeNotFound)?;

        if dispute.resolved {
            return Err(InvoiceError::DisputeAlreadyResolved);
        }

        let remaining = invoice.funded_amount - invoice.released_amount;
        let refund_amount = remaining * (refund_pct as i128) / 100;
        let release_amount = remaining - refund_amount;

        if refund_amount > 0 {
            refund_to_client(&env, &invoice, refund_amount);
        }
        if release_amount > 0 {
            release_to_freelancer(&env, &invoice, release_amount);
        }

        invoice.released_amount += release_amount;
        invoice.status = InvoiceStatus::Completed;
        set_invoice(&env, &invoice);

        dispute.resolved = true;
        dispute.resolution = resolution;
        dispute.refund_pct = refund_pct;
        set_dispute(&env, &dispute);

        events::dispute_resolved(&env, invoice_id, refund_pct);

        Ok(())
    }

    // ── Queries ───────────────────────────────────────────────────────────────

    pub fn get_invoice(env: Env, invoice_id: u64) -> Result<InvoiceSummary, InvoiceError> {
        let invoice = Self::load_invoice(&env, invoice_id)?;
        let mut milestones = Vec::new(&env);
        for i in 0..invoice.milestone_count {
            if let Some(m) = get_milestone(&env, invoice_id, i) {
                milestones.push_back(m);
            }
        }
        let dispute = get_dispute(&env, invoice_id);
        Ok(InvoiceSummary {
            invoice,
            milestones,
            dispute,
        })
    }

    pub fn extend_invoice_ttl(env: Env, invoice_id: u64) -> Result<(), InvoiceError> {
        Self::require_initialized(&env)?;
        if !has_invoice(&env, invoice_id) {
            return Err(InvoiceError::InvoiceNotFound);
        }

        extend_invoice_storage_ttl(&env, invoice_id);
        Ok(())
    }

    pub fn get_freelancer_invoices(env: Env, freelancer: Address) -> Vec<u64> {
        get_freelancer_invoices(&env, &freelancer)
    }

    pub fn get_client_invoices(env: Env, client: Address) -> Vec<u64> {
        get_client_invoices(&env, &client)
    }

    pub fn get_milestone(
        env: Env,
        invoice_id: u64,
        index: u32,
    ) -> Result<Milestone, InvoiceError> {
        get_milestone(&env, invoice_id, index).ok_or(InvoiceError::MilestoneNotFound)
    }

    pub fn get_dispute(env: Env, invoice_id: u64) -> Option<Dispute> {
        get_dispute(&env, invoice_id)
    }

    pub fn get_admin(env: Env) -> Result<Address, InvoiceError> {
        Self::require_initialized(&env)?;
        Ok(get_admin(&env))
    }

    pub fn get_token(env: Env) -> Result<Address, InvoiceError> {
        Self::require_initialized(&env)?;
        Ok(get_token(&env))
    }

    // ── Internal helpers ──────────────────────────────────────────────────────

    fn require_initialized(env: &Env) -> Result<(), InvoiceError> {
        if !is_initialized(env) {
            return Err(InvoiceError::NotInitialized);
        }
        Ok(())
    }

    fn require_not_paused(env: &Env) -> Result<(), InvoiceError> {
        if is_paused(env) {
            return Err(InvoiceError::ContractPaused);
        }
        Ok(())
    }

    fn load_invoice(env: &Env, id: u64) -> Result<Invoice, InvoiceError> {
        get_invoice(env, id).ok_or(InvoiceError::InvoiceNotFound)
    }

    fn all_milestones_approved(env: &Env, invoice: &Invoice) -> bool {
        if invoice.milestone_count == 0 {
            return false;
        }
        for i in 0..invoice.milestone_count {
            if let Some(m) = get_milestone(env, invoice.id, i) {
                if !m.approved {
                    return false;
                }
            } else {
                return false;
            }
        }
        true
    }
}
