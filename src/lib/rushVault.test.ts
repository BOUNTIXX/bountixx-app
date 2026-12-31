import assert from "node:assert/strict";
import test from "node:test";
import { vaultCampaignId, type RushManifest } from "@bountixx/rush-sdk";
import { Account, Address, Asset, BASE_FEE, Contract, Keypair, nativeToScVal, Networks, Operation, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import { rushVaultTestnetId } from "./rushConfig";
import { MAX_DEADLINE_LEDGERS, parseSignedVaultTransaction, refundLedger, RushVaultError, vaultView } from "./rushVault";

const sponsor = Keypair.random();
const hash = "ab".repeat(32);
const manifest = { campaignId: "campaign-1", prize: { amount: "25", asset: "XLM", network: "TESTNET" } } as RushManifest;
const input = { campaignId: "campaign-1", manifestHash: hash, manifest };
const xlm = Asset.native().contractId(Networks.TESTNET);
const onChain = {
  sponsor: sponsor.publicKey(), verifier: sponsor.publicKey(), token: xlm, amount: 250_000_000n,
  manifest_hash: Buffer.from(hash, "hex"), deadline_ledger: 1000, status: ["Funded"],
};

function transaction(contractId: string, method: string, key: string, sign = true) {
  const args = [xdr.ScVal.scvBytes(Buffer.from(key, "hex")), Address.fromString(sponsor.publicKey()).toScVal(), nativeToScVal(1n, { type: "i128" })];
  const built = new TransactionBuilder(new Account(sponsor.publicKey(), "1"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(contractId).call(method, ...args)).setTimeout(30).build();
  if (sign) built.sign(sponsor);
  return built.toXDR();
}

test("a matching vault record passes every check", () => {
  const view = vaultView("key", input, onChain);
  assert.equal(view.status, "funded");
  assert.equal(view.amountStroops, "250000000");
  assert.deepEqual([view.manifestMatches, view.tokenIsNativeXlm, view.amountMatches], [true, true, true]);
});

test("a wrong amount, token or rules hash is reported", () => {
  const view = vaultView("key", input, { ...onChain, amount: 1n, token: rushVaultTestnetId, manifest_hash: Buffer.alloc(32) });
  assert.deepEqual([view.manifestMatches, view.tokenIsNativeXlm, view.amountMatches], [false, false, false]);
  assert.equal(vaultView("key", input, null).status, "unfunded");
});

test("the refund opens seven days after the Rush ends", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  assert.equal(refundLedger("2027-01-02T00:00:00Z", 100, now), 100 + 8 * 17_280);
  assert.throws(() => refundLedger("2026-12-31T00:00:00Z", 100, now), RushVaultError);
  assert.throws(() => refundLedger(new Date(now + MAX_DEADLINE_LEDGERS * 5_000).toISOString(), 100, now), /120 days/);
});

test("only a signed fund or refund for this campaign is ever sent", async () => {
  const key = await vaultCampaignId("campaign-1");
  assert.ok(parseSignedVaultTransaction(transaction(rushVaultTestnetId, "fund", key), key));
  assert.ok(parseSignedVaultTransaction(transaction(rushVaultTestnetId, "refund", key), key));
  const payment = new TransactionBuilder(new Account(sponsor.publicKey(), "1"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: Keypair.random().publicKey(), asset: Asset.native(), amount: "1" })).setTimeout(30).build();
  payment.sign(sponsor);
  const bad = [
    transaction(rushVaultTestnetId, "fund", key, false),
    transaction(rushVaultTestnetId, "settle", key),
    transaction(rushVaultTestnetId, "fund", await vaultCampaignId("someone-else")),
    transaction(xlm, "fund", key),
    payment.toXDR(),
    "not xdr",
  ];
  for (const signed of bad) assert.throws(() => parseSignedVaultTransaction(signed, key), RushVaultError);
});
