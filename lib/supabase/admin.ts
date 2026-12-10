import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Service-role Supabase client — BYPASSES Row-Level Security.
 *
 * ⚠️ SERVER-SIDE ONLY. This module imports `server-only`, so any accidental
 * import from a Client Component fails the build instead of leaking the
 * service_role key to the browser. Use for admin jobs (e.g. reconciling the
 * Red Crescent ledger, seeding data) that must not be limited by RLS.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "createAdminClient requires NEXT_PUBLIC_SUPABASE_URL and " +
        "SUPABASE_SERVICE_ROLE_KEY. Add them to .env.local (server-side only).",
    );
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/** Null-safe variant for optional system effects (returns null if unconfigured). */
export function tryAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}
