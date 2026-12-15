import { getActiveUser } from "@/lib/auth-session";
import { getMarketSnapshot } from "@/lib/market";
import { HomePage } from "@/components/home/home-client";

// The seller directory is refreshed dynamically; community-impact counters are not part of this demonstration.
export const dynamic = "force-dynamic";

export default async function Page() {
  const [snapshot, activeUser] = await Promise.all([
    getMarketSnapshot(),
    getActiveUser(),
  ]);
  return <HomePage initial={snapshot} isLoggedIn={Boolean(activeUser)} />;
}
