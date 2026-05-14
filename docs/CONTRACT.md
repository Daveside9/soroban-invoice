# Contract Reference

## Overview

`InvoiceContract` is a Soroban smart contract on Stellar that manages decentralized invoices with USDC escrow, milestone payments, and dispute resolution.

---

## Invoice Lifecycle

```
Draft → Funded → InProgress → UnderReview → Completed
                     ↓
                  Disputed → Completed (admin resolves)
         ↓
      Cancelled (Draft only)
         ↓
      Refunded (Funded/InProgress only)
```

---

## Functions

### Admin

#### `initialize(admin, token, fee_rate, fee_recipient)`
One-time contract setup.

| Param | Type | Description |
|---|---|---|
| `admin` | `Address` | Contract administrator |
| `token` | `Address` | Default payment token (USDC) |
| `fee_rate` | `u32` | Protocol fee in basis points (max 500 = 5%) |
| `fee_recipient` | `Address` | Address that receives protocol fees |

#### `set_fee_rate(fee_rate)` — admin only
Update the protocol fee rate.

#### `set_fee_recipient(recipient)` — admin only
Update the fee recipient address.

#### `pause()` / `unpause()` — admin only
Pause or unpause all state-changing operations.

---

### Invoice Lifecycle

#### `create_invoice(client, token, title, description, total_amount, due_date, milestones)`
Freelancer creates a new invoice. The caller becomes the freelancer.

| Param | Type | Description |
|---|---|---|
| `client` | `Address` | Client who will pay |
| `token` | `Address` | Token contract for payment |
| `title` | `String` | Invoice title (max 64 chars) |
| `description` | `String` | Invoice description (max 256 chars) |
| `total_amount` | `i128` | Total amount in token stroops |
| `due_date` | `u64` | Unix timestamp of due date |
| `milestones` | `Vec<MilestoneInput>` | Optional milestone breakdown |

Returns: `u64` — the new invoice ID.

**Errors:** `NotInitialized`, `ContractPaused`, `TitleTooLong`, `DescriptionTooLong`, `InvalidAmount`, `DueDateInPast`, `InvalidMilestoneCount`

---

#### `fund_invoice(invoice_id)` — client only
Client deposits `total_amount` into escrow. Status: Draft → Funded.

**Errors:** `InvoiceNotFound`, `NotClient`, `InvalidStatus`

---

#### `start_work(invoice_id)` — freelancer only
Freelancer marks work as started. Status: Funded → InProgress.

---

#### `submit_work(invoice_id)` — freelancer only
Freelancer submits all work for review. Status: InProgress → UnderReview.

---

#### `submit_milestone(invoice_id, milestone_index)` — freelancer only
Submit a specific milestone for client review.

---

#### `approve_invoice(invoice_id)` — client only
Client approves and releases all remaining funds. Status: UnderReview → Completed.

---

#### `approve_milestone(invoice_id, milestone_index)` — client only
Client approves a single milestone and releases its funds. If all milestones are approved, invoice becomes Completed.

---

#### `cancel_invoice(invoice_id)` — freelancer or client
Cancel a Draft invoice. No funds have been deposited yet.

---

#### `refund_invoice(invoice_id)` — client or admin
Refund all remaining escrowed funds back to the client. Valid for Funded or InProgress invoices.

---

### Disputes

#### `raise_dispute(invoice_id, reason)` — freelancer or client
Open a dispute on a Funded, InProgress, or UnderReview invoice. Status → Disputed.

| Param | Type | Description |
|---|---|---|
| `reason` | `String` | Description of the dispute |

**Errors:** `DisputeAlreadyExists`, `InvalidStatus`

---

#### `resolve_dispute(invoice_id, refund_pct, resolution)` — admin only
Resolve a dispute by splitting remaining funds.

| Param | Type | Description |
|---|---|---|
| `refund_pct` | `u32` | Percentage (0–100) returned to client |
| `resolution` | `String` | Admin's resolution notes |

`refund_pct = 100` → full refund to client  
`refund_pct = 0` → full release to freelancer  
`refund_pct = 50` → 50/50 split

---

### Queries (read-only)

#### `get_invoice(invoice_id)` → `InvoiceSummary`
Returns the invoice, all milestones, and dispute (if any).

#### `get_freelancer_invoices(freelancer)` → `Vec<u64>`
Returns all invoice IDs created by this freelancer.

#### `get_client_invoices(client)` → `Vec<u64>`
Returns all invoice IDs where this address is the client.

#### `get_milestone(invoice_id, index)` → `Milestone`
Returns a specific milestone.

#### `get_dispute(invoice_id)` → `Option<Dispute>`
Returns the dispute for an invoice, if one exists.

#### `get_platform_stats()` → `PlatformStats`
Returns aggregate statistics across all invoices.

#### `get_admin()` → `Address`
#### `get_token()` → `Address`

---

## Data Types

### `Invoice`
```rust
pub struct Invoice {
    pub id: u64,
    pub freelancer: Address,
    pub client: Address,
    pub token: Address,
    pub title: String,
    pub description: String,
    pub total_amount: i128,
    pub funded_amount: i128,
    pub released_amount: i128,
    pub status: InvoiceStatus,
    pub created_at: u64,
    pub due_date: u64,
    pub milestone_count: u32,
}
```

### `Milestone`
```rust
pub struct Milestone {
    pub invoice_id: u64,
    pub index: u32,
    pub title: String,
    pub amount: i128,
    pub released: bool,
    pub submitted: bool,
    pub approved: bool,
}
```

### `Dispute`
```rust
pub struct Dispute {
    pub invoice_id: u64,
    pub raised_by: Address,
    pub reason: String,
    pub raised_at: u64,
    pub resolved: bool,
    pub resolution: String,
    pub refund_pct: u32,
}
```

### `PlatformStats`
```rust
pub struct PlatformStats {
    pub total_invoices: u64,
    pub total_funded: i128,
    pub total_released: i128,
    pub active_invoices: u32,
    pub completed_invoices: u32,
    pub disputed_invoices: u32,
}
```

---

## Events

| Symbol | Topic | Data | Emitted When |
|---|---|---|---|
| `inv_crtd` | `(inv_crtd, invoice_id)` | `(freelancer, client, total_amount)` | Invoice created |
| `inv_fund` | `(inv_fund, invoice_id)` | `(client, amount)` | Invoice funded |
| `wrk_strt` | `(wrk_strt, invoice_id)` | `freelancer` | Work started |
| `wrk_sub`  | `(wrk_sub, invoice_id)` | `freelancer` | Work submitted |
| `ms_sub`   | `(ms_sub, invoice_id)` | `index` | Milestone submitted |
| `inv_appr` | `(inv_appr, invoice_id)` | `amount_released` | Invoice approved |
| `ms_appr`  | `(ms_appr, invoice_id)` | `(index, amount)` | Milestone approved |
| `dis_rsd`  | `(dis_rsd, invoice_id)` | `raised_by` | Dispute raised |
| `dis_res`  | `(dis_res, invoice_id)` | `refund_pct` | Dispute resolved |
| `inv_cncl` | `(inv_cncl, invoice_id)` | `()` | Invoice cancelled |
| `inv_rfnd` | `(inv_rfnd, invoice_id)` | `amount` | Invoice refunded |

---

## Error Codes

| Code | Name | Description |
|---|---|---|
| 1 | `AlreadyInitialized` | Contract already initialized |
| 2 | `NotInitialized` | Contract not yet initialized |
| 3 | `NotAdmin` | Caller is not the admin |
| 4 | `NotFreelancer` | Caller is not the freelancer |
| 5 | `NotClient` | Caller is not the client |
| 6 | `NotParty` | Caller is neither freelancer nor client |
| 7 | `InvoiceNotFound` | No invoice with this ID |
| 8 | `InvalidStatus` | Operation not valid for current status |
| 9 | `InvalidAmount` | Amount must be greater than zero |
| 10 | `InvalidDuration` | Invalid time parameters |
| 11 | `AlreadyFunded` | Invoice already funded |
| 12 | `NotFunded` | Invoice not yet funded |
| 13 | `MilestoneNotFound` | Milestone index out of range |
| 14 | `MilestoneAlreadyApproved` | Milestone already approved |
| 15 | `MilestoneNotSubmitted` | Milestone not yet submitted |
| 16 | `DisputeAlreadyExists` | Dispute already open |
| 17 | `DisputeNotFound` | No dispute for this invoice |
| 18 | `DisputeAlreadyResolved` | Dispute already resolved |
| 19 | `InvalidFeeRate` | Fee rate exceeds maximum (500 bps) |
| 20 | `ContractPaused` | Contract is paused |
| 21 | `TitleTooLong` | Title exceeds 64 characters |
| 22 | `DescriptionTooLong` | Description exceeds 256 characters |
| 23 | `InvalidMilestoneCount` | Milestone amounts don't sum to total |
| 24 | `DueDateInPast` | Due date must be in the future |
| 25 | `InvalidRefundPct` | Refund percentage must be 0–100 |

---

## Fee Calculation

```
fee = amount * fee_rate_bps / 10_000
net_to_freelancer = amount - fee
```

Example with 50 bps (0.5%):
- Invoice: 1,000 USDC
- Fee: 5 USDC → fee_recipient
- Net: 995 USDC → freelancer
