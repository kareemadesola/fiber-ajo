import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { groupFromConfig, paymentLog, roundView, type GroupConfig } from "../src/ajo.js";
import { Engine, type PayerNode } from "../src/engine.js";
import { explain } from "../src/reasons.js";
import { Session } from "../src/session.js";
import { Ledger, saveGroup } from "../src/store.js";

const cfg: GroupConfig = {
  id: "t", name: "Test", contributionCkb: 10, roundEveryMinutes: 2,
  members: ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase(), rpcUrl: `http://${id}`, pubkey: `pk-${id}`, autopay: true })),
  payoutOrder: ["a", "b", "c"],
};

/** A fake Fiber node: keysend returns a hash, and the payment ends as `outcome`. */
let hashes = 0;
function fakeNode(outcome: { status: "Success" | "Failed"; failedError?: string } | Error): PayerNode {
  return {
    keysend: async () => {
      if (outcome instanceof Error) throw outcome;
      return { paymentHash: `0xhash${++hashes}`, status: "Created" as const };
    },
    waitForPayment: async () => (outcome instanceof Error ? { status: "Failed" as const } : outcome),
    listChannels: async () => [],
    outboundBalance: async () => 0n,
  };
}

const tmp = () => mkdtempSync(join(tmpdir(), "ajo-"));

test("a failed attempt stores a plain reason and keeps the node's raw error", async () => {
  const raw = "Failed to build route: no path found from source to target";
  const ledger = new Ledger(join(tmp(), "ledger.jsonl"));
  const g = groupFromConfig(cfg, Date.now() - 1);
  const engine = new Engine(g, ledger, () => fakeNode({ status: "Failed", failedError: raw }));
  assert.equal(await engine.pay(1, "b"), "failed");
  const rec = ledger.all().at(-1)!;
  assert.equal(rec.status, "failed");
  assert.equal(rec.error, raw);
  assert.equal(rec.reason, "No payment route to the recipient. Check that channels are open.");
  assert.match(rec.paymentHash ?? "", /^0xhash/, "a failed attempt keeps its hash too");
  // And the round view returns it to the page.
  const c = roundView(g, ledger.all(), 1, Date.now()).contributions.find((x) => x.from === "b")!;
  assert.equal(c.state, "failed");
  assert.equal(c.reason, rec.reason);
  assert.equal(c.error, raw);
});

test("a payment that cannot even be sent (node offline) is failed with a reason", async () => {
  const ledger = new Ledger(join(tmp(), "ledger.jsonl"));
  const engine = new Engine(groupFromConfig(cfg, Date.now() - 1), ledger, () => fakeNode(new TypeError("fetch failed")));
  assert.equal(await engine.pay(1, "c"), "failed");
  const rec = ledger.all().at(-1)!;
  assert.match(rec.reason!, /offline/);
  assert.equal(rec.error, "fetch failed");
  assert.equal(rec.paymentHash, undefined);
});

test("a paid attempt keeps its payment hash, and the record shows it once", async () => {
  const ledger = new Ledger(join(tmp(), "ledger.jsonl"));
  const engine = new Engine(groupFromConfig(cfg, Date.now() - 1), ledger, () => fakeNode({ status: "Success" }));
  assert.equal(await engine.pay(1, "b"), "paid");
  const hash = ledger.all()[0].paymentHash!;
  assert.match(hash, /^0xhash/);
  assert.deepEqual(ledger.all().map((r) => [r.status, r.paymentHash]), [["pending", hash], ["paid", hash]]);
  const log = paymentLog(ledger.all());
  assert.equal(log.length, 1);
  assert.equal(log[0].status, "paid");
  assert.equal(log[0].paymentHash, hash);
  assert.equal(await engine.pay(1, "b"), "skipped", "never pays twice");
});

test("the engine never pays a round before it is due", async () => {
  const ledger = new Ledger(join(tmp(), "ledger.jsonl"));
  const engine = new Engine(groupFromConfig(cfg, Date.now()), ledger, () => fakeNode({ status: "Success" }));
  await assert.rejects(engine.pay(2, "a"), /not due yet/);
  await engine.autopay();
  assert.ok(ledger.all().every((r) => r.round === 1), "autopay only pays round 1");
});

test("common node errors become plain sentences", () => {
  assert.match(explain("fetch failed"), /offline/);
  assert.match(explain("The operation was aborted due to timeout"), /took too long/);
  // Real fnn 0.10.1 messages.
  assert.match(explain("Send payment error: Failed to build route, Insufficient balance: max outbound liquidity 7887900000 is insufficient, required amount: 10000000000000"), /Not enough balance/);
  assert.match(explain("Send payment error: Failed to build route, Insufficient balance: max outbound liquidity 0 is insufficient, required amount: 1000000000"), /no open channel/);
  assert.match(explain("Send payment error: Failed to build route, PathFind error: no path found"), /No payment route/);
  assert.match(explain("something new"), /node's own error/);
});

test("reset starts a clean round 1 now, archives the old record and keeps node keys", async () => {
  const dir = tmp();
  const configFile = join(dir, "group.example.json");
  const { pubkey: _p, ...noKey } = cfg.members[0];
  writeFileSync(configFile, JSON.stringify({ ...cfg, members: [noKey, ...cfg.members.slice(1)] }));
  const groupFile = join(dir, "group.json"), ledgerFile = join(dir, "ledger.jsonl");
  saveGroup(groupFromConfig(cfg, 1_000), groupFile); // an old cycle, long past
  const lookups: string[] = [];
  const s = new Session({
    configFile, groupFile, ledgerFile,
    nodeFor: () => fakeNode({ status: "Success" }),
    lookupPubkey: async (url) => (lookups.push(url), "pk-looked-up"),
  });
  await s.engine.pay(1, "b");
  assert.equal(s.ledger.all().length, 2);

  const now = Date.now();
  const { group, archived } = await s.reset(now);
  assert.equal(group.startAt, now);
  assert.equal(s.ledger.all().length, 0, "the new cycle's record is empty");
  assert.ok(archived && existsSync(archived), "the old record is kept");
  assert.equal(readdirSync(dir).filter((f) => f.startsWith("ledger-")).length, 1);
  assert.equal(group.members[0].pubkey, "pk-a", "known keys are reused, not looked up again");
  assert.deepEqual(lookups, []);
  assert.ok(roundView(group, s.ledger.all(), 1, now).contributions.every((c) => c.state === "due"));
  assert.ok(roundView(group, s.ledger.all(), 2, now).contributions.every((c) => c.state === "upcoming"));

  // Autopay works straight after the reset, with no restart.
  await s.engine.autopay();
  assert.equal(paymentLog(s.ledger.all()).filter((r) => r.status === "paid").length, 2);
});

test("a cycle is over only after its last round has run a full interval", () => {
  const dir = tmp();
  const groupFile = join(dir, "group.json");
  const start = 1_000_000, every = 2 * 60_000; // 3 rounds of 2 minutes
  saveGroup(groupFromConfig(cfg, start), groupFile);
  const s = new Session({ configFile: join(dir, "none.json"), groupFile, ledgerFile: join(dir, "ledger.jsonl") });
  assert.equal(s.cycleOver(start), false, "round 1 just started");
  assert.equal(s.cycleOver(start + 2 * every), false, "the last round is due but still running");
  assert.equal(s.cycleOver(start + 3 * every - 1), false);
  assert.equal(s.cycleOver(start + 3 * every), true, "the last round has had its full interval");
});

test("a cycle is over as soon as every round is paid, before the last interval ends", async () => {
  const dir = tmp();
  const groupFile = join(dir, "group.json");
  const every = 2 * 60_000;
  const start = Date.now() - 2 * every - 1_000; // all 3 rounds are due, the last one started 1 s ago
  saveGroup(groupFromConfig(cfg, start), groupFile);
  const s = new Session({
    configFile: join(dir, "none.json"), groupFile, ledgerFile: join(dir, "ledger.jsonl"),
    nodeFor: () => fakeNode({ status: "Success" }),
  });
  await s.engine.pay(1, "b");
  assert.equal(s.cycleOver(), false, "rounds are still unpaid");
  await s.engine.autopay();
  assert.equal(s.cycleOver(), true, "every round is paid, so nothing is left to interrupt");
});
