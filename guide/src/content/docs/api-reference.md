---
title: API reference
description: The app and verifier routes, with example requests and replies.
---

The examples use one made-up Rush, `lagos-builder-rush`. Its hashes and signature are real
results of the code, so you can check them with the [SDK](./sdk-reference.html).

## App

Errors look like `{"error":"Community Rush not found."}`.

### `GET /api/rushes`

Every published Rush. No login.

```json
{
  "campaigns": [
    {
      "id": "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
      "slug": "lagos-builder-rush",
      "name": "Lagos Builder Rush",
      "community": "Lagos developers",
      "summary": "One coding Arena with a sponsor prize.",
      "status": "published",
      "verification": "verified",
      "manifestHash": "349a93fa9a49203286dfe695606f68be7ec67eddf8bc53b5f69f987b1aed1107",
      "manifest": { "…": "the rules, as in the SDK page" },
      "activities": [
        { "kind": "arena", "title": "Main Arena", "description": "Solve one coding task.", "time": "1 February, online", "points": 0 }
      ],
      "publishedAt": "2027-01-20T10:00:00.000Z",
      "createdAt": "2027-01-20T09:12:00.000Z",
      "updatedAt": "2027-01-20T10:00:00.000Z",
      "isOwner": false
    }
  ]
}
```

`GET /api/rushes/:slug` returns one of them as `{"campaign":{…}}`, or `404`.

### `POST /api/rushes`

Creates a draft, or publishes it when `publish` is true. Needs a login. Answers `201`.

```json
{
  "slug": "lagos-builder-rush",
  "community": "Lagos developers",
  "summary": "One coding Arena with a sponsor prize.",
  "verification": "verified",
  "publish": true,
  "activities": [
    { "kind": "arena", "title": "Main Arena", "description": "Solve one coding task.", "time": "1 February, online", "points": 0 }
  ],
  "manifest": {
    "arenaId": "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
    "title": "Lagos Builder Rush",
    "challengeType": "coding",
    "rulesVersion": 1,
    "scoringMethod": "First to pass all hidden tests",
    "startsAt": "2027-02-01T17:00:00.000Z",
    "endsAt": "2027-02-01T19:00:00.000Z",
    "prize": { "asset": "XLM", "amount": "25", "network": "TESTNET" },
    "payout": "winner-takes-all",
    "resultPolicy": "deterministic"
  }
}
```

The server chooses the campaign ID. `400` means a rule is wrong. `409` means the slug is
taken. `PATCH /api/rushes/:slug` changes a draft with the same body, and answers `409` once
it is published.

### `GET /api/rushes/:slug/vault`

The live prize, read from Stellar. No login. Before anyone locks the prize:

```json
{
  "vault": {
    "vaultId": "CDZBJIMQ5SBYTXCP35YLILA2FBZIYKERM7W2TIHJA5YF4J56EJR7YHUX",
    "network": "TESTNET",
    "vaultCampaignId": "9a4934ffa6e8fcf1e7a257fe97c272f03f6d1c6f692d5c7ce476d62c0b0eebac",
    "status": "unfunded"
  },
  "attested": false,
  "settlementTx": null
}
```

Afterwards `vault` also holds `sponsor`, `verifier`, `token`, `amountStroops`,
`manifestHash`, `deadlineLedger` and the three checks `manifestMatches`, `tokenIsNativeXlm`
and `amountMatches`.

### `POST /api/rushes/:slug/vault/prepare`

Needs a login. Takes `{"action":"fund","address":"G…"}` or `"refund"`. Returns
`{"xdr":"…"}`, a transaction for the sponsor's wallet to sign. Nothing has moved yet.

### `POST /api/rushes/:slug/vault/submit`

Needs a login. Takes `{"signedXdr":"…"}` and returns `{"transactionHash":"…"}` once Stellar
confirms. It refuses anything except a signed `fund` or `refund` for this Rush.

### `POST /api/rushes/:slug/settle`

Needs a login and takes no body. It retries the payout. The caller cannot choose a winner.

```json
{ "payout": { "status": "pending", "message": "The winner has not added a Stellar address in their wallet page yet." } }
```

`status` is `settled`, `unfunded`, `refunded`, `expired`, `pending` or `unavailable`. A
settled payout adds `transactionHash`.

### `GET /api/rushes/:slug/attestations`

The signed results. No login.

```json
{
  "attestations": [
    {
      "version": 1,
      "manifestHash": "349a93fa9a49203286dfe695606f68be7ec67eddf8bc53b5f69f987b1aed1107",
      "campaignId": "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
      "arenaId": "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
      "winnerAddress": "GAVOQUX6DBX6BX44KAYIXOOMHOWCQNT5YKBEWO43E7VKUL7IJC7YNSBA",
      "resultHash": "8f72f5ce7cc0930f21659d1f1f2991208e33041cbf24a2fa3e43fe4540480d47",
      "issuedAt": "2027-02-01T17:21:45.000Z",
      "verifierKeyId": "example-key",
      "signature": "e_E-Y0R6Qwl4CAvSAzE2nHJFAg6w5Z07ZTPwntXz_x9PYfTlXpDSF3mSbIPbu-ZtL-oYhn-gRnb3BAMIlGRXAg"
    }
  ]
}
```

The routes between the app and the verifier, and every validation rule, are in
[RUSH_API.md](https://github.com/BOUNTIXX/bountixx-app/blob/main/docs/RUSH_API.md).

## Verifier

Only the app calls it. Both `POST` routes need
`Authorization: Bearer <RUSH_VERIFIER_SHARED_SECRET>` and JSON of at most 64 KiB.

### `GET /health`

```json
{ "ok": true }
```

### `POST /v1/attestations`

Signs a result.

```json
{
  "idempotencyKey": "arena-proof:5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11:c1f0a6a2-2f0e-4c4d-9c0b-8a7d5e3b1f60",
  "campaignId": "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
  "arenaId": "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
  "manifestHash": "349a93fa9a49203286dfe695606f68be7ec67eddf8bc53b5f69f987b1aed1107",
  "result": {
    "campaignId": "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
    "arenaId": "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
    "winnerAddress": "GAVOQUX6DBX6BX44KAYIXOOMHOWCQNT5YKBEWO43E7VKUL7IJC7YNSBA",
    "score": 1,
    "submissionIds": ["c1f0a6a2-2f0e-4c4d-9c0b-8a7d5e3b1f60"],
    "resolvedAt": "2027-02-01T17:21:42.000Z"
  }
}
```

It answers `{"attestation":{…},"replayed":false}`, with the signed result shown above. Send
the same request again and you get the same signature with `"replayed":true`.

### `POST /v1/settlements`

Pays a result it signed. Takes `{"attestation":{…}}`.

```json
{ "status": "settled", "transactionHash": "35a934c7a4bb6dd5b83abbcff92c5262145177dc9c59336335e4dfad31ee7bba" }
```

`status` is `settled`, `unfunded`, `refunded` or `expired`.

### Errors

| Status | Meaning |
| --- | --- |
| 400 | The request, the result or the signature is not valid |
| 401 | The shared secret is wrong or missing |
| 404 | No such route |
| 409 | The same idempotency key came with a different result |
| 413 | The body is larger than 64 KiB |
| 415 | The body is not JSON |
| 500 | Something failed. It is safe to try again |
| 503 | Payouts are not set up on this verifier |
