#!/usr/bin/env bash
# The hub opens a channel to a member. The member accepts with the 100 CKB minimum
# (fnn requires it, so the member needs ~101 CKB on-chain: see fiber/balance.sh), then
# the hub sends the member a starting balance so it can pay contributions at once.
# Usage: ./fiber/open-member-channel.sh <member_name> <member_rpc_port> [hub_funding_ckb=1000] [starting_balance_ckb=100]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; C="$HERE/dist/fnn-cli"
HUB=http://127.0.0.1:8237; NAME=$1; M="http://127.0.0.1:$2"; FUND=$(( ${3:-1000} * 100000000 ))
"$HERE/connect.sh" 8237 "$HERE/nodes/$NAME"; sleep 2
pk=$("$C" -u "$M" --raw-data info | python3 -c "import json,sys;print(json.load(sys.stdin)['pubkey'])")
tmp=$("$C" -u "$HUB" --raw-data channel open_channel --pubkey "$pk" --funding-amount "$FUND" --public true \
  | python3 -c "import json,sys;print(json.load(sys.stdin)['temporary_channel_id'])")
sleep 2
"$C" -u "$M" --raw-data channel accept_channel --temporary-channel-id "$tmp" --funding-amount 10000000000 >/dev/null
echo "$NAME: accepted; waiting for on-chain confirmation"
for _ in $(seq 1 60); do
  st=$("$C" -u "$M" --raw-data channel list_channels | python3 -c "import json,sys;c=json.load(sys.stdin)['channels'];print(c[0]['state']['state_name'] if c else 'none')")
  if [ "$st" = ChannelReady ]; then
    echo "$NAME: ChannelReady; sending ${4:-100} CKB starting balance"
    sleep 3; exec "$HERE/keysend-test.sh" 8237 "$2" $(( ${4:-100} * 100000000 ))
  fi
  sleep 5
done
echo "$NAME: still $st after 5 min" >&2; exit 1
