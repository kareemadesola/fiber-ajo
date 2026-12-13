// Ajo (rotating savings) rules. Pure functions: no network, no clock reads.
//
// A group of N members agrees on a contribution, a payout order and a schedule.
// In round k, the member at payoutOrder[k] is the recipient and every other member
// pays them the contribution directly. Nobody holds a pot: money goes member to member.

export interface Member {
  id: string;
  name: string;
  country?: string;
  /** Local RPC URL of this member's Fiber node (their wallet). */
  rpcUrl: string;
  /** Fiber node public key; filled in by `ajo init`. */
  pubkey?: string;
  /** Pay automatically when a round is due. Off = the member pays by hand. */
  autopay?: boolean;
}

export interface Group {
  id: string;
  name: string;
  /** Contribution per member per round, in shannons (1 CKB = 100,000,000). */
  contribution: bigint;
  members: Member[];
  /** Member ids, in the order they receive the payout. */
  payoutOrder: string[];
  /** When round 1 is due (ms since epoch). */
  startAt: number;
  /** Time between rounds (ms). */
  roundEveryMs: number;
}

export type RecordStatus = "pending" | "paid" | "failed";

/** One attempt by one member to pay one round. Appended to the ledger. */
export interface ContributionRecord {
  groupId: string;
  round: number;
  from: string;
  to: string;
  amount: bigint;
  status: RecordStatus;
  paymentHash?: string;
  at: number;
  /** For a failed attempt: a plain sentence saying why (see reasons.ts). */
  reason?: string;
  /** For a failed attempt: the node's raw error text, kept for debugging. */
  error?: string;
}

export type ContributionState = "paid" | "paying" | "failed" | "due" | "upcoming";

export interface RoundView {
  round: number;
  recipient: string;
  dueAt: number;
  pot: bigint;
  collected: bigint;
  complete: boolean;
  contributions: { from: string; state: ContributionState; paymentHash?: string; at?: number; reason?: string; error?: string }[];
}

export function validateGroup(g: Group): string[] {
  const errors: string[] = [];
  const ids = g.members.map((m) => m.id);
  if (g.members.length < 2) errors.push("a group needs at least 2 members");
  if (new Set(ids).size !== ids.length) errors.push("member ids must be unique");
  if (g.contribution <= 0n) errors.push("contribution must be positive");
  if (g.roundEveryMs <= 0) errors.push("roundEveryMs must be positive");
  const order = [...g.payoutOrder].sort().join(",");
  if (order !== [...ids].sort().join(",")) errors.push("payoutOrder must list every member exactly once");
  return errors;
}

export const roundCount = (g: Group) => g.payoutOrder.length;

export function recipientOf(g: Group, round: number): string {
  if (round < 1 || round > roundCount(g)) throw new Error(`round must be 1..${roundCount(g)}`);
  return g.payoutOrder[round - 1];
}

export function payersOf(g: Group, round: number): string[] {
  const to = recipientOf(g, round);
  return g.members.map((m) => m.id).filter((id) => id !== to);
}

export const dueAt = (g: Group, round: number) => g.startAt + (round - 1) * g.roundEveryMs;

/** The latest record for (round, from); later records replace earlier ones. */
function latest(records: readonly ContributionRecord[], groupId: string, round: number, from: string) {
  let last: ContributionRecord | undefined;
  for (const r of records) {
    if (r.groupId === groupId && r.round === round && r.from === from) {
      // A paid record is final: a later failed retry must never hide it.
      if (last?.status === "paid") continue;
      last = r;
    }
  }
  return last;
}

export function contributionState(
  g: Group,
  records: readonly ContributionRecord[],
  round: number,
  from: string,
  now: number,
): { state: ContributionState; record?: ContributionRecord } {
  const rec = latest(records, g.id, round, from);
  if (rec?.status === "paid") return { state: "paid", record: rec };
  if (rec?.status === "pending") return { state: "paying", record: rec };
  if (rec?.status === "failed") return { state: "failed", record: rec };
  return { state: now >= dueAt(g, round) ? "due" : "upcoming" };
}

export function roundView(g: Group, records: readonly ContributionRecord[], round: number, now: number): RoundView {
  const payers = payersOf(g, round);
  const contributions = payers.map((from) => {
    const { state, record } = contributionState(g, records, round, from, now);
    return { from, state, paymentHash: record?.paymentHash, at: record?.at, reason: record?.reason, error: record?.error };
  });
  const paid = contributions.filter((c) => c.state === "paid").length;
  return {
    round,
    recipient: recipientOf(g, round),
    dueAt: dueAt(g, round),
    pot: g.contribution * BigInt(payers.length),
    collected: g.contribution * BigInt(paid),
    complete: paid === payers.length,
    contributions,
  };
}

export function allRounds(g: Group, records: readonly ContributionRecord[], now: number): RoundView[] {
  return Array.from({ length: roundCount(g) }, (_, i) => roundView(g, records, i + 1, now));
}

/** Contributions that should be paid now: due (or failed before) and not yet paid or in flight. */
export function outstanding(g: Group, records: readonly ContributionRecord[], now: number) {
  const out: { round: number; from: string; to: string }[] = [];
  for (const r of allRounds(g, records, now)) {
    for (const c of r.contributions) {
      if (c.state === "due" || c.state === "failed") out.push({ round: r.round, from: c.from, to: r.recipient });
    }
  }
  return out;
}

/** Net position of a member over the whole cycle so far: received minus paid. */
export function memberTotals(g: Group, records: readonly ContributionRecord[], now: number) {
  const totals = new Map(g.members.map((m) => [m.id, { paid: 0n, received: 0n }]));
  for (const r of allRounds(g, records, now)) {
    for (const c of r.contributions) {
      if (c.state !== "paid") continue;
      totals.get(c.from)!.paid += g.contribution;
      totals.get(r.recipient)!.received += g.contribution;
    }
  }
  return totals;
}

/** The group file people edit (group.example.json): amounts in CKB, interval in minutes. */
export interface GroupConfig {
  id: string;
  name: string;
  contributionCkb: number;
  roundEveryMinutes: number;
  members: Member[];
  payoutOrder: string[];
}

/** Build a group from its config, with round 1 due at startAt. Keys already known are kept. */
export function groupFromConfig(cfg: GroupConfig, startAt: number, knownPubkeys: Record<string, string> = {}): Group {
  const group: Group = {
    id: cfg.id,
    name: cfg.name,
    contribution: BigInt(Math.round(cfg.contributionCkb * 1e8)),
    members: cfg.members.map((m) => ({ ...m, pubkey: m.pubkey ?? knownPubkeys[m.id] })),
    payoutOrder: [...cfg.payoutOrder],
    startAt,
    roundEveryMs: Math.round(cfg.roundEveryMinutes * 60_000),
  };
  const errors = validateGroup(group);
  if (!Number.isFinite(startAt)) errors.push("bad start time");
  if (errors.length) throw new Error(errors.join("; "));
  return group;
}

/** One line per payment attempt for the Payment record: the latest status of each attempt, newest first. */
export function paymentLog(records: readonly ContributionRecord[]): ContributionRecord[] {
  const byAttempt = new Map<string, ContributionRecord>();
  records.forEach((r, i) => byAttempt.set(r.paymentHash ?? `nohash:${i}`, r));
  return [...byAttempt.values()].sort((a, b) => b.at - a.at);
}
