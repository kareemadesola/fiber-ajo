import { test } from "node:test";
import assert from "node:assert/strict";
import { allRounds, memberTotals, outstanding, payersOf, recipientOf, roundView, validateGroup, type ContributionRecord, type Group } from "../src/ajo.js";

const MIN = 60_000;
const group: Group = {
  id: "g",
  name: "Test",
  contribution: 10n,
  members: ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), rpcUrl: "x" })),
  payoutOrder: ["b", "a", "d", "c"],
  startAt: 1_000_000,
  roundEveryMs: 10 * MIN,
};
const rec = (round: number, from: string, status: ContributionRecord["status"], at = 0): ContributionRecord => ({
  groupId: "g", round, from, to: recipientOf(group, round), amount: 10n, status, at, paymentHash: `h${round}${from}${at}`,
});

test("payout order decides each round's recipient; everyone else pays", () => {
  assert.equal(recipientOf(group, 1), "b");
  assert.deepEqual(payersOf(group, 1), ["a", "c", "d"]);
  assert.equal(recipientOf(group, 4), "c");
  assert.throws(() => recipientOf(group, 5));
});

test("validation catches a payout order that skips or repeats a member", () => {
  assert.deepEqual(validateGroup(group), []);
  assert.ok(validateGroup({ ...group, payoutOrder: ["a", "a", "b", "c"] }).length > 0);
  assert.ok(validateGroup({ ...group, contribution: 0n }).length > 0);
});

test("rounds are upcoming before their due time, then due", () => {
  const before = roundView(group, [], 2, group.startAt + 5 * MIN);
  assert.ok(before.contributions.every((c) => c.state === "upcoming"));
  const after = roundView(group, [], 2, group.startAt + 10 * MIN);
  assert.ok(after.contributions.every((c) => c.state === "due"));
});

test("a round completes when every payer has paid, and the pot is (n-1) x contribution", () => {
  const records = [rec(1, "a", "paid"), rec(1, "c", "paid")];
  let r = roundView(group, records, 1, group.startAt);
  assert.equal(r.pot, 30n);
  assert.equal(r.collected, 20n);
  assert.equal(r.complete, false);
  r = roundView(group, [...records, rec(1, "d", "paid")], 1, group.startAt);
  assert.equal(r.complete, true);
});

test("a paid contribution stays paid even if a later attempt is logged as failed", () => {
  const r = roundView(group, [rec(1, "a", "paid", 1), rec(1, "a", "failed", 2)], 1, group.startAt);
  assert.equal(r.contributions.find((c) => c.from === "a")!.state, "paid");
});

test("failed and pending attempts show as failed and paying", () => {
  const r = roundView(group, [rec(1, "a", "pending", 1), rec(1, "c", "pending", 1), rec(1, "c", "failed", 2)], 1, group.startAt);
  assert.equal(r.contributions.find((c) => c.from === "a")!.state, "paying");
  assert.equal(r.contributions.find((c) => c.from === "c")!.state, "failed");
});

test("outstanding lists due and failed contributions, not paid, paying or future ones", () => {
  const records = [rec(1, "a", "paid"), rec(1, "c", "pending"), rec(1, "d", "failed")];
  const out = outstanding(group, records, group.startAt + MIN);
  assert.deepEqual(out, [{ round: 1, from: "d", to: "b" }]);
});

test("after a full cycle everyone has paid and received the same amount", () => {
  const records: ContributionRecord[] = [];
  for (let round = 1; round <= 4; round++) for (const p of payersOf(group, round)) records.push(rec(round, p, "paid"));
  const now = group.startAt + 40 * MIN;
  assert.ok(allRounds(group, records, now).every((r) => r.complete));
  for (const t of memberTotals(group, records, now).values()) {
    assert.equal(t.paid, 30n);
    assert.equal(t.received, 30n);
  }
});
