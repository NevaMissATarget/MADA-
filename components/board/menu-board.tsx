"use client";

import { useEffect, useMemo, useState } from "react";
import { qrMatrix } from "@/lib/qr";
import {
  SPECIES,
  speciesKeyOfCatch,
} from "@/lib/market-shared";
import type { Catch, Stall } from "@/types/database";

/**
 * Bilingual (EN + العربية) digital menu board — one artifact that works on
 * screen, on paper (via the print styles) and as the PNG poster template.
 * Sharp corners, hairlines, flat color only.
 */
export function MenuBoard({
  stall,
  catches,
}: {
  stall: Stall;
  catches: Catch[];
}) {
  const [origin, setOrigin] = useState("");
  const isDemonstration = Boolean(stall.is_demonstration) || stall.code.startsWith("DEMO-");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const liveCatches = useMemo(
    () =>
      catches
        .filter((c) => c.status !== "sold")
        .sort((a, b) => Number(b.is_vip) - Number(a.is_vip) || b.price_per_kg_aed - a.price_per_kg_aed),
    [catches],
  );

  const qr = useMemo(
    () => (origin ? qrMatrix(`${origin}/stall/${stall.code}`) : null),
    [origin, stall.code],
  );

  const speciesDot = (c: Catch) => {
    const key = speciesKeyOfCatch(c);
    return SPECIES.find((s) => s.key === key)?.key ?? null;
  };

  return (
    <div className="card overflow-hidden">
      {/* Header band — Gulf Navy */}
      <div className="bg-abyss px-6 py-5 text-white sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="���q�^