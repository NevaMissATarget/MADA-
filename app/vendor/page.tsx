import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth-session";
import { createClient } from "@/lib/supabase/server";
import { tryAdminClient } from "@/lib/supabase/admin";
import { getMarketSnapshot, normalizeCatch, normalizeStall } from "@/lib/market";
import {
  VendorAccessNotice,
  VendorConsole,
  type VendorSession,
} from "@/components/vendor/vendor-console";
import type { Catch, Stall, VipLotReservation } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vendor hub",
};

export default async function VendorPage() {
  const activeUser = await getActiveUser();
  if (!activeUser) {
    redirect("/login?next=/vendor");
  }

  if (
    activeUser.role !== "vendor" &&
    !(activeUser.role === "super_admin" && activeUser.viewMode === "vendor")
  ) {
    return <VendorAccessNotice />;
  }

  const session: VendorSession = {
    id: activeUser.id,
    fullName: activeUser.fullName,
    isAdmin: activeUser.role === "super_admin",
  };

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  if (!configured) {
    const snapshot = await getMarketSnapshot();
    return (
      <VendorConsole
        demo
        session={session}
        stalls={snapshot.stalls}
        catches={snapshot.catches}
        reservations={[]}
      />
    );
  }

  const service = tryAdminClient();
  const db =
    activeUser.role === "super_admin" && service
      ? service
      : await createClient();

  // Non-admin vendors use an explicit public/owner-safe column list. Their
  // private VIP contact list is fetched separately by owner ID via the
  // server-only service client, never exposed to other signed-in users.
  const stallsQuery = activeUser.role === "super_admin"
    ? db.from("stalls").select("id,code,name_en,name_ar,zone,vendor_id,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at").order("code", { ascending: true })
    : db
        .from("stalls")
        .select("id,code,name_en,name_ar,zone,vendor_id,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at")
        .order("code", { ascending: true });

  const [
    { data: stalls },
    { data: catches },
    { data: lotReservations },
    { data: ownedPrivateStalls },
  ] = await Promise.all([
    stallsQuery,
    db
      .from("catches")
      .select("*")
      .neq("status", "sold")
      .order("price_per_kg_aed", { ascending: false }),
    db
      .from("vip_lot_reservations")
      .select("*")
      .order("created_at", { ascending: false }),
    activeUser.role === "vendor" && service
      ? service.from("stalls").select("id,vip_contacts").eq("vendor_id", activeUser.id)
      : Promise.resolve({ data: [] }),
  ]);

  const privateContactsByStall = new Map<string, string | null>(
    (ownedPrivateStalls ?? []).map((row) => [row.id, row.vip_contacts] as const),
  );

  return (
    <VendorConsole
      demo={false}
      session={session}
      stalls={(stalls ?? []).map((s) =>
        normalizeStall({
          ...s,
          vip_contacts: privateContactsByStall.get(s.id) ?? null,
        } as Stall),
      )}
      catches={(catches ?? []).map((c) => normalizeCatch(c as Catch))}
      reservations={(lotReservations ?? []) as VipLotReservation[]}
    />
  );
}
