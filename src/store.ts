// Files on disk: the group definition (data/group.json) and an append-only
// ledger of every payment attempt (data/ledger.jsonl). Both survive restarts.

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { ContributionRecord, Group } from "./ajo.js";

export const DATA_DIR = process.env.AJO_DATA ?? "data";
export const GROUP_FILE = `${DATA_DIR}/group.json`;
export const LEDGER_FILE = `${DATA_DIR}/ledger.jsonl`;

export function saveGroup(g: Group, file = GROUP_FILE) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ ...g, contribution: g.contribution.toString() }, null, 2) + "\n");
}

export function loadGroup(file = GROUP_FILE): Group {
  if (!existsSync(file)) throw new Error(`no group yet (${file}); run: npm run ajo -- init`);
  const raw = JSON.parse(readFileSync(file, "utf8"));
  return { ...raw, contribution: BigInt(raw.contribution) };
}

export class Ledger {
  private records: ContributionRecord[] = [];

  constructor(private file = LEDGER_FILE) {
    mkdirSync(dirname(file), { recursive: true });
    if (!existsSync(file)) return;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      this.records.push({ ...r, amount: BigInt(r.amount) });
    }
  }

  add(r: ContributionRecord) {
    this.records.push(r);
    appendFileSync(this.file, JSON.stringify({ ...r, amount: r.amount.toString() }) + "\n");
  }

  all(): readonly ContributionRecord[] {
    return this.records;
  }

  /**
   * Move this ledger's file aside (ledger-<time>.jsonl), so the next Ledger starts
   * empty. Nothing is deleted. A payment that finishes after the move is still
   * written here, in the archived file, never in the new cycle's record.
   */
  archive(now = Date.now()): string {
    const to = this.file.replace(/\.jsonl$/, `-${new Date(now).toISOString().replace(/[:.]/g, "-")}.jsonl`);
    if (existsSync(this.file)) renameSync(this.file, to);
    this.file = to;
    return to;
  }
}
