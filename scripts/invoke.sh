#!/bin/bash
set -e

# Usage: ./invoke.sh <function> [args...]
# Example: ./invoke.sh initialize
# Example: ./invoke.sh get_platform_stats

CONTRACT_ID="${VITE_CONTRACT_ID:-}"
NETWORK="${STELLAR_NETWORK:-testnet}"
SOURCE="${STELLAR_SOURCE:-deployer}"

if [ -z "$CONTRACT_ID" ]; then
    echo "❌ CONTRACT_ID not set. Export VITE_CONTRACT_ID or set it in .env"
    exit 1
fi

FUNCTION="${1:-}"
if [ -z "$FUNCTION" ]; then
    echo "Usage: ./invoke.sh <function> [args...]"
    echo ""
    echo "Available functions:"
    echo "  initialize          -- Set up the contract"
    echo "  get_platform_stats  -- View aggregate stats"
    echo "  get_invoice         -- View a specific invoice"
    echo "  pause               -- Pause the contract"
    echo "  unpause             -- Unpause the contract"
    exit 1
fi

shift

soroban contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  -- "$FUNCTION" "$@"
