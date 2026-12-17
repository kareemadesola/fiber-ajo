# Demo video: narration script

The video `docs/video/ajo-demo.mp4` runs 3 min 15 s with captions and no sound. Each row below starts when its card
or numbered caption appears on screen, and its words fit before the next one (about 2.5 words a second). Read it over
the video (record the voice with OBS or Audacity, then mix it in). If you fall behind, wait for the next caption
before reading its row.

| Time | On screen | Say |
|---|---|---|
| 0:00 | Title card | "Ajo over Fiber: savings circles across borders, paid member to member over the Fiber Network." |
| 0:05 | The problem | "Millions of people save in an ajo, also called esusu, susu or chama. Each round one collector holds everyone's cash, and it can go missing. Members abroad also pay transfer fees on every contribution." |
| 0:19 | The demo group | "Four members in four countries each pay 10 CKB a round, from their own Fiber wallet. A hub routes the payments but never holds the money." |
| 0:30 | Caption 1: One page for the whole group | "This is the group's page: rounds across the top, members down the side, and nobody holds a pot." |
| 0:37 | Caption 2: Start a fresh cycle from the page | "We start a fresh cycle from the page. It checks every member's balance first." |
| 0:43 | Caption 3: Round 1, Ada receives | "Round 1: Ada receives. Bayo and Chidi pay her automatically." |
| 0:47 | Caption 3: Every payment is in the record | "Every payment lands in the record with its Fiber payment hash, which anyone can look up on the payer's node." |
| 0:55 | Caption 4: What if a payment fails? | "What if a payment fails? We stop Dami's Fiber node for real, and Dami presses Pay." |
| 1:03 | Caption 4: The failure says why | "The page says why, in plain words: Dami's wallet node is offline." |
| 1:10 | Caption 5: Outstanding | "The Outstanding panel shows the whole group that Dami still owes Ada for round 1." |
| 1:17 | Caption 6: The server restarts the node | "The server notices the node is down and restarts it by itself. Dami pays again." |
| 1:23 | Caption 6: Round 1 complete | "Round 1 is complete: Ada received 30 CKB from three countries." |
| 1:28 | Caption 7: The rounds keep turning | "The rounds keep turning. Each round a different member receives the full pot: Bayo in round 2, Chidi in round 3. Ada, Bayo and Chidi pay automatically; Dami presses Pay." |
| 1:46 | Caption 8: Last round, Dami receives | "In the last round, Dami receives, and the other three pay Dami. No one ever collects money for the group: each payment goes straight from one wallet to another." Then pause until 2:17 while the round completes. |
| 2:17 | Caption 8: Everyone paid 30 and received 30 | "Everyone paid 30 CKB and received 30 CKB. Nobody ever held the pot." |
| 2:27 | Under the hood | "Under the hood, these are live answers from the Fiber nodes: the four members and the hub, Ada's open channel, and get_payment for a hash from the record, with status Success." |
| 2:44 | Caption 9: A judge can start over | "A judge can start over at any time. Once a cycle is over, anyone can press Start a new cycle. While one is running, the hosted demo asks for a key." |
| 2:56 | What is real, and what is not | "What's real: the payments, channels, schedule, autopay, failure handling and reset, all on Fiber testnet. Simulated: the four members are nodes we run, and testnet CKB has no value. Next: stablecoin pots, invite links with hosted wallets, and deposits for members who stop paying." |
| 3:15 | End | |

Recording checklist (from the team brief): 1080p, a clear microphone, close other windows and notifications, and
never show node keys, `fiber/nodes/.password` or `ckb/key` files. Upload as unlisted and test the link from another
account.
