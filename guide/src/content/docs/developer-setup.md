---
title: Set up the code
description: Run the four Bountixx repositories on your own computer.
---

Bountixx is four repositories that sit side by side in one folder.

| Repository | What it is | Language |
| --- | --- | --- |
| [bountixx-app](https://github.com/BOUNTIXX/bountixx-app) | The website and its API | TypeScript, Next.js |
| [bountixx-rush-contracts](https://github.com/BOUNTIXX/bountixx-rush-contracts) | The Rush Vault | Rust, Soroban |
| [bountixx-rush-verifier](https://github.com/BOUNTIXX/bountixx-rush-verifier) | Signs results and pays winners | TypeScript |
| [bountixx-rush-sdk](https://github.com/BOUNTIXX/bountixx-rush-sdk) | Shared rules, hashes and checks | TypeScript |

## What you need

- Node 22.13 or newer
- Git
- Rust with the `wasm32v1-none` target, only for the contract

## The app

```bash
git clone https://github.com/BOUNTIXX/bountixx-rush-sdk.git
git clone https://github.com/BOUNTIXX/bountixx-app.git
(cd bountixx-rush-sdk && npm ci && npm run build)
cd bountixx-app
npm ci
cp .env.example .env.local
npm run dev
```

Tests, type checks and the build need no keys. To use the site you need the first four rows
below.

| Variable | What it is for |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Signing in, from Clerk |
| `DATABASE_URL` | A Neon Postgres database |
| `NEXT_PUBLIC_APP_URL` | The address of the site |
| `GROQ_API_KEY` or `GEMINI_API_KEY` | Turns a written idea into an Arena |
| `JDOODLE_CLIENT_ID`, `JDOODLE_CLIENT_SECRET` | Runs player code in languages other than JavaScript |
| `NEXT_PUBLIC_RUSH_VAULT_TESTNET_ID` | The vault's address |
| `RUSH_VERIFIER_URL` | The verifier's address |
| `RUSH_VERIFIER_SHARED_SECRET` | Lets the app call the verifier |
| `RUSH_VERIFIER_MANIFEST_SECRET` | Lets the verifier read locked rules |
| `RUSH_VERIFIER_PUBLIC_KEY_PEM` | Checks the verifier's signature |

[The setup checklist](https://github.com/BOUNTIXX/bountixx-app/blob/main/docs/SETUP_CHECKLIST.md)
says where to get each one. `/api/health` shows which are missing.

## The vault and the keys

```bash
git clone https://github.com/BOUNTIXX/bountixx-rush-contracts.git
git clone https://github.com/BOUNTIXX/bountixx-rush-verifier.git
(cd bountixx-rush-verifier && npm ci && npm run build)
cd bountixx-rush-contracts
cargo test
cargo build --release --target wasm32v1-none --locked
node scripts/testnet.mjs setup
```

The last command puts your own vault on Testnet. It prints the vault's address and writes
`.env.testnet-setup`, with one block to copy into the app and one for the verifier. That file
holds secrets. Git ignores it. Do not send it to anyone.

## The verifier

```bash
cd bountixx-rush-verifier
cp .env.example .env
```

Copy the verifier block into `.env`. Add a second Postgres database as
`RUSH_VERIFIER_DATABASE_URL` and the app's address as `RUSH_MANIFEST_READER_URL`. The
[deployment guide](https://github.com/BOUNTIXX/bountixx-rush-verifier/blob/main/docs/DEPLOYMENT.md)
covers a real deployment. To run it on your own computer:

```bash
node --env-file=.env dist/server.js
```

Then open `http://localhost:8080/health`. It answers `{"ok":true}`.

## Where each part runs

| Part | Suggested place | It needs |
| --- | --- | --- |
| App | Vercel | The variables above |
| Verifier | A second Vercel project, or any host that runs a Node server | Its own database, separate from the app |
| Databases | Neon, one for each | |
| Vault | Stellar Testnet | |

If a prize cannot be locked or paid, check these first:

| What you see | Usual cause |
| --- | --- |
| "Payouts are not switched on for this site yet" | `RUSH_VERIFIER_URL` or another verifier variable is missing in the app |
| The vault box says it cannot be read | The wrong vault address, or Testnet was reset |
| The payout stays pending | The verifier cannot reach the app at `RUSH_MANIFEST_READER_URL`, or the two secrets differ |
| The verifier signs but does not pay | `RUSH_VERIFIER_STELLAR_SECRET` or `RUSH_VAULT_TESTNET_ID` is missing |
