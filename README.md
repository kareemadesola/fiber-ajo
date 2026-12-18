<div align="center">

# Ajo over Fiber

![tests](https://img.shields.io/badge/tests-16%20passing-2FA46A)
![network](https://img.shields.io/badge/network-Fiber%20(CKB)%20testnet-FFCC33)
![fnn](https://img.shields.io/badge/fnn-v0.10.1-5BA4FF)
[![live](https://img.shields.io/badge/live-ajo.5--222--130--207.sslip.io-2FA46A)](https://ajo.5-222-130-207.sslip.io)
![stack](https://img.shields.io/badge/TypeScript%20·%20Node%2022%20·%20Hono-1f1f23)

### Savings circles across borders. **Every member pays the recipient directly. Nobody holds the pot.**

An ajo (esusu, susu, chama) is a rotating savings group: everyone pays in each round and one member takes the
whole pot, in turn, until everyone has had theirs. Today it runs on trust in one collector who holds the cash, and
when members live in Nigeria, the UK, Canada and Ghana, every contribution pays transfer fees. Ajo over Fiber sends
each contribution **straight from the payer's Fiber wallet to that round's recipient**, keeps the schedule, pays for
members who turn on autopay, explains every failure in plain words, and keeps a record anyone can check against the
nodes. Running on the **real Fiber testnet**.

**[Live demo](https://ajo.5-222-130-207.sslip.io)** · **[Watch the demo](https://youtu.be/F24AkdBLTyE)** · **[Verify it yourself](#verify-it-yourself)** · **[What is real](#whats-real-vs-simulated--the-honesty-table)** · **[Run it locally](#run-it-locally)**

Built for **Show Me the Use Case: the Fiber Network Product Hackathon** (December 2026).

</div>

---

## Demo

*About three minutes, on the live testnet with no edits to the payments. A fresh cycle starts from the page. Two
members pay by autopay within seconds, and every payment lands in the record with its Fiber payment hash. Then we
stop a member's Fiber node for real: the payment fails with a plain-language reason, the Outstanding panel shows who
owes whom, and the server restarts the node by itself. The cycle runs to the end (everyone paid 30 CKB and received
30 CKB), and the last scene shows live answers from the nodes themselves.*

Video: [YouTube](https://youtu.be/F24AkdBLTyE), or [docs/video/ajo-demo.mp4](docs/video/ajo-demo.mp4) (1080p, 3 min 50 s, captions and voice-over). Narration script:
[docs/video/narration.md](docs/video/narration.md).

| Start a fresh cycle | A round in progress | A real failure, explained | Who owes whom | Live from the nodes |
|---|---|---|---|---|
| ![reset](docs/screenshots/01-reset.png) | ![round](docs/screenshots/02-round-and-record.png) | ![failure](docs/screenshots/03-failure-reason.png) | ![outstanding](docs/screenshots/04-outstanding-and-record.png) | ![nodes](docs/screenshots/05-under-the-hood.png) |

---

## Table of contents

- [The problem](#the-problem)
- [What Ajo over Fiber is](#what-ajo-over-fiber-is)
- [Verify it yourself](#verify-it-yourself)
- [Real testnet proof](#real-testnet-proof)
- [Architecture](#architecture)
- [How one contribution is paid](#how-one-contribution-is-paid)
- [Failures in plain words](#failures-in-plain-words)
- [Engineering decisions and the hard problems](#engineering-decisions-and-the-hard-problems)
- [API](#api)
- [What's real vs simulated: the honesty table](#whats-real-vs-simulated--the-honesty-table)
- [Tech stack and project layout](#tech-stack-and-project-layout)
- [Run it locally](#run-it-locally)
- [Demo walkthrough for judges](#demo-walkthrough-for-judges)
- [Tests](#tests)
- [Docs](#docs)

---

## The problem

Millions of people save in rotating groups. The model works because it is simple, and it breaks for two reasons:

- **One person holds everyone's money.** Each round a collector gathers the cash and hands it on. If the collector
  delays, disappears or makes a mistake, the group has no record to point to.
- **Borders make every contribution expensive.** A family group spread over Lagos, London, Toronto and Accra pays
  international transfer fees on every contribution, every round, and waits days for money to arrive.

Fiber fits this exactly: payments are small, frequent, fast and cheap, and they go from one wallet to another with
no one in the middle holding the funds.

## What Ajo over Fiber is

A small payment engine and a shared status page for one savings group:

<div align="center">

**`RESET → ROUND DUE → AUTOPAY → PAY BY HAND → FAILURE EXPLAINED → NEXT ROUND`**

</div>

1. **A group** has members, a contribution (10 CKB in the demo), a payout order and a round length (2 minutes in the
   demo, 30 seconds in the video).
2. **Each round** one member is the recipient and every other member owes them one contribution. With four members the
   pot is 30 CKB; after four rounds everyone has paid 30 and received 30.
3. **Autopay members** are paid for automatically the moment a round is due (the server checks every 5 seconds).
4. **Manual members** press **Pay** on the page. In the demo, Dami does this, so the page shows a late payer.
5. **Every payment** is a Fiber keysend from the payer's own node to the recipient's node. The record shows round,
   payer, recipient, amount, time, status and the payment hash.
6. **Failures** say why in plain words, and the **Outstanding** panel shows who owes whom and how late.
7. **Reset demo** starts a clean cycle from the page, with no terminal. When hosted, a running cycle is protected by a demo key; once a cycle is over, anyone can start the next one.

## Verify it yourself

Every claim is checkable on the machine that runs the nodes:

```bash
npm run ajo -- check          # each member: node up, channel open, balance covers a contribution
npm run ajo -- status         # every round and contribution, with payment hashes

# Look up any hash from the record on the payer's own node (ports: Ada 8247, Bayo 8257, Chidi 8267, Dami 8277)
curl -s -X POST -H 'content-type: application/json' http://127.0.0.1:8257 \
  -d '{"jsonrpc":"2.0","id":1,"method":"get_payment","params":[{"payment_hash":"<hash>"}]}'
# → "status":"Success"
```

And through the app's own API:

```bash
curl http://127.0.0.1:8090/api/health   # per member: readyChannels, spendable, needed for a full cycle
curl http://127.0.0.1:8090/api/state    # rounds, totals and every payment attempt with its hash
```

## Real testnet proof

A contribution paid by Bayo to Ada in round 1, settled over a real funded channel route (Bayo, hub, Ada) between
`nervos/fiber` v0.10.1 nodes, and looked up on Bayo's node with `get_payment` (checked again on 15 Dec 2026):

```
payment_hash: 0xae803e01bc18f5481e6f04d698339f94ce136379b3fdd1d342ee6438d6dd58bf
status:       Success
```

The video's final scene shows the same check live: `node_info` on all five nodes, Ada's `ChannelReady` channel, and
`get_payment` returning `Success` for a hash taken from the record.

## Architecture

Money moves member to member. The server only asks each member's own node to pay; it never holds funds.

```mermaid
flowchart LR
    PAGE["Status page<br/>public/ (no framework)"] -->|"JSON API"| SERVER{"Ajo server, src/server.ts<br/>schedule · autopay every 5 s<br/>append-only record · Reset"}
    SERVER -->|"send_payment (keysend)<br/>get_payment · list_channels<br/>RPC on 127.0.0.1 only"| ADA["Ada's node :8247"]
    SERVER --> BAYO["Bayo's node :8257"]
    SERVER --> CHIDI["Chidi's node :8267"]
    SERVER --> DAMI["Dami's node :8277"]
    ADA <-->|"channel"| HUB(("Hub :8237<br/>routes only"))
    BAYO <-->|"channel"| HUB
    CHIDI <-->|"channel"| HUB
    DAMI <-->|"channel"| HUB
    HUB --- CKB[("CKB testnet<br/>on-chain channel funding")]
    KEEPER["Node keeper, src/nodes.ts<br/>starts nodes, reconnects the hub"] -.-> HUB
```

- **Rules** (`src/ajo.ts`) are pure functions with no network and no clock reads: who receives each round, who owes,
  what is due, totals. A `paid` record is final, so a later failed retry can never hide it.
- **Engine** (`src/engine.ts`) makes each payment through the payer's node and records every state change.
- **Record** (`src/store.ts`) is an append-only file, one JSON line per state change, never edited in place.
- **Node keeper** (`src/nodes.ts`) starts any node that is down and reconnects the hub to members it lost, every
  minute. Nobody starts a node in a terminal.
- **Node RPC never leaves the machine.** Ports 8237 to 8277 listen on 127.0.0.1 only, and member RPC URLs are never
  sent to the page.

More: [ARCHITECTURE.md](ARCHITECTURE.md).

## How one contribution is paid

`engine.pay(round, member)` runs these steps in order. It is safe to call twice:

| # | Step | If it fails |
|---|---|---|
| 1 | The round is due (`now >= startAt + (round - 1) x interval`) | refused: never pays early |
| 2 | This member is a payer in this round, not the recipient | refused |
| 3 | No `paid` record exists for (round, member) | skipped: never pays twice |
| 4 | An earlier attempt still in flight is checked with `get_payment`, not resent | resolved to paid or failed |
| 5 | `send_payment` with `keysend: true` to the recipient's public key, from the payer's node | `failed` with a reason |
| 6 | A `pending` record is written with the payment hash at once | |
| 7 | `get_payment` is polled until `Success` or `Failed` | `failed` with the node's error and a plain reason |
| 8 | A `paid` record is written with the same hash | |

Amounts are integers in shannons (1 CKB = 100,000,000) using BigInt, end to end.

## Failures in plain words

The reasons were matched against real errors from fnn v0.10.1 nodes, not guessed. The raw error is always kept in
the record, one click away:

| Real node error (shortened) | What the member sees |
|---|---|
| `fetch failed` | This member's wallet node is offline. Start the Fiber nodes and try again. |
| `Failed to build route, Insufficient balance: max outbound liquidity 0 ...` | This member has no open channel with money in it. Open or top up their channel. |
| `Failed to build route, Insufficient balance: max outbound liquidity 7887900000 ...` | Not enough balance in this member's channel. |
| `Failed to build route, PathFind error: no path found` | No payment route to the recipient. Check that channels are open. |
| `The operation was aborted due to timeout` | The payment took too long. Try again. |

## Engineering decisions and the hard problems

What testnet taught us, and the choices we would defend:

- **Keysend, not invoices.** A contribution is a scheduled push from payer to recipient. Invoices would need the
  recipient online to create one every round. Keysend pays a public key directly, and the node returns the payment
  hash we track.
- **A channel acceptor must put in 100 CKB.** fnn rejects a channel where the accepting side funds 0 ("funding amount
  (0) should be >= 10000000000"). Every member therefore needs about 101 CKB on-chain before the hub can open their
  channel. `fiber/open-member-channel.sh` checks both wallets before it starts, and shows the node's own error if
  funding fails.
- **Opening channels in parallel fails.** The hub spends one cell per funding transaction, so opening four channels at
  once gave "capacity not enough". Channels are opened one at a time.
- **Nodes do not always redial peers after a restart.** After a reboot the hub sometimes lost its members and every
  payment had "no path". The node keeper reads each member's listen address from its `fnn.log` (fnn's `node_info`
  has no addresses) and reconnects the hub. It also restarts nodes, which the video shows live.
- **Re-running setup while the server ran replayed rounds early.** A teammate's screenshot showed round 2 and 3
  contributions paid before those rounds started: a new group had been created while the server kept the old
  schedule and record. Now the engine refuses to pay a round before it is due, and both `init` and Reset start an
  empty record.
- **A reset must not lose money in flight.** Reset refuses while a payment is being sent. The old record is moved
  aside, not deleted, and a payment that finishes after the move is written to the archived file, never into the new
  cycle.
- **Never show a guess as a fact.** Failure reasons come from the node's real error text, the record shows `none` when
  there is no hash, and the honesty table below says what is simulated.

## API

| Route | Purpose |
|---|---|
| `GET /api/state` | Group, rounds, totals, payment record |
| `GET /api/balances` | Spendable balance per member |
| `GET /api/health` | Per member: node up, channel open, balance covers one contribution and a full cycle |
| `POST /api/rounds/:round/pay/:member` | Pay one contribution now (the Pay button) |
| `GET /api/config` | Whether Reset needs a key |
| `POST /api/reset` | Start a fresh cycle now (header `x-demo-key` when `AJO_DEMO_KEY` is set and the current cycle is still running) |

## What's real vs simulated: the honesty table

| Part | Status |
|---|---|
| Payments between member nodes over Fiber testnet (keysend, routed through the hub) | **Real** |
| Channels between the hub and each member, funded on-chain on CKB testnet | **Real** |
| Rounds, payout order, autopay, no double or early payments | **Real** |
| Payment record with hashes you can look up on the node | **Real** |
| Failure reasons from the node's own errors, Outstanding panel, Reset | **Real** |
| Nodes started and reconnected automatically | **Real** |
| 16 automated tests | **Real** |
| The four members | **Simulated**: four nodes we run on one machine, not independent people. The server asks each node to pay. |
| Starting balances | **Simulated**: the hub sent each member 100 CKB after opening their channel. |
| Accounts, login, invites | **Not built** |
| Countries | **Labels only** |
| Money | **Testnet CKB, no value.** Stablecoin (RUSD) is not used yet. |
| Group creation | **From a JSON file** (`group.example.json`). One group. |
| A member who stops paying after receiving the pot | **Not solved.** The Outstanding panel makes it visible. |

Full detail: [LIMITATIONS.md](LIMITATIONS.md). Next steps: [ROADMAP.md](ROADMAP.md).

## Tech stack and project layout

TypeScript on Node 22, [Hono](https://hono.dev) for the web server, `tsx` to run it, `node:test` for tests, a plain
HTML and JavaScript page, and `fnn` v0.10.1 nodes on CKB testnet. No database: a JSON group file and an append-only
JSONL record.

```
src/ajo.ts        the rules, as pure functions
src/engine.ts     makes payments through each member's node; health checks
src/reasons.ts    real Fiber errors -> plain sentences
src/session.ts    the running group, and Reset
src/nodes.ts      starts the Fiber nodes and keeps the hub connected
src/server.ts     web server and JSON API
src/store.ts      data/group.json and the append-only data/ledger.jsonl
src/cli.ts        terminal commands (status, check, pay, topup, ...)
public/           the status page
fiber/            node helper scripts (keys and node data never enter git)
deploy/           server setup, deploy script, systemd unit, Caddy config
scripts/demo/     records the demo video against the real nodes
```

## Run it locally

You need Linux or macOS (on Windows, WSL), Node 22 or later, `python3`, `curl`, and free testnet CKB.

```bash
git clone https://github.com/kareemadesola/fiber-ajo && cd fiber-ajo
./setup.sh          # npm install, download fnn, create and start 5 nodes, print the addresses to fund
                    # fund them at https://faucet.nervos.org (hub ~4,010 CKB, members ~101 CKB each)
./setup.sh          # run again: opens the member channels and creates the group
npm start           # open http://127.0.0.1:8090
```

`setup.sh` never overwrites a node or a key and skips finished steps. `npm start` starts any node that is down.
Machine settings go in a local `.env` (see `.env.example`): `HUB_DIR`, `HUB_PORT`, `AJO_DEMO_KEY`,
`AJO_START_NODES=0` if you start the nodes yourself.

Terminal tools: `npm run ajo -- status | check | balances | topup 100 | pay <round> [member]`.

## Demo walkthrough for judges

1. Open the page ([live version](https://ajo.5-222-130-207.sslip.io), or your local copy) and press **Reset demo**, then **Yes, reset** (on the hosted version, the demo key is needed only while a cycle is still running; after it ends, press **Start a new cycle**). The
   confirmation lists any member whose balance might not cover a full cycle.
2. Within about 5 seconds Bayo and Chidi pay Ada by autopay. The bar reaches 20 of 30 CKB and the record shows both
   payments with hashes.
3. **Outstanding** shows Dami owes Ada. Press **Pay** in Dami's row; round 1 completes.
4. Press **copy** next to a hash and look it up with `get_payment` on the payer's node (above). It says `Success`.
5. Rounds 2 to 4 follow every 2 minutes. At the end everyone has paid 30 CKB and received 30 CKB.

## Tests

```bash
npm test     # 16 tests
```

They cover the round and payout rules and full-cycle totals; that a failed attempt stores its plain reason and the
raw node error; that a paid attempt keeps its hash and the record shows it once; that nothing is paid twice or
before its round; that real fnn error texts map to the right sentences; and that Reset starts a clean round 1, keeps
the old record and lets autopay run straight away; and that a cycle counts as over (so anyone may start the next one) once every round is paid, or once its last round has had its full interval.

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): parts, money flow, hosting, secrets
- [LIMITATIONS.md](LIMITATIONS.md): every limitation, what is true today and the planned fix
- [ROADMAP.md](ROADMAP.md): stablecoin pots, onboarding without running a node, default protection
- [docs/video/narration.md](docs/video/narration.md): the demo script

Team: Adesola Kareem and Adedoyin Adediran.
