export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { requireClerkAuth } from "@/lib/requireAuth";
import { RushVaultError, submitVaultTransaction } from "@/lib/rushVault";
import { publishedVerifiedCampaign } from "@/lib/rushVaultCampaign";

/** Sends a sponsor-signed fund or refund transaction for this campaign, and nothing else. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const authResult = await requireClerkAuth(req);
  if (!authResult.ok) return authResult.response;
  const { slug } = await params;
  try {
    const body = await req.json().catch(() => null) as { signedXdr?: unknown } | null;
    if (typeof body?.signedXdr !== "string" || body.signedXdr.length > 64_000) {
      return NextResponse.json({ error: "Send the transaction signed by your wallet." }, { status: 400 });
    }
    const campaign = await publishedVerifiedCampaign(slug);
    if (!campaign) return NextResponse.json({ error: "No Verified Rush vault record exists for this campaign." }, { status: 404 });
    return NextResponse.json({ transactionHash: await submitVaultTransaction(body.signedXdr, campaign.campaignId) });
  } catch (err) {
    if (err instanceof RushVaultError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[POST /api/rushes/[slug]/vault/submit]", err);
    return NextResponse.json({ error: "Stellar Testnet could not be reached right now." }, { status: 502 });
  }
}
