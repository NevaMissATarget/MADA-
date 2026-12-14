import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { createClient } from "@/lib/supabase/server";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const DeleteAccountSchema = z.object({ confirmation: z.literal("DELETE") }).strict();

export async function POST(request: Request) {
  const activeUser = await getActiveUser();
  if (!activeUser || activeUser.authMethod !== "supabase" || activeUser.role === "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    DeleteAccountSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user || authData.user.id !== activeUser.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "account_service_unavailable" }, { status: 503 });
  }

  // Close owned stalls first so account deletion cannot leave active public listings.
  const { data: ownedStalls, error: stallsError } = await admin.from("stalls")
    .select("id,status,vip_alert_active,vip_alert_at").eq("vendor_id", activeUser.id);
  if (stallsError) return NextResponse.json({ error: "account_delete_failed" }, { status: 500 });

  if (ownedStalls?.length) {
    const { error: closeError } = await admin.from("stalls")
      .update({ status: "closed", vip_alert_active: false, vip_alert_at: null })
      .eq("vendor_id", activeUser.id);
    if (closeError) return NextResponse.json({ error: "account_delete_failed" }, { status: 500 });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(activeUser.id);
  if (deleteError) {
    // Restore stall state if Auth deletion is blocked (for example, by owned Storage files).
    if (ownedStalls?.length) {
      await Promise.all(ownedStalls.map((stall) => admin.from("stalls").update({
        status: stall.status, vip_alert_active: stall.vip_alert_active, vip_alert_at: stall.vip_alert_at,
      }).eq("id", stall.id).eq("vendor_id", activeUser.id)));
    }
    return NextResponse.json({
      error: "account_delete_failed",
      message: "The account could not be deleted. It may still own uploaded Storage files that need to be moved or removed first.",
    }, { status: 500 });
  }

  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.json({ ok: true });
}
