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

let state, balances = {};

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
  if (!r.ok) alert(body.error ?? `Server error ${r.status}`);
  else if (body.result === "failed") alert(`Payment failed: ${(body.error ?? "unknown error").split(": ")[0]}\n\n${body.error ?? ""}`);
  else if (body.result === "skipped") btn.textContent = "Still sending...";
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
  const cur = currentRound();
  if (!cur) {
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
      if (c.state === "failed" && c.error) cell.append(el("small", { class: "err", title: c.error }, c.error.split(": ")[0]));
      if (c.state === "due" || c.state === "failed") {
        const b = el("button", {}, "Pay");
        b.onclick = () => pay(r.round, m.id, b);
        cell.append(" ", b);
      }
      row.append(cell);
    }
    grid.append(row);
  }

  renderMembers();
  renderLog();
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
  log.replaceChildren();
  const items = state.rounds.flatMap((r) =>
    r.contributions.filter((c) => c.state === "paid").map((c) => ({ ...c, round: r.round, to: r.recipient })));
  items.sort((a, b) => b.at - a.at);
  for (const i of items) {
    log.append(el("li", {},
      `${clock(i.at)}  ${nameOf(i.from)} paid ${nameOf(i.to)} ${fmt(state.group.contribution)} (round ${i.round})  `,
      el("code", {}, `${i.paymentHash.slice(0, 18)}...`)));
  }
  if (!items.length) log.append(el("li", { class: "muted" }, "No payments yet."));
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

refresh().then(refreshHealth);
refreshBalances();
setInterval(refreshHealth, 10000);
setInterval(refresh, 2000);
setInterval(refreshBalances, 10000);
