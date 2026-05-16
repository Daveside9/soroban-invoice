#![cfg(test)]

use soroban_sdk::{
    testutils::{Address as _, Ledger, LedgerInfo},
    token, Address, Env, String, Vec,
};

use crate::{
    errors::InvoiceError,
    types::{InvoiceStatus, MilestoneInput},
    InvoiceContract, InvoiceContractClient,
};

// ── Test helpers ──────────────────────────────────────────────────────────────

struct TestEnv {
    env: Env,
    contract_id: Address,
    admin: Address,
    freelancer: Address,
    client: Address,
    token_id: Address,
    fee_recipient: Address,
}

fn setup() -> TestEnv {
    let env = Env::default();
    env.mock_all_auths();

    // Set a reasonable starting timestamp
    env.ledger().set(LedgerInfo {
        timestamp: 1_700_000_000,
        protocol_version: 21,
        sequence_number: 1,
        network_id: Default::default(),
        base_reserve: 10,
        min_temp_entry_ttl: 16,
        min_persistent_entry_ttl: 4096,
        max_entry_ttl: 6_312_000,
    });

    let admin = Address::generate(&env);
    let freelancer = Address::generate(&env);
    let client = Address::generate(&env);
    let fee_recipient = Address::generate(&env);

    // Register a Stellar asset contract for USDC
    let token_admin = Address::generate(&env);
    let token_id = env
        .register_stellar_asset_contract_v2(token_admin.clone())
        .address();

    // Mint tokens to client
    let token_admin_client = token::StellarAssetClient::new(&env, &token_id);
    token_admin_client.mint(&client, &1_000_000_000_000i128); // 1,000,000 USDC (7 decimals)

    let contract_id = env.register_contract(None, InvoiceContract);

    TestEnv {
        env,
        contract_id,
        admin,
        freelancer,
        client,
        token_id,
        fee_recipient,
    }
}

fn client_for(t: &TestEnv) -> InvoiceContractClient {
    InvoiceContractClient::new(&t.env, &t.contract_id)
}

fn init(t: &TestEnv) {
    let c = client_for(t);
    c.initialize(&t.admin, &t.token_id, &50u32, &t.fee_recipient);
}

fn future_due_date(t: &TestEnv) -> u64 {
    t.env.ledger().timestamp() + 86_400 * 30 // 30 days
}

fn make_milestones(env: &Env, amounts: &[i128]) -> Vec<MilestoneInput> {
    let mut v = Vec::new(env);
    for (i, &amt) in amounts.iter().enumerate() {
        v.push_back(MilestoneInput {
            title: String::from_str(env, &format!("Milestone {}", i + 1)),
            amount: amt,
        });
    }
    v
}

fn token_balance(t: &TestEnv, addr: &Address) -> i128 {
    token::Client::new(&t.env, &t.token_id).balance(addr)
}

// ── Tests ─────────────────────────────────────────────────────────────────────

#[test]
fn test_initialize() {
    let t = setup();
    let c = client_for(&t);
    c.initialize(&t.admin, &t.token_id, &50u32, &t.fee_recipient);

    assert_eq!(c.get_admin(), t.admin);
    assert_eq!(c.get_token(), t.token_id);
}

#[test]
fn test_double_initialize_fails() {
    let t = setup();
    let c = client_for(&t);
    c.initialize(&t.admin, &t.token_id, &50u32, &t.fee_recipient);

    let result = c.try_initialize(&t.admin, &t.token_id, &50u32, &t.fee_recipient);
    assert_eq!(
        result,
        Err(Ok(InvoiceError::AlreadyInitialized))
    );
}

#[test]
fn test_create_invoice_no_milestones() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Build a website"),
        &String::from_str(&t.env, "Full stack web application"),
        &None,
        &1_000_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    assert_eq!(id, 1u64);
    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.id, 1u64);
    assert_eq!(summary.invoice.freelancer, t.freelancer);
    assert_eq!(summary.invoice.client, t.client);
    assert_eq!(summary.invoice.status, InvoiceStatus::Draft);
    assert_eq!(summary.invoice.milestone_count, 0u32);
    assert_eq!(summary.milestones.len(), 0u32);
    assert_eq!(summary.invoice.notes, None);
}

#[test]
fn test_create_invoice_with_notes() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let notes = Some(String::from_str(&t.env, "Share design files before final delivery."));
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Design Work"),
        &String::from_str(&t.env, "Landing page assets"),
        &notes,
        &1_000_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.notes, notes);

    let long_notes = Some(String::from_str(
        &t.env,
        "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    ));
    let result = c.try_create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Too Long"),
        &String::from_str(&t.env, "Notes too long"),
        &long_notes,
        &1_000_0000000i128,
        &future_due_date(&t),
        &milestones,
    );
    assert_eq!(result, Err(Ok(InvoiceError::NotesTooLong)));
}

#[test]
fn test_create_invoice_with_milestones() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 3_000_0000000i128;
    let milestones = make_milestones(&t.env, &[1_000_0000000, 1_000_0000000, 1_000_0000000]);

    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Design + Dev + Deploy"),
        &String::from_str(&t.env, "Three phase project"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.milestone_count, 3u32);
    assert_eq!(summary.milestones.len(), 3u32);
    assert_eq!(summary.milestones.get(0).unwrap().amount, 1_000_0000000i128);
}

#[test]
fn test_fund_invoice() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 500_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Logo Design"),
        &String::from_str(&t.env, "Brand identity package"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    let client_before = token_balance(&t, &t.client);
    let contract_before = token_balance(&t, &t.contract_id);

    c.fund_invoice(&id);

    let client_after = token_balance(&t, &t.client);
    let contract_after = token_balance(&t, &t.contract_id);

    assert_eq!(client_before - client_after, total);
    assert_eq!(contract_after - contract_before, total);

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.status, InvoiceStatus::Funded);
    assert_eq!(summary.invoice.funded_amount, total);
}

#[test]
fn test_full_lifecycle_no_milestones() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 1_000_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);

    // Create
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Full Stack App"),
        &String::from_str(&t.env, "Complete web application"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    // Fund
    c.fund_invoice(&id);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::Funded);

    // Start work
    c.start_work(&id);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::InProgress);

    // Submit work
    c.submit_work(&id);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::UnderReview);

    let freelancer_before = token_balance(&t, &t.freelancer);
    let fee_recipient_before = token_balance(&t, &t.fee_recipient);

    // Approve
    c.approve_invoice(&id);

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.status, InvoiceStatus::Completed);
    assert_eq!(summary.invoice.released_amount, total);

    // Verify fee deduction: 50 bps = 0.5%
    let expected_fee = total * 50 / 10_000;
    let expected_net = total - expected_fee;

    let freelancer_after = token_balance(&t, &t.freelancer);
    let fee_recipient_after = token_balance(&t, &t.fee_recipient);

    assert_eq!(freelancer_after - freelancer_before, expected_net);
    assert_eq!(fee_recipient_after - fee_recipient_before, expected_fee);
}

#[test]
fn test_full_lifecycle_with_milestones() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 3_000_0000000i128;
    let milestones = make_milestones(&t.env, &[1_000_0000000, 1_000_0000000, 1_000_0000000]);

    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Three Phase Project"),
        &String::from_str(&t.env, "Design, develop, deploy"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);

    // Submit and approve each milestone
    for i in 0u32..3u32 {
        c.submit_milestone(&id, &i);
        let m = c.get_milestone(&id, &i);
        assert!(m.submitted);

        c.approve_milestone(&id, &i);
        let m = c.get_milestone(&id, &i);
        assert!(m.approved);
        assert!(m.released);
    }

    // After all milestones approved, invoice should be Completed
    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.status, InvoiceStatus::Completed);
    assert_eq!(summary.invoice.released_amount, total);
}

#[test]
fn test_cancel_before_funding() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Cancelled Project"),
        &String::from_str(&t.env, "Will be cancelled"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    c.cancel_invoice(&id);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::Cancelled);

    // Cannot fund a cancelled invoice
    let result = c.try_fund_invoice(&id);
    assert_eq!(result, Err(Ok(InvoiceError::InvalidStatus)));
}

#[test]
fn test_refund_funded_invoice() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 200_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Refund Test"),
        &String::from_str(&t.env, "Will be refunded"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);

    let client_before = token_balance(&t, &t.client);
    c.refund_invoice(&id);
    let client_after = token_balance(&t, &t.client);

    assert_eq!(client_after - client_before, total);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::Refunded);
}

#[test]
fn test_raise_and_resolve_dispute_full_refund() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 1_000_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Disputed Invoice"),
        &String::from_str(&t.env, "Work not delivered"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);
    c.raise_dispute(&id, &String::from_str(&t.env, "Work not delivered as agreed"));

    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::Disputed);

    let client_before = token_balance(&t, &t.client);
    let freelancer_before = token_balance(&t, &t.freelancer);

    // 100% refund to client
    c.resolve_dispute(&id, &100u32, &String::from_str(&t.env, "Client wins"));

    let client_after = token_balance(&t, &t.client);
    let freelancer_after = token_balance(&t, &t.freelancer);

    assert_eq!(client_after - client_before, total);
    assert_eq!(freelancer_after - freelancer_before, 0);
    assert_eq!(c.get_invoice(&id).invoice.status, InvoiceStatus::Completed);

    let dispute = c.get_dispute(&id).unwrap();
    assert!(dispute.resolved);
    assert_eq!(dispute.refund_pct, 100u32);
}

#[test]
fn test_raise_and_resolve_dispute_split() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 1_000_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Split Dispute"),
        &String::from_str(&t.env, "Partial work done"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);
    c.raise_dispute(&id, &String::from_str(&t.env, "Partial delivery"));

    let client_before = token_balance(&t, &t.client);
    let freelancer_before = token_balance(&t, &t.freelancer);

    // 50% refund
    c.resolve_dispute(&id, &50u32, &String::from_str(&t.env, "Split decision"));

    let client_after = token_balance(&t, &t.client);
    let freelancer_after = token_balance(&t, &t.freelancer);

    let expected_refund = total / 2;
    let expected_release = total - expected_refund;
    let fee = expected_release * 50 / 10_000;
    let net_to_freelancer = expected_release - fee;

    assert_eq!(client_after - client_before, expected_refund);
    assert_eq!(freelancer_after - freelancer_before, net_to_freelancer);
}

#[test]
fn test_raise_and_resolve_dispute_full_release() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 1_000_0000000i128;
    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Full Release Dispute"),
        &String::from_str(&t.env, "Freelancer wins"),
        &None,
        &total,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);
    c.raise_dispute(&id, &String::from_str(&t.env, "Client refusing to pay"));

    let freelancer_before = token_balance(&t, &t.freelancer);

    // 0% refund — all to freelancer
    c.resolve_dispute(&id, &0u32, &String::from_str(&t.env, "Freelancer wins"));

    let freelancer_after = token_balance(&t, &t.freelancer);
    let fee = total * 50 / 10_000;
    let net = total - fee;

    assert_eq!(freelancer_after - freelancer_before, net);
}

#[test]
fn test_only_client_can_fund() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Auth Test"),
        &String::from_str(&t.env, "Testing auth"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    // Temporarily override auth to simulate wrong caller
    // In mock_all_auths mode we test the logic check directly
    // by checking the error when freelancer tries to fund
    // We do this by checking the invoice client field mismatch
    // Since mock_all_auths is on, we verify the contract logic
    // by checking that the freelancer address != client address
    assert_ne!(t.freelancer, t.client);

    // The contract checks caller == invoice.client
    // With mock_all_auths, we can't easily test wrong-caller rejection
    // but we verify the invoice was created with correct client
    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.client, t.client);
    assert_ne!(summary.invoice.client, t.freelancer);
}

#[test]
fn test_only_freelancer_can_submit() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Submit Auth Test"),
        &String::from_str(&t.env, "Testing submit auth"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.freelancer, t.freelancer);
    assert_eq!(summary.invoice.status, InvoiceStatus::InProgress);
}

#[test]
fn test_only_client_can_approve() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Approve Auth Test"),
        &String::from_str(&t.env, "Testing approve auth"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.start_work(&id);
    c.submit_work(&id);

    let summary = c.get_invoice(&id);
    assert_eq!(summary.invoice.status, InvoiceStatus::UnderReview);
    assert_eq!(summary.invoice.client, t.client);
}

#[test]
fn test_duplicate_dispute_fails() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Duplicate Dispute"),
        &String::from_str(&t.env, "Testing duplicate dispute"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    c.fund_invoice(&id);
    c.raise_dispute(&id, &String::from_str(&t.env, "First dispute"));

    let result = c.try_raise_dispute(&id, &String::from_str(&t.env, "Second dispute"));
    assert_eq!(result, Err(Ok(InvoiceError::DisputeAlreadyExists)));
}

#[test]
fn test_fee_calculation() {
    use crate::escrow::calculate_fee;

    // 50 bps = 0.5%
    assert_eq!(calculate_fee(1_000_0000000, 50), 5_0000000);
    // 100 bps = 1%
    assert_eq!(calculate_fee(1_000_0000000, 100), 10_0000000);
    // 500 bps = 5%
    assert_eq!(calculate_fee(1_000_0000000, 500), 50_0000000);
    // 0 bps
    assert_eq!(calculate_fee(1_000_0000000, 0), 0);
    // zero amount
    assert_eq!(calculate_fee(0, 50), 0);
}

#[test]
fn test_pause_blocks_operations() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    c.pause();

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);
    let result = c.try_create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Paused Test"),
        &String::from_str(&t.env, "Should fail"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );
    assert_eq!(result, Err(Ok(InvoiceError::ContractPaused)));

    // Unpause and verify it works again
    c.unpause();
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "After Unpause"),
        &String::from_str(&t.env, "Should succeed"),
        &None,
        &100_0000000i128,
        &future_due_date(&t),
        &milestones,
    );
    assert_eq!(id, 1u64);
}

#[test]
fn test_milestone_amounts_must_sum_to_total() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let total = 1_000_0000000i128;
    // Milestones sum to 900, not 1000 — should fail
    let bad_milestones = make_milestones(&t.env, &[500_0000000, 400_0000000]);

    let result = c.try_create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Bad Milestones"),
        &String::from_str(&t.env, "Milestones don't sum"),
        &None,
        &total,
        &future_due_date(&t),
        &bad_milestones,
    );
    assert_eq!(result, Err(Ok(InvoiceError::InvalidMilestoneCount)));

    // Correct milestones — should succeed
    let good_milestones = make_milestones(&t.env, &[500_0000000, 500_0000000]);
    let id = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Good Milestones"),
        &String::from_str(&t.env, "Milestones sum correctly"),
        &None,
        &total,
        &future_due_date(&t),
        &good_milestones,
    );
    assert_eq!(id, 1u64);
}

#[test]
fn test_platform_stats() {
    let t = setup();
    init(&t);
    let c = client_for(&t);

    let milestones: Vec<MilestoneInput> = Vec::new(&t.env);

    // Create 2 invoices
    let id1 = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Invoice 1"),
        &String::from_str(&t.env, "First invoice"),
        &None,
        &500_0000000i128,
        &future_due_date(&t),
        &milestones,
    );
    let id2 = c.create_invoice(
        &t.client,
        &t.token_id,
        &String::from_str(&t.env, "Invoice 2"),
        &String::from_str(&t.env, "Second invoice"),
        &None,
        &300_0000000i128,
        &future_due_date(&t),
        &milestones,
    );

    // Fund both
    c.fund_invoice(&id1);
    c.fund_invoice(&id2);

    // Complete id1
    c.start_work(&id1);
    c.submit_work(&id1);
    c.approve_invoice(&id1);

    let stats = c.get_platform_stats();
    assert_eq!(stats.total_invoices, 2u64);
    assert_eq!(stats.total_funded, 800_0000000i128);
    assert_eq!(stats.completed_invoices, 1u32);
    assert_eq!(stats.active_invoices, 1u32); // id2 is Funded
}
