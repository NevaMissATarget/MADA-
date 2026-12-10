import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStallByCode } from "@/lib/market";
import { StallPageClient } from "@/components/stall/stall-page-client";

// QR codes from printed boards must always resolve to the live board.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const { stall } = await getStallByCode(decodeURIComponent(code));
  return {
    title: stall ? `${stall.code} · ${stall.name_en}` : "Stall not found",
  };
}

export default async function StallPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const { stall, catches } = await getStallByCode(decodeURIComponent(code));
  if (!stall) notFound();
  return <StallPageClient stall={stall} catches={catches} />;
}
