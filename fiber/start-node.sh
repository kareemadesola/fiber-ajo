#!/usr/bin/env bash
# Start a local Fiber testnet node.
# Usage: ./fiber/start-node.sh <member>        (folder fiber/nodes/<member>)
#        ./fiber/start-node.sh /path/to/node   (any node folder; its password is ../.password)
# Logs go to <node folder>/fnn.log
set -euo pipefail

NAME="${1:?usage: start-node.sh <member>|<node folder>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
case "$NAME" in
  */*) NODE_DIR="$(cd "$NAME" 2>/dev/null && pwd || echo "$NAME")" ;;
  *)   NODE_DIR="$HERE/nodes/$NAME" ;;
esac
NODES="$(dirname "$NODE_DIR")"
PW_FILE="${FIBER_PASSWORD_FILE:-$NODES/.password}"

[ -d "$NODE_DIR" ] || { echo "No node folder: $NODE_DIR" >&2; exit 1; }

# One local password encrypts both test keys. Never committed.
# Created atomically: write a temp file, then hard-link it into place. `ln` fails if
# the file already exists, so two nodes starting at once can never end up with
# different passwords (that race once made a node's key undecryptable).
if [ ! -f "$PW_FILE" ]; then
  tmp="$(mktemp "$NODES/.password.XXXXXX")"
  chmod 600 "$tmp"
  python3 -c "import secrets;print(secrets.token_urlsafe(24),end='')" > "$tmp"
  ln "$tmp" "$PW_FILE" 2>/dev/null || true
  rm -f "$tmp"
fi
[ -s "$PW_FILE" ] || { echo "Password file missing or empty: $PW_FILE" >&2; exit 1; }

export FIBER_SECRET_KEY_PASSWORD="$(cat "$PW_FILE")"
# Members accept channels by hand (fiber/open-member-channel.sh), so turn auto-accept off.
export FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT="${FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT:-0}"
export RUST_LOG="${RUST_LOG:-info}"

exec "$HERE/dist/fnn" -c "$NODE_DIR/config.yml" -d "$NODE_DIR" >>"$NODE_DIR/fnn.log" 2>&1
