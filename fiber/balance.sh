#!/usr/bin/env bash
# On-chain testnet CKB balance + funding address of each local node.
# Usage: ./fiber/balance.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
RPC="${CKB_RPC:-https://testnet.ckbapp.dev/}"
for entry in hub:8237 shop:8227 ada:8247 bayo:8257 chidi:8267 dami:8277; do
  name="${entry%%:*}"; port="${entry##*:}"
  lock=$("$HERE/dist/fnn-cli" -u "http://127.0.0.1:$port" --raw-data info 2>/dev/null \
    | python3 -c "import json,sys;print(json.dumps(json.load(sys.stdin)['default_funding_lock_script']))") || { echo "$name: node down"; continue; }
  addr=$(echo "$lock" | python3 -c "import json,sys;l=json.load(sys.stdin);print(l['code_hash'],l['hash_type'],l['args'])" | xargs python3 "$HERE/ckb_address.py")
  body="{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"get_cells_capacity\",\"params\":[{\"script\":$lock,\"script_type\":\"lock\"}]}"
  ckb=$(curl -s -X POST "$RPC" -H 'content-type: application/json' -d "$body" \
    | python3 -c "import json,sys;r=json.load(sys.stdin).get('result');print(int(r['capacity'],16)/1e8 if r else 0)")
  printf "%-6s %10s CKB  %s\n" "$name" "$ckb" "$addr"
done
