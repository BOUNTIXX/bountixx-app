import { RushComposer } from "@/components/rush/RushComposer";
import { rushPayoutsOn } from "@/lib/rushVerifierBridge";

/** Read per request, so turning prizes on needs no code change. */
export const dynamic = "force-dynamic";

export default function NewRushPage() {
  return <RushComposer payoutsOn={rushPayoutsOn()} />;
}
