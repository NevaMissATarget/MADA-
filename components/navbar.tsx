"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { GstClock } from "@/components/clock";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ActiveUser } from "@/lib/auth-session";

const COORDS = "24.1014° N, 53.4856° E";

type NavItemKey = "market" | "future" | "vendor";

const NAV_ITEMS: Array<{ key: NavItemKey; href: string }> = [
  { key: "market", href: "/#market" },
  { key: "future", href: "/future-proposals" },
  { key: "vendor", href: "/vendor" },
];

export function Navbar() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(null);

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

  const navLabel = (key: NavItemKey) =>
    key === "future"
      ? (lang === "ar" ? "مقترحات مستقبلية" : "Future proposals")
      : t.nav[key];

  const isActive = (key: NavItemKey) =>
    key === "market"
      ? pathname === "/"
      : key === "future"
        ? pathname.startsWith("/future-proposals")
        : pathname.startsWith("/vendor");

  return (
    <header className="site-header sticky top-0 z-50">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center" aria-label="BAHRI.AI">
          <Image
            src="/bahri-logo.webp"
            alt="BAHRI.AI — بحري"
            width={640}
            height={283}
            priority
            sizes="(max-width: 640px) 112px, 128px"
            className="h-12 w-auto rounded-2xl object-contain ring-1 ring-black/10"
          />
        </Link>

        {/* Simplified 4-item navigation */}
        <nav aria-label="Primary" className="nav-pill ms-2 hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              aria-current={isActive(key) ? "page" : undefined}
              className="nav-link"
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

          {activeUser ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href={activeUser.role === "vendor" ? "/vendor/enquiries" : "/enquiries"} className="btn btn-ghost btn-sm whitespace-nowrap">
                {activeUser.role === "vendor"
                  ? (lang === "ar" ? "استفسارات البائعين" : "Enquiries")
                  : (lang === "ar" ? "استفساراتي" : "My enquiries")}
              </Link>
              {activeUser.role === "super_admin" && (
                <button
                  type="button"
                  onClick={() => void handleAdminViewToggle()}
                  className="btn btn-ghost btn-sm whitespace-nowrap"
                >
                  {activeUser.viewMode === "vendor" ? "Guest view" : "Vendor view"}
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
            className="flex h-10 w-10 flex-col items-center justify-center gap-[5px] rounded-full border border-line bg-paper lg:hidden"
            aria-expanded={menuOpen}
            aria-label="Menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="block h-0.5 w-4 rounded-full bg-gulf" />
            <span className="block h-0.5 w-4 rounded-full bg-gulf" />
            <span className="block h-0.5 w-4 rounded-full bg-gulf" />
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-paper lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <ul className="flex flex-col divide-y divide-line">
              {NAV_ITEMS.map(({ key, href }) => (
                <li key={key}>
                  <Link
                    href={href}
                    aria-current={isActive(key) ? "page" : undefined}
                    className="block py-3 text-sm font-medium text-gulf aria-[current=page]:text-terracotta"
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
                  <Link
                    href={activeUser.role === "vendor" ? "/vendor/enquiries" : "/enquiries"}
                    className="btn btn-ghost text-xs"
                    onClick={() => setMenuOpen(false)}
                  >
                    {activeUser.role === "vendor"
                      ? (lang === "ar" ? "الاستفسارات" : "Enquiries")
                      : (lang === "ar" ? "استفساراتي" : "My enquiries")}
                  </Link>
                  {activeUser.role === "super_admin" && (
                    <button
                      type="button"
                      onClick={() => void handleAdminViewToggle()}
                      className="btn btn-ghost text-xs"
                    >
                      {activeUser.viewMode === "vendor" ? "Guest view" : "Vendor view"}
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
