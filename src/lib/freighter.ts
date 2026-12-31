"use client";

import { getNetworkDetails, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";

const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

/** Asks the Freighter wallet for the public address the person chooses to share. */
export async function connectFreighter(): Promise<string> {
  const connection = await isConnected();
  if (!connection.isConnected) {
    throw new Error("Freighter was not found. Install the Freighter browser extension, then reload this page.");
  }
  const access = await requestAccess();
  if (access.error || !access.address) throw new Error("Freighter did not share an address.");
  return access.address;
}

/** Shows a prepared Testnet transaction in Freighter and returns it signed. The key never leaves the wallet. */
export async function signOnTestnet(xdr: string, address: string): Promise<string> {
  const network = await getNetworkDetails();
  if (network.networkPassphrase !== TESTNET_PASSPHRASE) {
    throw new Error("Freighter is on another network. Switch it to Test Net and try again.");
  }
  const signed = await signTransaction(xdr, { networkPassphrase: TESTNET_PASSPHRASE, address });
  if (signed.error || !signed.signedTxXdr) throw new Error("The transaction was not signed, so nothing was moved.");
  if (signed.signerAddress && signed.signerAddress !== address) throw new Error("Freighter signed with a different account. Please try again.");
  return signed.signedTxXdr;
}
