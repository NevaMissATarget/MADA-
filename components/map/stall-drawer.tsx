"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { CatchSellerReviews } from "@/components/reviews/catch-seller-reviews";
import type { Catch, Stall } from "@/types/database";

/**
 * Slide-over manifest drawer for one stall: hours, advance-order phone/WhatsApp,
 * paid preparation services, live catch rows, and a Google Maps navigation link.
 */
export function StallDrawer({
  stall,
  catches,
  onClose,
  mapsUrl,
  stallHref,
}: {
  stall: Stall;
  catches: Catch[];
  onClose: () => void;
  mapsUrl: string;
  stallHref: string;
}) {
  const { t, lang } = useLanguage();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [orderKg, setOrderKg] = useState<number>(2);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isDemonstration = Boolean(stall.is_demonstration) || stall.code.startsWith("DEMO-");
  const statusLabel = isDemonstration
    ? (lang === "en" ? "Demo status" : "حالة تجريبية")
    : stall.status === "open" && stall.hours_confirmed_at
      ? (lang === "en" ? "Vendor-confirmed open" : "مفتوح بتأكيد ا���q�^