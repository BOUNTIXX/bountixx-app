---
title: Contribute
description: Pick a starter job, set up the code and send a pull request.
---

Bountixx is open source under the MIT licence. Help is welcome in all four repositories.

## Pick something

1. Look at the open issues of the repository you know best:
   [app](https://github.com/BOUNTIXX/bountixx-app/issues),
   [contracts](https://github.com/BOUNTIXX/bountixx-rush-contracts/issues),
   [SDK](https://github.com/BOUNTIXX/bountixx-rush-sdk/issues),
   [verifier](https://github.com/BOUNTIXX/bountixx-rush-verifier/issues).
2. Read the acceptance criteria. They say exactly when the work is done.
3. Comment before you start, and wait to be assigned.

If an issue says "Depends on", wait until that one is merged.

## Make the change

1. Fork the repository and make a branch.
2. Follow [the setup page](./developer-setup.html).
3. Change one thing. Add a test for new behaviour.
4. Run the checks.

| Repository | Checks |
| --- | --- |
| App | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` |
| Contracts | `cargo fmt --all -- --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` |
| SDK, verifier | `npm test` |

5. Open a pull request and say what a user would notice.

## Rules that do not bend

- Stellar Testnet only.
- Playing never needs a wallet.
- Never commit a key or a password.
- Never call the verifier trustless. It is a trusted party.
- Only send work you understand and have tested.

## Ask

Ask on the issue, or message the maintainer on Telegram:
[@cjstixx12](https://t.me/cjstixx12). Report a security problem privately, as each
repository's `SECURITY.md` explains.
