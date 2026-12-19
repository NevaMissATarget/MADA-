import "server-only";

import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export type EnquiryRole = "buyer" | "vendor";

export async function getEnquiryContext() {
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { code: "sign_in_required", message: "Sign in to use enquiries." },
        { status: 401 },
      ),
    };
  }

  const db = tryAdminClient();
  if (!db) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          code: "enquiries_unavailable",
          message: "The enquiry service is not connected to Supabase yet.",
        },
        { status: 503 },
      ),
    };
  }

  // The account role is read from the protected profiles table, not user metadata.
  const { data: profile, error } = await db
    .from("profiles")
    .select("id,full_name,role")
    .eq("id", activeUser.id)
    .maybeSingle();

  if (error) {
    console.error("[enquiries] Profile lookup failed:", error.message);
    return {
      ok: false as const,
      response: NextResponse.json(
        { code: "profile_lookup_failed", message: "Could not verify your account. Please try again." },
        { status: 503 },
      ),
    };
  }

  if (
    !profile ||
    (profile.role !== "buyer" && profile.role !== "vendor") ||
    profile.role !== activeUser.role
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { code: "enquiry_role_required", message: "Use a buyer or vendor account to access enquiries." },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true as const,
    db,
    user: {
      id: profile.id,
      fullName: profile.full_name?.trim() || activeUser.fullName || "Member",
      role: profile.role as EnquiryRole,
    },
  };
}

export function formatEnquiryReference(enquiry: {
  reference_number: number | string;
  created_at: string;
}): string {
  const year = new Intl.DateTimeFormat("en", {
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(new Date(enquiry.created_at));
  const sequence = String(enquiry.reference_number).padStart(6, "0");
  return `ENQ-${year}-${sequence}`;
}
