# Limitations

This is a demo of **one working savings group** with real Fiber testnet payments. It is not yet a product for
many groups. Each row below was checked against the code on 13 Dec 2026.

| Limitation | What is true today | Planned fix |
|---|---|---|
| One group only | The app loads a single group from `data/group.json`, which is created from `group.example.json` on first start, by `ajo init` or by Reset. The page has no screen to create or switch groups. | A page and id per group (for example `/g/lagos-london`) and a Create group form. |
| Members are demo nodes | Four Fiber nodes run on our own machine or server, and the server asks each one to pay. The members are not independent people holding their own keys. | A hosted wallet or a light node per member, so nobody has to run a node. |
| Hub supplies liquidity | The hub opens a 1,000 CKB channel to each member and sends each one a 100 CKB starting balance. It routes payments but never holds the pot. | Member-funded channels and real liquidity providers. |
| No accounts or invites | There is no login, no organizer role and no invite link. Anyone who can open the page can press Pay for a manual member. | Organizer accounts, member logins, invite links. |
| Testnet only | Testnet CKB has no value. | Mainnet, and stablecoin (RUSD) pots to avoid price swings, after testing with real groups. Testnet RUSD is set up in the node configs, but the faucet has a known bug (nervosnetwork/fiber#1826). |
| No default protection | Nothing forces a member who has already received the pot to keep paying. The Outstanding panel only shows who is late. | Deposits, or a reputation score built from the payment record. |
| Setup by file and terminal | A new group needs a JSON file, funded wallets and open channels (`./setup.sh`). Day to day, `npm start` handles the nodes and Reset needs no terminal. | Group creation and onboarding inside the product. |
| Countries are labels | "Nigeria" or "United Kingdom" is only text. All nodes run in one place. | Real members in real countries. |
| Reset does not reset channels | Reset clears the rounds and the record, not the balances. After a full cycle balances are back where they started, minus tiny fees. A broken cycle can leave a member short: the Reset confirmation warns about it, and `npm run ajo -- topup` refills from the hub. | Not needed once members fund their own wallets. |

## Scaling beyond one group

Today there is one demo group with real testnet payments. More groups are blocked by onboarding, not by Fiber:
real members cannot be asked to run Fiber nodes, and there are no accounts, invites or screens to create a group.
The next version gives each group its own page. An organizer creates the group in the UI (name, contribution,
interval, payout order) and invites members by link, and each member gets a hosted wallet.

The data layer is a small step away from this. `src/store.ts` keeps one group file and one ledger, and every ledger
record already carries a `groupId`.
