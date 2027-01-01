# Platform Architecture

## Repository map

| Repository | Responsibility |
| --- | --- |
| `bountixx-app` | Next.js product UI, Arena, Community Rush organizer/player experience, and product APIs. |
| `bountixx-rush-contracts` | Soroban contracts for Rush Vault funding, settlement, refund, and proof recording. |
| `bountixx-rush-verifier` | Deterministic scoring adapters and result-attestation service. |
| `bountixx-rush-sdk` | Public TypeScript types and client helpers for integrating Community Rush. |

## Where each part runs

```mermaid
flowchart LR
  P[Player or organiser] --> A[bountixx-app on Vercel]
  A --> C[Clerk: sign-in]
  A --> D[(Neon: app database)]
  A --> Q[Groq or Gemini: writes the questions]
  S[Sponsor with Freighter] --> A
  S -->|signs fund or refund| V[Rush Vault on Stellar Testnet]
  A -->|reads the prize| V
  A -.->|sends the result| R[bountixx-rush-verifier]
  R -.-> E[(Neon: verifier database)]
  R -.->|pays the winner| V
```

Solid lines are the website itself. Dotted lines need the verifier, which is not hosted yet,
so sponsor prizes are switched off on the live site. Everything else works without it. The
verifier has its own host and database so the website never holds a key that can release a
prize.

## Verified Rush flow

1. An organizer configures a Community Rush in the app.
2. The app creates a canonical challenge manifest and records its hash.
3. The sponsor funds a Rush Vault on Stellar Testnet from their own wallet.
4. Players compete in Bountixx using normal Arena mechanics.
5. The verifier evaluates submissions and signs a result attestation.
6. The verifier authorizes the payout, and the contract pays the winner. If nobody is paid before the deadline, the sponsor can take the prize back.
7. The app presents a public proof page linking the manifest, result, and transaction data.

## Trust boundary

Soroban does not execute arbitrary coding or creative-work evaluation. The verifier is the authorized attester for the first release. The app and the verifier check its signature, and the contract checks the Stellar account that authorizes the payout and records the result hash. The UI must disclose this clearly.

## Running code that players write

Set JDoodle, Judge0 or Piston for any public site. Without one, JavaScript runs in a
separate Node process with no environment variables, no file or process access, a memory
limit and a time limit. That keeps the app's secrets out of reach, but it still shares the
server's network and CPU.
