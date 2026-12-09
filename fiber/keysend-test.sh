#!/usr/bin/env bash
# Pay a node directly by its public key (keysend, no invoice).
# Usage: ./fiber/keysend-test.sh <from_rpc_port> <to_rpc_port> [amount_shannons]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; C="$HERE/dist/fnn-cli"
FROM="http://127.0.0.1:$1"; TO="http://127.0.0.1:$2"; AMOUNT="${3:-100000000}"
pk=$("$C" -u "$TO" --raw-data info | python3 -c "import json,sys;print(json.load(sys.stdin)['pubkey'])")
t0=$(date +%s.%N)
r=$("$C" -u "$FROM" --raw-data payment send_payment --target-pubkey "$pk" --amount "$AMOUNT" --keysend true)
h=$(echo "$r" | python3 -c "import json,sys;print(json.load(sys.stdin)['payment_hash'])")
for _ in $(seq 1 60); do
  s=$("$C" -u "$FROM" --raw-data payment get_payment --payment-hash "$h" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['status'], d.get('failed_error') or '')")
  case "$s" in Success*|Failed*) break;; esac; sleep 0.5
done
echo "keysend $AMOUNT shannons $1 -> $2: $s ($(python3 -c "print(round($(date +%s.%N)-$t0,2))") s)"
