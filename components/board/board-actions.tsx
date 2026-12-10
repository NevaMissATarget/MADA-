"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { downloadPoster } from "@/components/board/poster";
import type { Catch, Stall } from "@/types/database";

/**
 * Board actions: "Download poster (PNG)" renders the bilingual poster on an
 * offscreen canvas and saves it; "Print board" prints only the .print-board
 * subtree (see the @media print rules in globals.css).
 */
export function BoardActions({
  stall,
  catches,
}: {
  stall: Stall;
  catches: Catch[];
}) {
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleDownload() {
    setSaving(true);
    setSaved(false);
    const ok = await downloadPoster(stall, catches);
    setSaving(false);
    setSaved(ok);
    if (ok) setTimeout(() => setSaved(false), 4000);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => void handleDownload()}
        disabled={saving}
      >
        {saving ? t.vendor.working : saved ? t.vendor.posterSaved : t.vendor.downloadPoster}
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
        {t.vendor.printBoard}
      </button>
    </div>
  );
}
