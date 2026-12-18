"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";
import { PageBanner } from "@/components/ui/aqua";

const proposals = [
  {
    id: "live-catch-updates",
    en: "Automatic live catch updates",
    ar: "تحديثات الصيد المباشرة تلقائيًا",
    enBody: "Automatically publish and refresh newly landed seafood. The current directory does not claim automatic live catch reporting.",
    arBody: "نشر وتحديث كميات الأسماك فور وصولها تلقائيًا. لا يدّعي الدليل الحالي وجود تقارير صيد مباشرة تلقائية.",
  },
  {
    id: "morning-auctions",
    en: "Live morning auctions",
    ar: "مزادات الصباح المباشرة",
    enBody: "A future auction schedule and bidding experience. No live auction is being conducted through this demonstration.",
    arBody: "جدول مزادات وتجربة للمزايدة في المستقبل. لا تُجرى مزادات مباشرة عبر هذا العرض.",
  },
  {
    id: "vip-majlis",
    en: "VIP majlis reservations",
    ar: "حجوزات مجلس كبار الشخصيات",
    enBody: "A future booking workflow for approved majlis experiences. Reservations, deposits and cancellation penalties are not offered here.",
    arBody: "آلية مستقبلية لحجز تجارب المجلس المعتمدة. لا تُقدَّم هنا حجوزات أو عربون أو غرام���q�^