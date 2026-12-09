#!/usr/bin/env bash
# Build docs/video/ajo-demo.mp4: start a fresh demo group (20 s rounds, own data folder),
# record the scripted run with real testnet payments, convert to 1080p MP4.
# Needs: the four member nodes and the hub running with channels open (see README), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT="${DEMO_PORT:-8091}"
OUT=docs/video
RAW="$OUT/raw"
rm -rf "$RAW"; mkdir -p "$RAW"
export AJO_DATA="data/demo-$(date +%Y%m%d-%H%M%S)"

if curl -sf "http://127.0.0.1:$PORT/api/state" >/dev/null; then
  echo "Port $PORT is already in use; stop that process first." >&2; exit 1
fi
# Demo group: same members as group.example.json, 20-second rounds, round 1 after the intro cards.
python3 -c "import json;g=json.load(open('group.example.json'));g['id']='demo';g['roundEveryMinutes']=1/3;json.dump(g,open('$RAW/group.json','w'))"
npx tsx src/cli.ts init "$RAW/group.json" --start "$(date -u -d '+36 seconds' +%Y-%m-%dT%H:%M:%SZ)"
PORT=$PORT AUTOPAY_EVERY_MS=1500 setsid npx tsx src/server.ts > "$RAW/server.log" 2>&1 &
SV=$!
trap 'kill -- -$SV 2>/dev/null || true' EXIT
until curl -sf "http://127.0.0.1:$PORT/api/state" >/dev/null; do sleep 1; done

node scripts/demo/record.mjs "http://127.0.0.1:$PORT" "$RAW"

webm="$(ls -t "$RAW"/*.webm | head -1)"
ffmpeg -y -loglevel error -i "$webm" \
  -vf "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p" \
  -c:v libx264 -preset slow -crf 20 -movflags +faststart -an "$OUT/ajo-demo.mp4"
echo "Video: $OUT/ajo-demo.mp4 ($(du -h "$OUT/ajo-demo.mp4" | cut -f1))"
