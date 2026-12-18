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

const COORDS = "24.1014Â° N, 53.4856Â° E";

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
     ¶»§q«^