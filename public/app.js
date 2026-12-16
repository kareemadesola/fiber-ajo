// Ajo status page. Polls the API every 2 s and redraws.

const CKB = 100_000_000;
const fmt = (shannons) => `${(Number(shannons) / CKB).toLocaleString("en-US", { maximumFractionDigits: 2 })} CKB`;
const clock = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour12: false });
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "class" ? (e.className = v) : e.setAttribute(k, v);
  for (const k of kids) e.append(k);
  return e;
};

let state, balances = {}, config = { resetNeedsKey: false };

// Messages appear on the page; alert() and confirm() are blocked on many hosted pages.
let toastTimer;
function toast(text, bad = false) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.className = bad ? "toast bad" : "toast";
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), bad ? 9000 : 4000);
}

// Old records stored "reason: raw" in error; new ones have a separate reason.
const reasonOf = (x) => x.reason ?? (x.error ? x.error.split(": ")[0] : "");
const shortHash = (h) => (h.length > 16 ? `${h.slice(0, 8)}...${h.slice(-6)}` : h);

async function copy(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el("textarea");
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  btn.textContent = "copied";
  setTimeout(() => (btn.textContent = "copy"), 1500);
}

async function refresh() {
  try {
    state = await (await fetch("/api/state")).json();
    render();
  } catch {
    document.getElementById("sub").textContent = "Server not reachable";
  }
}

async function refreshBalances() {
  balances = await (await fetch("/api/balances")).json().catch(() => ({}));
  if (state) renderMembers();
}

async function pay(round, member, btn) {
  btn.disabled = true;
  btn.textContent = "Paying...";
  const r = await fetch(`/api/rounds/${round}/pay/${member}`, { method: "POST" });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) toast(body.error ?? `Server error ${r.status}`, true);
  else if (body.result === "failed") toast(`${nameOf(member)}'s payment failed. ${body.reason ?? reasonOf(body)}`, true);
  else if (body.result === "skipped") btn.textContent = "Still sending...";
  else if (body.result === "paid") toast(`${nameOf(member)} paid round ${round}.`);
  await refresh();
  refreshBalances();
}

const nameOf = (id) => state.group.members.find((m) => m.id === id)?.name ?? id;

function currentRound() {
  return state.rounds.find((r) => !r.complete && r.dueAt <= state.now) ?? state.rounds.find((r) => r.dueAt > state.now);
}

function render() {
  const g = state.group;
  document.getElementById("name").textContent = g.name;
  document.getElementById("sub").textContent =
    `${g.members.length} members - ${fmt(g.contribution)} each per round - a new round every ${g.roundEveryMs >= 60000 ? `${g.roundEveryMs / 60000} min` : `${Math.round(g.roundEveryMs / 1000)} s`}`;

  // Headline: what is happening now.
  const now = document.getElementById("now");
  now.replaceChildren();
  syncNow();
  const cur = currentRound();
  if (state.cycleOver) {
    const start = el("button", {}, "Start a new cycle");
    start.onclick = openReset;
    now.append(
      el("h2", {}, cur ? "This cycle's time is over" : "Cycle complete"),
      el("p", {}, cur ? "The last round has ended. Start a new cycle to watch the payments again." : "Every member has received the pot once. Start a new cycle to watch the payments again."),
      start,
    );
  } else if (!cur) {
    now.append(el("h2", {}, "Cycle complete"), el("p", {}, "Every member has received the pot once."));
  } else {
    const paid = cur.contributions.filter((c) => c.state === "paid").length;
    const due = cur.dueAt <= state.now;
    now.append(
      el("p", { class: "muted" }, due ? `Round ${cur.round} of ${state.rounds.length}, due ${clock(cur.dueAt)}` : `Round ${cur.round} starts at ${clock(cur.dueAt)}`),
      el("h2", {}, `${nameOf(cur.recipient)} receives ${fmt(cur.pot)}`),
      el("div", { class: "bar" }, el("span", { style: `width:${(100 * paid) / cur.contributions.length}%` })),
      el("p", {}, `${fmt(cur.collected)} of ${fmt(cur.pot)} arrived - ${paid} of ${cur.contributions.length} members paid`),
    );
  }

  // Grid: members down, rounds across.
  const grid = document.getElementById("grid");
  grid.replaceChildren();
  const head = el("tr", {}, el("th", {}, "Member"));
  for (const r of state.rounds) {
    head.append(el("th", {}, `Round ${r.round}`, el("br"), el("small", {}, `to ${nameOf(r.recipient)} - ${clock(r.dueAt)}`)));
  }
  grid.append(head);
  for (const m of g.members) {
    const row = el("tr", {}, el("td", {}, m.name, el("br"), el("small", { class: "muted" }, m.country ?? "")));
    for (const r of state.rounds) {
      if (r.recipient === m.id) {
        row.append(el("td", {}, el("span", { class: "pill self" }, r.complete ? `got ${fmt(r.pot)}` : "receives")));
        continue;
      }
      const c = r.contributions.find((x) => x.from === m.id);
      const cell = el("td", {}, el("span", { class: `pill ${c.state}`, title: c.error ?? c.paymentHash ?? "" }, c.state));
      if (c.state === "failed" && c.error) cell.append(el("small", { class: "err", title: c.error }, reasonOf(c)));
      if (c.state === "due" || c.state === "failed") {
        const b = el("button", {}, "Pay");
        b.onclick = () => pay(r.round, m.id, b);
        cell.append(" ", b);
      }
      row.append(cell);
    }
    grid.append(row);
  }

  renderOutstanding();
  renderMembers();
  renderLog();
}

// Who has not paid a round that is already due.
function renderOutstanding() {
  const box = document.getElementById("outstanding");
  const owed = state.rounds.filter((r) => r.dueAt <= state.now).flatMap((r) =>
    r.contributions.filter((c) => c.state !== "paid").map((c) => ({ ...c, round: r.round, to: r.recipient, dueAt: r.dueAt })));
  box.replaceChildren();
  if (!owed.length) {
    box.append(el("p", { class: "muted" }, "Nobody owes anything right now."));
    return;
  }
  box.append(el("ul", { class: "owed" }, ...owed.map((o) => {
    const late = Math.max(0, Math.round((state.now - o.dueAt) / 1000));
    const lateText = late >= 120 ? `${Math.round(late / 60)} min late` : `${late} s late`;
    const what = o.state === "paying" ? "payment being sent" : o.state === "failed" ? `last try failed: ${reasonOf(o)}` : "not paid yet";
    return el("li", {}, el("strong", {}, nameOf(o.from)), ` owes ${nameOf(o.to)} ${fmt(state.group.contribution)} for round ${o.round} - ${lateText}, ${what}`);
  })));
}

function renderMembers() {
  const box = document.getElementById("members");
  box.replaceChildren();
  for (const m of state.group.members) {
    const t = state.totals[m.id];
    const bal = balances[m.id];
    box.append(el("div", { class: "member" },
      el("strong", {}, m.name), el("span", { class: "muted" }, ` ${m.country ?? ""}`),
      el("p", {}, `Paid ${fmt(t.paid)} - received ${fmt(t.received)}`),
      el("p", { class: "muted" }, `Wallet balance: ${bal == null ? "..." : fmt(bal)}`),
      el("p", { class: "muted" }, m.autopay ? "Autopay on" : "Pays by hand"),
    ));
  }
}

function renderLog() {
  const log = document.getElementById("log");
  log.replaceChildren(el("tr", {}, ...["Time", "Round", "From", "To", "Amount", "Status", "Payment hash", "Reason"].map((h) => el("th", {}, h))));
  for (const r of state.records) {
    const hash = el("td", {});
    if (r.paymentHash) {
      const b = el("button", { class: "copy", title: "Copy the full hash" }, "copy");
      b.onclick = () => copy(r.paymentHash, b);
      hash.append(el("code", { title: r.paymentHash }, shortHash(r.paymentHash)), b);
    } else hash.append(el("span", { class: "muted" }, "none"));
    const why = el("td", { class: "why" });
    if (r.status === "failed") {
      why.append(reasonOf(r));
      if (r.error) why.append(el("details", {}, el("summary", {}, "node error"), el("pre", {}, r.error)));
    }
    const label = r.status === "pending" ? "paying" : r.status;
    log.append(el("tr", {},
      el("td", {}, clock(r.at)), el("td", {}, String(r.round)), el("td", {}, nameOf(r.from)), el("td", {}, nameOf(r.to)),
      el("td", {}, fmt(r.amount)), el("td", {}, el("span", { class: `pill ${label}` }, label)), hash, why));
  }
  if (!state.records.length) log.append(el("tr", {}, el("td", { colspan: "8", class: "muted" }, "No payments yet.")));
}

async function refreshHealth() {
  const box = document.getElementById("health");
  const list = await (await fetch("/api/health")).json().catch(() => null);
  const bad = (list ?? []).filter((h) => !h.ok);
  box.hidden = !bad.length;
  if (!bad.length || !state) return;
  box.replaceChildren(el("strong", {}, "Some members cannot pay right now"),
    el("ul", {}, ...bad.map((h) => el("li", {}, `${nameOf(h.id)}: ${h.problem}`))));
}

// While the reset confirmation is open after a cycle has ended, it replaces the
// "cycle is over" card, so the two never show at once.
function syncNow() {
  const open = !document.getElementById("reset").hidden;
  document.getElementById("now").hidden = open && Boolean(state?.cycleOver);
}

function closeReset() {
  document.getElementById("reset").hidden = true;
  syncNow();
}

// Reset demo: an in-page confirmation, with a warning for members who could run short.
async function openReset() {
  const panel = document.getElementById("reset");
  panel.hidden = false;
  syncNow();
  document.getElementById("reset-msg").textContent = "";
  config = (await (await fetch("/api/config")).json().catch(() => null)) ?? config;
  document.getElementById("reset-key-row").hidden = !config.resetNeedsKey;
  const warn = document.getElementById("reset-warn");
  warn.replaceChildren(el("li", { class: "muted" }, "Checking each member's channel balance..."));
  const list = (await (await fetch("/api/health")).json().catch(() => null)) ?? [];
  warn.replaceChildren(...list.filter((h) => !h.ok || h.short).map((h) => el("li", {},
    `${nameOf(h.id)}: ` + (h.ok ? `has ${fmt(h.spendable)}, may need up to ${fmt(h.needed)} before being paid back. Top up with: npm run ajo -- topup` : h.problem))));
}

async function doReset() {
  const msg = document.getElementById("reset-msg");
  const go = document.getElementById("reset-go");
  go.disabled = true;
  msg.className = "msg";
  msg.textContent = "Resetting...";
  const r = await fetch("/api/reset", { method: "POST", headers: { "x-demo-key": document.getElementById("reset-key").value } });
  const body = await r.json().catch(() => ({}));
  go.disabled = false;
  if (!r.ok) {
    msg.className = "msg bad";
    msg.textContent = body.error ?? `Server error ${r.status}`;
    return;
  }
  closeReset();
  toast("New cycle started. Round 1 is due now.");
  await refresh();
  refreshBalances();
}

document.getElementById("reset-open").onclick = openReset;
document.getElementById("reset-cancel").onclick = closeReset;
document.getElementById("reset-go").onclick = doReset;
fetch("/api/config").then((r) => r.json()).then((c) => (config = c)).catch(() => {});

refresh().then(refreshHealth);
refreshBalances();
setInterval(refreshHealth, 10000);
setInterval(refresh, 2000);
setInterval(refreshBalances, 10000);
