# Roadmap

## Now (hackathon, December 2026)

- [x] Rotating savings rules, autopay, manual pay, no double or early payments
- [x] Real keysend payments over Fiber testnet, routed through a hub
- [x] Clear failure reasons, payment hashes in the record, Outstanding panel
- [x] Reset demo from the page (protected by a demo key when hosted)
- [x] Fiber nodes started and reconnected by the server; one-command `setup.sh`
- [ ] Hosted demo at a public link (VPS, see [ARCHITECTURE.md](ARCHITECTURE.md#hosting))

## Next

1. **Stablecoin pots.** Contributions in RUSD (a stablecoin on CKB), so a pot is worth the same when it is
   paid out as when it was collected. The nodes are already set up for RUSD. This waits on the testnet faucet fix
   (nervosnetwork/fiber#1826).
2. **Simple onboarding.** Members join by invite link with a hosted wallet, and nobody runs a node. Organizers create a
   group in the UI: name, amount, interval, payout order.
3. **Many groups.** One page per group, and the ledger keyed by group (records already carry `groupId`).
4. **Default risk.** An optional deposit held in a Fiber channel or on-chain, released at the end of the cycle,
   or a reputation score built from each member's payment record across groups.
5. **Real liquidity.** Members fund their own channels, or connect to public Fiber routing nodes instead of our hub.

## Later

- Mainnet launch with a few real diaspora groups (Lagos-London, Accra-Toronto) to test fees, timing and trust.
- Reminders before a round is due (SMS or WhatsApp), and a monthly statement per member.
- Cash in and cash out with local partners in each country.
