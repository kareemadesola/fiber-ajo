# CKBoost submission: Ajo over Fiber

Answers for the CKBoost quests of Show Me the Use Case: Fiber Network Product Hackathon. CKBoost cannot take
images or videos, so every proof is a link.

Links used below:

- Live demo: https://ajo.5-222-130-207.sslip.io
- Code: https://github.com/kareemadesola/fiber-ajo
- Demo video: https://youtu.be/F24AkdBLTyE
- This file (proof for the market and system-design answers): https://github.com/kareemadesola/fiber-ajo/blob/main/docs/submission.md

---

## Quest 2: Share your project details

### 1. Team update

Adesola Kareem and Adedoyin Adediran. No changes since registration.

- Adesola (engineering): set up the five Fiber testnet nodes and funded the channels between the hub and each
  member; built the payment engine (keysend payments, autopay, no early or double payments, the payment record
  with hashes), the failure reasons matched to real node errors, the server that starts and reconnects the nodes,
  the status page, Reset, the one-command setup script and the tests; hosted the demo on a server with HTTPS; and
  recorded the demo video against the live nodes.
- Adedoyin Adediran (product and testing): tested the app end to end and wrote the list of fixes that
  shaped the second version (plain failure reasons, payment hashes on the page, the Outstanding panel, Reset from
  the page); caught the bug where rounds were being paid early; pushed for the app to run without anyone starting
  nodes in a terminal; talked to people who run ajo groups about what goes wrong; researched competing ajo apps;
  and set the direction for the README and the submission.

Adesola turns the product into working Fiber payments; Adedoyin keeps it pointed at what real ajo members need
and tests it like a user would.

### 2. Team name

Ajo over Fiber

### 3. Project overview

Ajo over Fiber is a savings circle (ajo, esusu, susu, chama) where nobody holds the pot. In a normal ajo,
everyone pays in each round and one member takes the whole amount, until everyone has had a turn. Usually one
collector holds the cash in between. In ours, each member pays the round's recipient directly from their own
Fiber wallet.

It is for family and friend groups, especially ones with members in different countries, for example Nigeria,
the UK, Canada and Ghana.

What a user can do: see the group's schedule and who receives each round, turn on autopay so their contribution
goes out within seconds of a round being due, or press Pay by hand. Every payment shows up in a record with its
Fiber payment hash. If a payment fails, the page says why in plain words and shows who still owes whom.

It runs today on the real Fiber testnet, with a live demo and a recorded video.

### 4. Problem or pain point

Rotating savings groups work because they are simple. They break in two places.

First, one person holds everyone's money. In conversations we had with 3 to 4 people about how their groups
run, two problems came up: organisers running away with the money, and organisers giving someone's turn to
another person. When that happens, the group has nothing to point to: no record of who paid and who was
supposed to collect.

Second, borders make every contribution expensive. A group with members in Lagos, London, Toronto and Accra pays
transfer fees on every contribution, every round, and can wait days for the money to land. Sub-Saharan Africa is
the most expensive region in the world to send money to: the World Bank measured an average cost of about 8.5%
to send $200 there in 2025, against a global average of about 6.5%. Small, frequent contributions are exactly
where those fees hurt most.

Today people cope with WhatsApp groups, bank transfers and trusting one collector. It works until it doesn't,
and then there is no proof.

### 5. Value proposition

Members save together, across borders, without trusting one person to hold the money. Each contribution goes
straight to the person whose turn it is, arrives in seconds, and everyone can check the record.

### 6. Target audience

People who already run or join an ajo, esusu, susu or chama and have at least one member living in another
country: groups of friends, family or coworkers. They care about small, frequent payments arriving fast and
cheaply, and about being able to prove who paid. The first people to convince are the organisers, who today do
the collecting, chasing and record-keeping by hand.

Not our users right now: people who want loans or interest, large formal lending groups, and groups that need
protection against a member who stops paying. We have not solved that yet (see question 15).

### 7. Market research and size

What we did: informal conversations with 3 to 4 people about how their savings groups work and what goes wrong,
and desk research on ajo apps, savings groups and cross-border transfer costs. We did not run a survey, and we are
not claiming this is formal market research.

What we learned: the trust problem with a collector is real to the people we spoke to, and turn order can be a
source of disputes.

Public figures we used:
- About 17% of Nigerian adults reported saving in an informal group such as ajo, esusu or adashi (World Bank and
  Nigerian Bureau of Statistics household survey). Later EFInA data, as reported, puts about 10% of adults (around
  14 million people) as relying only on informal groups.
- Remittances to Nigeria were about $19.5 billion in 2023 (World Bank) and about $21 billion in 2024 (World Bank
  and Central Bank of Nigeria figures, as reported). Nigeria receives about a third of all remittances to
  Sub-Saharan Africa.
- Sending $200 to Sub-Saharan Africa costs about 8.5% on average (World Bank Remittance Prices Worldwide, 2025).

Market size, with our assumptions stated plainly:
- TAM: people in rotating savings groups. In Nigeria alone, around 14 to 20 million adults, going by the figures
  above, before counting the rest of Africa and the diaspora.
- SAM: members of groups with at least one person abroad, because they are the ones paying cross-border fees.
  We have no published figure for this. Our estimate: if 5 to 10% of those groups have a member abroad, that is
  about 0.7 to 2 million people in Nigeria alone.
- SOM: what we could reach ourselves in the first year through our own networks: our target is 20 groups of
  about 10 people, so around 200 members, starting with groups we or our families already belong to.

SAM and SOM are estimates, not measurements, and we would rather say that than present guesses as facts.

Sources:
- https://www.thisdaylive.com/2024/07/01/wbank-at-19-5bn-nigeria-accounted-for-35-of-sub-saharan-africas-diaspora-remittance-in-2023/
- https://nairametrics.com/2025/07/26/diaspora-remittances-to-nigeria-hit-20-93b-in-2024
- https://www.africanexponent.com/chart-of-the-day-sending-200-home-to-sub-saharan-africa-costs-8-46-percent/
- https://remittanceprices.worldbank.org/
- https://techbuzz.ai/articles/the-nigerian-ajo-system-was-built-for-a-world-that-no-longer-exists

Proof link: https://github.com/kareemadesola/fiber-ajo/blob/main/docs/submission.md#7-market-research-and-size

### 8. Competition and differentiation

There are many digital ajo and susu apps. The closest to us on cross-border groups are Wiremi, Hagbad and
Cirkkle. In Nigeria there are Rank Money Circles, AjoMoney, TrueSaver, Thrifto, ThriftVault, eAjor and Lumpay, and
WeSpare is planning a launch. Outside apps, most people still use WhatsApp plus bank transfers or money-transfer
apps.

As far as we can tell, these apps hold the money somewhere: an escrow, an in-app wallet or a licensed bank. That
is how they offer protection, and some guarantee payouts. We have not tested their products ourselves, so this is
based on what they say about themselves.

Our difference is custody. With Ajo over Fiber nobody holds the pot, not us and not a smart contract: members pay
each other directly, and the record can be checked against the Fiber nodes. That also means we do not yet have the
default protection some competitors sell, and we say so.

Why now: Fiber makes small, quick wallet-to-wallet payments practical, at a fraction of the cost of a bank
transfer. What is hard to copy is not the idea of a digital ajo. It is the work we did to make real Fiber payments
reliable and understandable (see question 14), and the trust a group gives to something that never touches their
money.

### 9. Product-market fit

Ajo is repeat use by nature. A group that starts a cycle has to come back every round until everyone has been
paid, and a group that finishes one cycle usually starts the next, so there is no need for token rewards to keep
people returning.

What would tell us it is working: groups finishing a whole cycle, groups starting a second one without being
asked, members turning on autopay, fewer late payments, and organisers inviting other groups.

We don't have this evidence yet. Right now we have a working demo and a few conversations, not real groups using
it. Our assumption is that a group which has already been burned by a collector will want a record it can check.

### 10. Validation and traction

User validation: none beyond the informal conversations in question 7. No real group has run a cycle on it yet.

Technical testing, on the live Fiber testnet:
- Full cycles with four members: by the end everyone has paid 30 CKB and received 30 CKB.
- A real contribution from Bayo to Ada in round 1 settled over a funded channel route (Bayo, hub, Ada). It can be
  checked on Bayo's node with get_payment: hash
  0xae803e01bc18f5481e6f04d698339f94ce136379b3fdd1d342ee6438d6dd58bf, status Success.
- We stopped a member's node on purpose. The payment failed, the page explained why, and the server restarted the
  node by itself, after which the member paid.
- 16 automated tests.

Testing changed the product: failures now show a plain reason and the node's own error, the Outstanding panel
shows who owes whom, the app refuses to pay a round early, and a new cycle can be started from the page without a
terminal.

The four members are four nodes we run on one server. They are not independent people.

### 11. User experience, onboarding and go-to-market

Today: someone opens the status page. It shows the group, whose turn it is, what each member owes, and the
payment record. A member either has autopay on or presses Pay. When a cycle ends, anyone can start a new one from
the page, with no terminal.

What is not built: accounts, login and invites. A group is created from a JSON file, and there is one group.

Planned onboarding: an organiser creates a group, sets the amount, frequency and payout order, and shares an
invite link. Members join without running a node themselves, get a wallet and choose autopay.

Getting users: start with groups we can reach directly, through people we know who run or belong to an ajo. One
organiser brings a whole group, so organisers are the people to convince first, especially those who have seen a
collector go wrong. We will start with our own family and friends' groups and the people we already spoke to,
then diaspora associations (church, alumni and hometown groups in the UK, Canada and the US).

### 12. Revenue model and sustainability

We haven't built billing yet, so this is our plan, not something we have tested.

- A small fee per completed cycle, or a small percentage of each contribution, charged to the group organiser.
  It has to stay well below the transfer fees members pay today.
- Later, paid features for organisers who run several groups, fees on default-protection features once we build
  them, and a margin on cash in and cash out through local partners.

Costs: servers to run the app and nodes, and channel liquidity. Because payments go member to member, we never
handle the pot. We don't rely on token incentives. We have not worked out margins or acquisition cost.

### 13. Fiber use and system design

Every contribution is a real Fiber payment: a keysend from the payer's own node to the recipient's public key,
routed through a hub that has funded channels with each member on CKB testnet. The server never holds money. It
only asks each member's own node to pay, and it writes down what happened.

We chose keysend over invoices because a contribution is a scheduled push. With invoices, the recipient would have
to be online to create one every round. With keysend, the payer's node pays the public key directly and returns a
payment hash we can track.

Main flow:
1. A round becomes due (a round is never paid early).
2. The server checks every 5 seconds. Autopay members are paid for automatically; others press Pay.
3. The payer's node sends the keysend.
4. A pending record with the payment hash is written straight away.
5. We poll get_payment until it says Success or Failed.
6. A paid or failed record is written, with a plain-language reason if it failed.

The same contribution is never paid twice, and a paid record is final, so a later failed retry can't hide it.

Parts: the rules (pure functions, no network and no clock), the payment engine, an append-only record file, and a
node keeper that restarts nodes and reconnects the hub.

Proof links:
- Architecture: https://github.com/kareemadesola/fiber-ajo/blob/main/ARCHITECTURE.md
- README with a diagram and a payment hash to check: https://github.com/kareemadesola/fiber-ajo#architecture

### 14. Technical implementation and roadmap

Stack: TypeScript on Node 22, Hono for the web server, a plain HTML and JavaScript page, fnn v0.10.1 nodes on CKB
testnet, hosted on a small Linux server behind HTTPS. No database: a JSON group file and an append-only JSONL
record. Amounts are integers in shannons, using BigInt. Fiber RPC calls used: send_payment (keysend), get_payment,
list_channels, list_peers, connect_peer and node_info.

What works: payments between member nodes over the Fiber testnet; channels between the hub and each member, funded
on CKB testnet; rounds and payout order; autopay; no early or double payments; the payment record with hashes;
failure reasons taken from the node's real errors; the Outstanding panel; starting a new cycle from the page;
automatic node start and reconnect; the hosted demo; and 16 tests.

What is simulated or incomplete: the four members are our own nodes on one server; starting balances were sent by
the hub after the channels were opened; money is testnet CKB with no value, and there is no stablecoin yet.
Accounts, login and invites are not built. Groups are created from a JSON file and there is only one group. A
member who stops paying after receiving the pot is not handled.

Things testnet taught us: a channel acceptor has to put in 100 CKB; opening channels in parallel fails; nodes
don't always redial peers after a restart, so our server reconnects them; and re-running setup while the server
ran caused early payments, which is why the engine now refuses to pay a round before it is due. The RUSD faucet
bug also blocked stablecoin pots (nervosnetwork/fiber#1826).

Next: stablecoin pots (RUSD, or SUSD as an alternative), onboarding without running a node, many groups, and
default protection (a deposit or a reputation score from the payment record), then mainnet with a few real groups.

### 15. Security, regulation and key risks

Default risk. If a member receives the pot and then stops paying, we can't stop it yet; the Outstanding panel only
makes it visible. This is the biggest weakness of our design and the first thing we want to fix.

Security. Node RPC listens on 127.0.0.1 only, the server's firewall opens only the web and SSH ports, and member
RPC URLs are never sent to the page. On the hosted demo, restarting a cycle that is still running needs a demo key.
Node keys and data never go into git.

Key custody. In the demo we run the nodes. Real users need a safe way to hold their own keys without running a
node, and we haven't built that.

Price. Testnet CKB stands in for money today. Real pots should be in a stablecoin, so a pot is worth the same at
payout as when it was collected.

Regulation. Moving money across borders and running savings schemes can fall under payment and savings rules in
each country involved, for example Nigeria, the UK, Canada and Ghana. We have not taken legal advice yet and would
need it before handling real money or a stablecoin. Today we only use testnet CKB with no value.

Trust. Because the demo members are our own nodes, nothing we show proves how real groups will behave. We need
real groups to test that.

---

## Quest 3: Project submission

### 1. Project pitch

Ajo over Fiber is a rotating savings group (ajo, esusu, susu) where every member pays each round's recipient
directly over Fiber, so no collector ever holds the pot. It is for diaspora families and friends who save
together across countries and today lose time, trust and transfer fees to a collector and bank transfers. They
get instant, low-fee contributions and one shared record of who paid, with a payment hash for each.

### 2. Demo video

https://youtu.be/F24AkdBLTyE (also in the repo: https://github.com/kareemadesola/fiber-ajo/blob/main/docs/video/ajo-demo.mp4)

3 min 50 s with voice-over, on the real Fiber testnet, with no edits to the payments. It shows: starting a fresh cycle
from the page; two members paying by autopay within seconds, each payment listed with its Fiber payment hash; a
member's Fiber node stopped for real, the payment failing with a plain reason and the Outstanding panel showing
who owes whom; the server restarting the node and the member paying; the cycle finishing (everyone paid 30 CKB
and received 30 CKB); and live answers from the Fiber nodes (node_info, list_channels, get_payment).

Mocked: the four members are four Fiber nodes we run on one server, not four separate people, and the country
names are labels. All payments are real Fiber testnet payments.

### 3. Hosted demo and testing instructions

Live demo: https://ajo.5-222-130-207.sslip.io (desktop browser; no wallet or faucet needed)

1. Open the link. The group "Lagos-London Ajo" has four members paying 10 CKB per round into a 30 CKB pot,
   with a new round every 2 minutes.
2. Watch a round: Ada, Bayo and Chidi use autopay, so they pay within about 5 seconds of a round starting (in
   round 1 Ada is the recipient, so Bayo and Chidi pay her). The progress bar, the Rounds grid and the Payment
   record update by themselves.
3. Dami pays by hand: find Dami in the Outstanding panel or the Rounds grid and press Pay. The round completes.
4. In the Payment record, press copy next to a hash. Each hash is a real Fiber testnet payment.
5. Leave the page open for 8 minutes to see all four rounds: at the end everyone has paid 30 CKB and received
   30 CKB.
6. If you arrive after a cycle has finished, the page says so and shows a Start a new cycle button. Press it,
   then Yes, reset: round 1 starts at once and autopay pays within seconds. No key is needed once a cycle is
   over. (While a cycle is still running, Reset demo asks for a demo key, so one visitor cannot cut short a
   cycle another judge is watching.)

Code and setup to run it yourself: https://github.com/kareemadesola/fiber-ajo#run-it-locally

### 4. What works now and what comes next

Works now:
- Real Fiber testnet payments from member to member, routed through a hub, each with a payment hash shown on
  the page and checkable with get_payment.
- The rules of a rotating savings group: rounds, payout order, autopay, manual Pay, no double or early payments.
- Failures explained in plain words (from real node errors), the Outstanding panel, Reset from the page, and a
  server that restarts Fiber nodes and reconnects them.
- A hosted demo on a public HTTPS link, 16 automated tests.

Mocked or incomplete:
- The members are four Fiber nodes we run, not independent people; countries are labels.
- The hub gave each member a starting balance; testnet CKB only, no stablecoin yet.
- No accounts, invites or group creation screen; one group.

Changes during the build, after testing the first version: failures now give a plain reason with the node's
own error, every payment hash is shown with a copy button, the Outstanding panel shows who owes whom, a new cycle
can be started from the page, the server starts and reconnects the Fiber nodes by itself, the app refuses to pay
a round early, the demo is hosted on a public HTTPS link, and the demo video was recorded again.
New findings from testing: Fiber peers do not always reconnect after a restart, so the server now reconnects
them; a channel's accepting side must fund at least 100 CKB; and the RUSD faucet bug blocked stablecoin pots.

Next: stablecoin pots (SUSD or RUSD), invite links with hosted wallets so nobody runs a node, many groups, an
optional deposit against members who stop paying, then mainnet with a few real diaspora groups.
