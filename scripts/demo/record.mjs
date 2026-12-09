// Records the Ajo demo video by driving the real status page.
// Every payment in the video is a real Fiber keysend payment on CKB testnet.
//
// Usage (server must be running on a fresh demo group, see scripts/demo/make-video.sh):
//   node scripts/demo/record.mjs http://127.0.0.1:8091 out-dir
import { chromium } from "playwright-core";
import { homedir } from "node:os";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://127.0.0.1:8091";
const OUT = process.argv[3] ?? "docs/video/raw";
const W = 1600, H = 900;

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

// Overlay: full-screen cards and a caption bar, added on top of the real page.
const OVERLAY_CSS = `
#ov-card { position: fixed; inset: 0; background: #12302a; color: #fff; display: flex; flex-direction: column;
  justify-content: center; padding: 0 140px; z-index: 10; transition: opacity .5s; font-family: system-ui, sans-serif; }
#ov-card.hidden { opacity: 0; pointer-events: none; }
#ov-card h1 { font-size: 64px; margin: 0 0 18px; }
#ov-card h2 { font-size: 30px; font-weight: 400; margin: 10px 0; color: #cfe6de; }
#ov-card ul { font-size: 30px; line-height: 1.6; margin: 10px 0 24px; padding-left: 34px; }
#ov-card .tbl { font-size: 25px; border-collapse: collapse; margin: 8px 0 24px; background: none; border: 0; }
#ov-card .tbl td { padding: 9px 26px 9px 0; border-bottom: 1px solid #2f5249; color: #fff; }
#ov-card .tbl td.ok { color: #8fe0b8; font-weight: 600; } #ov-card .tbl td.demo { color: #ffd38a; font-weight: 600; }
#ov-cap { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); width: 1200px; background: rgba(18,48,42,.95);
  color: #fff; border-radius: 12px; padding: 16px 24px; z-index: 9; font-family: system-ui, sans-serif; transition: opacity .4s; }
#ov-cap.hidden { opacity: 0; }
#ov-cap b { display: inline-block; background: #8fe0b8; color: #12302a; border-radius: 50%; width: 34px; height: 34px;
  text-align: center; line-height: 34px; margin-right: 12px; font-size: 19px; }
#ov-cap .t { font-size: 25px; font-weight: 600; } #ov-cap p { margin: 6px 0 0 46px; font-size: 19px; color: #cfe6de; }
body { padding-bottom: 150px; }`;

const TITLE = `
  <h1>Ajo over Fiber</h1>
  <h2>Cross-border rotating savings, paid member to member</h2>
  <h2 style="font-size:24px;margin-top:30px">Nervos "Show Me the Use Case" Fiber hackathon &middot; Dec 2026</h2>`;

const PROBLEM = `
  <h1 style="font-size:54px">Ajo runs on trust in one collector</h1>
  <ul>
    <li>Ajo, esusu, susu, chama, tanda, stokvel: millions save this way</li>
    <li>Every round, one person collects and holds everyone's money</li>
    <li>When members live in different countries, every payment pays transfer fees</li>
  </ul>
  <h2>Ajo over Fiber: each member pays that round's recipient directly. No pot, no collector.</h2>`;

const SETUP = (s) => `
  <h1 style="font-size:50px">The demo group</h1>
  <ul>
    <li>4 members: ${s.group.members.map((m) => `${m.name} (${m.country})`).join(", ")}</li>
    <li>${Number(s.group.contribution) / 1e8} CKB each per round; payout order ${s.group.payoutOrder.map((id) => s.group.members.find((m) => m.id === id).name).join(" &rarr; ")}</li>
    <li>Each member has their own Fiber node (wallet); payments route through a public hub node</li>
    <li>Rounds every ${s.group.roundEveryMs / 1000} seconds here so the whole cycle fits in the video</li>
  </ul>
  <h2>Ada, Bayo and Chidi use autopay. Dami pays by hand.</h2>`;

const END = `
  <h1 style="font-size:50px">What you just saw</h1>
  <table class="tbl">
    <tr><td>Member-to-member payments over Fiber (keysend), CKB testnet</td><td class="ok">Real</td></tr>
    <tr><td>Schedule, autopay, double-payment protection, shared payment record</td><td class="ok">Real</td></tr>
    <tr><td>Every member paid 30 CKB and received 30 CKB; nobody held the pot</td><td class="ok">Real</td></tr>
    <tr><td>Member wallets: 4 nodes on one machine, driven by the app</td><td class="demo">Demo</td></tr>
    <tr><td>Stablecoin (RUSD) instead of CKB</td><td class="demo">Next</td></tr>
  </table>
  <h2>For diaspora associations, church and professional groups saving across borders</h2>
  <h2 style="font-size:24px">Team: Adesola Kareem &amp; Adedoyin</h2>`;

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

await ov("card", TITLE);
await sleep(6000);
await ov("card", PROBLEM);
await sleep(12000);
await ov("card", SETUP(s0));
await sleep(10000);
await ov("hideCard");

await ov("caption", 1, "The group's shared page",
  "Rounds across the top, members down the side. Every member sees the same record.");
await waitFor((s) => s.now >= s.group.startAt, 60000, "round 1 start");

await ov("caption", 2, "Round 1: Ada receives. Autopay members pay her directly over Fiber.",
  "Bayo and Chidi's wallets each send 10 CKB straight to Ada's wallet. It settles in under a second.");
await waitFor((s) => paidCount(round(s, 1)) >= 2, 30000, "round 1 autopay");
await sleep(3500);

await ov("caption", 3, "Dami pays by hand: one tap",
  "The record shows exactly who is still due. No chasing in the group chat.");
await sleep(2500);
await payDami();
await waitFor((s) => round(s, 1).complete, 30000, "round 1 complete");
await sleep(4000);

await ov("caption", 4, "The rounds keep turning",
  "Each round a different member receives the full 30 CKB. Nobody ever holds the others' money.");
await waitFor((s) => s.now >= s.group.startAt + roundMs, roundMs + 10000, "round 2 start");
await waitFor((s) => paidCount(round(s, 2)) >= 2, 30000, "round 2 autopay");
await sleep(1500);
await payDami();
await waitFor((s) => round(s, 2).complete, 30000, "round 2 complete");

await waitFor((s) => s.now >= s.group.startAt + 2 * roundMs, roundMs + 10000, "round 3 start");
await waitFor((s) => paidCount(round(s, 3)) >= 2, 30000, "round 3 autopay");
await sleep(1500);
await payDami();
await waitFor((s) => round(s, 3).complete, 30000, "round 3 complete");

await ov("caption", 5, "Last round: Dami receives",
  "Everyone else pays Dami. When it completes, the cycle is done.");
await waitFor((s) => round(s, 4).complete, 2 * roundMs + 20000, "round 4 complete");
await sleep(4000);

await ov("caption", 6, "Everyone paid 30 CKB and received 30 CKB",
  "Each line in the payment record is a real Fiber payment with its ID.");
await page.evaluate(() => document.getElementById("members").scrollIntoView({ behavior: "smooth" }));
await sleep(9000);

await ov("card", END);
await sleep(12000);

await context.close(); // flushes the video file
await browser.close();
console.log("recorded to", OUT);
