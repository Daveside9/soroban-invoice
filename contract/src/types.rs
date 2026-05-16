use soroban_sdk::{contracttype, Address, String, Vec};

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum InvoiceStatus {
    Draft = 0,
    Funded = 1,
    InProgress = 2,
    UnderReview = 3,
    Disputed = 4,
    Completed = 5,
    Cancelled = 6,
    Refunded = 7,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Invoice {
    pub id: u64,
    pub freelancer: Address,
    pub client: Address,
    pub token: Address,
    pub title: String,
    pub description: String,
    pub notes: Option<String>,
    pub total_amount: i128,
    pub funded_amount: i128,
    pub released_amount: i128,
    pub status: InvoiceStatus,
    pub created_at: u64,
    pub due_date: u64,
    pub milestone_count: u32,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Milestone {
    pub invoice_id: u64,
    pub index: u32,
    pub title: String,
    pub amount: i128,
    pub released: bool,
    pub submitted: bool,
    pub approved: bool,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Dispute {
    pub invoice_id: u64,
    pub raised_by: Address,
    pub reason: String,
    pub raised_at: u64,
    pub resolved: bool,
    pub resolution: String,
    pub refund_pct: u32,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct InvoiceSummary {
    pub invoice: Invoice,
    pub milestones: Vec<Milestone>,
    pub dispute: Option<Dispute>,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct PlatformStats {
    pub total_invoices: u64,
    pub total_funded: i128,
    pub total_released: i128,
    pub active_invoices: u32,
    pub completed_invoices: u32,
    pub disputed_invoices: u32,
}

/// Input type for milestone creation
#[contracttype]
#[derive(Clone, Debug)]
pub struct MilestoneInput {
    pub title: String,
    pub amount: i128,
}
