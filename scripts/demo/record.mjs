// Records the Ajo demo video by driving the real status page.
// Every payment in the video is a real Fiber keysend payment on CKB testnet, and the
// failure is real too: Dami's node is stopped, then the server restarts it by itself.
//
// Usage (server must be running on a demo group, see scripts/demo/make-video.sh):
//   node scripts/demo/record.mjs http://127.0.0.1:8091 out-dir
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { homedir } from "node:os";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://127.0.0.1:8091";
const OUT = process.argv[3] ?? "docs/video/raw";
const W = 1600, H = 900;
const PORTS = { hub: 8237, ada: 8247, bayo: 8257, chidi: 8267, dami: 8277 };

function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  const root = join(homedir(), ".cache/ms-playwright");
  const dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  if (!dir) throw new Error("No Playwright Chromium found; set CHROME=/path/to/chrome");
  return join(root, dir, "chrome-linux64/chrome");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = async () => (await fetch(`${BASE}/api/state`)).json();
async function waitFor(check, timeoutMs, label) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (check(await state())) return;
    await sleep(400);
  }
  throw new Error(`timed out waiting for: ${label}`);
}
const round = (s, n) => s.rounds[n - 1];
const paidCount = (r) => r.contributions.filter((c) => c.state === "paid").length;
const daMi = (s, n) => round(s, n).contributions.find((c) => c.from === "dami");

async function rpc(port, method, params = {}) {
  const r = await fetch(`http://127.0.0.1:${port}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [params] }),
  });
  return (await r.json()).result;
}
const ckb = (hex) => (Number(BigInt(hex)) / 1e8).toLocaleString("en-US", { maximumFractionDigits: 2 });
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

/** Stop Dami's Fiber node (only the fnn process using Dami's folder).
 *  STOP_DAMI_CMD runs a command instead, e.g. over ssh when the nodes live on a server. */
function stopDami() {
  if (process.env.STOP_DAMI_CMD) { execSync(process.env.STOP_DAMI_CMD, { stdio: "inherit" }); return; }
  const lines = execSync("ps -eo pid=,args=").toString().split("\n");
  for (const l of lines) {
    const [pid, ...rest] = l.trim().split(/\s+/);
    const args = rest.join(" ");
    if (/\/fnn -c \S*fiber\/nodes\/dami\/config\.yml/.test(args)) process.kill(Number(pid), "SIGTERM");
  }
}

const OVERLAY_CSS = `
#ov-card { position: fixed; inset: 0; background: #12302a; color: #fff; display: flex; flex-direction: column;
  justify-content: center; padding: 0 140px; z-index: 10; transition: opacity .5s; font-family: system-ui, sans-serif; }
#ov-card.hidden { opacity: 0; pointer-events: none; }
#ov-card h1 { font-size: 60px; margin: 0 0 18px; }
#ov-card h2 { font-size: 28px; font-weight: 400; margin: 10px 0; color: #cfe6de; }
#ov-card ul { font-size: 28px; line-height: 1.6; margin: 10px 0 24px; padding-left: 34px; }
#ov-card .tbl { font-size: 23px; border-collapse: collapse; margin: 8px 0 20px; background: none; border: 0; }
#ov-card .tbl td { padding: 7px 26px 7px 0; border-bottom: 1px solid #2f5249; color: #fff; }
#ov-card .tbl td.ok { color: #8fe0b8; font-weight: 600; } #ov-card .tbl td.demo { color: #ffd38a; font-weight: 600; }
#ov-card pre { background: #0b1f1b; border: 1px solid #2f5249; border-radius: 10px; padding: 16px 20px; font-size: 18px;
  line-height: 1.45; color: #d7efe6; margin: 6px 0 14px; white-space: pre-wrap; word-break: break-all; }
#ov-card pre .k { color: #8fe0b8; } #ov-card pre .c { color: #7f9c94; }
#ov-cap { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); width: 1200px; background: rgba(18,48,42,.95);
  color: #fff; border-radius: 12px; padding: 16px 24px; z-index: 9; font-family: system-ui, sans-serif; transition: opacity .4s; }
#ov-cap.hidden { opacity: 0; }
#ov-cap b { display: inline-block; background: #8fe0b8; color: #12302a; border-radius: 50%; width: 34px; height: 34px;
  text-align: center; line-height: 34px; margin-right: 12px; font-size: 19px; }
#ov-cap .t { font-size: 25px; font-weight: 600; } #ov-cap p { margin: 6px 0 0 46px; font-size: 19px; color: #cfe6de; }
.ov-hl { outline: 4px solid #f0a500 !important; outline-offset: 4px; border-radius: 8px; transition: outline .3s; }
body { padding-bottom: 170px; }
.toast { top: 18px !important; bottom: auto !important; left: auto !important; right: 24px !important; transform: none !important; }`;

const TITLE = `
  <h1>Ajo over Fiber</h1>
  <h2>Savings circles across borders, paid member to member over the Fiber Network</h2>
  <h2 style="font-size:23px;margin-top:30px">Nervos "Show Me the Use Case" Fiber hackathon &middot; December 2026</h2>`;

const PROBLEM = `
  <h1 style="font-size:52px">Today an ajo runs on trust in one person</h1>
  <ul>
    <li>Ajo, esusu, susu, chama: millions of people save this way</li>
    <li>Each round one collector holds everyone's cash, and it can go missing</li>
    <li>Members in Nigeria, the UK, Canada and Ghana pay transfer fees on every contribution</li>
  </ul>
  <h2>Ajo over Fiber: each contribution goes straight from one member's wallet to that round's recipient.
    Nobody holds a pot.</h2>`;

const SETUP = (s) => `
  <h1 style="font-size:48px">The demo group</h1>
  <ul>
    <li>4 members: ${s.group.members.map((m) => `${m.name} (${m.country})`).join(", ")}</li>
    <li>${Number(s.group.contribution) / 1e8} CKB each per round; payout order ${s.group.payoutOrder.map((id) => s.group.members.find((m) => m.id === id).name).join(" &rarr; ")}</li>
    <li>Each member has their own Fiber node (their wallet); a hub node routes payments but never holds the pot</li>
    <li>A round every ${s.group.roundEveryMs / 1000} seconds here, so the whole cycle fits in the video</li>
  </ul>
  <h2>Ada, Bayo and Chidi use autopay. Dami pays by hand.</h2>`;

const END = `
  <h1 style="font-size:44px">What is real, and what is not</h1>
  <table class="tbl">
    <tr><td>Member-to-member keysend payments over Fiber, CKB testnet, routed through a hub</td><td class="ok">Real</td></tr>
    <tr><td>Channels hub &harr; members, funded on-chain</td><td class="ok">Real</td></tr>
    <tr><td>Schedule, autopay, no double or early payments, failure reasons, Reset</td><td class="ok">Real</td></tr>
    <tr><td>Every member paid 30 CKB and received 30 CKB; nobody held the pot</td><td class="ok">Real</td></tr>
    <tr><td>Members are 4 nodes we run, not independent people; one group, no accounts</td><td class="demo">Simulated</td></tr>
    <tr><td>Hub gave each member a 100 CKB starting balance; testnet CKB has no value</td><td class="demo">Simulated</td></tr>
  </table>
  <h2><b>Next:</b> stablecoin (RUSD) pots &middot; invite links with hosted wallets, no node to run &middot; deposits or reputation for members who stop paying</h2>
  <h2 style="font-size:22px">Team: Adesola Kareem &amp; Adedoyin Adediran &middot; github.com/kareemadesola/fiber-ajo</h2>`;

const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: OUT, size: { width: W, height: H } },
});
const page = await context.newPage();
await page.goto(BASE);
await page.waitForSelector("#grid tr");
await page.addStyleTag({ content: OVERLAY_CSS });
await page.evaluate(() => {
  const card = Object.assign(document.createElement("div"), { id: "ov-card" });
  const cap = Object.assign(document.createElement("div"), { id: "ov-cap", className: "hidden" });
  document.body.append(card, cap);
  window.ov = {
    card: (html) => { card.innerHTML = html; card.classList.remove("hidden"); },
    hideCard: () => card.classList.add("hidden"),
    caption: (n, title, sub) => {
      cap.innerHTML = `<div class="t"><b>${n}</b>${title}</div>${sub ? `<p>${sub}</p>` : ""}`;
      cap.classList.remove("hidden");
    },
    hideCaption: () => cap.classList.add("hidden"),
    hl: (sel) => { document.querySelectorAll(".ov-hl").forEach((e) => e.classList.remove("ov-hl")); if (sel) document.querySelector(sel)?.classList.add("ov-hl"); },
    scroll: (sel) => {
      const e = document.querySelector(sel);
      if (e) window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 20, behavior: "smooth" });
    },
  };
});
const ov = (fn, ...args) => page.evaluate(({ fn, args }) => window.ov[fn](...args), { fn, args });
const payDami = async () => {
  const btn = page.locator('#grid tr:has(td:first-child:has-text("Dami")) button').first();
  await btn.waitFor({ timeout: 30000 });
  await btn.click();
};

const s0 = await state();
const roundMs = s0.group.roundEveryMs;

// 1. Problem and product.
await ov("card", TITLE);
await sleep(6000);
await ov("card", PROBLEM);
await sleep(14000);
await ov("card", SETUP(s0));
await sleep(11000);
await ov("hideCard");

await ov("caption", 1, "One page for the whole group",
  "Rounds across the top, members down the side, and the line every member can rely on: nobody holds a pot.");
await ov("hl", ".note");
await sleep(7000);
await ov("hl", null);

// 2. Reset: a fresh cycle from the page, no terminal.
await ov("caption", 2, "Start a fresh cycle from the page",
  "Reset demo asks for confirmation on the page and checks every member's channel balance first.");
await page.click("#reset-open");
await page.waitForSelector("#reset:not([hidden])");
await sleep(5000);
await page.click("#reset-go");
await waitFor((s) => s.records.length === 0 && s.now >= s.group.startAt, 15000, "reset");

// 3. A live round.
await ov("caption", 3, "Round 1: Ada receives. Autopay members pay her directly over Fiber.",
  "Bayo's and Chidi's wallets each send 10 CKB straight to Ada's wallet. It settles in about a second.");
await waitFor((s) => paidCount(round(s, 1)) >= 2, 30000, "round 1 autopay");
await sleep(3000);
await ov("scroll", "#log");
await ov("caption", 3, "Every payment is in the record, with its Fiber payment hash",
  "Round, payer, recipient, amount, time and status. Copy a hash and look it up on the payer's node.");
await ov("hl", "#log");
await sleep(8000);
await ov("hl", null);

// 4. A real failure: Dami's node goes down, then Dami presses Pay.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await ov("caption", 4, "What if a payment fails? We stop Dami's Fiber node for real.",
  "Dami presses Pay while their wallet node is offline.");
stopDami();
await sleep(3500);
await payDami();
await waitFor((s) => daMi(s, 1).state === "failed", 20000, "dami failed");
await ov("scroll", "#grid"); // keep Dami's row above the caption
await sleep(1500);
await ov("hl", "#grid tr:nth-child(5) td:nth-child(2)");
await ov("caption", 4, "The failure says why, in plain words",
  "\"This member's wallet node is offline.\" The node's raw error is kept in the record for debugging.");
await sleep(7000);
await ov("hl", null);
await ov("scroll", "#outstanding");
await ov("hl", "#outstanding");
await ov("caption", 5, "Outstanding: who owes whom, and how late",
  "The group sees at once that Dami still owes Ada for round 1.");
await sleep(7000);
await ov("hl", null);

// 5. Recovery, with no terminal: the server restarts Dami's node by itself.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await ov("caption", 6, "The server notices the node is down and restarts it by itself",
  "No terminal. When the node is back, Dami presses Pay again.");
const until = Date.now() + 90000;
while (!(await rpc(PORTS.dami, "node_info").catch(() => null))) {
  if (Date.now() > until) throw new Error("dami node did not come back");
  await sleep(1000);
}
await sleep(4000); // let the hub reconnect
for (let tries = 0; ; tries++) {
  await payDami();
  try {
    await waitFor((s) => daMi(s, 1).state === "paid", 15000, "dami paid r1");
    break;
  } catch (e) {
    if (tries >= 4) throw e;
    await sleep(4000);
  }
}
await waitFor((s) => round(s, 1).complete, 10000, "round 1 complete");
await ov("caption", 6, "Round 1 complete: Ada received 30 CKB", "Three members, three countries, three direct Fiber payments.");
await sleep(5000);

// 6. The rest of the cycle. Dami catches up on any round that is due.
await ov("caption", 7, "The rounds keep turning",
  "Each round a different member receives the full 30 CKB. Dami pays by hand; the others pay automatically.");
for (let n = 2; n <= 3; n++) {
  await waitFor((s) => s.now >= s.group.startAt + (n - 1) * roundMs, roundMs * 2, `round ${n} start`);
  await waitFor((s) => paidCount(round(s, n)) >= 2, 30000, `round ${n} autopay`);
  await sleep(1200);
  await payDami();
  await waitFor((s) => round(s, n).complete, 30000, `round ${n} complete`);
}
await ov("caption", 8, "Last round: Dami receives", "Everyone else pays Dami. When it completes, the cycle is done.");
await waitFor((s) => round(s, 4).complete, 2 * roundMs + 30000, "round 4 complete");
await sleep(3000);
await ov("scroll", "#members");
await ov("caption", 8, "Everyone paid 30 CKB and received 30 CKB",
  "Wallet balances end where they started, minus tiny routing fees. Nobody ever held the pot.");
await sleep(8000);

// 7. Under the hood: live answers from the Fiber nodes.
const sEnd = await state();
const pick = sEnd.records.find((r) => r.status === "paid" && r.from === "bayo") ?? sEnd.records.find((r) => r.status === "paid");
const nodes = await Promise.all(Object.entries(PORTS).map(async ([n, p]) => [n, p, (await rpc(p, "node_info")).pubkey]));
const chans = (await rpc(PORTS.ada, "list_channels", {})).channels.filter((c) => c.state.state_name === "ChannelReady");
const pay = await rpc(PORTS[pick.from], "get_payment", { payment_hash: pick.paymentHash });
const nodeLines = nodes.map(([n, p, pk]) => `${n.padEnd(6)} 127.0.0.1:${p}  pubkey ${pk.slice(0, 22)}...`).join("\n");
const chanLines = chans.map((c) => `${c.channel_id.slice(0, 18)}...  ${c.state.state_name}  Ada can send ${ckb(c.local_balance)} CKB, hub side ${ckb(c.remote_balance)} CKB`).join("\n");
await ov("card", `
  <h1 style="font-size:40px">Under the hood: live answers from the Fiber nodes</h1>
  <pre><span class="c"># node_info on each node: four members and the hub</span>\n${esc(nodeLines)}</pre>
  <pre><span class="c"># list_channels on Ada's node</span>\n${esc(chanLines)}</pre>
  <pre><span class="c"># get_payment on ${esc(pick.from)}'s node, for a hash from the payment record</span>
<span class="k">payment_hash</span> ${esc(pay.payment_hash)}
<span class="k">status</span>       ${esc(pay.status)}</pre>`);
await sleep(17000);

// 8. Reset again: a judge can always start over.
await ov("hideCard");
await page.evaluate(() => window.scrollTo({ top: 0 }));
await ov("caption", 9, "A judge can start over at any time",
  "Once a cycle is over, anyone can start a new one. While a cycle is running, the hosted version asks for a demo key.");
await page.waitForSelector("#now button");
await sleep(3000);
await page.click("#now button");
await page.waitForSelector("#reset:not([hidden])");
await sleep(3500);
await page.click("#reset-go");
await waitFor((s) => s.records.length === 0, 15000, "second reset");
await waitFor((s) => paidCount(round(s, 1)) >= 2, 30000, "fresh autopay");
await sleep(4000);

await ov("hideCaption");
await ov("card", END);
await sleep(17000);

await context.close(); // flushes the video file
await browser.close();
console.log("recorded to", OUT);
