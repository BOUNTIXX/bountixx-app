import "server-only";

import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Keypair,
  Networks,
  rpc,
  scValToNative,
  Transaction,
  TransactionBuilder,
  xdr,
  nativeToScVal,
} from "@stellar/stellar-sdk";
import {
  isStellarAccountAddress,
  vaultCampaignId,
  xlmToStroops,
  type RushManifest,
  type VaultCampaignStatus,
  type VaultCampaignView,
} from "@bountixx/rush-sdk";
import { rushVaultTestnetId } from "./rushConfig";

const DEFAULT_TESTNET_RPC = "https://soroban-testnet.stellar.org";
const SECONDS_PER_LEDGER = 5;
/** Matches MAX_DEADLINE_LEDGERS in the contract. */
export const MAX_DEADLINE_LEDGERS = 120 * 17_280;
/** Time for the verifier to pay the winner after a Rush ends, before the sponsor may refund. */
const SETTLEMENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/** A person needs time to read and sign in their wallet. */
const SIGNING_TIMEOUT_SECONDS = 300;

const NATIVE_XLM = Asset.native().contractId(Networks.TESTNET);
const STATUS_BY_VARIANT: Record<string, VaultCampaignStatus> = {
  Funded: "funded",
  Settled: "settled",
  Refunded: "refunded",
};

/** A message that is safe and useful to show to the person who asked. */
export class RushVaultError extends Error {}

type NativeCampaign = {
  sponsor: string;
  verifier: string;
  token: string;
  amount: bigint | number | string;
  manifest_hash: Uint8Array;
  deadline_ledger: number;
  status: unknown;
};

export type VaultCampaignInput = { campaignId: string; manifestHash: string | null; manifest: RushManifest };

function rpcServer(): rpc.Server {
  return new rpc.Server(process.env.RUSH_STELLAR_RPC_URL || DEFAULT_TESTNET_RPC);
}

function hexBytes(hex: string): xdr.ScVal {
  return xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));
}

function statusFromNative(value: unknown): VaultCampaignStatus {
  // A unit enum variant decodes as ["Funded"]; accept a bare symbol defensively.
  const variant = Array.isArray(value) ? value[0] : value;
  const status = typeof variant === "string" ? STATUS_BY_VARIANT[variant] : undefined;
  if (!status) throw new Error("Rush Vault returned an unknown campaign status.");
  return status;
}

/** Error #1 is `CampaignNotFound`; the first Testnet vault panicked with a message instead. */
function isMissingCampaign(error: string): boolean {
  return /Error\(Contract, #1\)/.test(error) || error.includes("campaign does not exist");
}

/** Turns the raw on-chain record into a view, with every check a visitor would want made. */
export function vaultView(key: string, input: VaultCampaignInput, campaign: NativeCampaign | null): VaultCampaignView {
  const base: VaultCampaignView = {
    vaultId: rushVaultTestnetId,
    network: "TESTNET",
    vaultCampaignId: key,
    status: "unfunded",
  };
  if (!campaign) return base;
  const manifestHash = Buffer.from(campaign.manifest_hash).toString("hex");
  const amount = BigInt(campaign.amount);
  return {
    ...base,
    status: statusFromNative(campaign.status),
    sponsor: campaign.sponsor,
    verifier: campaign.verifier,
    token: campaign.token,
    amountStroops: amount.toString(),
    manifestHash,
    deadlineLedger: Number(campaign.deadline_ledger),
    manifestMatches: input.manifestHash !== null && manifestHash === input.manifestHash,
    tokenIsNativeXlm: campaign.token === NATIVE_XLM,
    amountMatches: amount === xlmToStroops(input.manifest.prize.amount),
  };
}

async function readVault(input: VaultCampaignInput): Promise<{ view: VaultCampaignView; currentLedger: number }> {
  const key = await vaultCampaignId(input.campaignId);
  const transaction = new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(new Contract(rushVaultTestnetId).call("get_campaign", hexBytes(key)))
    .setTimeout(30)
    .build();

  const simulation = await rpcServer().simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) {
    if (isMissingCampaign(simulation.error)) return { view: vaultView(key, input, null), currentLedger: simulation.latestLedger };
    throw new Error("Rush Vault read failed.");
  }
  if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
    throw new Error("Rush Vault returned no campaign data.");
  }
  const campaign = scValToNative(simulation.result.retval) as NativeCampaign;
  return { view: vaultView(key, input, campaign), currentLedger: simulation.latestLedger };
}

/**
 * Reads one campaign from the public Testnet Rush Vault through a simulated,
 * unsigned `get_campaign` call. Nothing is signed or submitted, and no account
 * or key is required.
 */
export async function readVaultCampaign(input: VaultCampaignInput): Promise<VaultCampaignView> {
  return (await readVault(input)).view;
}

/** The first ledger at which a sponsor may refund: seven days after the Rush ends. */
export function refundLedger(endsAt: string, currentLedger: number, now = Date.now()): number {
  const remainingMs = Date.parse(endsAt) - now;
  if (!(remainingMs > 0)) throw new RushVaultError("This Rush has ended, so it can no longer be funded.");
  const ledgers = Math.ceil((remainingMs + SETTLEMENT_WINDOW_MS) / 1000 / SECONDS_PER_LEDGER);
  if (ledgers > MAX_DEADLINE_LEDGERS) {
    throw new RushVaultError("The vault holds a prize for at most 120 days. This Rush ends too far in the future to fund yet.");
  }
  return currentLedger + ledgers;
}

export type VaultAction = "fund" | "refund";

/**
 * Prepares, but never signs, the one transaction a sponsor needs. Every value
 * comes from the published campaign, so the sponsor cannot fund the wrong
 * amount, token or rules by mistake. Their own wallet shows and signs it.
 */
export async function prepareVaultTransaction(action: VaultAction, address: string, input: VaultCampaignInput): Promise<string> {
  if (!isStellarAccountAddress(address)) throw new RushVaultError("That is not a valid Stellar account address.");
  const { view, currentLedger } = await readVault(input);
  const sponsor = Address.fromString(address).toScVal();
  let args: xdr.ScVal[];

  if (action === "fund") {
    if (!process.env.RUSH_VERIFIER_URL || !process.env.NEXT_PUBLIC_RUSH_VAULT_TESTNET_ID) {
      throw new RushVaultError("Payouts are not switched on for this site yet, so prizes cannot be locked.");
    }
    if (view.status !== "unfunded") throw new RushVaultError(`This prize is already ${view.status}.`);
    if (!input.manifestHash || input.manifest.payout !== "winner-takes-all" || input.manifest.prize.asset !== "XLM" || input.manifest.prize.network !== "TESTNET") {
      throw new RushVaultError("Only a published Testnet XLM Rush with one winner can be funded.");
    }
    args = [
      hexBytes(view.vaultCampaignId),
      sponsor,
      Address.fromString(NATIVE_XLM).toScVal(),
      nativeToScVal(xlmToStroops(input.manifest.prize.amount), { type: "i128" }),
      hexBytes(input.manifestHash),
      xdr.ScVal.scvU32(refundLedger(input.manifest.endsAt, currentLedger)),
    ];
  } else {
    if (view.status !== "funded") throw new RushVaultError("There is no locked prize to refund.");
    if (view.sponsor !== address) throw new RushVaultError("Only the wallet that funded this prize can refund it.");
    if (view.deadlineLedger === undefined || currentLedger < view.deadlineLedger) {
      const days = Math.ceil((((view.deadlineLedger ?? 0) - currentLedger) * SECONDS_PER_LEDGER) / 86_400);
      throw new RushVaultError(`The prize is locked for about ${days} more day${days === 1 ? "" : "s"}, so the winner can be paid first.`);
    }
    args = [hexBytes(view.vaultCampaignId), sponsor];
  }

  const server = rpcServer();
  const account = await server.getAccount(address).catch(() => {
    throw new RushVaultError("This account does not exist on Stellar Testnet yet. Fund it with free test XLM first.");
  });
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(rushVaultTestnetId).call(action, ...args))
    .setTimeout(SIGNING_TIMEOUT_SECONDS)
    .build();
  try {
    return (await server.prepareTransaction(transaction)).toXDR();
  } catch {
    throw new RushVaultError("Stellar refused this transaction. Check that the wallet has enough test XLM for the prize and a small fee.");
  }
}

/** Accepts only a signed fund or refund call, for this campaign, on the Rush Vault. */
export function parseSignedVaultTransaction(signedXdr: string, vaultKey: string): Transaction {
  const reject = () => new RushVaultError("That is not a signed Rush Vault transaction for this campaign.");
  let transaction: ReturnType<typeof TransactionBuilder.fromXDR>;
  try {
    transaction = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
  } catch {
    throw reject();
  }
  if (!(transaction instanceof Transaction) || transaction.signatures.length === 0 || transaction.operations.length !== 1) throw reject();
  const [operation] = transaction.operations;
  if (operation.type !== "invokeHostFunction") throw reject();
  try {
    if (operation.func.type !== "hostFunctionTypeInvokeContract") throw reject();
    const { contractAddress, functionName, args } = operation.func.invokeContract;
    if (
      Address.fromScAddress(contractAddress).toString() !== rushVaultTestnetId
      || !["fund", "refund"].includes(functionName.toString())
      || Buffer.from(scValToNative(args[0]) as Uint8Array).toString("hex") !== vaultKey
    ) throw reject();
  } catch {
    throw reject();
  }
  return transaction;
}

/** Sends a transaction the sponsor signed, and waits until Stellar has a final answer. */
export async function submitVaultTransaction(signedXdr: string, campaignId: string): Promise<string> {
  const transaction = parseSignedVaultTransaction(signedXdr, await vaultCampaignId(campaignId));
  const server = rpcServer();
  const sent = await server.sendTransaction(transaction);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    throw new RushVaultError("Stellar did not accept the transaction. Nothing was moved; please try again.");
  }
  const final = await server.pollTransaction(sent.hash, { attempts: 40 });
  if (final.status === rpc.Api.GetTransactionStatus.FAILED) {
    throw new RushVaultError("The transaction failed on Stellar and the prize did not move.");
  }
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new RushVaultError("Stellar has not confirmed the transaction yet. Refresh this page in a minute before trying again.");
  }
  return sent.hash;
}
