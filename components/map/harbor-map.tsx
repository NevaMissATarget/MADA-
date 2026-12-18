"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  SPECIES,
  mapsAllStallsUrl,
  mapsDirUrl,
  mapsEmbedUrl,
  speciesKeyOfCatch,
  stallPageHref,
  type MarketSnapshot,
} from "@/lib/market-shared";
import { loadDeviceState } from "@/lib/device-store";
import type { Catch, Stall } from "@/types/database";
import { StallDrawer } from "@/components/map/stall-drawer";

const COORDS = "24.1014Â° N, 53.4856Â° E";

const BERTHS: Record<string, { x: number; y: number }> = {
  A1: { x: 205, y: 112 },
  A2: { x: 355, y: 112 },
  A3: { x: 505, y: 112 },
  A4: { x: 655, y: 112 },
  B1: { x: 205, y: 262 },
  B2: { x: 355, y: 262 },
  B3: { x: 505, y: 262 },
  B4: { x: 655, y: 262 },
  C1: { x: 205, y: 412 },
  C2: { x: 355, y: 412 },
  C3: { x: 505, y: 412 },
  C4: { x: 655, y: 412 },
};

function berthFor(zone: string, index: number) {
  if (BERTHS[zone]) return BERTHS[zone];
  const col = index % 4;
  const row = Math.floor(index / 4) % 3;
  return { x: 205 + col * 150, y: 112 + row * 150 };
}

const NODE_W = 128;
const NODE_H = 58;

function isConfirmedOpen(stall: Stall) {
  return stall.status === "open" && Boolean(stall.hours_confirmed_at) &&
    !stall.is_demonstration && !stall.code.startsWith("DEMO-");
}

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}â€¦` : text;¶»§q«^