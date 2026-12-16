// Ajo web server: a status page for the group plus a small JSON API.
// Autopay runs in the background for members who turned it on, and the demo's
// Fiber nodes are started and kept connected automatically (see nodes.ts).
//
//   GET  /api/state                      group, rounds, who paid, totals, payment record
//   GET  /api/balances                   each member's spendable Fiber balance
//   POST /api/rounds/:round/pay/:member  pay one contribution now (the member's "Pay" button)
//   GET  /api/health                     can each member pay right now? (node up, channel open, balance)
//   GET  /api/config                     what the page needs to know (does Reset need a key?)
//   POST /api/reset                      start a fresh cycle now (needs the demo key if AJO_DEMO_KEY is set)

import { existsSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { allRounds, contributionState, dueAt, memberTotals, paymentLog, payersOf } from "./ajo.js";
import { health } from "./engine.js";
import { ensureNodes } from "./nodes.js";
import { ResetRefused, Session } from "./session.js";

// Machine-specific settings (HUB_DIR, AJO_DEMO_KEY, ...) can live in a local .env file.
if (existsSync(".env")) process.loadEnvFile(".env");

const PORT = Number(process.env.PORT ?? 8090);
const HOST = process.env.HOST ?? "127.0.0.1";
const AUTOPAY_EVERY_MS = Number(process.env.AUTOPAY_EVERY_MS ?? 5_000);
const DEMO_KEY = process.env.AJO_DEMO_KEY ?? "";
const START_NODES = process.env.AJO_START_NODES !== "0";

const session = new Session();

// JSON cannot carry bigint; send amounts as strings of shannons.
const json = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));

const keyOk = (given: string) => {
  if (!DEMO_KEY) return true;
  const a = Buffer.from(given), b = Buffer.from(DEMO_KEY);
  return a.length === b.length && timingSafeEqual(a, b);
};

const app = new Hono();

app.get("/api/state", (c) => {
  const { group, ledger } = session;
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
    cycleOver: session.cycleOver(now),
    totals,
    records: paymentLog(ledger.all()).map(({ groupId: _g, ...r }) => r),
  }));
});

app.get("/api/balances", async (c) => {
  const out: Record<string, string | null> = {};
  await Promise.all(session.group.members.map(async (m) => {
    out[m.id] = await session.engine.client(m.id).outboundBalance().then(String, () => null);
  }));
  return c.json(out);
});

app.post("/api/rounds/:round/pay/:member", async (c) => {
  const { group, engine, ledger } = session;
  const round = Number(c.req.param("round"));
  const member = c.req.param("member");
  if (!Number.isInteger(round) || round < 1 || round > group.payoutOrder.length) return c.json({ error: "bad round" }, 400);
  if (!payersOf(group, round).includes(member)) return c.json({ error: `${member} does not pay in round ${round}` }, 400);
  if (Date.now() < dueAt(group, round)) return c.json({ error: "This round is not due yet." }, 400);
  const result = await engine.pay(round, member);
  const { record } = contributionState(group, ledger.all(), round, member, Date.now());
  return c.json({ result, reason: result === "failed" ? record?.reason : undefined, error: result === "failed" ? record?.error : undefined });
});

app.get("/api/health", async (c) => c.json(await health(session.engine, session.group)));

// The demo key protects a cycle that is still running. Once a cycle is over, anyone may start the next one.
app.get("/api/config", (c) => c.json({ resetNeedsKey: Boolean(DEMO_KEY) && !session.cycleOver(), cycleOver: session.cycleOver() }));

app.post("/api/reset", async (c) => {
  if (!session.cycleOver() && !keyOk(c.req.header("x-demo-key") ?? "")) return c.json({ error: "Wrong demo key." }, 403);
  try {
    const { group } = await session.reset();
    console.log(`reset: new cycle, round 1 due ${new Date(group.startAt).toISOString()}`);
    return c.json({ ok: true, startAt: group.startAt });
  } catch (e) {
    const status = e instanceof ResetRefused ? 409 : 500;
    return c.json({ error: (e as Error).message }, status);
  }
});

app.use("/*", serveStatic({ root: "./public" }));

let ticking = false;
setInterval(async () => {
  if (ticking) return;
  ticking = true;
  try {
    await session.engine.autopay();
  } catch (e) {
    console.error("autopay:", (e as Error).message);
  } finally {
    ticking = false;
  }
}, AUTOPAY_EVERY_MS);

if (!START_NODES) session.fillPubkeys();
else {
  const keepNodesUp = async () => {
    try {
      await ensureNodes(session.group);
      if (await session.fillPubkeys()) await ensureNodes(session.group);
    } catch (e) {
      console.error("nodes:", (e as Error).message);
    }
  };
  keepNodesUp();
  setInterval(keepNodesUp, Number(process.env.NODE_CHECK_EVERY_MS ?? 60_000));
}

if (!DEMO_KEY && HOST !== "127.0.0.1" && HOST !== "localhost") {
  console.warn("warning: the server is reachable from other machines and Reset needs no key. Set AJO_DEMO_KEY.");
}
serve({ fetch: app.fetch, port: PORT, hostname: HOST });
console.log(`Ajo "${session.group.name}" on http://${HOST}:${PORT}` + (DEMO_KEY ? " (Reset needs the demo key)" : ""));
