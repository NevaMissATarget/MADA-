import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const DEMO_VENDORS = [
  { code: "DEMO-01", name: "Sample Vendor #1", email: "sample.vendor1@example.com" },
  { code: "DEMO-02", name: "Sample Vendor #2", email: "sample.vendor2@example.com" },
  { code: "DEMO-03", name: "Sample Vendor #3", email: "sample.vendor3@example.com" },
] as const;

export async function POST() {
  const supervisor = await getActiveUser();
  if (supervisor?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const admin = tryAdminClient();
  if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });

  const { data: stalls, error: stallsError } = await admin
    .from("stalls")
    .select("id,code,vendor_id")
    .in("code", DEMO_VENDORS.map((vendor) => vendor.code));

  if (stallsError) return NextResponse.json({ error: "demo_seed_failed" }, { status: 500 });
  if (stalls?.length !== DEMO_VENDORS.length) {
    return NextResponse.json({ error: "demo_stalls_missing", message: "The three DEMO-* stalls must exist before creating their accounts." }, { status: 409 });
  }
  if (stalls.some((stall) => stall.vendor_id)) {
    return NextResponse.json({ error: "demo_accounts_already_created", message: "Demo vendor accounts have already been linked. This action cannot be repeated." }, { status: 409 });
  }

  const created: Array<{ id: string; code: string; name: string; email: string; password: string }> = [];
  try {
    for (const vendor of DEMO_VENDORS) {
      const password = crypto.randomBytes(24).toString("base64url");
      const stall = stalls.find((item) => item.code === vendor.code);
      if (!stall) throw new Error("demo_stall_not_found");

      const { data, error } = await admin.auth.admin.createUser({
        email: vendor.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: vendor.name, role: "vendor", demo_account: true },
      });
      if (error || !data.user) throw new Error(error?.message ?? "account_creation_failed");

      // Register immediately so a failed link operation also cleans up the
      // just-created auth user during rollback.
      created.push({
        id: data.user.id,
        code: vendor.code,
        name: vendor.name,
        email: vendor.email,
        password,
      });

      const { data: linked, error: linkError } = await admin
        .from("stalls")
        .update({ vendor_id: data.user.id })
        .eq("id", stall.id)
        .is("vendor_id", null)
        .select("id")
        .maybeSingle();
      if (linkError) throw new Error(linkError.message);
      if (!linked) throw new Error("demo_stall_already_linked");
    }
  } catch (error) {
    await Promise.all(created.map(async (account) => {
      await admin.from("stalls").update({ vendor_id: null }).eq("vendor_id", account.id);
      await admin.auth.admin.deleteUser(account.id);
    }));
    return NextResponse.json({
      error: "demo_account_creation_failed",
      message: error instanceof Error ? error.message : "Could not create demo accounts.",
    }, { status: 500 });
  }

  // Passwords are returned only in this one-time supervisor response and are
  // intentionally never stored in the database or logged.
  return NextResponse.json({
    ok: true,
    warning: "Save these credentials now. Passwords are shown only once.",
    accounts: created.map(({ code, name, email, password }) => ({ code, name, email, password })),
  });
}
