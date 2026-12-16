# Architecture

## Parts

```
 Browser ──HTTP──> Ajo server (Node + Hono, 127.0.0.1:8090)
                    │  Session: group + ledger + engine   (src/session.ts)
                    │  Autopay loop, every 5 s            (src/server.ts)
                    │  Node keeper, every 60 s            (src/nodes.ts)
                    │
                    ├─JSON-RPC─> Ada   fnn :8247 ─┐
                    ├─JSON-RPC─> Bayo  fnn :8257 ─┤ channels
                    ├─JSON-RPC─> Chidi fnn :8267 ─┼──────── Hub fnn :8237 ── CKB testnet (on-chain funding)
                    └─JSON-RPC─> Dami  fnn :8277 ─┘
```

- **Rules** (`src/ajo.ts`) are pure functions with no network and no clock reads, so they are easy to test.
  `recipientOf`, `payersOf` and `dueAt` define the schedule. `contributionState` turns the record into
  paid / paying / failed / due / upcoming. A `paid` record is final, so a later failed retry can never hide it.
- **Engine** (`src/engine.ts`): `pay(round, member)` refuses early rounds and skips paid ones. If an earlier
  attempt is still in flight it asks the node about it instead of sending again. Otherwise it calls
  `send_payment` with `keysend: true` on the payer's node, writes a `pending` record with the payment hash, polls
  `get_payment`, and writes `paid` or `failed`. A failed record has `reason`, a plain sentence from
  `src/reasons.ts`, and `error`, the node's raw text.
- **Record** (`src/store.ts`): `data/ledger.jsonl` is append-only, one JSON line per state change. Nothing is ever
  edited in place.
- **Reset** (`src/session.ts`) rebuilds the group from `group.example.json` with round 1 due now, and keeps the node
  keys it already knows. It moves the record to `data/ledger-<time>.jsonl` and swaps in a new engine without a
  restart. It refuses while a payment is being sent. A payment that finishes after a reset is written to the
  archived file, never to the new cycle.
- **Node keeper** (`src/nodes.ts`) starts any node whose RPC does not answer, through `fiber/start-node.sh`, detached.
  It reconnects the hub to members missing from its `list_peers`, using the address from the member's `fnn.log`.
  fnn does not always redial after a restart.

## Money flow

1. **Setup, on-chain.** The hub funds a 1,000 CKB channel to each member. The member adds 100 CKB, which fnn requires
   from the side that accepts a channel. Then the hub sends each member 100 CKB over the channel, so they can pay.
2. **Each contribution, off-chain.** The payer's node sends a keysend to the recipient's public key. Fiber finds the
   route payer -> hub -> recipient, and the balances in both channels move. The hub forwards the money and keeps
   only a tiny routing fee.
3. **No pot.** At no point does the server or the hub hold the group's money. The server only asks each member's
   node to pay.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/state` | Group, rounds, totals, payment record |
| GET | `/api/balances` | Spendable balance per member |
| GET | `/api/health` | Per member: node up, channel open, balance covers one contribution and a full cycle |
| POST | `/api/rounds/:round/pay/:member` | Pay one contribution now (the Pay button) |
| GET | `/api/config` | Whether Reset needs a key |
| POST | `/api/reset` | New cycle now. Header `x-demo-key` if `AJO_DEMO_KEY` is set and the cycle is still running |

Node RPC URLs never leave the server.

## Hosting

The app needs live Fiber nodes, so it cannot go on a static host. The plan is one small Linux VPS, on testnet only:

1. Clone the repo, run `./setup.sh`, and fund the printed addresses from the faucet.
2. Put `AJO_DEMO_KEY=<something>` in `.env`, so random visitors cannot press Reset.
3. Install `deploy/ajo.service` as a systemd user service with linger enabled. The server then starts at boot and
   restarts on a crash, and it starts the nodes itself.
4. Put Caddy in front (`deploy/Caddyfile`) for HTTPS. Open only ports 80 and 443 (and the Fiber p2p ports if
   outside peers should connect). **Never open the RPC ports 8237-8277**: anyone who can reach a node's RPC can
   spend its money.

## Secrets

Node keys (`fiber/nodes/*/ckb/key`), node data and `fiber/nodes/.password` are ignored by git, and so are `data/`
and `.env`. The git history has been checked: it contains only the nodes' `config.yml` files, which have no keys.
