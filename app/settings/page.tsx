import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth-session";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await getActiveUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  return (
    <SettingsClient
      user={{
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        authMethod: user.authMethod,
      }}
    />
  );
}
