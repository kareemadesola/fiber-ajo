#!/usr/bin/env bash
# The hub opens a channel to a member. The member accepts with the 100 CKB minimum
# (fnn requires it), then the hub sends the member a starting balance so it can pay
# contributions at once.
#
# Before anything is opened, both wallets are checked: the hub needs the channel amount
# plus fees on-chain, the member needs ~101 CKB. If funding fails, the node's own error
# is shown instead of waiting.
#
# Usage: ./fiber/open-member-channel.sh <member_name> <member_rpc_port> [hub_funding_ckb=1000] [starting_balance_ckb=100]
#   HUB_PORT (default 8237) and HUB_DIR (default fiber/nodes/hub) select the hub node.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; C="$HERE/dist/fnn-cli"
NAME=$1; MPORT=$2; FUND_CKB=${3:-1000}; START_CKB=${4:-100}
HUB_PORT=${HUB_PORT:-8237}; HUB=http://127.0.0.1:$HUB_PORT; M="http://127.0.0.1:$MPORT"
HUB_DIR=${HUB_DIR:-$HERE/nodes/hub}
MEMBER_DIR="$HERE/nodes/$NAME"

# 1. Both wallets must hold enough CKB on-chain, or funding fails silently later.
python3 "$HERE/node_wallet.py" "$HUB_PORT" --min $((FUND_CKB + 2)) >/dev/null || { echo "  (that is the HUB, port $HUB_PORT)" >&2; exit 1; }
python3 "$HERE/node_wallet.py" "$MPORT" --min 101 >/dev/null || { echo "  (that is $NAME)" >&2; exit 1; }

# 2. Skip members that already have a ready channel.
ready=$("$C" -u "$M" --raw-data channel list_channels | python3 -c "import json,sys;print(sum(c['state']['state_name']=='ChannelReady' for c in json.load(sys.stdin)['channels']))")
if [ "$ready" -gt 0 ]; then echo "$NAME: already has a ready channel, nothing to do"; exit 0; fi

# Remember where the logs end, so only errors from this attempt are reported.
log_mark() { [ -f "$1/fnn.log" ] && wc -l < "$1/fnn.log" || echo 0; }
hub_mark=$(log_mark "$HUB_DIR"); mem_mark=$(log_mark "$MEMBER_DIR")
fund_errors() {
  for pair in "$HUB_DIR:$hub_mark" "$MEMBER_DIR:$mem_mark"; do
    d=${pair%%:*}; from=${pair##*:}
    [ -f "$d/fnn.log" ] && tail -n +"$((from + 1))" "$d/fnn.log" | sed 's/\x1b\[[0-9;]*m//g' \
      | grep -a -E "Failed to fund channel|ERROR fnn::fiber::(channel|network)" | sed "s#^ *#  $(basename "$d"): #" | tail -3
  done
}

"$HERE/connect.sh" "$HUB_PORT" "$MEMBER_DIR"; sleep 2
pk=$("$C" -u "$M" --raw-data info | python3 -c "import json,sys;print(json.load(sys.stdin)['pubkey'])")
tmp=$("$C" -u "$HUB" --raw-data channel open_channel --pubkey "$pk" --funding-amount $((FUND_CKB * 100000000)) --public true \
  | python3 -c "import json,sys;print(json.load(sys.stdin)['temporary_channel_id'])")
sleep 2
"$C" -u "$M" --raw-data channel accept_channel --temporary-channel-id "$tmp" --funding-amount 10000000000 >/dev/null
echo "$NAME: accepted; waiting for on-chain confirmation (usually 1-3 min)"

for i in $(seq 1 60); do
  st=$("$C" -u "$M" --raw-data channel list_channels | python3 -c "import json,sys;c=json.load(sys.stdin)['channels'];print(c[0]['state']['state_name'] if c else 'none')")
  if [ "$st" = ChannelReady ]; then
    echo "$NAME: ChannelReady; sending $START_CKB CKB starting balance"
    sleep 3; exec "$HERE/keysend-test.sh" "$HUB_PORT" "$MPORT" $((START_CKB * 100000000))
  fi
  errs=$(fund_errors)
  # The channel vanishing after accept, or a funding error in either log, means it will not open.
  if [ -n "$errs" ] || { [ "$st" = none ] && [ "$i" -ge 6 ]; }; then
    echo "$NAME: channel failed to open." >&2
    [ -n "$errs" ] && echo "$errs" >&2
    echo "  Check balances with fiber/balance.sh; both sides need on-chain CKB." >&2
    exit 1
  fi
  [ $((i % 6)) -eq 0 ] && echo "  ...still $st"
  sleep 5
done
echo "$NAME: still $st after 5 min" >&2; exit 1
