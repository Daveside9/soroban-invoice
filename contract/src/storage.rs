use soroban_sdk::{contracttype, Address, Env, Vec};

use crate::types::{Dispute, Invoice, Milestone};

pub const LEDGERS_PER_DAY: u32 = 17_280;
pub const INVOICE_TTL_THRESHOLD: u32 = 30 * LEDGERS_PER_DAY;

#[contracttype]
#[derive(Clone, Debug)]
pub enum DataKey {
    Admin,
    Token,
    InvoiceCount,
    Invoice(u64),
    Milestone(u64, u32),
    Dispute(u64),
    FreelancerInvoices(Address),
    ClientInvoices(Address),
    Initialized,
    Paused,
    ProtocolFeeRate,
    FeeRecipient,
}

// ── Initialization ────────────────────────────────────────────────────────────

pub fn is_initialized(env: &Env) -> bool {
    env.storage()
        .instance()
        .has(&DataKey::Initialized)
}

pub fn set_initialized(env: &Env) {
    env.storage()
        .instance()
        .set(&DataKey::Initialized, &true);
}

// ── Admin / Config ────────────────────────────────────────────────────────────

pub fn get_admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

pub fn set_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::Admin, admin);
}

pub fn get_token(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

pub fn set_token(env: &Env, token: &Address) {
    env.storage().instance().set(&DataKey::Token, token);
}

pub fn get_fee_rate(env: &Env) -> u32 {
    env.storage()
        .instance()
        .get(&DataKey::ProtocolFeeRate)
        .unwrap_or(0u32)
}

pub fn set_fee_rate(env: &Env, rate: u32) {
    env.storage()
        .instance()
        .set(&DataKey::ProtocolFeeRate, &rate);
}

pub fn get_fee_recipient(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::FeeRecipient)
        .unwrap()
}

pub fn set_fee_recipient(env: &Env, recipient: &Address) {
    env.storage()
        .instance()
        .set(&DataKey::FeeRecipient, recipient);
}

// ── Pause ─────────────────────────────────────────────────────────────────────

pub fn is_paused(env: &Env) -> bool {
    env.storage()
        .instance()
        .get(&DataKey::Paused)
        .unwrap_or(false)
}

pub fn set_paused(env: &Env, paused: bool) {
    env.storage().instance().set(&DataKey::Paused, &paused);
}

// ── Invoice Counter ───────────────────────────────────────────────────────────

pub fn get_invoice_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::InvoiceCount)
        .unwrap_or(0u64)
}

pub fn increment_invoice_count(env: &Env) -> u64 {
    let count = get_invoice_count(env) + 1;
    env.storage()
        .instance()
        .set(&DataKey::InvoiceCount, &count);
    count
}

// ── Invoice ───────────────────────────────────────────────────────────────────

fn invoice_key(id: u64) -> DataKey {
    DataKey::Invoice(id)
}

pub fn has_invoice(env: &Env, id: u64) -> bool {
    env.storage().persistent().has(&invoice_key(id))
}

pub fn extend_invoice_storage_ttl(env: &Env, id: u64) {
    let max_ttl = env.storage().max_ttl();
    let threshold = if max_ttl > INVOICE_TTL_THRESHOLD {
        INVOICE_TTL_THRESHOLD
    } else {
        max_ttl.saturating_sub(1)
    };

    env.storage()
        .persistent()
        .extend_ttl(&invoice_key(id), threshold, max_ttl);
}

pub fn get_invoice(env: &Env, id: u64) -> Option<Invoice> {
    if has_invoice(env, id) {
        extend_invoice_storage_ttl(env, id);
    }

    env.storage().persistent().get(&invoice_key(id))
}

pub fn set_invoice(env: &Env, invoice: &Invoice) {
    env.storage()
        .persistent()
        .set(&invoice_key(invoice.id), invoice);
    extend_invoice_storage_ttl(env, invoice.id);
}

// ── Milestone ─────────────────────────────────────────────────────────────────

pub fn get_milestone(env: &Env, invoice_id: u64, index: u32) -> Option<Milestone> {
    env.storage()
        .persistent()
        .get(&DataKey::Milestone(invoice_id, index))
}

pub fn set_milestone(env: &Env, milestone: &Milestone) {
    env.storage()
        .persistent()
        .set(&DataKey::Milestone(milestone.invoice_id, milestone.index), milestone);
}

// ── Dispute ───────────────────────────────────────────────────────────────────

pub fn get_dispute(env: &Env, invoice_id: u64) -> Option<Dispute> {
    env.storage()
        .persistent()
        .get(&DataKey::Dispute(invoice_id))
}

pub fn set_dispute(env: &Env, dispute: &Dispute) {
    env.storage()
        .persistent()
        .set(&DataKey::Dispute(dispute.invoice_id), dispute);
}

// ── Index: Freelancer / Client invoice lists ──────────────────────────────────

pub fn get_freelancer_invoices(env: &Env, freelancer: &Address) -> Vec<u64> {
    env.storage()
        .persistent()
        .get(&DataKey::FreelancerInvoices(freelancer.clone()))
        .unwrap_or_else(|| Vec::new(env))
}

pub fn push_freelancer_invoice(env: &Env, freelancer: &Address, invoice_id: u64) {
    let mut list = get_freelancer_invoices(env, freelancer);
    list.push_back(invoice_id);
    env.storage()
        .persistent()
        .set(&DataKey::FreelancerInvoices(freelancer.clone()), &list);
}

pub fn get_client_invoices(env: &Env, client: &Address) -> Vec<u64> {
    env.storage()
        .persistent()
        .get(&DataKey::ClientInvoices(client.clone()))
        .unwrap_or_else(|| Vec::new(env))
}

pub fn push_client_invoice(env: &Env, client: &Address, invoice_id: u64) {
    let mut list = get_client_invoices(env, client);
    list.push_back(invoice_id);
    env.storage()
        .persistent()
        .set(&DataKey::ClientInvoices(client.clone()), &list);
}
