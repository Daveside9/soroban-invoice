# Soroban Invoice — Decentralized Billing Platform

A decentralized invoice and billing platform built on **Stellar** using **Soroban smart contracts**. Freelancers create on-chain invoices, clients deposit USDC into escrow, and funds release automatically when work is approved — with built-in dispute resolution.

> Built for the [Stellar Wave Program](https://www.drips.network/wave/stellar) on Drips.

---

## Features

- 📄 **On-chain Invoices** — create invoices with title, description, amount, and due date
- 🔒 **USDC Escrow** — client funds are held in the contract until work is approved
- 🪜 **Milestone Payments** — split invoices into multiple stages with per-milestone approval
- ⚖️ **Dispute Resolution** — either party can raise a dispute; admin resolves with a configurable split
- 📊 **Dual Dashboard** — separate views for freelancers and clients
- 💸 **Protocol Fee** — configurable fee (max 5%) deducted on release
- ⏸️ **Emergency Pause** — admin can pause all operations
- 🔗 **Freighter Wallet** — connect and sign transactions directly in the browser

---

## Project Structure

```
soroban-invoice/
├── contract/               # Soroban smart contract (Rust)
│   ├── src/
│   │   ├── lib.rs          # Contract entry point & all functions
│   │   ├── escrow.rs       # Token transfer helpers
│   │   ├── storage.rs      # Storage keys and helpers
│   │   ├── events.rs       # Contract events
│   │   ├── errors.rs       # Custom error types
│   │   ├── types.rs        # Shared data types
│   │   └── tests.rs        # Integration tests
│   └── Cargo.toml
├── frontend/               # React + TypeScript dashboard
│   ├── src/
│   │   ├── components/     # InvoiceCard, MilestoneList, StatusBadge, etc.
│   │   ├── pages/          # Dashboard, FreelancerView, ClientView
│   │   ├── services/       # Stellar SDK integration
│   │   ├── store/          # Zustand wallet state
│   │   ├── styles/         # Global CSS
│   │   └── types/          # TypeScript types
│   └── package.json
├── scripts/                # Deploy and invoke scripts
│   ├── deploy.sh
│   └── invoke.sh
└── docs/
    ├── CONTRACT.md
    └── DEPLOYMENT.md
```

---

## How It Works

### Invoice Lifecycle

```
Draft → Funded → InProgress → UnderReview → Completed
                     ↓
                  Disputed → Completed (via admin resolution)
```

1. **Freelancer** creates an invoice specifying the client, amount, due date, and optional milestones
2. **Client** reviews and funds the invoice — USDC moves into escrow
3. **Freelancer** starts work, then submits when done
4. **Client** approves — funds release to freelancer (minus protocol fee)
5. If there's a disagreement, either party raises a **dispute**
6. **Admin** resolves the dispute with a percentage split

### Milestone Mode

Instead of a single payment, split the invoice into milestones:
- Each milestone has a title and amount
- Milestone amounts must sum to the invoice total
- Freelancer submits each milestone individually
- Client approves and releases funds per milestone
- Invoice completes automatically when all milestones are approved

---

## Getting Started

### Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) + `wasm32-unknown-unknown` target
- [Soroban CLI](https://developers.stellar.org/docs/smart-contracts/getting-started/setup)
- [Node.js](https://nodejs.org/) v18+
- [Freighter Wallet](https://www.freighter.app/) browser extension

### Build the Contract

```bash
cd contract
cargo build --target wasm32-unknown-unknown --release
```

### Run Contract Tests

```bash
cd contract
cargo test
```

### Deploy to Testnet

```bash
cd scripts
chmod +x deploy.sh
./deploy.sh
```

### Run the Frontend

```bash
cd frontend
cp .env.example .env
# Fill in VITE_CONTRACT_ID and VITE_USDC_TOKEN_ID
npm install
npm run dev
```

---

## Contract Functions

| Function | Caller | Description |
|---|---|---|
| `initialize` | Admin | One-time setup |
| `create_invoice` | Freelancer | Create a new invoice |
| `fund_invoice` | Client | Deposit USDC into escrow |
| `start_work` | Freelancer | Mark work as started |
| `submit_work` | Freelancer | Submit all work for review |
| `submit_milestone` | Freelancer | Submit a specific milestone |
| `approve_invoice` | Client | Approve and release all funds |
| `approve_milestone` | Client | Approve and release one milestone |
| `cancel_invoice` | Either | Cancel a draft invoice |
| `refund_invoice` | Client/Admin | Refund escrow to client |
| `raise_dispute` | Either | Open a dispute |
| `resolve_dispute` | Admin | Resolve with a % split |
| `get_invoice` | Anyone | Query invoice + milestones + dispute |
| `get_platform_stats` | Anyone | Aggregate platform statistics |

---

## Contributing

Open issues are tagged and ready for contributors on the [Stellar Wave Program](https://www.drips.network/wave/stellar).

See [docs/CONTRACT.md](docs/CONTRACT.md) for the full contract reference.

---

## License

MIT
