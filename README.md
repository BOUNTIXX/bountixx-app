<div align="center">

<img src=".github/assets/logo.png" alt="Bountixx logo" width="145" />

# Bountixx

Turn a written idea into a live contest, with a prize that is locked before anyone plays.

[![CI](https://github.com/BOUNTIXX/bountixx-app/actions/workflows/ci.yml/badge.svg)](https://github.com/BOUNTIXX/bountixx-app/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet_only-7C5CFF.svg)](https://github.com/BOUNTIXX/bountixx-rush-contracts/blob/main/docs/TESTNET_RELEASE_2026-12-31.md)
[![Telegram](https://img.shields.io/badge/Telegram-@cjstixx12-26A5E4.svg)](https://t.me/cjstixx12)

<b>App</b> · <a href="https://github.com/BOUNTIXX/bountixx-rush-contracts">Contracts</a> · <a href="https://github.com/BOUNTIXX/bountixx-rush-sdk">SDK</a> · <a href="https://github.com/BOUNTIXX/bountixx-rush-verifier">Verifier</a> · <a href="https://bountixx.github.io/bountixx-app/">Guide</a> · <a href="https://bountixx-app.vercel.app">Live site</a>

</div>

Bountixx turns a written idea into a live contest. Someone types a challenge, the app
builds an Arena from it, friends compete at the same time, and the first correct result
wins.

**Community Rush** lets a community run its own programme of Arenas, quests and
workshops. A **Verified Rush** adds a sponsor-funded prize in Stellar test XLM: the
prize is locked before the contest starts, and the winner is paid without the organiser
having to send anything.

Playing never needs a wallet. Prizes use **Stellar Testnet only**, so they have no cash
value.

## How a Verified Rush works

1. An organiser writes the rules and publishes them. They are locked and given a
   fingerprint.
2. A sponsor opens the Rush page and locks the prize in the Rush Vault with their own
   Freighter wallet. The app prepares the transaction and never sees the key.
3. People play the Arena as usual.
4. When it ends, the verifier signs the result and tells the vault to pay the winner.
5. The Rush page shows the rules, the signed result and the payment transaction.
6. If nobody is paid, the sponsor can take the prize back seven days after the end date.

A full run on Testnet, with a link to every transaction, is in the
[2026-12-31 release note](https://github.com/BOUNTIXX/bountixx-rush-contracts/blob/main/docs/TESTNET_RELEASE_2026-12-31.md).

The verifier is trusted to report the right winner. The vault makes sure the prize is
real, matches the published rules, and is paid only once.

## How the parts connect

```mermaid
flowchart LR
  Sponsor -->|locks the prize with their own wallet| Vault[(Rush Vault on Stellar Testnet)]
  Players --> App[bountixx-app]
  App --> AppDB[(App database)]
  App -->|finished result| Verifier[bountixx-rush-verifier]
  Verifier -->|reads the locked rules| App
  Verifier --> VerDB[(Verifier database)]
  Verifier -->|pays the winner once| Vault
  App -->|reads the prize through Stellar RPC| Vault
  SDK[bountixx-rush-sdk] -.->|same rules and checks| App
  SDK -.-> Verifier
```

Stellar is used for the one part that needs it: showing that the prize exists before the
contest, and paying it without the organiser having to send it by hand.

## Run it on your computer

You need Node 22.13 or newer.

```bash
git clone https://github.com/BOUNTIXX/bountixx-rush-sdk.git
git clone https://github.com/BOUNTIXX/bountixx-app.git
(cd bountixx-rush-sdk && npm ci && npm run build)
cd bountixx-app
npm ci
cp .env.example .env.local
npm run dev
```

Fill in Clerk, Neon and one AI key in `.env.local`, then open http://localhost:3000.
`/api/health` shows which settings are still missing. The database tables are created on
first use.

To pay test prizes too, deploy a vault and get matching keys with one command from
[bountixx-rush-contracts](https://github.com/BOUNTIXX/bountixx-rush-contracts/blob/main/docs/TESTNET.md),
and run [bountixx-rush-verifier](https://github.com/BOUNTIXX/bountixx-rush-verifier).

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

None of them needs a key.

## Read more

- [The guide](https://bountixx.github.io/bountixx-app/): how it all works, for players, sponsors, organisers and
  developers
- [Setup checklist](docs/SETUP_CHECKLIST.md): every key and where to get it
- [Architecture](docs/ARCHITECTURE.md) and [Community Rush API](docs/RUSH_API.md)
- [Product requirements](docs/PRD.md) and [brand system](docs/BRAND.md)

## The other repositories

| Repository | What it does |
| --- | --- |
| [bountixx-app](https://github.com/BOUNTIXX/bountixx-app) | The website: live Arenas, Community Rush pages, prize funding |
| [bountixx-rush-contracts](https://github.com/BOUNTIXX/bountixx-rush-contracts) | The Soroban vault that holds and pays a prize |
| [bountixx-rush-verifier](https://github.com/BOUNTIXX/bountixx-rush-verifier) | Signs the result and tells the vault to pay |
| [bountixx-rush-sdk](https://github.com/BOUNTIXX/bountixx-rush-sdk) | Shared types, hashing and checks for all three, and for other sites |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first, then pick an open issue. Ask on the issue
before starting if anything is unclear. Everyone follows the
[code of conduct](CODE_OF_CONDUCT.md).

## Maintainer

| Name | GitHub | Contact |
| --- | --- | --- |
| cjay | [@Cjay-Cyber-2](https://github.com/Cjay-Cyber-2) | Telegram [@cjstixx12](https://t.me/cjstixx12) |

[![Contributors](https://contrib.rocks/image?repo=BOUNTIXX/bountixx-app)](https://github.com/BOUNTIXX/bountixx-app/graphs/contributors)

## Security

Not audited, and Stellar Testnet only. Report a problem privately, as
[SECURITY.md](SECURITY.md) explains.

## Licence

[MIT](LICENSE)
