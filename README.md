# Ajo over Fiber

**Savings circles whose members live in different countries. Each member pays every round's recipient directly, and no treasurer holds the pot.**

An ajo (also called esusu, susu or chama) is a rotating savings group. Every member pays the same amount each round,
and one member takes the whole pot, in an agreed order, until everyone has had a turn. Today a group spread over
Nigeria, the UK, Canada and Ghana has two options. One trusted person collects the cash, which can go missing, or every
member pays for costly international transfers. Ajo over Fiber sends each contribution straight from the payer's
[Fiber Network](https://github.com/nervosnetwork/fiber) wallet to the recipient's wallet. The software keeps the
schedule, pays for members who turn on autopay, and keeps a record everyone can check.

It is for diaspora families and friends who already save together and want the money to move member to member,
cheaply and fast, with a record nobody can quietly edit.

Status: a working demo on CKB **testnet**: one group, four member nodes and real Fiber payments. See
[What is real and what is not](#what-is-real-and-what-is-not).

![Status page: the current round, the rounds grid, the Outstanding panel and the payment record with Fiber payment hashes](docs/screenshot.png)

Demo video: [docs/video/ajo-demo.mp4](docs/video/ajo-demo.mp4) (about 3 minutes, captions; narration script in [docs/video/narration.md](docs/video/narration.md)).

## How it works

- **Group.** The group has members, a contribution (10 CKB in the demo), a payout order and a round length
  (2 minutes in the demo, so a judge can watch a whole cycle).
- **Rounds.** In round *k* the *k*-th member in the payout order is the recipient. Every other member owes them one
  contribution. With 4 members the pot is 3 x 10 = 30 CKB, and after 4 rounds everyone has paid 30 and received 30.
- **Autopay.** Members with autopay on are paid for automatically as soon as a round is due. The server checks every
  5 seconds.
- **Manual pay.** Dami has autopay off and presses **Pay** in their row, which shows a late payer on the page.
- **Failures** show a plain reason, for example "No payment route to the recipient. Check that channels are open."
  The node's raw error is kept underneath. The **Outstanding** panel lists who owes what, and how late.
- **No double payments.** A contribution that is paid is never sent again. A payment still in flight is checked
  with the node, not resent. A round is never paid before it is due.

## How it uses Fiber

```
           Ada (Nigeria)                         Bayo (UK)
           fnn :8247 ──┐                    ┌── fnn :8257
                       │  payment channels  │
                       ├────── Hub ─────────┤      The hub only routes payments.
                       │      fnn :8237     │      It never holds the pot.
           fnn :8267 ──┘                    └── fnn :8277
           Chidi (Canada)                        Dami (Ghana)

   Ajo server (Node, :8090)  ──RPC──>  each member's own node: "pay 10 CKB to <recipient pubkey>"
     schedule, autopay,                (keysend; the payment hash is stored and checked with get_payment)
     record, status page
```

- Each member has their own Fiber node (`fnn` v0.10.1), which is their wallet.
- A **hub** node opens a payment channel to each member, and the members pay each other through it. Fiber routes
  each payment hop by hop. The hub forwards the money and keeps none of it.
- Each contribution is a **keysend**: a Fiber payment to the recipient's public key with no invoice, sent from the
  payer's node over its JSON-RPC (`send_payment`).
- The server polls `get_payment` on the payer's node until the payment is `Success` or `Failed`. The payment hash
  goes in the record. Anyone can look it up on the payer's node to see that it is a real Fiber payment.

More detail: [ARCHITECTURE.md](ARCHITECTURE.md).

## Requirements and setup

You need Linux or macOS (on Windows, use WSL), Node 22 or later, `python3`, `curl`, and free testnet CKB.

```bash
git clone https://github.com/kareemadesola/fiber-ajo && cd fiber-ajo
./setup.sh
```

`setup.sh` is safe to run again. It skips steps that are already done:

1. Runs `npm install`.
2. Downloads Fiber `fnn` v0.10.1 into `fiber/dist/`.
3. Creates five nodes with fresh keys in `fiber/nodes/`: the hub and ada, bayo, chidi and dami.
4. Starts the nodes.
5. Prints each node's testnet address. Claim CKB for each one at https://faucet.nervos.org: about 4,010 CKB for
   the hub and 101 CKB for each member.
6. Once the wallets are funded, opens a 1,000 CKB channel from the hub to each member, sends each member a
   100 CKB starting balance and creates the group.

Then start the app:

```bash
npm start          # open http://127.0.0.1:8090
```

`npm start` starts any Fiber node that is not running and reconnects the hub to the members. It checks again every
minute. You never need to start a node by hand. Nodes keep running if the server stops.

Machine-specific settings go in a local `.env` file, which is never committed (see `.env.example`). They are
`HUB_DIR` and `HUB_PORT` for a hub somewhere else, `AJO_DEMO_KEY` to protect Reset, and `AJO_START_NODES=0` if you
start the nodes yourself.

### Terminal tools (optional)

```bash
npm run ajo -- status      # every round and contribution, with hashes
npm run ajo -- check       # can each member pay right now? Says what to fix
npm run ajo -- topup 100   # the hub tops each member's channel back up to 100 CKB
npm run ajo -- balances    # spendable Fiber balance per member
```

## Demo walkthrough (for judges)

1. Open the page and press **Reset demo**, then **Yes, reset**. Round 1 starts now with an empty record. The
   confirmation lists any member whose balance might not cover a cycle. On the hosted version it also asks for the
   demo key.
2. Within about 5 seconds Bayo and Chidi pay Ada by autopay. The progress bar reaches 20 of 30 CKB, and the
   **Payment record** shows two rows, each with a payment hash.
3. **Outstanding** shows "Dami owes Ada 10 CKB for round 1". Press **Pay** in Dami's row. The bar reaches 30 CKB
   and round 1 is complete.
4. Press **copy** next to a hash. On the machine running the nodes, look it up on the payer's node:
   ```bash
   curl -s -X POST -H 'content-type: application/json' http://127.0.0.1:8257 \
     -d '{"jsonrpc":"2.0","id":1,"method":"get_payment","params":[{"payment_hash":"<hash>"}]}'
   ```
   `8257` is Bayo's node. The ports are Ada 8247, Bayo 8257, Chidi 8267 and Dami 8277. The answer says `"status":"Success"`.
5. Rounds 2 to 4 start every 2 minutes. After round 4, everyone has paid 30 CKB and received 30 CKB. Each wallet
   balance ends close to where it started, minus a few tiny routing fees.
6. To see a failure, press **Pay** while a member's node is down. The cell and the record say "This member's wallet
   node is offline". The server restarts that node within a minute, and the next **Pay** goes through.

## What is real and what is not

| Part | Status |
|---|---|
| Payments between member nodes over Fiber testnet (keysend, routed through the hub) | **Real** |
| Channel opening between the hub and each member (on-chain CKB testnet funding) | **Real** |
| Rounds, payout order, autopay scheduler, double-payment protection | **Real** |
| Payment record with Fiber payment hashes you can look up on the node | **Real** |
| Failure reasons (from the node's own errors), Outstanding panel, Reset | **Real** |
| 14 automated tests (`npm test`) | **Real** |
| The four members | **Simulated**: nodes we run on one machine, not independent people. The server asks each node to pay. |
| Starting balances | **Simulated**: the hub sends each member 100 CKB after opening the channel. |
| Accounts, login, invites | **Not built**: there are none. |
| Countries | **Labels only**. |
| Money | **Testnet CKB, no value**. Stablecoin (RUSD) is not used yet. |
| Group creation | **From a JSON file** (`group.example.json`). There is one group. |
| A member who stops paying after receiving the pot | **Not solved**. The Outstanding panel only makes it visible. |

Full detail: [LIMITATIONS.md](LIMITATIONS.md). Plans: [ROADMAP.md](ROADMAP.md).

## Tests

```bash
npm test
```

There are 14 tests. They cover the round and payout rules and the totals after a full cycle. They check that a
failed attempt stores its plain reason and the raw node error, that a paid attempt keeps its payment hash, and that
nothing is paid twice or early. They also check that Reset starts a clean round 1 and keeps the old record.

## Repository layout

```
src/ajo.ts        the rules, as pure functions (who pays whom, what is due, totals)
src/engine.ts     makes payments through each member's node; health checks
src/reasons.ts    raw Fiber errors -> plain sentences
src/session.ts    the running group, and Reset
src/nodes.ts      starts the Fiber nodes and keeps the hub connected
src/server.ts     web server and JSON API
src/store.ts      data/group.json and the append-only data/ledger.jsonl
src/cli.ts        terminal commands
public/           the status page
fiber/            node helper scripts (node keys and data stay out of git)
deploy/           systemd unit and Caddy config for a hosted demo
```

Hosting the demo on a small Linux server is covered in [ARCHITECTURE.md](ARCHITECTURE.md#hosting).
