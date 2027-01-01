---
title: What Bountixx is
description: Bountixx turns a written idea into a live contest, with sponsor prizes locked on Stellar Testnet before anyone plays.
---

Bountixx turns a written idea into a live contest. You type a challenge, the app builds an
Arena from it, and your friends compete at the same time. The first correct answer wins.

A community can also run a **Rush**: a programme of Arenas, quests and workshops. A
**Verified Rush** has a prize paid by a sponsor. The prize is locked before anyone plays,
and the winner is paid without the organiser having to send anything.

:::caution[Test money only]
Bountixx prizes are on Stellar Testnet. Testnet money is free test money with no cash
value. The code has not been audited. Bountixx is not run or endorsed by Stellar.
Sponsor prizes are not switched on yet at [bountixx-app.vercel.app](https://bountixx-app.vercel.app).
The full prize path has been run on Testnet, and
[the record of that run](https://github.com/BOUNTIXX/bountixx-rush-contracts/blob/main/docs/TESTNET_RELEASE_2026-12-31.md)
shows a prize being locked, paid and refunded.
:::

## The problem

Winning a contest and being paid for it are two separate events. Between them, the winner
can only wait and trust the organiser.

This goes wrong in well-known events. Winners of the 2025 Soweto Marathon were paid about
13 months after the race. The two champions were each owed R250,000, and local rules asked
for payment within 14 days
([Marathon Handbook](https://marathonhandbook.com/soweto-marathon-prize-money-paid-steyn)).

Online contests have the same gap. On 30 December 2026, one tracker listed 736 open
hackathons. The 57 with a prize pool in US dollars promised $1,394,796 between them, with a
middle value of $3,600
([TensorHack](https://tensorhack.com/hackathons/prize-money/statistics)).

We found no reliable count of how many contest prizes are paid late or never. We would
rather say that than guess a number.

## What Bountixx does about it

1. The organiser publishes the rules. After that nobody can edit them.
2. The sponsor locks the whole prize in the Rush Vault, a small program on Stellar.
3. Anyone can check that the prize is there, for the right amount, before they play.
4. The Arena runs. The first correct result wins.
5. The verifier signs the result and tells the vault to pay the winner.
6. If nobody wins, the sponsor takes the prize back after a fixed date.

## What you still have to trust

The vault proves that the prize exists and that it is paid only once. It does not check
who really won. That is the job of the **verifier**, a service run by whoever runs the
Bountixx site. A dishonest verifier could name the wrong winner. It could not take the
prize back early, pay twice, or pay after the deadline.

## Where to go next

| You want to | Read |
| --- | --- |
| Play in an Arena | [Guide for players](./players.html) |
| Run a contest | [Guide for organisers](./organisers.html) |
| Put up a prize | [Guide for sponsors](./sponsors.html) |
| See how a prize moves | [How a Verified Rush works](./how-it-works.html) |
| Run or change the code | [Set up the code](./developer-setup.html) |
