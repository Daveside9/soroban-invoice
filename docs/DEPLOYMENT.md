# Deployment Guide

## Prerequisites

1. **Rust + WASM target**
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32-unknown-unknown
```

2. **Soroban CLI**
```bash
cargo install --locked soroban-cli --features opt
```

3. **Node.js v18+** — for the frontend

4. **Freighter Wallet** — browser extension at https://freighter.app

---

## Build the Contract

```bash
cd soroban-invoice/contract
cargo build --target wasm32-unknown-unknown --release
```

Optimize the WASM binary:
```bash
soroban contract optimize \
  --wasm target/wasm32-unknown-unknown/release/soroban_invoice.wasm
```

---

## Deploy to Testnet

### 1. Generate a deployer identity
```bash
soroban keys generate deployer --network testnet
soroban keys address deployer
```

### 2. Fund the deployer
Visit [Stellar Friendbot](https://friendbot.stellar.org/?addr=YOUR_ADDRESS) or run:
```bash
curl "https://friendbot.stellar.org?addr=$(soroban keys address deployer)"
```

### 3. Deploy
```bash
soroban contract deploy \
  --wasm contract/target/wasm32-unknown-unknown/release/soroban_invoice.optimized.wasm \
  --source deployer \
  --network testnet
```

Copy the returned **Contract ID**.

### 4. Initialize the contract
```bash
soroban contract invoke \
  --id $CONTRACT_ID \
  --source deployer \
  --network testnet \
  -- initialize \
  --admin $(soroban keys address deployer) \
  --token $USDC_CONTRACT_ID \
  --fee_rate 50 \
  --fee_recipient $(soroban keys address deployer)
```

> **USDC on Testnet:** Use the Circle USDC testnet contract or deploy a test token.

---

## Run the Frontend

```bash
cd soroban-invoice/frontend
cp .env.example .env
```

Edit `.env`:
```env
VITE_CONTRACT_ID=C...          # from deploy step
VITE_USDC_TOKEN_ID=C...        # USDC contract address
VITE_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
VITE_NETWORK_PASSPHRASE=Test SDF Network ; September 2015
```

```bash
npm install
npm run dev
```

Open http://localhost:5173 and connect Freighter.

---

## Create a Test Invoice (CLI)

```bash
# As freelancer — create invoice
soroban contract invoke \
  --id $CONTRACT_ID \
  --source freelancer \
  --network testnet \
  -- create_invoice \
  --client $CLIENT_ADDRESS \
  --token $USDC_CONTRACT_ID \
  --title "Website Redesign" \
  --description "Full stack web application" \
  --total_amount 1000000000 \
  --due_date 1800000000 \
  --milestones '[]'

# As client — fund invoice
soroban contract invoke \
  --id $CONTRACT_ID \
  --source client \
  --network testnet \
  -- fund_invoice \
  --invoice_id 1
```

---

## Deploy to Mainnet

> ⚠️ **Read the security checklist before deploying to mainnet.**

### Network passphrase
```
Public Global Stellar Network ; September 2015
```

### Steps
1. Generate a **new** deployer key — never reuse testnet keys
2. Fund with real XLM (minimum ~5 XLM for deployment)
3. Update `.env`:
```env
VITE_STELLAR_NETWORK=mainnet
VITE_SOROBAN_RPC_URL=https://mainnet.sorobanrpc.com
VITE_NETWORK_PASSPHRASE=Public Global Stellar Network ; September 2015
```
4. Deploy using `--network mainnet`
5. Use the real USDC contract: `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75`

### Security Checklist
- [ ] Contract tests pass with `cargo test`
- [ ] Admin key is a hardware wallet or multisig
- [ ] Fee rate reviewed and confirmed
- [ ] Fee recipient address is correct and accessible
- [ ] Contract ID saved and backed up
- [ ] Frontend `.env` uses mainnet values only
- [ ] Freighter set to Mainnet before testing
- [ ] Tested full lifecycle on testnet first
- [ ] No private keys committed to git

---

## Verify on Stellar Explorer

- **Testnet:** https://stellar.expert/explorer/testnet/contract/$CONTRACT_ID
- **Mainnet:** https://stellar.expert/explorer/public/contract/$CONTRACT_ID
