import type { Metadata } from "next";
import { getImpactSnapshot } from "@/lib/impact";
import { ImpactPageClient } from "@/components/impact/impact-stats";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Impact — Emirates Red Crescent",
};

/**
 * /impact — the Emirates Red Crescent micro-donation page: totals streamed
 * from the public ledger (+0.50 per completed sale, +1.00 per collected
 * VIP cancellation penalty) with recent anonymized entries.
 */
export default async function ImpactPage() {
  const snapshot = await getImpactSnapshot();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <ImpactPageClient initial={snapshot} />
    </div>
  );
}
