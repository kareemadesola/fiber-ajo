// Keeps the demo's Fiber nodes running, so nobody has to start them in a terminal.
// On server start (and every minute after) it starts any node that is down, waits
// for its RPC, and reconnects the hub to each member (fnn does not always redial
// peers after a restart).
//
// Nodes are started detached: they keep running if the web server stops.
//
//   AJO_START_NODES=0      turn this off (you start the nodes yourself)
//   HUB_DIR, HUB_PORT      the hub node's folder and RPC port (default fiber/nodes/hub, 8237)

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Group } from "./ajo.js";
import { FiberClient } from "./fiber.js";

export interface NodeSpec {
  name: string;
  dir: string;
  rpcUrl: string;
}

const START_SCRIPT = resolve("fiber/start-node.sh");

export function demoNodes(group: Group): { hub: NodeSpec; members: NodeSpec[] } {
  const hubDir = resolve(process.env.HUB_DIR ?? "fiber/nodes/hub");
  return {
    hub: { name: "hub", dir: hubDir, rpcUrl: `http://127.0.0.1:${process.env.HUB_PORT ?? 8237}` },
    members: group.members.map((m) => ({ name: m.id, dir: resolve(`fiber/nodes/${m.id}`), rpcUrl: m.rpcUrl })),
  };
}

const up = (n: NodeSpec) => new FiberClient(n.rpcUrl, "Fibt", 3_000).nodeInfo().then(() => true, () => false);

async function startNode(n: NodeSpec, log: (s: string) => void): Promise<boolean> {
  if (!existsSync(`${n.dir}/config.yml`)) {
    log(`${n.name}: no node folder at ${n.dir}, not starting it`);
    return false;
  }
  log(`${n.name}: starting Fiber node`);
  const child = spawn(START_SCRIPT, [n.dir], { detached: true, stdio: "ignore" });
  child.on("error", (e) => log(`${n.name}: could not start: ${e.message}`));
  child.unref();
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1_000));
    if (await up(n)) return true;
  }
  log(`${n.name}: still not answering after 60 s; see ${n.dir}/fnn.log`);
  return false;
}

/** The node's own p2p address, from the line fnn logs when it starts listening. */
function listenAddress(dir: string): string | undefined {
  const file = `${dir}/fnn.log`;
  if (!existsSync(file)) return undefined;
  const hits = readFileSync(file, "latin1").match(/\/ip4\/0\.0\.0\.0\/tcp\/\d+\/p2p\/[A-Za-z0-9]+/g);
  return hits?.at(-1)?.replace("0.0.0.0", "127.0.0.1");
}

export async function ensureNodes(group: Group, log: (s: string) => void = console.log): Promise<void> {
  const { hub, members } = demoNodes(group);
  const all = [hub, ...members];
  const states = await Promise.all(all.map(up));
  await Promise.all(all.map((n, i) => (states[i] ? true : startNode(n, log))));

  // Reconnect the hub to members it is not talking to.
  const hubClient = new FiberClient(hub.rpcUrl, "Fibt", 5_000);
  const peers = await hubClient.call<{ peers: { pubkey: string }[] }>("list_peers").then((r) => new Set(r.peers.map((p) => p.pubkey)), () => null);
  if (!peers) return;
  for (const m of members) {
    const pubkey = group.members.find((x) => x.id === m.name)?.pubkey;
    if (!pubkey || peers.has(pubkey)) continue;
    const address = listenAddress(m.dir);
    if (!address) continue;
    await hubClient.call("connect_peer", { address, save: true }).then(
      () => log(`hub: reconnected to ${m.name}`),
      (e) => log(`hub: could not reach ${m.name}: ${(e as Error).message}`),
    );
  }
}
