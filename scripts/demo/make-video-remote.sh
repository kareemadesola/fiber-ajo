#!/usr/bin/env bash
# Build docs/video/ajo-demo.mp4 against the Fiber nodes on the hosted server.
# Runs a second Ajo server on the server (port 8091, its own demo group with 30 s rounds and
# its own data folder), tunnels it and the node RPC ports to this machine over SSH, records the
# scripted run locally with Playwright, then stops the demo server. The live demo on port 8090
# keeps running and is not touched.
# Usage: scripts/demo/make-video-remote.sh ajo@SERVER_IP
# Needs locally: ssh access, node with playwright-core + Chromium, ffmpeg; ports 8091 and
# 8237-8277 free here (never start local copies of the nodes).
set -euo pipefail
cd "$(dirname "$0")/../.."
SSH="${1:?usage: $0 ajo@SERVER_IP}"
OUT=docs/video
RAW="$OUT/raw"
STAMP="$(date +%Y%m%d-%H%M%S)"
rm -rf "$RAW"; mkdir -p "$RAW"

# 1. Demo server on the server. Round 1 is set an hour ahead; the video presses Reset, which starts it.
#    AJO_DEMO_KEY is empty for this private, tunnelled server only.
ssh "$SSH" "cd ~/fiber-ajo && mkdir -p data/demo-$STAMP && \
  python3 -c \"import json;g=json.load(open('group.example.json'));g['id']='demo';g['roundEveryMinutes']=0.5;json.dump(g,open('data/demo-$STAMP/config.json','w'))\" && \
  AJO_DATA=data/demo-$STAMP npx tsx src/cli.ts init data/demo-$STAMP/config.json --start \$(date -u -d '+1 hour' +%Y-%m-%dT%H:%M:%SZ) >/dev/null && \
  { AJO_DATA=data/demo-$STAMP AJO_GROUP_CONFIG=data/demo-$STAMP/config.json AJO_DEMO_KEY= HOST=127.0.0.1 PORT=8091 \
  AUTOPAY_EVERY_MS=1500 NODE_CHECK_EVERY_MS=5000 setsid nohup npx tsx src/server.ts > data/demo-$STAMP/server.log 2>&1 < /dev/null & } && echo started"
cleanup() {
  # Stop only the processes started with PORT=8091; the live server (8090) is left alone.
  ssh "$SSH" "for p in \$(pgrep -f 'src/server.ts'); do tr '\0' '\n' < /proc/\$p/environ 2>/dev/null | grep -qx PORT=8091 && kill \$p; done; true" || true
  [[ -n "${TUN:-}" ]] && kill "$TUN" 2>/dev/null || true
}
trap cleanup EXIT

# 2. Tunnel the demo server and the node RPC ports (RPC stays on the server's localhost).
ssh -N -o ExitOnForwardFailure=yes \
  -L 8091:127.0.0.1:8091 -L 8237:127.0.0.1:8237 -L 8247:127.0.0.1:8247 \
  -L 8257:127.0.0.1:8257 -L 8267:127.0.0.1:8267 -L 8277:127.0.0.1:8277 "$SSH" &
TUN=$!
for _ in $(seq 60); do curl -sf http://127.0.0.1:8091/api/state >/dev/null && break; sleep 1; done
curl -sf http://127.0.0.1:8091/api/config

# 3. Record. Dami's node is stopped on the server; the demo server restarts it.
STOP_DAMI_CMD="ssh $SSH \"pkill -f 'fnn -c [^ ]*fiber/nodes/dami/config.yml'\"" \
  node scripts/demo/record.mjs http://127.0.0.1:8091 "$RAW"

webm="$(ls -t "$RAW"/*.webm | head -1)"
# Skip the first moments, before the page has loaded and the title card is drawn.
ffmpeg -y -loglevel error -ss "${VIDEO_TRIM:-1.7}" -i "$webm" \
  -vf "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p" \
  -c:v libx264 -preset slow -crf 20 -movflags +faststart -an "$OUT/ajo-demo.mp4"
echo "Video: $OUT/ajo-demo.mp4 ($(du -h "$OUT/ajo-demo.mp4" | cut -f1))"
