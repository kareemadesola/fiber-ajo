#!/usr/bin/env bash
# Create a local Fiber testnet node folder (config + fresh key). Never overwrites.
# Usage: ./fiber/new-node.sh <name> <rpc_port>     (p2p port = rpc_port + 1)
#   e.g. ./fiber/new-node.sh hub 8237
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
NAME=$1; RPC=$2; P2P=$((RPC + 1)); D="$HERE/nodes/$NAME"
if [ -f "$D/config.yml" ]; then echo "$NAME already exists ($D), left unchanged"; exit 0; fi
mkdir -p "$D/ckb"
sed -E -e "s#^(  listening_addr: \"/ip4/0.0.0.0/tcp/)[0-9]+\"#\1$P2P\"#" -e "s#^(  listening_addr: \"127.0.0.1:)[0-9]+\"#\1$RPC\"#" \
  "$HERE/nodes/ada/config.yml" > "$D/config.yml"
python3 -c "import secrets;print(secrets.token_hex(32))" > "$D/ckb/key"; chmod 600 "$D/ckb/key"
echo "created $NAME: rpc 127.0.0.1:$RPC, p2p $P2P. Start it with: fiber/start-node.sh $NAME"
