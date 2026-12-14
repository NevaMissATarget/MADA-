"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { GstClock } from "@/components/clock";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ActiveUser } from "@/lib/auth-session";

const COORDS = "24.1014° N, 53.4856° E";

type NavItemKey = "market" | "recipes" | "redCrescent" | "vendor";

const NAV_ITEMS: Array<{ key: NavItemKey; href: string }> = [
  { key: "market", href: "/#market" },
  { key: "recipes", href: "/recipes" },
  { key: "redCrescent", href: "/impact" },
  { key: "vendor", href: "/vendor" },
];

export function Navbar() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [roleSwitchError, setRoleSwitchError] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { user: ActiveUser | null };
        if (json.user) {
          setActiveUser(json.user);
          return;
        }
      }
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          setActiveUser({
            id: data.user.id,
            email: data.user.email ?? "",
            fullName:
              (data.user.user_metadata?.full_name as string | undefined) ??
              data.user.email ??
              "Member",
            role:
              data.user.user_metadata?.role === "vendor" ? "vendor" : "buyer",
            authMethod: "supabase",
          });
          return;
        }
      } catch {
        // ignore
      }
    }
    setActiveUser(null);
  }, []);

  useEffect(() => {
    void refreshSession();
    const onAuthChanged = () => void refreshSession();
    window.addEventListener("mada:auth-changed", onAuthChanged);

    let sub: { unsubscribe: () => void } | null = null;
    if (isSupabaseConfigured) {
      const supabase = createClient();
      const { data } = supabase.auth.onAuthStateChange(() => {
        void refreshSession();
      });
      sub = data.subscription;
    }

    return () => {
      window.removeEventListener("mada:auth-changed", onAuthChanged);
      sub?.unsubscribe();
    };
  }, [refreshSession]);

  async function handleAdminViewToggle() {
    if (activeUser?.role !== "super_admin") return;
    const nextMode = activeUser.viewMode === "vendor" ? "guest" : "vendor";
    const response = await fetch("/api/auth/admin-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: nextMode }),
    });
    if (!response.ok) return;
    await refreshSession();
    setMenuOpen(false);
    router.push(nextMode === "vendor" ? "/vendor" : "/");
    router.refresh();
  }

  async function handleSwitchRole() {
    if (
      !activeUser ||
      (activeUser.role !== "buyer" && activeUser.role !== "vendor") ||
      switchingRole
    ) return;

    const nextRole = activeUser.role === "vendor" ? "buyer" : "vendor";
    setSwitchingRole(true);
    setRoleSwitchError(false);
    try {
      const response = await fetch("/api/account/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      if (!response.ok) {
        setRoleSwitchError(true);
        return;
      }
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      setMenuOpen(false);
      router.push(nextRole === "vendor" ? "/vendor" : "/");
      router.refresh();
    } catch {
      setRoleSwitchError(true);
    } finally {
      setSwitchingRole(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    if (isSupabaseConfigured) {
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => {});
    }
    setActiveUser(null);
    setMenuOpen(false);
    window.dispatchEvent(new CustomEvent("mada:auth-changed"));
    router.push("/");
    router.refresh();
  }

  const navLabel = (key: NavItemKey) => t.nav[key];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-limestone">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="BAHRI.AI">
          <span className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-gulf font-arabic text-lg leading-none text-limestone">
            B
          </span>
          <span className="hidden flex-col leading-tight sm:flex">
            <span className="font-display text-xl text-gulf">BAHRI.AI</span>
            <span className="label-mono text-[10px] text-gulf/60">
              AL MIRFA PORT
            </span>
          </span>
        </Link>

        {/* Simplified 4-item navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex">
          {NAV_ITEMS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              className="whitespace-nowrap text-sm text-gulf/80 transition-colors hover:text-terracotta"
            >
              {navLabel(key)}
            </Link>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-3">
          <span
            dir="ltr"
            className="label-mono hidden whitespace-nowrap text-gulf/60 min-[1350px]:inline"
          >
            {COORDS}
          </span>

          <span className="hidden text-gulf md:inline">
            <GstClock />
          </span>

          <LanguageToggle />
          <ThemeToggle />

          {roleSwitchError && (
            <span role="status" className="hidden text-xs text-terracotta sm:inline">
              {lang === "ar" ? "تعذر تبديل نوع الحساب." : "Could not switch account type."}
            </span>
          )}
          {activeUser ? (
            <div className="hidden items-center gap-2 sm:flex">
              {activeUser.role === "super_admin" && (
                <button
                  type="button"
                  onClick={() => void handleAdminViewToggle()}
                  className="btn btn-ghost btn-sm whitespace-nowrap"
                >
                  {activeUser.viewMode === "vendor" ? "Guest view" : "Vendor view"}
                </button>
              )}
              {activeUser.role !== "super_admin" && (
                <button
                  type="button"
                  onClick={() => void handleSwitchRole()}
                  disabled={switchingRole}
                  className="btn btn-ghost btn-sm whitespace-nowrap"
                >
                  {switchingRole
                    ? lang === "ar" ? "جارٍ التبديل…" : "Switching…"
                    : activeUser.role === "vendor"
                      ? lang === "ar" ? "التبديل إلى مشتري" : "Switch to buyer"
                      : lang === "ar" ? "التبديل إلى بائع" : "Switch to vendor"}
                </button>
              )}
              <Link href="/settings" className="btn btn-ghost btn-sm whitespace-nowrap">
                {lang === "ar" ? "الإعدادات" : "Settings"}
              </Link>
              <span className="max-w-[10rem] truncate text-sm font-medium text-gulf">
                {activeUser.fullName}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="btn btn-ghost btn-sm whitespace-nowrap"
              >
                {t.actions.signOut}
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-3 sm:flex">
              <Link href="/settings" className="btn btn-ghost btn-sm whitespace-nowrap">
                {lang === "ar" ? "الإعدادات" : "Settings"}
              </Link>
              <Link
                href="/login"
                className="whitespace-nowrap text-sm text-gulf/80 hover:text-terracotta"
              >
                {t.actions.signIn}
              </Link>
              <Link
                href="/signup"
                className="btn btn-primary btn-sm whitespace-nowrap"
              >
                {t.actions.signUp}
              </Link>
            </div>
          )}

          <button
            type="button"
            className="flex h-8 w-8 flex-col items-center justify-center gap-[5px] rounded-[2px] border border-line lg:hidden"
            aria-expanded={menuOpen}
            aria-label="Menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="block h-px w-4 bg-gulf" />
            <span className="block h-px w-4 bg-gulf" />
            <span className="block h-px w-4 bg-gulf" />
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-limestone lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <ul className="flex flex-col divide-y divide-line">
              {NAV_ITEMS.map(({ key, href }) => (
                <li key={key}>
                  <Link
                    href={href}
                    className="block py-3 text-sm text-gulf"
                    onClick={() => setMenuOpen(false)}
                  >
                    {navLabel(key)}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <span className="label-mono text-gulf/60">{COORDS}</span>
              <GstClock className="text-gulf" />
            </div>
            <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
              <Link href="/settings" className="btn btn-ghost text-xs" onClick={() => setMenuOpen(false)}>
                {lang === "ar" ? "الإعدادات" : "Settings"}
              </Link>
              {activeUser ? (
                <>

                  <span className="max-w-[10rem] truncate text-sm text-gulf/80">
                    {activeUser.fullName}
                  </span>
                  {activeUser.role === "super_admin" && (
                    <button
                      type="button"
                      onClick={() => void handleAdminViewToggle()}
                      className="btn btn-ghost text-xs"
                    >
                      {activeUser.viewMode === "vendor" ? "Guest view" : "Vendor view"}
                    </button>
                  )}
                  {activeUser.role !== "super_admin" && (
                    <button
                      type="button"
                      onClick={() => void handleSwitchRole()}
                      disabled={switchingRole}
                      className="btn btn-ghost text-xs"
                    >
                      {switchingRole
                        ? lang === "ar" ? "جارٍ التبديل…" : "Switching…"
                        : activeUser.role === "vendor"
                          ? lang === "ar" ? "التبديل إلى مشتري" : "Switch to buyer"
                          : lang === "ar" ? "التبديل إلى بائع" : "Switch to vendor"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="btn btn-ghost text-xs"
                  >
                    {t.actions.signOut}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="btn btn-ghost text-xs"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t.actions.signIn}
                  </Link>
                  <Link
                    href="/signup"
                    className="btn btn-primary text-xs"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t.actions.signUp}
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
