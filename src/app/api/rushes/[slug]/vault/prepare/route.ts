export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { requireClerkAuth } from "@/lib/requireAuth";
import { prepareVaultTransaction, RushVaultError } from "@/lib/rushVault";
import { publishedVerifiedCampaign } from "@/lib/rushVaultCampaign";

/**
 * Builds the unsigned Testnet transaction that locks or recovers a prize. It is
 * returned to the sponsor, whose own wallet shows it and signs it.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const authResult = await requireClerkAuth(req);
  if (!authResult.ok) return authResult.response;
  const { slug } = await params;
  try {
    const body = await req.json().catch(() => null) as { action?: unknown; address?: unknown } | null;
    if ((body?.action !== "fund" && body?.action !== "refund") || typeof body.address !== "string") {
      return NextResponse.json({ error: "Send an action (fund or refund) and a Stellar address." }, { status: 400 });
    }
    const campaign = await publishedVerifiedCampaign(slug);
    if (!campaign) return NextResponse.json({ error: "No Verified Rush vault record exists for this campaign." }, { status: 404 });
    return NextResponse.json({ xdr: await prepareVaultTransaction(body.action, body.address, campaign) });
  } catch (err) {
    if (err instanceof RushVaultError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[POST /api/rushes/[slug]/vault/prepare]", err);
    return NextResponse.json({ error: "Stellar Testnet could not be reached right now." }, { status: 502 });
  }
}
