// The running group: its definition, its ledger and the engine that pays for it.
// Reset swaps all three for a fresh cycle that starts now, without restarting anything.

import { existsSync, readFileSync } from "node:fs";
import { allRounds, groupFromConfig, type Group, type GroupConfig } from "./ajo.js";
import { Engine, type PayerNode } from "./engine.js";
import { FiberClient } from "./fiber.js";
import { GROUP_FILE, LEDGER_FILE, Ledger, loadGroup, saveGroup } from "./store.js";

export interface SessionOptions {
  /** Group config that Reset starts from (group.example.json). */
  configFile?: string;
  groupFile?: string;
  ledgerFile?: string;
  nodeFor?: (rpcUrl: string) => PayerNode;
  /** Look up a member's node key when the group file does not have it yet. */
  lookupPubkey?: (rpcUrl: string) => Promise<string>;
}

export class ResetRefused extends Error {}

export class Session {
  group: Group;
  ledger: Ledger;
  engine: Engine;
  private opts: Required<SessionOptions>;

  constructor(opts: SessionOptions = {}) {
    this.opts = {
      configFile: opts.configFile ?? process.env.AJO_GROUP_CONFIG ?? "group.example.json",
      groupFile: opts.groupFile ?? GROUP_FILE,
      ledgerFile: opts.ledgerFile ?? LEDGER_FILE,
      nodeFor: opts.nodeFor ?? ((url) => new FiberClient(url)),
      lookupPubkey: opts.lookupPubkey ?? (async (url) => (await new FiberClient(url).nodeInfo()).pubkey),
    };
    // First run: no group yet, so make one from the config, starting now.
    if (!existsSync(this.opts.groupFile)) saveGroup(groupFromConfig(this.readConfig(), Date.now()), this.opts.groupFile);
    this.group = loadGroup(this.opts.groupFile);
    this.ledger = new Ledger(this.opts.ledgerFile);
    this.engine = new Engine(this.group, this.ledger, this.opts.nodeFor);
  }

  /**
   * Start a fresh cycle: the group is rebuilt from its config with round 1 due now,
   * and the payment record starts empty. The old record is archived, not deleted.
   * Channels and balances are not touched.
   */
  async reset(now = Date.now()): Promise<{ group: Group; archived?: string }> {
    if (this.engine.inFlight > 0) throw new ResetRefused("A payment is still being sent. Try again in a few seconds.");
    const cfg = this.readConfig();
    const known = Object.fromEntries(this.group.members.filter((m) => m.pubkey).map((m) => [m.id, m.pubkey!]));
    const group = groupFromConfig(cfg, now, known);
    for (const m of group.members) if (!m.pubkey) m.pubkey = await this.opts.lookupPubkey(m.rpcUrl);

    saveGroup(group, this.opts.groupFile);
    const archived = this.ledger.archive(now);
    this.group = group;
    this.ledger = new Ledger(this.opts.ledgerFile);
    this.engine = new Engine(group, this.ledger, this.opts.nodeFor);
    return { group, archived };
  }

  /**
   * True once the cycle is finished: every round has been paid in full, or the last round has had its
   * full interval (even if someone never paid). A finished cycle can be restarted without the demo key,
   * because a restart can no longer interrupt anyone's round.
   */
  cycleOver(now = Date.now()): boolean {
    const g = this.group;
    if (now >= g.startAt + g.payoutOrder.length * g.roundEveryMs) return true;
    return allRounds(g, this.ledger.all(), now).every((r) => r.complete && r.dueAt <= now);
  }

  /** Look up node keys the group file is missing (first run). Returns how many were found. */
  async fillPubkeys(): Promise<number> {
    let found = 0;
    for (const m of this.group.members) {
      if (m.pubkey) continue;
      m.pubkey = await this.opts.lookupPubkey(m.rpcUrl).catch(() => undefined);
      if (m.pubkey) found++;
    }
    if (found) saveGroup(this.group, this.opts.groupFile);
    return found;
  }

  private readConfig(): GroupConfig {
    return JSON.parse(readFileSync(this.opts.configFile, "utf8")) as GroupConfig;
  }
}
