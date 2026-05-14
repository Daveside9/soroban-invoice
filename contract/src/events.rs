use soroban_sdk::{symbol_short, Address, Env};

pub fn invoice_created(env: &Env, invoice_id: u64, freelancer: &Address, client: &Address, total_amount: i128) {
    env.events().publish(
        (symbol_short!("inv_crtd"), invoice_id),
        (freelancer.clone(), client.clone(), total_amount),
    );
}

pub fn invoice_funded(env: &Env, invoice_id: u64, client: &Address, amount: i128) {
    env.events().publish(
        (symbol_short!("inv_fund"), invoice_id),
        (client.clone(), amount),
    );
}

pub fn work_started(env: &Env, invoice_id: u64, freelancer: &Address) {
    env.events().publish(
        (symbol_short!("wrk_strt"), invoice_id),
        freelancer.clone(),
    );
}

pub fn work_submitted(env: &Env, invoice_id: u64, freelancer: &Address) {
    env.events().publish(
        (symbol_short!("wrk_sub"), invoice_id),
        freelancer.clone(),
    );
}

pub fn milestone_submitted(env: &Env, invoice_id: u64, index: u32) {
    env.events().publish(
        (symbol_short!("ms_sub"), invoice_id),
        index,
    );
}

pub fn invoice_approved(env: &Env, invoice_id: u64, amount_released: i128) {
    env.events().publish(
        (symbol_short!("inv_appr"), invoice_id),
        amount_released,
    );
}

pub fn milestone_approved(env: &Env, invoice_id: u64, index: u32, amount: i128) {
    env.events().publish(
        (symbol_short!("ms_appr"), invoice_id),
        (index, amount),
    );
}

pub fn dispute_raised(env: &Env, invoice_id: u64, raised_by: &Address) {
    env.events().publish(
        (symbol_short!("dis_rsd"), invoice_id),
        raised_by.clone(),
    );
}

pub fn dispute_resolved(env: &Env, invoice_id: u64, refund_pct: u32) {
    env.events().publish(
        (symbol_short!("dis_res"), invoice_id),
        refund_pct,
    );
}

pub fn invoice_cancelled(env: &Env, invoice_id: u64) {
    env.events().publish(
        (symbol_short!("inv_cncl"), invoice_id),
        (),
    );
}

pub fn invoice_refunded(env: &Env, invoice_id: u64, amount: i128) {
    env.events().publish(
        (symbol_short!("inv_rfnd"), invoice_id),
        amount,
    );
}
