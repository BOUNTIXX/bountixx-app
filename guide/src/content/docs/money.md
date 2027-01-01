---
title: Where the money goes
description: The difference between coins and prizes, and who holds the money at each step.
---

Bountixx has two kinds of value. They never mix.

| | Coins, also called Crowns | Prizes |
| --- | --- | --- |
| What it is | Points inside the app | XLM on Stellar Testnet |
| Who puts it up | Players | A sponsor |
| Can it leave the app | No | Yes, to the winner's own address |
| Needs a wallet | No | Only for the sponsor and the winner |

## Coins in a normal Arena

A new account gets 1,000 coins once. Each competitor pays 100 coins when the Arena starts.
The host does not pay and does not compete.

**Example.** A host and 5 competitors.

```text
Paid in:   5 × 100 = 500 coins
Winner:    500 coins, so 400 more than they started with
Others:    100 coins less each
Bountixx:  0 coins
```

If nobody solves it, all 5 get their 100 coins back.

Some sites also sell coins. Coins cannot be sent to another player or turned into cash.

## The prize in a Verified Rush

**Entry is free.** Coins can be bought, so charging coins to compete for a sponsor's prize
would amount to a paid contest. The app does not allow it: an Arena named in a published
Verified Rush charges nothing.

**The whole prize is locked at once, and the winner gets all of it.** The vault takes no fee.

Stellar counts XLM in **stroops**. One XLM is 10,000,000 stroops, so amounts are whole
numbers and nothing is lost to rounding.

**Example.** A sponsor puts up 25 XLM.

```text
Locked by the sponsor:  25 XLM = 250,000,000 stroops
Paid to the winner:     25 XLM = 250,000,000 stroops
Kept by the vault:       0
```

The sponsor and the verifier each pay Stellar's own small network fee for the transactions
they send. That is separate from the prize.

## Deadlines

The vault counts time in ledgers. A ledger closes about every 5 seconds, so a day is about
17,280 ledgers.

The app sets the deadline to 7 days after the Rush ends. That gives a winner a week to save
an address and gives the verifier time to retry.

**Example.** A sponsor locks a prize 3 days before the Rush ends.

```text
Time until the deadline:  3 + 7 = 10 days
In ledgers:               10 × 17,280 = 172,800
```

The vault refuses a deadline more than 120 days away. That protects a sponsor who types the
wrong year. Ledger times are estimates, so the real moment can move by some hours over a
long campaign.

## What Bountixx earns

Nothing is taken from prizes. The only paid feature in the code is buying coins, which the
owner of a site can leave switched off.
