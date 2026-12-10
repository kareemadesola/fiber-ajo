# Ajo over Fiber

Cross-border rotating savings (ajo, esusu, susu, chama) on the Fiber Network.
A group agrees on members, a contribution, a payout order and a schedule. In each
round every member pays that round's recipient **directly**, wallet to wallet, over
Fiber. No collector holds a pot. The software keeps the schedule, pays for members
who turned on autopay, and keeps a shared record of who paid and when.

Status: working prototype on CKB testnet (9 Dec 2026). See "What is real" below.

## How it works

- `src/ajo.ts`: the rules, as pure functions. Who receives each round, who pays, what is due, totals.
- `src/engine.ts`: makes the payments. Each contribution is a **keysend** (payment to a node's public key, no invoice)
  from the payer's own Fiber node to the recipient's node. It is safe to call twice: paid contributions are skipped,
  and a payment still in flight is checked rather than resent.
- `src/store.ts`: `data/group.json` (the group) and `data/ledger.jsonl` (every payment attempt, append-only).
- `src/server.ts` + `public/`: status page and JSON API on http://127.0.0.1:8090. Autopay runs every 5 s.
- `src/cli.ts`: the same from the terminal.

Demo network: four member nodes (ada, bayo, chidi, dami) and one hub node that routes payments between them.
In real use the hub is any public Fiber node, and each member runs their own wallet.

## Run it

```bash
npm install
npm test                                   # rule tests

# Fiber nodes (testnet). Members need ~101 CKB on-chain each (faucet: https://faucet.nervos.org)
for n in ada bayo chidi dami; do setsid nohup fiber/start-node.sh $n >/dev/null 2>&1 & done
fiber/balance.sh                           # on-chain balance and address of every node
fiber/open-member-channel.sh ada 8247      # hub <-> member channel + 100 CKB starting balance (repeat per member)

npm run ajo -- init group.example.json --start now
npm start                                  # open http://127.0.0.1:8090
npm run ajo -- status                      # or check from the terminal
```

`group.example.json` sets 10 CKB per round, a round every 2 minutes, and autopay off for Dami,
so the demo shows one member paying late with the Pay button.

## Setting up on a new machine

Each machine makes its own node keys, so it needs its own testnet CKB. Nothing here is shared with the
machine that wrote this README.

```bash
fiber/new-node.sh hub 8237                 # the routing hub (skips nodes that already exist)
fiber/start-node.sh hub &                  # and the four members, as above
fiber/balance.sh                           # shows each node's address and on-chain CKB
```

Claim testnet CKB at https://faucet.nervos.org for **every address `balance.sh` prints**: the hub needs
about 1,002 CKB per member channel (so about 4,010 CKB), each member about 101 CKB. Wait until
`balance.sh` shows the CKB, then run `fiber/open-member-channel.sh` for each member. It checks both
wallets first and stops with the node's own error if funding fails.

Before a demo, run `npm run ajo -- check`: it says, per member, whether the node is up, a channel is
open and the balance covers a contribution. The status page shows the same as a red banner.

## What is real, and what is not

| Part | Status |
|---|---|
| Payments between member nodes over Fiber testnet (keysend) | Real |
| Schedule, autopay, double-payment protection, ledger | Real |
| Each member's wallet | Demo: all nodes run on one machine and the server asks each node to pay. In a real app each member's phone or node pays for itself. |
| Stablecoin (RUSD) | Not yet: payments are in CKB. Nodes accept RUSD; the testnet RUSD faucet has a known bug (nervosnetwork/fiber#1826). |
| A member who stops paying | Not solved. The record makes it visible to the group; collateral is future work. |
