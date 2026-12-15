#!/usr/bin/env bash
# Deploy the Ajo demo to the server (after deploy/provision.sh).
#
#   deploy/push.sh <ip>                 update the code and restart the app
#   deploy/push.sh <ip> --move-nodes    first time: also MOVE the funded Fiber nodes from this machine
#
# --move-nodes stops the local Ajo server and the five local nodes first. A node must never run in
# two places at once: both copies would sign channel updates with the same key and one would be wrong.
# The local node folders are left in place (as a backup); do not start them again.
#
# Site address: https://ajo.<ip with dashes>.sslip.io (free DNS name that points at the IP).
set -euo pipefail
cd "$(dirname "$0")/.."
IP=${1:?usage: deploy/push.sh <ip> [--move-nodes]}
MOVE=${2:-}
SSH="ssh -o StrictHostKeyChecking=accept-new"
APP=/home/ajo/fiber-ajo
SITE="ajo.${IP//./-}.sslip.io"
LOCAL_HUB=${HUB_DIR:-$(sed -n 's/^HUB_DIR=//p' .env 2>/dev/null)}

echo "== code"
rsync -az --delete -e "$SSH" \
  --exclude node_modules --exclude data --exclude .env --exclude fiber/dist --exclude 'fiber/nodes' \
  --exclude 'fiber/hub-node' --exclude docs/video/raw --exclude .playwright-mcp --exclude .git \
  ./ "ajo@$IP:$APP/"

if [ "$MOVE" = "--move-nodes" ]; then
  echo "== stopping the local Ajo server and Fiber nodes"
  pkill -f "[t]sx src/server.ts" || true
  for d in fiber/nodes/ada fiber/nodes/bayo fiber/nodes/chidi fiber/nodes/dami "$LOCAL_HUB"; do
    pid=$(ps -C fnn -o pid=,args= | awk -v d="$(cd "$d" && pwd)/config.yml" '$0 ~ "/fnn -c " && index($0, d) {print $1}')
    [ -n "$pid" ] && kill $pid && echo "stopped $(basename "$d") ($pid)"
  done
  sleep 5
  if ps -eo args= | grep -q "[f]nn -c"; then
    ps -eo args= | grep "[f]nn -c" | grep -E "fiber-ajo/fiber/nodes|$LOCAL_HUB" && { echo "a node is still running; stop it first" >&2; exit 1; }
  fi
  echo "== copying node folders (keys travel only over SSH)"
  rsync -az -e "$SSH" --exclude '*.log' fiber/nodes/ "ajo@$IP:$APP/fiber/nodes/"
  $SSH "ajo@$IP" "mkdir -p $APP/fiber/hub-node"
  rsync -az -e "$SSH" --exclude '*.log' "$LOCAL_HUB/" "ajo@$IP:$APP/fiber/hub-node/hub/"
  rsync -az -e "$SSH" "$(dirname "$LOCAL_HUB")/.password" "ajo@$IP:$APP/fiber/hub-node/.password"
  # The listen line in fnn.log is what the server uses to reconnect peers; fresh logs are written on start.
fi

echo "== install and start on the server"
$SSH "ajo@$IP" "bash -s" <<EOF
set -euo pipefail
cd $APP
if [ ! -x fiber/dist/fnn ]; then
  rm -f fiber/dist; mkdir -p fiber/dist
  case "\$(uname -m)" in aarch64) arch=aarch64 ;; *) arch=x86_64 ;; esac   # Hetzner CAX = Arm
  curl -fsSL "https://github.com/nervosnetwork/fiber/releases/download/v0.10.1/fnn_v0.10.1-\$arch-linux-portable.tar.gz" | tar xz -C fiber/dist
fi
if [ ! -f .env ]; then
  key=\$(python3 -c "import secrets;print(secrets.token_urlsafe(9))")
  printf 'HUB_DIR=$APP/fiber/hub-node/hub\nAJO_DEMO_KEY=%s\n' "\$key" > .env
  chmod 600 .env
fi
npm ci --no-fund --no-audit --silent
mkdir -p ~/.config/systemd/user
sed "s#%h/fiber-ajo#$APP#" deploy/ajo.service > ~/.config/systemd/user/ajo.service
export XDG_RUNTIME_DIR=/run/user/\$(id -u)
systemctl --user daemon-reload
systemctl --user enable ajo >/dev/null
systemctl --user restart ajo
sleep 8
curl -sf -o /dev/null http://127.0.0.1:8090/api/state && echo "app is up on the server"
EOF

echo "== HTTPS (Caddy)"
$SSH "root@$IP" "printf '%s {\n\treverse_proxy 127.0.0.1:8090\n}\n' '$SITE' > /etc/caddy/Caddyfile && systemctl reload caddy"
echo
echo "Site: https://$SITE"
echo "Demo key for Reset: ssh ajo@$IP 'grep AJO_DEMO_KEY ~/fiber-ajo/.env'"
