# Platform Architecture

## Repository map

| Repository | Responsibility |
| --- | --- |
| `bountixx-app` | Next.js product UI, Arena, Community Rush organizer/player experience, and product APIs. |
| `bountixx-rush-contracts` | Soroban contracts for Rush Vault funding, settlement, refund, and proof recording. |
| `bountixx-rush-verifier` | Deterministic scoring adapters and result-attestation service. |
| `bountixx-rush-sdk` | Public TypeScript types and client helpers for integrating Community Rush. |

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
