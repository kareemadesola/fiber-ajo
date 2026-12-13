// Ajo command line.
//   npm run ajo -- init [group.example.json] [--start now|<ISO time>]   create the group, look up node keys
//   npm run ajo -- status                                               who paid what, per round
//   npm run ajo -- pay <round> [member ...]                             pay a round (all payers, or the ones named)
//   npm run ajo -- autopay                                              pay everything due for autopay members
//   npm run ajo -- balances                                             each member's spendable Fiber balance
//   npm run ajo -- check                                                can every member pay right now? says what to fix
//   npm run ajo -- topup [ckb=100]                                      the hub tops each member's channel back up to this

import { readFileSync } from "node:fs";
import { allRounds, groupFromConfig, memberTotals, payersOf, type GroupConfig } from "./ajo.js";
import { Engine, health } from "./engine.js";
import { FiberClient, SHANNONS_PER_CKB } from "./fiber.js";
import { Ledger, loadGroup, saveGroup } from "./store.js";

const ckb = (s: bigint) => `${(Number(s) / Number(SHANNONS_PER_CKB)).toLocaleString("en-US", { maximumFractionDigits: 2 })} CKB`;
const time = (ms: number) => new Date(ms).toLocaleString("en-GB", { hour12: false });

async function init(args: string[]) {
  const file = args.find((a) => !a.startsWith("--")) ?? "group.example.json";
  const startArg = args.includes("--start") ? args[args.indexOf("--start") + 1] : "now";
  const cfg = JSON.parse(readFileSync(file, "utf8")) as GroupConfig;
  const startAt = startArg === "now" ? Date.now() : Date.parse(startArg);
  if (Number.isNaN(startAt)) throw new Error(`bad --start time: ${startArg}`);
  const group = groupFromConfig(cfg, startAt);
  for (const m of group.members) {
    m.pubkey = (await new FiberClient(m.rpcUrl).nodeInfo()).pubkey;
    console.log(`${m.name.padEnd(8)} ${m.pubkey.slice(0, 20)}...  autopay ${m.autopay ? "on" : "off"}`);
  }
  saveGroup(group);
  // A new group starts with an empty record; the old one is kept as data/ledger-<time>.jsonl.
  const old = new Ledger();
  const archived = old.all().length ? old.archive() : undefined;
  console.log(`\nGroup "${group.name}": ${group.members.length} members, ${ckb(group.contribution)} each per round, ` +
    `a round every ${cfg.roundEveryMinutes} min, round 1 due ${time(group.startAt)}.`);
  if (archived) console.log(`Old payment record moved to ${archived}.`);
  console.log("If the server is running, restart it (or press Reset demo on the page instead of running init).");
}

function status() {
  const g = loadGroup();
  const ledger = new Ledger();
  const now = Date.now();
  const name = (id: string) => g.members.find((m) => m.id === id)?.name ?? id;
  console.log(`${g.name} - ${ckb(g.contribution)} per member per round\n`);
  for (const r of allRounds(g, ledger.all(), now)) {
    const head = `Round ${r.round}  to ${name(r.recipient)}  due ${time(r.dueAt)}  ${ckb(r.collected)} of ${ckb(r.pot)}`;
    console.log(head + (r.complete ? "  COMPLETE" : ""));
    for (const c of r.contributions) {
      const extra = c.state === "paid" ? `  at ${time(c.at!)}  hash ${c.paymentHash?.slice(0, 14)}...` : c.error ? `  (${c.error})` : "";
      console.log(`    ${name(c.from).padEnd(8)} ${c.state.toUpperCase().padEnd(8)}${extra}`);
    }
  }
  console.log("\nTotals so far");
  for (const [id, t] of memberTotals(g, ledger.all(), now)) {
    console.log(`    ${name(id).padEnd(8)} paid ${ckb(t.paid).padStart(10)}   received ${ckb(t.received).padStart(10)}`);
  }
}

async function pay(args: string[]) {
  const g = loadGroup();
  const round = Number(args[0]);
  const who = args.length > 1 ? args.slice(1) : payersOf(g, round);
  const engine = new Engine(g, new Ledger());
  const results = await Promise.all(who.map(async (m) => [m, await engine.pay(round, m)] as const));
  for (const [m, r] of results) console.log(`round ${round}: ${m} ${r}`);
}

async function balances() {
  const g = loadGroup();
  for (const m of g.members) {
    const b = await new FiberClient(m.rpcUrl).outboundBalance().catch((e) => `error: ${e.message}`);
    console.log(`${m.name.padEnd(8)} ${typeof b === "bigint" ? ckb(b) : b}`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
const commands: Record<string, () => unknown> = {
  init: () => init(rest),
  status,
  pay: () => pay(rest),
  autopay: () => new Engine(loadGroup(), new Ledger()).autopay().then(status),
  balances,
  check,
  topup: () => topup(rest),
};
if (!cmd || !commands[cmd]) {
  console.log("usage: ajo init|status|pay <round> [member...]|autopay|balances|check|topup [ckb]");
  process.exit(1);
}
Promise.resolve(commands[cmd]()).catch((e) => {
  console.error(`error: ${e.message}`);
  process.exit(1);
});

async function check() {
  const g = loadGroup();
  const engine = new Engine(g, new Ledger());
  let bad = 0;
  for (const h of await health(engine, g)) {
    const m = g.members.find((x) => x.id === h.id)!;
    const bal = h.spendable ? ` (spendable ${ckb(BigInt(h.spendable))})` : "";
    console.log(`${m.name.padEnd(8)} ${h.ok ? "OK" : "PROBLEM: " + h.problem}${bal}`);
    if (!h.ok) bad++;
  }
  if (bad) process.exitCode = 1;
}

/** After a failed or partial cycle a member can be left short. The hub sends each one the difference. */
async function topup(args: string[]) {
  const g = loadGroup();
  const target = BigInt(Math.round(Number(args[0] ?? 100) * 1e8));
  const hub = new FiberClient(`http://127.0.0.1:${process.env.HUB_PORT ?? 8237}`);
  for (const m of g.members) {
    const have = await new FiberClient(m.rpcUrl).outboundBalance();
    if (have >= target) {
      console.log(`${m.name.padEnd(8)} has ${ckb(have)}, nothing to do`);
      continue;
    }
    const { paymentHash } = await hub.keysend(m.pubkey!, target - have);
    const s = await hub.waitForPayment(paymentHash);
    console.log(`${m.name.padEnd(8)} had ${ckb(have)}, hub sent ${ckb(target - have)}: ${s.status}${s.failedError ? ` (${s.failedError})` : ""}`);
  }
}
