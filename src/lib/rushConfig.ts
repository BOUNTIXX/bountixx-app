/**
 * Public Testnet references only. These values never authorise a funding or
 * settlement transaction, and can safely be included in browser bundles.
 */
// The fallback is the public demo vault from the 2026-12-31 release. Its keys were
// thrown away, so it is only good for looking at: funding needs a vault of your own.
export const rushVaultTestnetId =
  process.env.NEXT_PUBLIC_RUSH_VAULT_TESTNET_ID ||
  "CDZBJIMQ5SBYTXCP35YLILA2FBZIYKERM7W2TIHJA5YF4J56EJR7YHUX";

export const rushVaultTestnetUrl =
  `https://lab.stellar.org/r/testnet/contract/${rushVaultTestnetId}`;
