import { getActiveUser } from "@/lib/auth-session";
import { getMarketSnapshot } from "@/lib/market";
import { getImpactSnapshot } from "@/lib/impact";
import { HomePage } from "@/components/home/home-client";

// The harbor map and the impact counter must reflect live data.
export const dynamic = "force-dynamic";

export default async function Page() {
  const [snapshot, impact, activeUser] = await Promise.all([
    getMarketSnapshot(),
    getImpactSnapshot(),
    getActiveUser(),
  ]);
  return <HomePage initial={snapshot} impact={impact} isLoggedIn={Boolean(activeUser)} />;
}
