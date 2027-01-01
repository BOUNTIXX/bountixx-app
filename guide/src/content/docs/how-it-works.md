---
title: How a Verified Rush works
description: How a prize is locked, checked, paid or returned, step by step.
---

Every prize goes through the same states. It can only move forward.

```text
not funded ──> funded ──> paid        the verifier paid the winner before the deadline
                    └───> refunded    the sponsor took it back at or after the deadline
```

## Step by step

**1. The rules are published.** The organiser fills in a form: the Arena, how scoring
works, start and end time, and the prize. Publishing locks the rules. The app turns them
into one line of text with the fields in a fixed order and takes its SHA-256 hash. That
hash is the fingerprint. Change one letter in the rules and the fingerprint changes.

**2. The sponsor locks the prize.** The app prepares a transaction with the amount, the
fingerprint and the deadline already filled in. The sponsor checks and signs it in their
own Freighter wallet. The whole prize moves into the vault in that one transaction.

**3. Everyone can check it.** The Rush page reads the vault and shows whether the rules,
the token and the amount on Stellar match the page. If one does not match, the page shows a
warning.

**4. People play.** Entry is free for an Arena with a sponsor's prize. No wallet is needed
to play. To be paid, the winner needs a Stellar address saved on their wallet page.

**5. The verifier signs the result.** The app sends the winner to the verifier. The
verifier reads the locked rules itself, checks that they match, and signs the result. The
signed result is called a **Proof Mark**. The Rush page shows it.

**6. The vault pays.** The verifier asks the vault to pay. The vault checks that this is the
verifier recorded when the prize was locked, that the prize is unpaid, and that the
deadline has not passed. Then it sends the whole prize to the winner.

**7. Or the sponsor gets it back.** If nobody was paid by the deadline, only the sponsor can
take the prize back.

## When something goes wrong

| What happened | What the system does |
| --- | --- |
| Nobody solved the Arena | No winner is sent. The sponsor takes the prize back after the deadline. |
| The winner has no saved address | The payout waits. Once they save one, anyone signed in can press **Pay the winner now**. |
| The verifier is offline | The payout waits. The same button tries again. |
| The button is pressed twice | The second payment is refused. The vault pays once. |
| The verifier never comes back | The sponsor takes the prize back after the deadline. The winner is not paid. |
| Somebody else locks the campaign first | The page compares the amount, token and rules, and warns about a mismatch. |

The last two rows are real limits. Each repository's `SECURITY.md` says what it protects
against and what it does not.

## See it on Stellar

This ran on Testnet on 31 December 2026:

- [A sponsor locks 25 XLM](https://stellar.expert/explorer/testnet/tx/1cb28590c9896b0ae55419b151b2111278eea3f48af68410525657e7338a8fe7)
- [The winner is paid 25 XLM](https://stellar.expert/explorer/testnet/tx/35a934c7a4bb6dd5b83abbcff92c5262145177dc9c59336335e4dfad31ee7bba)
- [A sponsor takes 10 XLM back](https://stellar.expert/explorer/testnet/tx/ea2d8520f1fa3ca6a3ab04bc83878be2c5a66bd31abe3b2109f4c8fa47c9ea68)

Testnet is reset from time to time. After a reset these links stop working.
