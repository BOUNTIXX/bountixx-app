import { RushComposer } from "@/components/rush/RushComposer";
import { rushPayoutsOn } from "@/lib/rushVerifierBridge";

export default async function EditRushPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RushComposer draftSlug={slug} payoutsOn={rushPayoutsOn()} />;
}
