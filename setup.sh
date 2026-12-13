#!/usr/bin/env bash
# One-command setup for Ajo over Fiber on a new Linux or macOS machine (testnet only).
#
#   ./setup.sh
#
# What it does, and it is safe to run again (it never overwrites a node or a key):
#   1. npm install
#   2. downloads Fiber fnn v0.10.1 into fiber/dist/ if it is not there
#   3. creates the hub and the four member nodes (fresh keys, in fiber/nodes/)
#   4. starts any node that is not running
#   5. prints every node's testnet address and balance, and what to claim from the faucet
#   6. opens each member's channel with the hub, once the wallets are funded
# Then run: npm start   (and open http://127.0.0.1:8090)
set -euo pipefail
cd "$(dirname "$0")"
FNN_VERSION=v0.10.1

echo "== 1. npm install"
npm install --no-fund --no-audit

echo "== 2. Fiber node software"
if [ -x fiber/dist/fnn ]; then
  echo "fiber/dist/fnn present: $(fiber/dist/fnn --version 2>/dev/null | head -1)"
else
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) asset=x86_64-linux-portable ;;
    Linux-aarch64) asset=aarch64-linux-portable ;;
    Darwin-x86_64) asset=x86_64-darwin-portable ;;
    Darwin-arm64) asset=aarch64-darwin-portable ;;
    *) echo "No fnn build for $(uname -s)-$(uname -m). On Windows use WSL." >&2; exit 1 ;;
  esac
  rm -f fiber/dist 2>/dev/null || true   # an old symlink
  mkdir -p fiber/dist
  url="https://github.com/nervosnetwork/fiber/releases/download/$FNN_VERSION/fnn_$FNN_VERSION-$asset.tar.gz"
  echo "downloading $url"
  curl -fL "$url" | tar xz -C fiber/dist
fi

echo "== 3. Node folders (existing ones are left alone)"
[ -f fiber/nodes/hub/config.yml ] || [ -n "${HUB_DIR:-}" ] || fiber/new-node.sh hub 8237
port=8247
for m in ada bayo chidi dami; do fiber/new-node.sh "$m" "$port"; port=$((port + 10)); done

echo "== 4. Start nodes"
HUB_DIR=${HUB_DIR:-$PWD/fiber/nodes/hub}
rpc_up() { curl -s -m 2 -o /dev/null -X POST -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[{}]}' "http://127.0.0.1:$1"; }
start() { # <dir> <port>
  if rpc_up "$2"; then echo "$(basename "$1") already running"; return; fi
  (setsid nohup fiber/start-node.sh "$1" >/dev/null 2>&1 &) 2>/dev/null || nohup fiber/start-node.sh "$1" >/dev/null 2>&1 &
  for _ in $(seq 30); do rpc_up "$2" && { echo "$(basename "$1") started"; return; }; sleep 1; done
  echo "$(basename "$1") did not start; see $1/fnn.log" >&2; exit 1
}
start "$HUB_DIR" "${HUB_PORT:-8237}"
port=8247
for m in ada bayo chidi dami; do start "$PWD/fiber/nodes/$m" "$port"; port=$((port + 10)); done

echo "== 5. Wallets"
fiber/balance.sh || true
cat <<'EOF'

Each node needs testnet CKB on-chain (free: https://faucet.nervos.org, paste each address above):
  hub      about 4,010 CKB  (1,000 CKB per member channel, plus fees)
  members  about 101 CKB each
EOF

echo "== 6. Channels"
read -r -p "Are all wallets funded? Open the member channels now? [y/N] " ok
if [[ "$ok" =~ ^[Yy] ]]; then
  port=8247
  for m in ada bayo chidi dami; do HUB_DIR="$HUB_DIR" fiber/open-member-channel.sh "$m" "$port"; port=$((port + 10)); done
  npm run -s ajo -- init group.example.json --start now
  echo; echo "Done. Run: npm start   then open http://127.0.0.1:8090"
else
  echo "Fund them, then run ./setup.sh again (finished steps are skipped)."
fi
