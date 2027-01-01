---
title: Contract reference
description: Every function, event and error of the Rush Vault contract.
---

The Rush Vault is one Soroban contract. The code is in
[bountixx-rush-contracts](https://github.com/BOUNTIXX/bountixx-rush-contracts).

- Testnet vault from the 31 December 2026 run:
  [`CDZBJIMQ5SBYTXCP35YLILA2FBZIYKERM7W2TIHJA5YF4J56EJR7YHUX`](https://stellar.expert/explorer/testnet/contract/CDZBJIMQ5SBYTXCP35YLILA2FBZIYKERM7W2TIHJA5YF4J56EJR7YHUX).
  Its keys were thrown away, so it is for looking at only.
- [Deploy your own](https://github.com/BOUNTIXX/bountixx-rush-contracts/blob/main/docs/TESTNET.md)
  with one command.

## Functions

### `__constructor(admin, verifier)`

Runs once, in the same transaction as the deployment.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `admin` | `Address` | May change the default verifier |
| `verifier` | `Address` | Pays winners of campaigns funded from now on |

### `fund(campaign_id, sponsor, token, amount, manifest_hash, deadline_ledger)`

Moves the prize into the vault and records the campaign.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `campaign_id` | `BytesN<32>` | From `vaultCampaignId()` in the SDK. Never reused |
| `sponsor` | `Address` | Pays the prize |
| `token` | `Address` | The token contract. The app always uses Testnet XLM |
| `amount` | `i128` | In the token's smallest unit. 25 XLM is `250000000` |
| `manifest_hash` | `BytesN<32>` | Fingerprint of the published rules |
| `deadline_ledger` | `u32` | First ledger at which a refund is possible |

- **Who signs:** the sponsor
- **When:** any time before the campaign ID is used
- **Returns:** nothing
- **Errors:** 2, 3, 4
- **Event:** `Funded`

### `settle(campaign_id, verifier, winner, result_hash)`

Pays the whole prize to the winner.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `campaign_id` | `BytesN<32>` | The campaign |
| `verifier` | `Address` | Must be the verifier recorded when the prize was locked |
| `winner` | `Address` | Receives the prize |
| `result_hash` | `BytesN<32>` | Hash of the result, published in the event |

- **Who signs:** the verifier
- **When:** before the deadline ledger
- **Returns:** nothing
- **Errors:** 1, 5, 7, 8, 10
- **Event:** `Settled`

### `refund(campaign_id, sponsor)`

Returns an unpaid prize.

- **Who signs:** the sponsor who funded it
- **When:** at or after the deadline ledger
- **Returns:** nothing
- **Errors:** 1, 6, 7, 9
- **Event:** `Refunded`

### `set_verifier(verifier)`

Changes the default verifier. Campaigns that are already funded keep the verifier they had.

- **Who signs:** the admin
- **Returns:** nothing
- **Event:** `VerifierUpdated`

### `get_campaign(campaign_id)`

Returns the `Campaign` record, or error 1. Anyone can read it.

| Field | Type |
| --- | --- |
| `sponsor`, `verifier`, `token` | `Address` |
| `amount` | `i128` |
| `manifest_hash` | `BytesN<32>` |
| `deadline_ledger` | `u32` |
| `status` | `Funded`, `Settled` or `Refunded` |

### `get_config()`

Returns the current `admin` and default `verifier`. Anyone can read it.

## Errors

| Number | Name | Meaning |
| --- | --- | --- |
| 1 | `CampaignNotFound` | No prize was locked under this ID |
| 2 | `CampaignExists` | This ID was already used |
| 3 | `InvalidAmount` | The prize must be more than zero |
| 4 | `InvalidDeadline` | The deadline is in the past or more than 120 days away |
| 5 | `UnauthorizedVerifier` | Not the verifier recorded for this campaign |
| 6 | `UnauthorizedSponsor` | Not the sponsor who funded it |
| 7 | `CampaignClosed` | Already paid or refunded |
| 8 | `DeadlinePassed` | Too late to pay. Only a refund is possible |
| 9 | `DeadlineNotReached` | Too early for a refund |
| 10 | `InvalidWinner` | The vault cannot pay itself |

## Events

Each event has one indexed topic after its name.

| Event | Topic | Data |
| --- | --- | --- |
| `Funded` | `campaign_id` | `amount` |
| `Settled` | `campaign_id` | `winner`, `result_hash` |
| `Refunded` | `campaign_id` | `sponsor` |
| `VerifierUpdated` | `admin` | `verifier` |

## Rules that always hold

- At any ledger either a payout or a refund is possible, never both.
- A campaign is closed before its money moves.
- A prize leaves the vault once.
- Changing the default verifier does not affect prizes that are already locked.
- A record stays active for 30 days after its deadline.
