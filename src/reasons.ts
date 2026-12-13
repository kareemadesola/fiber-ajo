// Turn raw Fiber node errors into one plain sentence a member can act on.
// The raw text is always stored next to it (record.error) for debugging.
// Real fnn 0.10.1 errors these rules were checked against:
//   fetch failed                                             (node not running)
//   Send payment error: Failed to build route, Insufficient balance: max outbound liquidity 7887900000 is insufficient, required amount: ...
//   Send payment error: Failed to build route, PathFind error: no path found
// Order matters: the first rule that matches wins.

const RULES: [RegExp, string][] = [
  [/max outbound liquidity 0\b/i, "This member has no open channel with money in it. Open or top up their channel."],
  [/fetch failed|econnrefused|connect econn|socket hang up/i, "This member's wallet node is offline. Start the Fiber nodes and try again."],
  [/aborted|timed? ?out|timeout/i, "The payment took too long. Try again."],
  [/insufficient balance|not enough (balance|capacity)|exceeds? (the )?(local )?balance/i, "Not enough balance in this member's channel."],
  [/no (open |ready )?channel|channel.*not (found|ready)/i, "No payment route to the recipient. Check that channels are open."],
  [/failed to build route|no path|route|peer.*not (connected|found)|unknown next peer/i, "No payment route to the recipient. Check that channels are open."],
  [/no pubkey/i, "The recipient's wallet is not set up in this group yet."],
];

export const FALLBACK_REASON = "The payment failed. The node's own error is shown below.";

export function explain(raw: string): string {
  for (const [re, sentence] of RULES) if (re.test(raw)) return sentence;
  return FALLBACK_REASON;
}
