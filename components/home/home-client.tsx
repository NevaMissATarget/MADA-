"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { HarborMap } from "@/components/map/harbor-map";
import { GstClock } from "@/components/clock";
import type { MarketSnapshot } from "@/lib/market";
import { DhowArt, HeroArt, Pill, Wave } from "@/components/ui/aqua";

const COORDS = "24.1014° N, 53.4856° E";

export function HomePage({
  initial,
  isLoggedIn,
}: {
  initial: MarketSnapshot;
  isLoggedIn: boolean;
}) {
  const { t, lang } = useLanguage();
  const [signedIn, setSignedIn] = useState(isLoggedIn);

  useEffect(() => {
    const refreshSession = async () => {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { user: unknown | null };
        setSignedIn(Boolean(data.user));
      } catch {
        // Keep the server-rendered session state if the refresh request fails.
      }
    };

    window.addEventListener("mada:auth-changed", refreshSession);
    return () => window.removeEventListener("mada:auth-changed", refreshSession);
  }, []);

  const pillars = [
    {
      id: "market",
      index: "01",
      title: t.pillars.market.title,
      body: t.pillars.market.body,
      href: "/#market",
    },
    {
      id: "recipes",
      index: "02",
      title: lang === "en" ? "AI recipe ideas" : "أفكار وصفات بالذكاء���q�^