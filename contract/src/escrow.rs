use soroban_sdk::{token, Address, Env};

use crate::storage;
use crate::types::Invoice;

/// Calculate the protocol fee for a given amount and fee rate in basis points.
/// fee = amount * fee_rate_bps / 10_000
pub fn calculate_fee(amount: i128, fee_rate_bps: u32) -> i128 {
    if fee_rate_bps == 0 || amount == 0 {
        return 0;
    }
    amount * (fee_rate_bps as i128) / 10_000
}

/// Transfer `amount` from the contract to the freelancer, deducting the
/// protocol fee which goes to the fee_recipient.
/// Returns the net amount sent to the freelancer.
pub fn release_to_freelancer(env: &Env, invoice: &Invoice, amount: i128) -> i128 {
    let fee_rate = storage::get_fee_rate(env);
    let fee = calculate_fee(amount, fee_rate);
    let net = amount - fee;

    let token_client = token::Client::new(env, &invoice.token);
    let contract_address = env.current_contract_address();

    if net > 0 {
        token_client.transfer(&contract_address, &invoice.freelancer, &net);
    }

    if fee > 0 {
        let fee_recipient = storage::get_fee_recipient(env);
        token_client.transfer(&contract_address, &fee_recipient, &fee);
    }

    net
}

/// Transfer `amount` from the contract back to the client (refund).
pub fn refund_to_client(env: &Env, invoice: &Invoice, amount: i128) {
    if amount <= 0 {
        return;
    }
    let token_client = token::Client::new(env, &invoice.token);
    let contract_address = env.current_contract_address();
    token_client.transfer(&contract_address, &invoice.client, &amount);
}

/// Transfer `amount` from the caller (client) into the contract escrow.
pub fn deposit_to_escrow(env: &Env, from: &Address, token: &Address, amount: i128) {
    let token_client = token::Client::new(env, token);
    let contract_address = env.current_contract_address();
    token_client.transfer(from, &contract_address, &amount);
}
