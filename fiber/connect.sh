#!/usr/bin/env bash
# Connect node A to node B on this machine (both local).
# Usage: ./fiber/connect.sh <from_rpc_port> <to_node_dir>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
addr=$(grep -a -o "/ip4/0.0.0.0/tcp/[0-9]*/p2p/[A-Za-z0-9]*" "$2/fnn.log" | tail -1 | sed 's#0.0.0.0#127.0.0.1#')
[ -n "$addr" ] || { echo "no listen address in $2/fnn.log" >&2; exit 1; }
"$HERE/dist/fnn-cli" -u "http://127.0.0.1:$1" --raw-data peer connect_peer --address "$addr" --save true >/dev/null
echo "connected $1 -> $addr"
