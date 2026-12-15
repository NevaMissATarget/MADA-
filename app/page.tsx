import { getActiveUser } from "@/lib/auth-session";
import { getMarketSnapshot } from "@/lib/market";
import { HomePage } from "@/components/home/home-client";

// The harbor map and the impact counter must reflect live data.
export const dynamic = "force-dynamic";

export default async function Page() {
  const [snapshot, activeUser] = await Promise.all([
    getMarketSnapshot(),
    getActiveUser(),
  ]);
  return <HomePage initial={snapshot} isLoggedIn={Boolean(activeUser)} />;
}
