import "server-only";

import { randomUUID } from "crypto";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import type { ResultAttestation, RushManifest } from "@bountixx/rush-sdk";
import { db } from "./db";
import { validateAttestationPayload, verifyAttestationSignature } from "./rushAttestation";
import { rushAttestations, rushCampaigns, submissions, users } from "./schema";

type VerifierResponse = { attestation?: unknown; error?: string };
/** A published Verified Rush. */
export type PayableCampaign = { campaignId: string; manifestHash: string | null; manifest: RushManifest };
type Verifier = { url: string; sharedSecret: string; publicKey: string };

const ATTESTATION_TIMEOUT_MS = 15_000;
/** Paying waits for Stellar to confirm, so it needs longer than signing does. */
const SETTLEMENT_TIMEOUT_MS = 45_000;

/**
 * What happened to the prize. `pending` means trying again later can still help;
 * `unavailable` means no verifier is configured on this deployment.
 */
export type PayoutResult = {
  status: "settled" | "unfunded" | "refunded" | "expired" | "pending" | "unavailable";
  transactionHash?: string;
  /** Plain words for the person waiting, when the prize is not settled. */
  message?: string;
};

function verifierConfig(): Verifier | null {
  const url = process.env.RUSH_VERIFIER_URL?.replace(/\/+$/, "");
  const sharedSecret = process.env.RUSH_VERIFIER_SHARED_SECRET;
  // Many dashboards store a multi-line key on one line with written-out "\n"s.
  const publicKey = process.env.RUSH_VERIFIER_PUBLIC_KEY_PEM?.replaceAll("\\n", "\n");
  return url && sharedSecret && publicKey ? { url, sharedSecret, publicKey } : null;
}

/** Whether this site can pay test prizes at all. */
export function rushPayoutsOn(): boolean {
  return verifierConfig() !== null && Boolean(process.env.NEXT_PUBLIC_RUSH_VAULT_TESTNET_ID);
}

async function callVerifier(verifier: Verifier, path: string, payload: unknown, timeoutMs: number) {
  const response = await fetch(`${verifier.url}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${verifier.sharedSecret}`, "content-type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, body };
}

/**
 * Starts the Proof Mark and payout after the current response is sent, so a
 * player never waits for Stellar. A Rush page can retry it at any time.
 */
export function scheduleArenaPayout(roomId: string): void {
  const run = async () => {
    try {
      // Two organisers can each run a Rush on the same Arena; both prizes are due.
      for (const campaign of await verifiedCampaignsFor(roomId)) await payCampaignWinner(campaign);
    } catch (error) {
      console.error("[rushVerifierBridge] payout failed:", error);
    }
  };
  try { after(run); } catch { void run(); }
}

/**
 * Attests a finished Arena and pays its winner from the Testnet vault. Safe to
 * call again: the attestation is stored once and the vault pays once. A failure
 * never changes the Arena's established result.
 */
export async function payCampaignWinner(campaign: PayableCampaign): Promise<PayoutResult> {
  const verifier = verifierConfig();
  if (!verifier) return { status: "unavailable", message: "Payouts are not switched on for this site yet." };
  try {
    const proof = await ensureProofMark(campaign, verifier);
    if ("message" in proof) return { status: "pending", message: proof.message };
    if (proof.row.settledAt) return { status: "settled", ...(proof.row.settlementTx ? { transactionHash: proof.row.settlementTx } : {}) };

    const attestation = JSON.parse(proof.row.attestationJson) as ResultAttestation;
    const { ok, status, body } = await callVerifier(verifier, "/v1/settlements", { attestation }, SETTLEMENT_TIMEOUT_MS);
    const outcome = (body.settlement ?? body) as { status?: string; transactionHash?: string };
    if (!ok || !["settled", "unfunded", "refunded", "expired"].includes(outcome.status ?? "")) {
      console.error("[rushVerifierBridge] verifier did not settle:", body.error ?? status);
      return { status: "pending", message: "The payout did not go through yet. Please try again in a minute." };
    }
    if (outcome.status === "settled") {
      await db.update(rushAttestations).set({ settledAt: new Date(), settlementTx: outcome.transactionHash ?? null }).where(eq(rushAttestations.id, proof.row.id));
    }
    return { status: outcome.status as PayoutResult["status"], ...(outcome.transactionHash ? { transactionHash: outcome.transactionHash } : {}) };
  } catch (error) {
    console.error("[rushVerifierBridge] payout failed:", error);
    return { status: "pending", message: "The payout did not go through yet. Please try again in a minute." };
  }
}

/** Every published Verified Rush whose locked rules name this Arena. */
/**
 * True when a published Verified Rush pays a prize for this Arena. Coins can be
 * bought, so nobody may be charged coins to compete for a sponsor's prize.
 */
export async function isPrizeArena(roomId: string): Promise<boolean> {
  return (await verifiedCampaignsFor(roomId)).length > 0;
}

async function verifiedCampaignsFor(roomId: string): Promise<PayableCampaign[]> {
  const rows = await db.select().from(rushCampaigns).where(and(eq(rushCampaigns.status, "published"), eq(rushCampaigns.verification, "verified")));
  return rows.flatMap((row) => {
    try {
      const manifest = JSON.parse(row.manifestJson) as RushManifest;
      return manifest.arenaId === roomId ? [{ campaignId: row.id, manifestHash: row.manifestHash, manifest }] : [];
    } catch { return []; }
  });
}

type StoredProof = { row: typeof rushAttestations.$inferSelect };

/** Returns the stored Proof Mark for a completed Arena, asking the verifier for one first if needed. */
async function ensureProofMark(campaign: PayableCampaign, verifier: Verifier): Promise<StoredProof | { message: string }> {
  const { campaignId, manifest, manifestHash } = campaign;
  const roomId = manifest.arenaId;
  if (!manifestHash) return { message: "This Rush has no locked rules." };

  const [stored] = await db.select().from(rushAttestations).where(eq(rushAttestations.campaignId, campaignId)).limit(1);
  if (stored) return { row: stored };

  const [winnerSubmission] = await db.select().from(submissions).where(and(eq(submissions.roomId, roomId), eq(submissions.isWinner, true))).limit(1);
  if (!winnerSubmission) return { message: "This Arena has no winner yet." };
  const [winner] = await db.select({ stellarAddress: users.stellarAddress }).from(users).where(eq(users.id, winnerSubmission.userId)).limit(1);
  if (!winner?.stellarAddress) return { message: "The winner has not added a Stellar address in their wallet page yet." };

  const winnerSubmissions = await db.select({ id: submissions.id, testsPassed: submissions.testsPassed }).from(submissions).where(and(eq(submissions.roomId, roomId), eq(submissions.userId, winnerSubmission.userId)));
  const result = {
    campaignId, arenaId: roomId, winnerAddress: winner.stellarAddress,
    score: winnerSubmissions.reduce((total, submission) => total + submission.testsPassed, 0),
    submissionIds: winnerSubmissions.map((submission) => submission.id).sort(), resolvedAt: winnerSubmission.submittedAt.toISOString(),
  };
  const response = await callVerifier(verifier, "/v1/attestations", {
    idempotencyKey: `arena-proof:${campaignId}:${winnerSubmission.id}`,
    campaignId, arenaId: roomId, manifestHash, result,
  }, ATTESTATION_TIMEOUT_MS);
  const body = response.body as VerifierResponse;
  if (!response.ok || !body.attestation) throw new Error(`verifier rejected Arena proof: ${body.error ?? response.status}`);

  const attestation = validateAttestationPayload(body.attestation, { id: campaignId, status: "published", verification: "verified", manifestHash, manifest });
  if (!verifyAttestationSignature(attestation, verifier.publicKey)) throw new Error("verifier returned an invalid signature.");

  await db.insert(rushAttestations).values({
    id: randomUUID(), campaignId, manifestHash: attestation.manifestHash, arenaId: attestation.arenaId,
    winnerAddress: attestation.winnerAddress, resultHash: attestation.resultHash, issuedAt: new Date(attestation.issuedAt),
    verifierKeyId: attestation.verifierKeyId, signature: attestation.signature, attestationJson: JSON.stringify(attestation),
  }).onConflictDoNothing();
  const [row] = await db.select().from(rushAttestations).where(eq(rushAttestations.campaignId, campaignId)).limit(1);
  if (!row) throw new Error("the Proof Mark was not stored.");
  return { row };
}
