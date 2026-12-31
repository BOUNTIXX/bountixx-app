import "server-only";

import { eq } from "drizzle-orm";
import type { RushManifest } from "@bountixx/rush-sdk";
import { db } from "./db";
import { ensureDatabaseSchema } from "./ensureSchema";
import { rushCampaigns } from "./schema";

/** Loads a published Verified Rush, the only kind of campaign the vault knows about. */
export async function publishedVerifiedCampaign(slug: string) {
  await ensureDatabaseSchema();
  const [campaign] = await db.select().from(rushCampaigns).where(eq(rushCampaigns.slug, slug.toLowerCase())).limit(1);
  if (!campaign || campaign.status !== "published" || campaign.verification !== "verified") return null;
  return { campaignId: campaign.id, manifestHash: campaign.manifestHash, manifest: JSON.parse(campaign.manifestJson) as RushManifest };
}
