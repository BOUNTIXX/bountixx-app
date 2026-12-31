export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { requireClerkAuth } from "@/lib/requireAuth";
import { publishedVerifiedCampaign } from "@/lib/rushVaultCampaign";
import { payCampaignWinner } from "@/lib/rushVerifierBridge";

/**
 * Retries the Proof Mark and payout of a finished Verified Rush. The caller
 * chooses nothing: the winner comes from the Arena record and the prize from the
 * vault, so any signed-in person may press it and pressing twice pays once.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const authResult = await requireClerkAuth(req);
  if (!authResult.ok) return authResult.response;
  const { slug } = await params;
  try {
    const campaign = await publishedVerifiedCampaign(slug);
    if (!campaign) return NextResponse.json({ error: "No Verified Rush vault record exists for this campaign." }, { status: 404 });
    return NextResponse.json({ payout: await payCampaignWinner(campaign) });
  } catch (err) {
    console.error("[POST /api/rushes/[slug]/settle]", err);
    return NextResponse.json({ error: "The payout could not be retried right now." }, { status: 502 });
  }
}
