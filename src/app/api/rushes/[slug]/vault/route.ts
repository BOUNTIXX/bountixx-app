export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readVaultCampaign } from "@/lib/rushVault";
import { publishedVerifiedCampaign } from "@/lib/rushVaultCampaign";
import { rushPayoutsOn } from "@/lib/rushVerifierBridge";
import { rushAttestations } from "@/lib/schema";

/**
 * Public, read-only Rush Vault status for a published Verified Rush. It reads
 * Stellar Testnet through an unsigned simulation and never accepts a key,
 * builds a payment, or submits a transaction.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const campaign = await publishedVerifiedCampaign(slug);
    if (!campaign) return NextResponse.json({ error: "No Verified Rush vault record exists for this campaign." }, { status: 404 });

    const [vault, [proof]] = await Promise.all([
      readVaultCampaign(campaign),
      db.select({ settlementTx: rushAttestations.settlementTx }).from(rushAttestations).where(eq(rushAttestations.campaignId, campaign.campaignId)).limit(1),
    ]);
    return NextResponse.json({ vault, payoutsOn: rushPayoutsOn(), attested: Boolean(proof), settlementTx: proof?.settlementTx ?? null });
  } catch (err) {
    console.error("[GET /api/rushes/[slug]/vault]", err);
    return NextResponse.json({ error: "The Testnet vault could not be read right now." }, { status: 502 });
  }
}
