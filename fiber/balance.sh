#!/usr/bin/env bash
# On-chain testnet CKB and address of the hub and every member node.
# A node needs CKB here before it can open or accept a channel:
#   hub ~1002 CKB per member channel, each member ~101 CKB. Faucet: https://faucet.nervos.org
# Usage: ./fiber/balance.sh        (HUB_PORT overrides the hub's RPC port, default 8237)
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
for entry in hub:${HUB_PORT:-8237} ada:8247 bayo:8257 chidi:8267 dami:8277; do
  name="${entry%%:*}"; port="${entry##*:}"
  out=$(python3 "$HERE/node_wallet.py" "$port" 2>&1) || { echo "$name: $out"; continue; }
  printf "%-6s %12s CKB  %s\n" "$name" "${out%% *}" "${out#* }"
done
