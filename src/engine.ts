// Makes the payments. Each contribution is a keysend from the payer's own Fiber
// node straight to the recipient's node. The engine never holds money: in this
// demo it only asks each member's node (their wallet) to pay.

import { contributionState, dueAt, outstanding, recipientOf, type Group } from "./ajo.js";
import { FiberClient } from "./fiber.js";
import { explain } from "./reasons.js";
import type { Ledger } from "./store.js";

/** What the engine needs from a member's node. FiberClient in real use, a fake in tests. */
export type PayerNode = Pick<FiberClient, "keysend" | "waitForPayment" | "listChannels" | "outboundBalance">;

const RETRY_AFTER_MS = 30_000;

export class Engine {
  private clients = new Map<string, PayerNode>();
  private busy = new Set<string>();

  constructor(
    private group: Group,
    private ledger: Ledger,
    nodeFor: (rpcUrl: string) => PayerNode = (url) => new FiberClient(url),
  ) {
    for (const m of group.members) this.clients.set(m.id, nodeFor(m.rpcUrl));
  }

  /** Payments being sent right now. */
  get inFlight(): number {
    return this.busy.size;
  }

  client(memberId: string): PayerNode {
    const c = this.clients.get(memberId);
    if (!c) throw new Error(`unknown member ${memberId}`);
    return c;
  }

  /**
   * Pay one member's contribution for one round. Safe to call twice: a paid
   * contribution is skipped, and one still in flight is resolved, not resent.
   */
  async pay(round: number, from: string): Promise<"paid" | "failed" | "skipped"> {
    const g = this.group;
    const to = recipientOf(g, round);
    if (from === to) throw new Error(`${from} is the recipient of round ${round}`);
    // Never pay ahead of the schedule.
    if (Date.now() < dueAt(g, round)) throw new Error(`round ${round} is not due yet`);
    const key = `${round}:${from}`;
    if (this.busy.has(key)) return "skipped";
    this.busy.add(key);
    try {
      const payer = this.client(from);
      const { state, record } = contributionState(g, this.ledger.all(), round, from, Date.now());
      if (state === "paid") return "skipped";

      // A payment sent earlier but never confirmed (e.g. the engine restarted): check it, never resend blindly.
      if (state === "paying" && record?.paymentHash) {
        const s = await payer.waitForPayment(record.paymentHash, 5_000);
        if (s.status === "Success") return this.record(round, from, to, "paid", record.paymentHash);
        if (s.status !== "Failed") return "skipped";
      }

      const recipient = g.members.find((m) => m.id === to)!;
      if (!recipient.pubkey) throw new Error(`no pubkey for ${to}; run init`);
      let hash: string | undefined;
      try {
        const sent = await payer.keysend(recipient.pubkey, g.contribution);
        hash = sent.paymentHash;
        this.record(round, from, to, "pending", hash);
        const s = await payer.waitForPayment(hash);
        if (s.status === "Success") return this.record(round, from, to, "paid", hash);
        if (s.status === "Failed") return this.record(round, from, to, "failed", hash, s.failedError ?? "payment failed");
        return "skipped"; // still in flight; the next call resolves it
      } catch (e) {
        return this.record(round, from, to, "failed", hash, (e as Error).message);
      }
    } finally {
      this.busy.delete(key);
    }
  }

  /** Pay everything due now for members with autopay on. Payments run in parallel. */
  async autopay(): Promise<void> {
    const auto = new Set(this.group.members.filter((m) => m.autopay).map((m) => m.id));
    const now = Date.now();
    const due = outstanding(this.group, this.ledger.all(), now).filter((o) => {
      if (!auto.has(o.from)) return false;
      // After a failure, wait before retrying so a broken node does not flood the ledger.
      const { state, record } = contributionState(this.group, this.ledger.all(), o.round, o.from, now);
      return state !== "failed" || now - (record?.at ?? 0) > RETRY_AFTER_MS;
    });
    await Promise.all(due.map((o) => this.pay(o.round, o.from)));
  }

  private record(round: number, from: string, to: string, status: "pending" | "paid" | "failed", paymentHash?: string, error?: string) {
    const reason = error === undefined ? undefined : explain(error);
    this.ledger.add({ groupId: this.group.id, round, from, to, amount: this.group.contribution, status, paymentHash, at: Date.now(), reason, error });
    return status === "pending" ? ("skipped" as const) : status;
  }
}

export { explain };

export interface MemberHealth {
  id: string;
  ok: boolean;
  problem?: string;
  readyChannels?: number;
  spendable?: string;
  /** Shannons a member may need before they are paid back: one contribution per other member. */
  needed?: string;
  /** True when spendable < needed: a cycle could leave this member short. */
  short?: boolean;
}

/** Can each member pay a contribution right now? Checked against their own node. */
export async function health(engine: Engine, group: Group): Promise<MemberHealth[]> {
  return Promise.all(group.members.map(async (m): Promise<MemberHealth> => {
    try {
      const chans = await engine.client(m.id).listChannels();
      const ready = chans.filter((c) => c.state === "ChannelReady");
      const spendable = ready.reduce((s, c) => s + c.localBalance, 0n);
      const needed = group.contribution * BigInt(group.members.length - 1);
      const base = { id: m.id, readyChannels: ready.length, spendable: spendable.toString(), needed: needed.toString(), short: spendable < needed };
      if (!ready.length) return { ...base, ok: false, problem: "no open channel with the hub (fiber/open-member-channel.sh)" };
      if (spendable < group.contribution) return { ...base, ok: false, problem: "balance is below one contribution" };
      return { ...base, ok: true };
    } catch {
      return { id: m.id, ok: false, problem: "wallet node is offline" };
    }
  }));
}
