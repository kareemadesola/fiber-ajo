// Minimal JSON-RPC client for a Fiber (fnn) node.
// The node's RPC must stay bound to localhost: only this gateway talks to it.

import { randomBytes } from "node:crypto";

export const SHANNONS_PER_CKB = 100_000_000n;

export type InvoiceStatus = "Open" | "Cancelled" | "Expired" | "Received" | "Paid";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface NewInvoice {
  /** Encoded invoice string (fibt1... on testnet) that a wallet pays. */
  invoice: string;
  paymentHash: string;
}

export interface NodeInfo {
  pubkey: string;
  channelCount: number;
  peersCount: number;
}

export interface ChannelSummary {
  channelId: string;
  peerPubkey: string;
  state: string;
  localBalance: bigint;
  remoteBalance: bigint;
}

const toHex = (n: bigint | number) => "0x" + BigInt(n).toString(16);
const fromHex = (h: string) => BigInt(h);

export class FiberRpcError extends Error {
  constructor(public method: string, public code: number, message: string) {
    super(`${method}: ${message} (code ${code})`);
  }
}

export class FiberClient {
  private nextId = 1;

  constructor(
    private url: string,
    private currency: "Fibt" | "Fibb" = "Fibt",
    private timeoutMs = 10_000,
  ) {}

  async call<T>(method: string, params: unknown = {}): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: this.nextId++, method, params: [params] }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) throw new FiberRpcError(method, res.status, `HTTP ${res.status}`);
    const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
    if (body.error) throw new FiberRpcError(method, body.error.code, body.error.message);
    return body.result as T;
  }

  async nodeInfo(): Promise<NodeInfo> {
    const r = await this.call<{ pubkey: string; channel_count: string; peers_count: string }>("node_info");
    return {
      pubkey: r.pubkey,
      channelCount: Number(fromHex(r.channel_count)),
      peersCount: Number(fromHex(r.peers_count)),
    };
  }

  async listChannels(): Promise<ChannelSummary[]> {
    const r = await this.call<{
      channels: {
        channel_id: string;
        pubkey: string;
        state: { state_name: string };
        local_balance: string;
        remote_balance: string;
      }[];
    }>("list_channels", {});
    return r.channels.map((c) => ({
      channelId: c.channel_id,
      peerPubkey: c.pubkey,
      state: c.state.state_name,
      localBalance: fromHex(c.local_balance),
      remoteBalance: fromHex(c.remote_balance),
    }));
  }

  /** Create an invoice. We generate the preimage so we never depend on node defaults. */
  async newInvoice(amount: bigint, description: string, expirySeconds: number): Promise<NewInvoice> {
    const preimage = "0x" + randomBytes(32).toString("hex");
    const r = await this.call<{ invoice_address: string; invoice: { data: { payment_hash: string } } }>(
      "new_invoice",
      {
        amount: toHex(amount),
        currency: this.currency,
        description,
        expiry: toHex(expirySeconds),
        payment_preimage: preimage,
      },
    );
    return { invoice: r.invoice_address, paymentHash: r.invoice.data.payment_hash };
  }

  async invoiceStatus(paymentHash: string): Promise<InvoiceStatus> {
    const r = await this.call<{ status: InvoiceStatus }>("get_invoice", { payment_hash: paymentHash });
    return r.status;
  }

  async cancelInvoice(paymentHash: string): Promise<void> {
    await this.call("cancel_invoice", { payment_hash: paymentHash });
  }

  /** Pay an invoice (used by the demo wallet). Returns the payment hash. */
  async sendPayment(invoice: string): Promise<{ paymentHash: string; status: PaymentStatus }> {
    const r = await this.call<{ payment_hash: string; status: PaymentStatus }>("send_payment", { invoice });
    return { paymentHash: r.payment_hash, status: r.status };
  }

  /**
   * Pay a node directly by its public key, with no invoice (keysend).
   * The node picks a random preimage; the payment hash is returned for tracking.
   */
  async keysend(targetPubkey: string, amount: bigint): Promise<{ paymentHash: string; status: PaymentStatus }> {
    const r = await this.call<{ payment_hash: string; status: PaymentStatus }>("send_payment", {
      target_pubkey: targetPubkey,
      amount: toHex(amount),
      keysend: true,
    });
    return { paymentHash: r.payment_hash, status: r.status };
  }

  /** Poll a payment until it settles or fails, or until the timeout passes. */
  async waitForPayment(paymentHash: string, timeoutMs = 30_000): Promise<{ status: PaymentStatus; failedError?: string }> {
    const until = Date.now() + timeoutMs;
    for (;;) {
      const s = await this.paymentStatus(paymentHash);
      if (s.status === "Success" || s.status === "Failed" || Date.now() > until) return s;
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  /** Spendable balance across this node's ready channels (what it can pay out now). */
  async outboundBalance(): Promise<bigint> {
    const chans = await this.listChannels();
    return chans.filter((c) => c.state === "ChannelReady").reduce((s, c) => s + c.localBalance, 0n);
  }

  async paymentStatus(paymentHash: string): Promise<{ status: PaymentStatus; failedError?: string }> {
    const r = await this.call<{ status: PaymentStatus; failed_error?: string }>("get_payment", {
      payment_hash: paymentHash,
    });
    return { status: r.status, failedError: r.failed_error };
  }
}
