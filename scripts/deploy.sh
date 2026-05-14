#!/bin/bash
set -e

echo "🚀 Deploying Soroban Invoice Contract to Testnet"
echo ""

# Check if soroban CLI is installed
if ! command -v soroban &> /dev/null; then
    echo "❌ Soroban CLI not found. Install it with:"
    echo "   cargo install --locked soroban-cli --features opt"
    exit 1
fi

# Build the contract
echo "📦 Building contract..."
cd contract
cargo build --target wasm32-unknown-unknown --release
cd ..

# Optimize
echo "⚙️  Optimizing WASM..."
soroban contract optimize \
  --wasm contract/target/wasm32-unknown-unknown/release/soroban_invoice.wasm

# Deploy
echo "🌐 Deploying to testnet..."
CONTRACT_ID=$(soroban contract deploy \
  --wasm contract/target/wasm32-unknown-unknown/release/soroban_invoice.optimized.wasm \
  --source deployer \
  --network testnet)

echo ""
echo "✅ Contract deployed!"
echo "📋 Contract ID: $CONTRACT_ID"
echo ""
echo "Next steps:"
echo "1. Add to frontend/.env:"
echo "   VITE_CONTRACT_ID=$CONTRACT_ID"
echo ""
echo "2. Initialize the contract:"
echo "   ./scripts/invoke.sh initialize"
echo ""
