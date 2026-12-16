# Demo video: narration script

The video `docs/video/ajo-demo.mp4` runs about 3 min 20 s with captions and no sound. Read this over it (record the
voice with OBS or Audacity, then mix it in), or record your own screen following the same steps. Times are
approximate; each block matches one caption. If a block runs long, slow the video there or trim the words.

| Time | On screen | Say |
|---|---|---|
| 0:00 | Title card | "This is Ajo over Fiber: savings circles across borders, paid member to member over the Fiber Network." |
| 0:06 | The problem | "Millions of people save in an ajo, also called esusu, susu or chama. Every round one collector holds everyone's cash, and it can go missing. When the members live in Nigeria, the UK, Canada and Ghana, every contribution also pays transfer fees. With Ajo over Fiber, each contribution goes straight from one member's wallet to that round's recipient. Nobody holds a pot." |
| 0:20 | The demo group | "Our demo group has four members in four countries. Each pays 10 CKB per round. Each member has their own Fiber node, which is their wallet. A hub node routes the payments but never holds the money. Rounds are 30 seconds here so the whole cycle fits in the video." |
| 0:31 | The page, caption 1 | "This is the group's page. Rounds across the top, members down the side." |
| 0:38 | Reset, caption 2 | "We start a fresh cycle from the page. Reset asks for confirmation and checks every member's channel balance first. No terminal needed." |
| 0:45 | Round 1, caption 3 | "Round 1: Ada receives. Bayo and Chidi have autopay on, so their wallets each send 10 CKB straight to Ada over Fiber. It settles in about a second." |
| 0:52 | Payment record | "Every payment is in the record: round, payer, recipient, amount, time, status, and the Fiber payment hash. You can copy the hash and look it up on the payer's node." |
| 1:00 | Failure, caption 4 | "What if a payment fails? We stop Dami's Fiber node for real, and Dami presses Pay. The failure says why, in plain words: this member's wallet node is offline. The node's raw error is kept for debugging." |
| 1:10 | Outstanding, caption 5 | "The Outstanding panel shows the group at once that Dami still owes Ada for round 1, and how late." |
| 1:18 | Recovery, caption 6 | "The server notices the node is down and restarts it by itself. When it is back, Dami pays again, and round 1 is complete: Ada received 30 CKB from three members in three countries." |
| 1:40 | Rounds 2 to 4, captions 7 and 8 | "The rounds keep turning. Each round a different member receives the full pot. Dami pays by hand, the others pay automatically. In the last round Dami receives." |
| 2:20 | Members | "At the end, everyone paid 30 CKB and received 30 CKB. Wallet balances are back where they started, minus tiny routing fees. Nobody ever held the pot." |
| 2:28 | Under the hood | "Under the hood, these are live answers from the Fiber nodes: the four members and the hub, Ada's open channel, and get_payment on the payer's node for a hash from the record, with status Success." |
| 2:45 | Start a new cycle, caption 9 | "A judge can start over at any time. Once a cycle is over, anyone can press Start a new cycle. While a cycle is still running, the hosted version asks for a demo key." |
| 2:54 | What is real | "To be clear about what is real: the payments, channels, schedule, autopay, failure handling and Reset are all real on Fiber testnet. Simulated: the four members are nodes we run, not independent people, there is one group with no accounts, and testnet CKB has no value. Next we will move pots to the RUSD stablecoin, add invite links with hosted wallets so nobody runs a node, and add deposits or reputation for members who stop paying." |

Recording checklist (from the team brief): 1080p, a clear microphone, close other windows and notifications, and
never show node keys, `fiber/nodes/.password` or `ckb/key` files. Upload as unlisted and test the link from another
account.
