---
title: SDK reference
description: How to use the shared Bountixx SDK to hash rules and check proofs.
---

`@bountixx/rush-sdk` holds the rules that the app, the verifier and other sites must agree
on. It has no runtime dependencies. It is not on npm yet, so add it from a folder:

```bash
git clone https://github.com/BOUNTIXX/bountixx-rush-sdk.git
(cd bountixx-rush-sdk && npm ci && npm run build)
npm install ./bountixx-rush-sdk
```

It needs Node 22 or a current browser. Every value below came from running this code.

## The rules of a Rush

```ts
import type { RushManifest } from "@bountixx/rush-sdk";

const manifest: RushManifest = {
  campaignId: "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
  arenaId: "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
  title: "Lagos Builder Rush",
  challengeType: "coding",
  rulesVersion: 1,
  scoringMethod: "First to pass all hidden tests",
  startsAt: "2027-02-01T17:00:00.000Z",
  endsAt: "2027-02-01T19:00:00.000Z",
  prize: { asset: "XLM", amount: "25", network: "TESTNET" },
  payout: "winner-takes-all",
  resultPolicy: "deterministic",
};
```

### `validateRushManifest(manifest)`

Returns a list of problems. An empty list means the rules are fine.

```ts
validateRushManifest(manifest); // []
```

## Fingerprints and IDs

### `hashManifest(manifest)`

SHA-256 of the rules with their fields in a fixed order. This is the value the vault stores.

```ts
await hashManifest(manifest);
// "349a93fa9a49203286dfe695606f68be7ec67eddf8bc53b5f69f987b1aed1107"
```

### `vaultCampaignId(campaignId)`

The 32-byte ID the vault uses for a campaign.

```ts
await vaultCampaignId(manifest.campaignId);
// "9a4934ffa6e8fcf1e7a257fe97c272f03f6d1c6f692d5c7ce476d62c0b0eebac"
```

### `canonicalize(value)`

The fixed-order text that is hashed and signed. You rarely need it directly.

## Amounts and addresses

```ts
xlmToStroops("25");                // 250000000n
stroopsToXlm(250_000_000n);        // "25"
isStellarAccountAddress("G…");     // checks the length and the checksum
```

## Checking a signed result

### `verifyAttestation(proof, publicKeyPem)`

True if the holder of the verifier's key signed exactly this result. It returns false for
anything malformed.

### `attestationMatchesManifest(proof, manifest)`

True if the result belongs to these rules, this campaign and this Arena.

This example works as it stands. The key was made for this page and is used nowhere else.

```ts
const proof = {
  version: 1,
  manifestHash: "349a93fa9a49203286dfe695606f68be7ec67eddf8bc53b5f69f987b1aed1107",
  campaignId: "5f3c2a7e-9b14-4d0a-8c61-2e7f90ab4d11",
  arenaId: "0b6d1e52-73c8-4f9e-a1d4-6c20f8e5b7a3",
  winnerAddress: "GAVOQUX6DBX6BX44KAYIXOOMHOWCQNT5YKBEWO43E7VKUL7IJC7YNSBA",
  resultHash: "8f72f5ce7cc0930f21659d1f1f2991208e33041cbf24a2fa3e43fe4540480d47",
  issuedAt: "2027-02-01T17:21:45.000Z",
  verifierKeyId: "example-key",
  signature: "e_E-Y0R6Qwl4CAvSAzE2nHJFAg6w5Z07ZTPwntXz_x9PYfTlXpDSF3mSbIPbu-ZtL-oYhn-gRnb3BAMIlGRXAg",
} as const;

const publicKey = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA/bjmNkAGKyo7EHzZIWhPglfOr3qJ2c+NaqnvJ51/Gc0=
-----END PUBLIC KEY-----`;

await verifyAttestation(proof, publicKey);           // true
await attestationMatchesManifest(proof, manifest);   // true
```

Get a real verifier's public key from someone you trust, not from the page that shows the
result. A valid signature proves who signed. It does not prove the scoring was right.

## Reading a Bountixx site

```ts
const rush = createRushClient({ baseUrl: "https://your-bountixx-site.example" });

await rush.listRushes();                 // every published Rush
await rush.getRush("builder-rush");      // one Rush with its rules
await rush.getProofMarks("builder-rush"); // its signed results
await rush.getVault("builder-rush");     // the live prize
```

The client sends no login, so it sees only what is public. A failed call throws
`RushClientError`. Its `status` is the HTTP status, or empty if the site could not be reached.

Show a prize as locked only when all four are true:

```ts
const vault = await rush.getVault("builder-rush");
const locked =
  vault.status === "funded" &&
  vault.manifestMatches &&
  vault.tokenIsNativeXlm &&
  vault.amountMatches;
```
