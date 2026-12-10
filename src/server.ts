// Ajo web server: a status page for the group plus a small JSON API.
// Autopay runs in the background for members who turned it on.
//
//   GET  /api/state                      group, rounds, who paid, totals
//   GET  /api/balances                   each member's spendable Fiber balance
//   POST /api/rounds/:round/pay/:member  pay one contribution now (the member's "Pay" button)
//   GET  /api/health                     can each member pay right now? (node up, channel open, balance)

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { allRounds, contributionState, memberTotals, payersOf } from "./ajo.js";
import { Engine, health } from "./engine.js";
import { Ledger, loadGroup } from "./store.js";

const PORT = Number(process.env.PORT ?? 8090);
const AUTOPAY_EVERY_MS = Number(process.env.AUTOPAY_EVERY_MS ?? 5_000);

const group = loadGroup();
const ledger = new Ledger();
const engine = new Engine(group, ledger);

// JSON cannot carry bigint; send amounts as strings of shannons.
const json = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));

const app = new Hono();

app.get("/api/state", (c) => {
  const now = Date.now();
  const totals = Object.fromEntries(memberTotals(group, ledger.all(), now));
  return c.json(json({
    now,
    group: {
      id: group.id,
      name: group.name,
      contribution: group.contribution,
      roundEveryMs: group.roundEveryMs,
      startAt: group.startAt,
      payoutOrder: group.payoutOrder,
      // rpcUrl stays on the server: it is the member's wallet endpoint.
      members: group.members.map(({ rpcUrl: _r, ...m }) => m),
    },
    rounds: allRounds(group, ledger.all(), now),
    totals,
  }));
});

app.get("/api/balances", async (c) => {
  const out: Record<string, string | null> = {};
  await Promise.all(group.members.map(async (m) => {
    out[m.id] = await engine.client(m.id).outboundBalance().then(String, () => null);
  }));
  return c.json(out);
});

app.post("/api/rounds/:round/pay/:member", async (c) => {
  const round = Number(c.req.param("round"));
  const member = c.req.param("member");
  if (!Number.isInteger(round) || round < 1 || round > group.payoutOrder.length) return c.json({ error: "bad round" }, 400);
  if (!payersOf(group, round).includes(member)) return c.json({ error: `${member} does not pay in round ${round}` }, 400);
  if (Date.now() < group.startAt + (round - 1) * group.roundEveryMs) return c.json({ error: "round not due yet" }, 400);
  const result = await engine.pay(round, member);
  const { record } = contributionState(group, ledger.all(), round, member, Date.now());
  return c.json({ result, error: result === "failed" ? record?.error : undefined });
});

app.get("/api/health", async (c) => c.json(await health(engine, group)));

app.use("/*", serveStatic({ root: "./public" }));

let ticking = false;
setInterval(async () => {
  if (ticking) return;
  ticking = true;
  try {
    await engine.autopay();
  } catch (e) {
    console.error("autopay:", (e as Error).message);
  } finally {
    ticking = false;
  }
}, AUTOPAY_EVERY_MS);

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" });
console.log(`Ajo "${group.name}" on http://127.0.0.1:${PORT}`);
