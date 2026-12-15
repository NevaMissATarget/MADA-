"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { clearDeviceState, loadDeviceState, saveDeviceState } from "@/lib/device-store";
import { useLanguage } from "@/lib/i18n/language-context";
import { MenuBoard } from "@/components/board/menu-board";
import { BoardActions } from "@/components/board/board-actions";
import { ReviewQrCard } from "@/components/vendor/review-qr-card";
import { AlertCountdown, Countdown } from "@/components/countdown";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { SPECIES, isGoogleMapsUrl, normalizeCatch, normalizeStall } from "@/lib/market-shared";
import { escrowPenalty, escrowTotal, round2 } from "@/lib/escrow";
import type { Catch, Stall, StallService, StallStatus, VipLotReservation } from "@/types/database";

export interface VendorSession {
  id: string;
  fullName: string;
  isAdmin?: boolean;
}

const VOICE_LANGS = [
  { code: "ar-AE", label: "العربية (ar-AE)" },
  { code: "ur-PK", label: "اردو (ur-PK)" },
  { code: "ml-IN", label: "മലയാളം (ml-IN)" },
  { code: "en", label: "English" },
] as const;

type VoiceLang = (typeof VOICE_LANGS)[number]["code"];

type ContactVerificationRequest = {
  id: string;
  code: string;
  name_en: string;
  name_ar: string;
  zone: string;
  phone: string | null;
  contact_verification_status: "pending";
  contact_verification_requested_at: string | null;
};

type DemoVendorCredential = {
  code: string;
  name: string;
  email: string;
  password: string;
};

interface ParsedPreview {
  fish_en: string;
  fish_ar: string;
  qty_kg: number;
  price_aed: number;
  notes_en: string;
  notes_ar: string;
}

/** Shown by the server page when a non-vendor account opens /vendor. */
export function VendorAccessNotice() {
  const { t } = useLanguage();
  return (
    <div className="blueprint border-b border-line">
      <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center px-4 py-12 sm:px-6">
        <div className="card px-6 py-8 sm:px-8">
          <p className="label-mono flex items-center gap-2 text-terracotta">
            <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
            {t.vendor.accessTitle}
          </p>
          <h1 className="mt-3 font-display text-3xl text-gulf">
            {t.vendor.accessTitle}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-gulf/70">
            {t.vendor.accessBody}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary">
              {t.vendor.accessJoin}
            </Link>
            <Link href="/" className="btn btn-ghost">
              {t.market.heading}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Zero-friction vendor console: one-time stall setup, the daily open/closed
 * toggle, VIP alert, voice/text catch drop (AI-parsed) and the live menu
 * board. In demo mode (no Supabase) everything runs on local state so the
 * full flow is demonstrable in preview.
 */
const AUTO_AR_FISH: Array<[RegExp, string]> = [
  [/hamour|hamor|grouper/i, "هامور"],
  [/kingfish|kanaad|kanad/i, "كنعد"],
  [/shaari|shari|sheri|emperor/i, "شعري"],
  [/safi|rabbitfish/i, "صافي"],
  [/prawn|shrimp|robyan/i, "روبيان"],
  [/subaiti|sobaity|seabream|bream/i, "سبيطي"],
  [/sultan|ibrahim/i, "سلطان إبراهيم"],
  [/zubaidi|pomfret/i, "زبيدي"],
  [/jesh|trevally/i, "جش"],
  [/kofer|jobfish/i, "كوفر"],
  [/faskar/i, "فسكر"],
  [/farsh|sweetlips/i, "فرش"],
  [/nagroor|grunter/i, "نقرور"],
  [/snapper|hamra/i, "حمراء"],
  [/sea\s*bass|seabass|qaroos/i, "قاروص"],
  [/barracuda|jidd/i, "جد / باراكودا"],
  [/tuna|qubab/i, "قباب / تونة"],
  [/mullet|biah/i, "بياح"],
  [/sardine|oomah/i, "عومة / سردين"],
  [/crab|qabqoub/i, "قبقوب"],
  [/lobster/i, "أم الروبيان"],
  [/squid|calamari|khathaq/i, "خثاق"],
  [/cuttlefish|habbar/i, "حبار"],
  [/octopus/i, "أخطبوط"],
  [/clam|mussel|oyster/i, "محار"],
];
function autoArabicFish(en: string): string {
  for (const [re, ar] of AUTO_AR_FISH) {
    if (re.test(en)) return ar;
  }
  return "";
}

export function VendorConsole({
  demo,
  session,
  stalls,
  catches,
  reservations,
}: {
  demo: boolean;
  session: VendorSession | null;
  stalls: Stall[];
  catches: Catch[];
  reservations: VipLotReservation[];
}) {
  const { t, lang } = useLanguage();

  const [allStalls, setAllStalls] = useState<Stall[]>(stalls);
  const [myStall, setMyStall] = useState<Stall | null>(
    () =>
      stalls.find((s) => s.vendor_id === session?.id) ??
      (session?.isAdmin ? stalls[0] ?? null : null),
  );
  const [myCatches, setMyCatches] = useState<Catch[]>(catches);
  const [busy, setBusy] = useState(false);
  const [showTakeDownDialog, setShowTakeDownDialog] = useState(false);
  const [takingDown, setTakingDown] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [verificationRequests, setVerificationRequests] = useState<ContactVerificationRequest[]>([]);
  const [loadingVerificationRequests, setLoadingVerificationRequests] = useState(false);
  const [demoVendorCredentials, setDemoVendorCredentials] = useState<DemoVendorCredential[] | null>(null);
  const [creatingDemoVendors, setCreatingDemoVendors] = useState(false);
  const [reviewingContactId, setReviewingContactId] = useState<string | null>(null);

  // ── Setup form state ──
  const [createMode, setCreateMode] = useState(() => stalls.filter((s) => demo || !s.vendor_id).length === 0);
  const [setupCode, setSetupCode] = useState("");
  const [newCode, setNewCode] = useState("ST-01");
  const [newZone, setNewZone] = useState("A1");
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [phone, setPhone] = useState("");
  const [setupMapsUrl, setSetupMapsUrl] = useState("");
  const [vipContacts, setVipContacts] = useState("");
  const [hoursEn, setHoursEn] = useState("06:00–14:00 · Sat–Thu");
  const [hoursAr, setHoursAr] = useState("06:00–14:00 · السبت–الخميس");

  // ── Catch drop state ──
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("ar-AE");
  const [note, setNote] = useState("");
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [previewVip, setPreviewVip] = useState(false);
  const [published, setPublished] = useState(false);

  // ── Contact phone & paid services state ──
  const [stallPhone, setStallPhone] = useState(myStall?.phone ?? "");
  const [phoneSaved, setPhoneSaved] = useState(false);
  const [stallMapsUrl, setStallMapsUrl] = useState(myStall?.maps_url ?? "");
  const [mapsSaved, setMapsSaved] = useState(false);
  const [svcNameEn, setSvcNameEn] = useState("");
  const [svcNameAr, setSvcNameAr] = useState("");
  const [svcPrice, setSvcPrice] = useState("5");
  const [svcUnit, setSvcUnit] = useState<"per_kg" | "flat">("per_kg");

  useEffect(() => {
    setStallPhone(myStall?.phone ?? "");
    setStallMapsUrl(myStall?.maps_url ?? "");
  }, [myStall?.id, myStall?.phone, myStall?.maps_url]);

  useEffect(() => {
    if (!session?.isAdmin) return;
    let cancelled = false;
    setLoadingVerificationRequests(true);
    void fetch("/api/admin/vendor-verification", { cache: "no-store" })
      .then(async (response) => {
        const result = (await response.json()) as {
          requests?: ContactVerificationRequest[];
          message?: string;
          error?: string;
        };
        if (!response.ok) throw new Error(result.message ?? result.error ?? "Could not load verification requests.");
        if (!cancelled) setVerificationRequests(result.requests ?? []);
      })
      .catch((error) => {
        if (!cancelled) setNotice(error instanceof Error ? error.message : "Could not load verification requests.");
      })
      .finally(() => {
        if (!cancelled) setLoadingVerificationRequests(false);
      });
    return () => { cancelled = true; };
  }, [session?.isAdmin]);

  async function createDemoVendorAccounts() {
    if (creatingDemoVendors) return;
    setCreatingDemoVendors(true);
    setNotice(null);
    setDemoVendorCredentials(null);
    try {
      const response = await fetch("/api/admin/demo-vendors", { method: "POST" });
      const result = (await response.json()) as {
        accounts?: DemoVendorCredential[];
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.accounts) {
        throw new Error(result.message ?? result.error ?? "Could not create demo vendor accounts.");
      }
      setDemoVendorCredentials(result.accounts);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create demo vendor accounts.");
    } finally {
      setCreatingDemoVendors(false);
    }
  }

  async function reviewVendorContact(id: string, decision: "approve" | "reject") {
    if (reviewingContactId) return;
    setReviewingContactId(id);
    try {
      const response = await fetch("/api/admin/vendor-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, decision }),
      });
      const result = await response.json() as { error?: string; message?: string; stall?: { id: string } };
      if (!response.ok) throw new Error(result.message ?? result.error ?? "Review failed.");
      setVerificationRequests((current) => current.filter((request) => request.id !== id));
      setNotice(lang === "en"
        ? (decision === "approve" ? "Contact number approved." : "Contact verification rejected.")
        : (decision === "approve" ? "تمت الموافقة على رقم الاتصال." : "تم رفض التحقق من رقم الاتصال."));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Review failed.");
    } finally {
      setReviewingContactId(null);
    }
  }

  // ── Manual fallback form ──
  const [manualOpen, setManualOpen] = useState(true);
  const [selectedSpeciesPreset, setSelectedSpeciesPreset] = useState("custom");
  const [mEn, setMEn] = useState("");
  const [mAr, setMAr] = useState("");
  const [mQty, setMQty] = useState("");
  const [mPrice, setMPrice] = useState("");
  const [mNotesEn, setMNotesEn] = useState("");
  const [mNotesAr, setMNotesAr] = useState("");
  const [mVip, setMVip] = useState(false);

  // ── Step 3: VIP escrow + priority notifications ──
  const [escrowRows, setEscrowRows] = useState<VipLotReservation[]>(reservations);
  const [vipNotifications, setVipNotifications] = useState<
    { id: string; contact: string; link: string }[]
  >([]);

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!demo) return;
    const saved = loadDeviceState();
    if (saved.stalls?.length) {
      setAllStalls(saved.stalls);
      setMyStall((prev) => {
        if (prev) {
          return saved.stalls!.find((x) => x.id === prev.id) ?? saved.stalls![0] ?? prev;
        }
        return session?.isAdmin ? saved.stalls![0] ?? null : null;
      });
    }
    if (saved.catches?.length) {
      setMyCatches(saved.catches);
    }
    if (saved.reservations?.length) {
      setEscrowRows(saved.reservations);
    }
    hydratedRef.current = true;
  }, [demo, session?.isAdmin]);

  useEffect(() => {
    if (!demo || !hydratedRef.current) return;
    const mergedStalls = myStall
      ? [
          ...allStalls.filter((s) => s.id !== myStall.id),
          myStall,
        ].sort((a, b) => a.code.localeCompare(b.code))
      : allStalls;
    saveDeviceState({
      stalls: mergedStalls,
      catches: myCatches,
      reservations: escrowRows,
    });
  }, [demo, myStall, allStalls, myCatches, escrowRows]);

  const today = new Date().toISOString().slice(0, 10);
  const logRows = useMemo(
    () =>
      // Locally published rows first (demo mode / fresh inserts), then the
      // server snapshot — deduped by id, newest first.
      [...myCatches, ...catches]
        .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
        .filter((c) => c.stall_id === myStall?.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [catches, myStall, myCatches],
  );

  function getClient() {
    if (!supabaseRef.current) supabaseRef.current = createClient();
    return supabaseRef.current;
  }

  /* ── Step 3: VIP smart-routing + escrow ─────────────────────────────── */

  const activeEscrow = useMemo(
    () => escrowRows.filter((r) => r.status === "reserved" && r.stall_id === myStall?.id),
    [escrowRows, myStall],
  );

  /** Fisherman payout balance: completed sale totals + collected penalties. */
  const payoutBalance = useMemo(
    () =>
      round2(
        escrowRows
          .filter((r) => r.stall_id === myStall?.id)
          .reduce(
            (sum, r) =>
              sum +
              (r.status === "completed" ? r.total_price_aed : 0) +
              (r.status === "no_show_penalty" ? r.penalty_aed : 0),
            0,
          ),
      ),
    [escrowRows, myStall],
  );

  const parsedContacts = useMemo(
    () =>
      (myStall?.vip_contacts ?? "")
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 5),
    [myStall],
  );

  /** Fires the alert: opens the 30-minute window and logs notifications. */
  async function handleVipAlert() {
    if (!myStall) return;
    const activating = !myStall.vip_alert_active;
    await patchStall({
      vip_alert_active: activating,
      vip_alert_at: activating ? new Date().toISOString() : null,
    });
    if (!activating) {
      setVipNotifications([]);
      return;
    }
    const vipLot = logRows.find((c) => c.is_vip) ?? logRows[0];
    if (!vipLot) return;
    if (parsedContacts.length === 0) return; // console shows the hint

    setBusy(true);
    try {
      const res = await fetch("/api/vip/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stall_id: myStall.id,
          species_en: vipLot.species_en,
          species_ar: vipLot.species_ar,
          price_aed: vipLot.price_per_kg_aed,
          contacts: parsedContacts,
          lang,
        }),
      });
      const json = (await res.json()) as {
        notifications?: { id: string; contact: string; link: string }[];
        message?: string;
      };
      if (json.notifications) setVipNotifications(json.notifications);
      else if (json.message) setNotice(json.message);
    } finally {
      setBusy(false);
    }
  }

  /** Settles an escrow reservation (picked up / no-show), mirroring the route. */
  async function settleEscrow(reference: string, action: "complete" | "no_show") {
    if (!demo && isSupabaseConfigured) {
      const res = await fetch("/api/vip/reserve", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reference }),
      });
      const json = (await res.json()) as {
        reservation?: VipLotReservation;
        charged_penalty_aed?: number;
        message?: string;
      };
      if (!res.ok || !json.reservation) {
        setNotice(json.message ?? "settle failed");
        return;
      }
      const updated = json.reservation;
      setEscrowRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if ((json.charged_penalty_aed ?? 0) > 0) {
        setNotice(
          `${t.escrow.penaltyCharged}: ${json.charged_penalty_aed!.toFixed(2)} AED → ${t.vendor.payoutTitle}`,
        );
      }
      return;
    }
    // Demo state machine — identical math to /api/vip/reserve PATCH.
    setEscrowRows((prev) =>
      prev.map((r) => {
        if (r.reference !== reference) return r;
        if (action === "complete") {
          return { ...r, status: "completed" as const, penalty_aed: 0 };
        }
        const late = Date.now() > new Date(r.pickup_deadline).getTime();
        return late || action === "no_show"
          ? { ...r, status: "no_show_penalty" as const, penalty_aed: escrowPenalty(r.total_price_aed) }
          : { ...r, status: "cancelled" as const };
      }),
    );
  }

  /* ── Setup / claim ──────────────────────────────────────────────────── */

  async function handleSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (setupMapsUrl.trim() && !isGoogleMapsUrl(setupMapsUrl)) {
      setNotice(lang === "en"
        ? "Paste a valid Google Maps share link (maps.app.goo.gl or google.com/maps)."
        : "ألصق رابط مشاركة صالحاً من خرائط Google.");
      return;
    }

    if (createMode) {
      if (!newCode.trim() || !nameEn.trim()) {
        return setNotice(
          lang === "en"
            ? "Enter a stall number (e.g. ST-01) and shop name."
            : "أدخل رقم الكشك واسم المحل.",
        );
      }
      setBusy(true);
      try {
        if (!demo && isSupabaseConfigured) {
          const res = await fetch("/api/vendor/stalls", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: newCode.trim().toUpperCase(),
              zone: newZone,
              name_en: nameEn.trim(),
              name_ar: nameAr.trim() || nameEn.trim(),
              phone: phone.trim() || undefined,
              maps_url: setupMapsUrl.trim() || null,
              hours_en: hoursEn.trim() || undefined,
              hours_ar: hoursAr.trim() || undefined,
            }),
          });
          const json = (await res.json()) as { stall?: Stall; message?: string };
          if (!res.ok || !json.stall) {
            setNotice(json.message ?? "Could not create stall.");
            return;
          }
          const created = normalizeStall(json.stall);
          setAllStalls((prev) => [...prev, created].sort((a, b) => a.code.localeCompare(b.code)));
          setMyStall(created);
          setMyCatches([]);
        } else {
          const created = normalizeStall({
            id: `local-${Date.now()}`,
            code: newCode.trim().toUpperCase(),
            zone: newZone,
            vendor_id: session?.id ?? null,
            name_en: nameEn.trim(),
            name_ar: nameAr.trim() || nameEn.trim(),
            latitude: 24.1014,
            longitude: 53.4856,
            status: "open",
            quota_kg_daily: 300,
            phone: phone.trim() || null,
            maps_url: setupMapsUrl.trim() || null,
            hours_en: hoursEn.trim() || "06:00–14:00 · Sat–Thu",
            hours_ar: hoursAr.trim() || "06:00–14:00 · السبت–الخميس",
            vip_contacts: vipContacts.trim() || null,
            vip_alert_active: false,
            vip_alert_at: null,
            services: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
          setAllStalls((prev) => [...prev, created]);
          setMyStall(created);
          setMyCatches([]);
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const chosen = allStalls.find((s) => s.code === setupCode);
    if (!chosen) return setNotice(t.vendor.errStallRequired);

    setBusy(true);
    try {
      const patch = {
        vendor_id: session?.id ?? null,
        name_en: nameEn.trim() || chosen.name_en,
        name_ar: nameAr.trim() || chosen.name_ar,
        phone: phone.trim() || chosen.phone,
        maps_url: setupMapsUrl.trim() || chosen.maps_url || null,
        vip_contacts: vipContacts.trim(),
        hours_en: hoursEn.trim(),
        hours_ar: hoursAr.trim(),
      };

      if (!demo && isSupabaseConfigured) {
        const supabase = getClient();
        const { data, error } = await supabase
          .from("stalls")
          .update(patch)
          .eq("id", chosen.id)
          .select("id,code,name_en,name_ar,zone,vendor_id,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_contacts,vip_alert_active,vip_alert_at,services,created_at,updated_at")
          .single();
        if (error) {
          setNotice(error.message);
          return;
        }
        setMyStall(normalizeStall(data as Stall));
      } else {
        setMyStall({ ...chosen, ...patch });
      }
      setMyCatches([]);
    } finally {
      setBusy(false);
    }
  }

  function switchDemoStall(code: string) {
    const chosen = stalls.find((s) => s.code === code);
    if (chosen) {
      setMyStall(chosen);
      setMyCatches([]);
      setPreview(null);
      setNote("");
    }
  }

  /* ── Daily console mutations ────────────────────────────────────────── */

  async function patchStall(patch: Partial<Stall>): Promise<boolean> {
    if (!myStall) return false;
    const next = { ...myStall, ...patch };
    setMyStall(next);
    if (!demo && isSupabaseConfigured) {
      if (session?.isAdmin) {
        const res = await fetch("/api/admin/stalls", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: myStall.id, ...patch }),
        });
        if (!res.ok) {
          setNotice("Could not update stall.");
          return false;
        }
        return true;
      }
      const supabase = getClient();
      const { error } = await supabase.from("stalls").update(patch).eq("id", myStall.id);
      if (error) {
        setNotice(error.message);
        return false;
      }
    }
    return true;
  }

  async function confirmTakeDown() {
    if (!myStall || myStall.status === "closed" || takingDown) return;
    const target = myStall;
    setTakingDown(true);
    setNotice(null);
    try {
      let updated: Stall = { ...target, status: "closed", vip_alert_active: false, vip_alert_at: null };
      if (!demo && isSupabaseConfigured) {
        const endpoint = session?.isAdmin ? "/api/admin/stalls" : "/api/vendor/stalls";
        const response = await fetch(endpoint, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: target.id, status: "closed", vip_alert_active: false, vip_alert_at: null }),
        });
        const result = (await response.json()) as { stall?: Partial<Stall>; error?: string; message?: string };
        if (!response.ok) throw new Error(result.message ?? result.error ?? "Could not take the stall offline.");
        if (result.stall) updated = { ...updated, ...result.stall };
      }
      setMyStall(updated);
      setAllStalls((previous) => previous.map((stall) => stall.id === updated.id ? updated : stall));
      setShowTakeDownDialog(false);
      setNotice(lang === "en"
        ? "Stall taken offline. Its stall page and fish listings are now hidden from the public market."
        : "تم إيقاف البساط. تم إخفاء صفحة البساط وقوائم الأسماك من السوق العام.");
    } catch (error) {
      setMyStall(target);
      setNotice(error instanceof Error ? error.message : (lang === "en"
        ? "Could not take the stall offline. Please try again."
        : "تعذر إيقاف البساط. حاول مرة أخرى."));
    } finally {
      setTakingDown(false);
    }
  }

  async function insertCatch(row: Partial<Catch> & { stall_id: string }) {
    const defaults: Catch = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-${Date.now()}`,
      stall_id: row.stall_id,
      species_en: row.species_en ?? "",
      species_ar: row.species_ar ?? "",
      quantity_kg: row.quantity_kg ?? 0,
      price_per_kg_aed: row.price_per_kg_aed ?? 0,
      grade: row.grade ?? "A",
      caught_on: today,
      auction_slot: row.auction_slot ?? null,
      photo_url: null,
      notes_en: row.notes_en ?? null,
      notes_ar: row.notes_ar ?? null,
      is_vip: row.is_vip ?? false,
      status: "available",
      created_at: new Date().toISOString(),
    };

    if (!demo && isSupabaseConfigured) {
      if (session?.isAdmin) {
        const res = await fetch("/api/admin/catches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(defaults),
        });
        const json = (await res.json()) as { ok?: boolean; catchRow?: Catch; message?: string };
        if (!res.ok || !json.catchRow) {
          setNotice(json.message ?? "Could not publish catch.");
          return;
        }
        setMyCatches((prev) => [normalizeCatch(json.catchRow as Catch), ...prev]);
        return;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("catches")
        .insert(defaults)
        .select()
        .single();
      if (error) {
        setNotice(error.message);
        return;
      }
      setMyCatches((prev) => [normalizeCatch(data as Catch), ...prev]);
    } else {
      setMyCatches((prev) => [defaults, ...prev]);
    }
  }

  async function markSold(id: string) {
    setMyCatches((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: "sold" as const } : c)),
    );
    if (!demo && isSupabaseConfigured) {
      // Protected route: flips the catch to sold and logs the +0.50 AED
      // Emirates Red Crescent auto-donation for the completed sale.
      const res = await fetch("/api/sale/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catch_id: id }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { message?: string; error?: string };
        setNotice(json.message ?? json.error ?? "sale failed");
      }
    }
  }

  async function removeCatch(id: string) {
    setMyCatches((prev) => prev.filter((c) => c.id !== id));
    if (!demo && isSupabaseConfigured) {
      if (session?.isAdmin) {
        const res = await fetch(`/api/admin/catches?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!res.ok) setNotice("Could not remove catch.");
        return;
      }
      const supabase = getClient();
      const { error } = await supabase.from("catches").delete().eq("id", id);
      if (error) setNotice(error.message);
    }
  }

  /* ── Voice input (Web Speech API) ───────────────────────────────────── */

  const recRef = useRef<{ stop(): void } | null>(null);

  const speechSupported =
    typeof window !== "undefined" &&
    ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);

  function toggleListening() {
    if (listening) {
      (recRef.current as { stop(): void } | null)?.stop();
      setListening(false);
      return;
    }
    if (!speechSupported) return;
    const Ctor =
      (window as unknown as Record<string, unknown>)["SpeechRecognition"] ??
      (window as unknown as Record<string, unknown>)["webkitSpeechRecognition"];
    const rec = new (Ctor as new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start(): void;
      stop(): void;
    })();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const transcript = Array.from({ length: e.results.length }, (_, i) => e.results[i][0].transcript).join(" ");
      setNote((current) => (current ? `${current} ${transcript}` : transcript));
    };
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setAiNotice(t.vendor.micDenied);
      }
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  /* ── AI parse + publish ─────────────────────────────────────────────── */

  async function handleParse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAiNotice(null);
    setPublished(false);
    if (note.trim().length < 2) return;

    setParsing(true);
    try {
      const res = await fetch("/api/ai/translate-catch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim(), lang: voiceLang }),
      });
      const json = (await res.json()) as {
        parsed?: ParsedPreview;
        error?: string;
        message?: string;
      };

      if (!res.ok || !json.parsed) {
        const reason =
          json.error === "missing_key"
            ? t.vendor.aiMissingKey
            : json.message
              ? json.message.slice(0, 120)
              : t.vendor.aiError;
        setAiNotice(t.vendor.aiUnavailable.replace("{reason}", reason));
        setManualOpen(true);
        return;
      }

      setPreview(json.parsed);
      setPreviewVip(json.parsed.price_aed >= 55);
    } catch {
      setAiNotice(t.vendor.aiUnavailable.replace("{reason}", t.vendor.aiError));
      setManualOpen(true);
    } finally {
      setParsing(false);
    }
  }

  async function handlePublish() {
    if (!preview || !myStall) return;
    setBusy(true);
    try {
      await insertCatch({
        stall_id: myStall.id,
        species_en: preview.fish_en,
        species_ar: preview.fish_ar,
        quantity_kg: preview.qty_kg,
        price_per_kg_aed: preview.price_aed,
        notes_en: preview.notes_en || null,
        notes_ar: preview.notes_ar || null,
        is_vip: previewVip,
        auction_slot: "catch drop",
      });
      setPublished(true);
      setPreview(null);
      setNote("");
    } finally {
      setBusy(false);
    }
  }

  async function handleManualPublish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!myStall || !mEn.trim() || !mAr.trim()) return;
    setBusy(true);
    try {
      await insertCatch({
        stall_id: myStall.id,
        species_en: mEn.trim(),
        species_ar: mAr.trim(),
        quantity_kg: Number(mQty) || 0,
        price_per_kg_aed: Number(mPrice) || 0,
        notes_en: mNotesEn.trim() || null,
        notes_ar: mNotesAr.trim() || null,
        is_vip: mVip,
        auction_slot: "manual entry",
      });
      setMEn("");
      setMAr("");
      setMQty("");
      setMPrice("");
      setMNotesEn("");
      setMNotesAr("");
      setMVip(false);
      setPublished(true);
    } finally {
      setBusy(false);
    }
  }

  /* ── Render ─────────────────────────────────────────────────────────── */

  const unclaimed = allStalls.filter((s) => demo || !s.vendor_id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="label-mono flex items-center gap-2 text-gulf/60">
        <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
        {t.nav.vendor}
      </p>
      <h1 className="mt-3 font-display text-4xl text-gulf sm:text-5xl">
        {t.vendor.title}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-gulf/75">
        {t.vendor.lede}
      </p>

      {demo && (
        <div role="note" className="mt-6 border border-line bg-paper px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-xs leading-relaxed text-gulf/70">
              {t.vendor.demoBanner}
            </p>
            <label className="label-mono flex items-center gap-2 text-gulf/60">
              {t.vendor.demoSwitch}
              <select
                value={myStall?.code ?? ""}
                onChange={(e) => switchDemoStall(e.target.value)}
                className="input input-auto font-mono text-xs"
              >
                {stalls.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {notice && (
        <p role="alert" className="mt-4 border border-terracotta bg-terracotta/10 px-3 py-2 text-sm text-terracotta">
          {notice}
        </p>
      )}

      {session?.isAdmin && (
        <section className="card mt-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="label-mono text-gulf/50">PORT SUPERVISOR</p>
              <h2 className="mt-1 font-display text-2xl text-gulf">
                {lang === "en" ? "Vendor verification" : "التحقق من البائعين"}
              </h2>
              <p className="mt-1 text-sm text-gulf/65">
                {lang === "en"
                  ? "Review phone numbers submitted by vendors before they appear publicly."
                  : "راجع أرقام الهواتف التي يرسلها البائعون قبل ظهورها للعامة."}
              </p>
            </div>
            <button type="button" onClick={() => void createDemoVendorAccounts()}
              disabled={creatingDemoVendors}
              className="btn btn-primary btn-sm">
              {creatingDemoVendors
                ? (lang === "en" ? "Creating accounts…" : "جارٍ إنشاء الحسابات…")
                : (lang === "en" ? "Create 3 demo vendor logins" : "إنشاء ٣ حسابات تجريبية")}
            </button>
          </div>

          {demoVendorCredentials && (
            <div className="mt-4 rounded-[2px] border border-terracotta/50 bg-terracotta/5 p-3">
              <p className="font-semibold text-gulf">
                {lang === "en" ? "Save these passwords now — shown once only." : "احفظ كلمات المرور الآن — ستظهر مرة واحدة فقط."}
              </p>
              <ul className="mt-3 space-y-3">
                {demoVendorCredentials.map((account) => (
                  <li key={account.code} className="border-t border-line pt-2 text-xs">
                    <p className="font-semibold text-gulf">{account.code} · {account.name}</p>
                    <p dir="ltr" className="mt-1 font-mono text-gulf/75">{account.email}</p>
                    <p dir="ltr" className="mt-1 break-all font-mono text-gulf">{account.password}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="label-mono text-gulf/60">
                {lang === "en" ? "PENDING CONTACT REQUESTS" : "طلبات التحقق المعلقة"}
              </p>
              <span className="font-mono text-xs text-gulf/55">{verificationRequests.length}</span>
            </div>
            {loadingVerificationRequests ? (
              <p className="mt-3 text-sm text-gulf/60">{lang === "en" ? "Loading requests…" : "جارٍ تحميل الطلبات…"}</p>
            ) : verificationRequests.length === 0 ? (
              <p className="mt-3 text-sm text-gulf/60">
                {lang === "en" ? "There are no pending requests." : "لا توجد طلبات معلقة."}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {verificationRequests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gulf">
                        {lang === "ar" ? request.name_ar : request.name_en}
                        <span className="ms-2 font-mono text-xs text-gulf/55">{request.code} · {request.zone}</span>
                      </p>
                      <p dir="ltr" className="mt-1 font-mono text-sm text-gulf/75">{request.phone ?? "—"}</p>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm"
                      disabled={reviewingContactId !== null}
                      onClick={() => void reviewVendorContact(request.id, "approve")}>
                      {lang === "en" ? "Approve" : "موافقة"}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm border-terracotta text-terracotta"
                      disabled={reviewingContactId !== null}
                      onClick={() => void reviewVendorContact(request.id, "reject")}>
                      {lang === "en" ? "Reject" : "رفض"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {session?.isAdmin && (
        <div className="mb-6 border border-terracotta/40 bg-terracotta/10 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="label-mono rounded-[2px] bg-terracotta px-2 py-0.5 text-[10px] text-limestone">
                PORT MANAGEMENT
              </span>
              <label className="label-mono text-xs text-gulf" htmlFor="admin-stall-select">
                {lang === "en" ? "Active Stall:" : "الكشك النشط:"}
              </label>
              <select
                id="admin-stall-select"
                className="input h-10 w-auto !py-1.5 text-xs"
                value={myStall?.id ?? ""}
                onChange={(e) => {
                  const found = allStalls.find((st) => st.id === e.target.value) ?? null;
                  setMyStall(found);
                }}
              >
                {allStalls.length === 0 ? (
                  <option value="">{lang === "en" ? "No stalls yet" : "لا توجد أكشاك بعد"}</option>
                ) : (
                  allStalls.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.code} — {lang === "ar" ? st.name_ar : st.name_en}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={() => {
                  setCreateMode(true);
                  setMyStall(null);
                }}
                className="btn btn-primary btn-sm text-xs"
              >
                {lang === "en" ? "+ New Stall" : "+ كشك جديد"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                clearDeviceState();
                window.location.reload();
              }}
              className="btn btn-ghost btn-sm text-xs"
            >
              {lang === "en" ? "Reset Local Demo Data" : "إعادة ضبط البيانات التجريبية"}
            </button>
          </div>
        </div>
      )}

      {/* ── One-time setup ─────────────────────────────────────────── */}
      {!myStall ? (
        <form onSubmit={handleSetup} className="card mt-8 px-6 py-6 sm:px-8" noValidate>
          <p className="label-mono text-gulf/50">M1 · SETUP</p>
          <h2 className="mt-2 font-display text-2xl text-gulf">
            {t.vendor.setupTitle}
          </h2>
          <p className="mt-2 text-sm text-gulf/70">{t.vendor.setupLede}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {unclaimed.length > 0 && (
              <button
                type="button"
                onClick={() => setCreateMode(false)}
                className={`chip ${!createMode ? "chip-active" : ""}`}
              >
                {lang === "en" ? "Claim Existing Berth" : "استلام كشك حالي"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateMode(true)}
              className={`chip ${createMode ? "chip-active" : ""}`}
            >
              {lang === "en" ? "+ Create New Stall" : "+ إنشاء كشك جديد"}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {createMode ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="new-stall-code">
                    {t.vendor.stallCode}
                  </label>
                  <input
                    id="new-stall-code"
                    type="text"
                    dir="ltr"
                    placeholder="ST-01"
                    className="input font-mono uppercase"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="new-stall-zone">
                    {lang === "en" ? "Pier / Berth" : "الرصيف"}
                  </label>
                  <select
                    id="new-stall-zone"
                    className="input font-mono"
                    value={newZone}
                    onChange={(e) => setNewZone(e.target.value)}
                  >
                    {["A1","A2","A3","A4","B1","B2","B3","B4","C1","C2","C3","C4"].map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="setup-code">
                  {t.vendor.stallCode}
                </label>
                <select
                  id="setup-code"
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  className="input font-mono"
                >
                  <option value="" disabled>
                    —
                  </option>
                  {unclaimed.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} · {lang === "en" ? s.name_en : s.name_ar}
                    </option>
                  ))}
                </select>
                <p className="mt-1 font-mono text-[11px] text-gulf/50">
                  {t.vendor.stallCodeHint}
                </p>
              </div>
            )}
            <div>
              <label className="label" htmlFor="setup-phone">
                {t.vendor.phone}
              </label>
              <input
                id="setup-phone"
                type="tel"
                dir="ltr"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="setup-maps-url">
                {lang === "en" ? "Google Maps location (optional)" : "موقع الكشك على خرائط Google (اختياري)"}
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="setup-maps-url"
                  type="url"
                  dir="ltr"
                  inputMode="url"
                  placeholder="https://maps.app.goo.gl/..."
                  className="input min-w-0 flex-1 font-mono text-sm"
                  value={setupMapsUrl}
                  onChange={(e) => setSetupMapsUrl(e.target.value)}
                />
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Al+Mirfa+Fish+Market"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  {lang === "en" ? "Open Google Maps ↗" : "افتح خرائط Google ↗"}
                </a>
              </div>
              <p className="mt-1 text-xs text-gulf/60">
                {lang === "en"
                  ? "Open Maps, select your stall's exact place, choose Share → Copy link, then paste it here. Buyers will get this exact location."
                  : "افتح الخرائط، حدّد موقع كشكك، اختر مشاركة ← نسخ الرابط، ثم ألصقه هنا. سيصل المشترون إلى هذا الموقع مباشرة."}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="setup-name-en">
                {t.vendor.shopNameEn}
              </label>
              <input
                id="setup-name-en"
                type="text"
                className="input"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="setup-name-ar">
                {t.vendor.shopNameAr}
              </label>
              <input
                id="setup-name-ar"
                type="text"
                dir="rtl"
                className="input font-arabic"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="setup-hours-en">
                {t.vendor.hoursEn}
              </label>
              <input
                id="setup-hours-en"
                type="text"
                dir="ltr"
                className="input font-mono"
                value={hoursEn}
                onChange={(e) => setHoursEn(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="setup-hours-ar">
                {t.vendor.hoursAr}
              </label>
              <input
                id="setup-hours-ar"
                type="text"
                dir="rtl"
                className="input font-mono"
                value={hoursAr}
                onChange={(e) => setHoursAr(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="setup-vip">
                {t.vendor.vipContacts}
              </label>
              <input
                id="setup-vip"
                type="text"
                dir="ltr"
                className="input font-mono"
                placeholder="+971 5x xxx xxxx, …"
                value={vipContacts}
                onChange={(e) => setVipContacts(e.target.value)}
              />
              <p className="mt-1 font-mono text-[11px] text-gulf/50">
                {t.vendor.vipContactsHint}
              </p>
            </div>
          </div>

          <button type="submit" disabled={busy} className="btn btn-primary mt-6">
            {busy ? t.vendor.working : t.vendor.saveSetup}
          </button>
        </form>
      ) : (
        <>
          {/* ── Daily console ──────────────────────────────────────── */}
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="label-mono text-gulf/50">{t.vendor.consoleTitle}</p>
                <h2 className="mt-1 font-display text-2xl text-gulf">
                  {lang === "en" ? myStall.name_en : myStall.name_ar}
                  <span className="ms-3 font-mono text-base text-gulf/60">
                    {myStall.code}
                  </span>
                </h2>
              </div>
              {demo && (
                <span className="label-mono border border-line px-2 py-1 text-gulf/50">
                  DEMO
                </span>
              )}
            </div>

            <div className="mt-6">
              <ReviewQrCard
                stallCode={myStall.code}
                stallName={lang === "en" ? myStall.name_en : myStall.name_ar}
              />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Status toggle */}
              <div className="card p-6">
                <p className="label-mono text-gulf/50">{t.vendor.statusLabel}</p>
                <button
                  type="button"
                  onClick={() =>
                    void patchStall({
                      status:
                        myStall.status === "open"
                          ? ("closed" as StallStatus)
                          : ("open" as StallStatus),
                    })
                  }
                  aria-pressed={myStall.status === "open"}
                  className={`btn mt-4 w-full ${myStall.status === "open" ? "btn-open" : "btn-ghost"}`}
                >
                  {myStall.status === "open" ? t.vendor.openNow : t.vendor.closedNow}
                </button>
                <p className="mt-3 font-mono text-[11px] text-gulf/50">{t.vendor.openingHint}</p>
                <button type="button" onClick={() => setShowTakeDownDialog(true)}
                  disabled={myStall.status === "closed" || takingDown || busy}
                  className="btn btn-ghost mt-4 w-full border-terracotta text-terracotta hover:border-terracotta disabled:opacity-50">
                  {myStall.status === "closed"
                    ? (lang === "en" ? "Stall already offline" : "البساط متوقف بالفعل")
                    : session?.isAdmin
                      ? (lang === "en" ? "Take selected stall offline" : "إيقاف البساط المحدد")
                      : (lang === "en" ? "Take my stall offline" : "إيقاف البساط الخاص بي")}
                </button>
              </div>

              {/* VIP alert + priority countdown + notifications */}
              <div className="card p-6">
                <p className="label-mono text-gulf/50">VIP</p>
                <button
                  type="button"
                  onClick={() => void handleVipAlert()}
                  aria-pressed={myStall.vip_alert_active}
                  className={`btn mt-4 w-full ${myStall.vip_alert_active ? "btn-alert" : "btn-ghost"}`}
                >
                  {myStall.vip_alert_active ? t.vendor.vipAlertActive : t.vendor.vipAlert}
                </button>
                {myStall.vip_alert_active && myStall.vip_alert_at && (
                  <div className="mt-3">
                    <AlertCountdown
                      startedISO={myStall.vip_alert_at}
                      labels={{
                        remaining: t.vendor.vipCountdown,
                        closed: t.vendor.vipCountdownOver,
                      }}
                    />
                  </div>
                )}
                <div className="mt-3">
                  {parsedContacts.length === 0 ? (
                    <p className="font-mono text-[11px] text-gulf/50">
                      {t.vendor.notifyEmpty}
                    </p>
                  ) : (
                    <p className="font-mono text-[11px] text-gulf/50">
                      {t.vendor.notifyTitle} ·{" "}
                      {t.vendor.notifyLogged.replace(
                        "{count}",
                        String(
                          vipNotifications.length || parsedContacts.length,
                        ),
                      )}
                    </p>
                  )}
                  {vipNotifications.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {vipNotifications.map((n) => (
                        <li key={n.id} className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-xs text-gulf/70">
                            {n.contact}
                          </span>
                          <a
                            href={n.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="label-mono ms-auto text-emerald underline-offset-4 hover:underline"
                          >
                            {t.vendor.openWa} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Payout balance */}
              <div className="card p-6">
                <p className="label-mono text-gulf/50">{t.vendor.payoutTitle}</p>
                <p dir="ltr" className="mt-3 font-mono text-3xl text-gulf">
                  {payoutBalance.toFixed(2)}{" "}
                  <span className="text-base text-gulf/50">AED</span>
                </p>
                <p className="mt-3 font-mono text-[11px] text-gulf/50">
                  {t.vendor.payoutHint}
                </p>
              </div>
            </div>

            {/* Advance-order mobile number & Paid Preparation Services */}
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="card p-5">
                <p className="label-mono text-gulf/60">
                  {lang === "en" ? "ADVANCE ORDER MOBILE / WHATSAPP" : "رقم الجوال / واتساب للطلب المسبق"}
                </p>
                <p className="mt-1 text-xs text-gulf/65">
                  {lang === "en"
                    ? "Visitors can call or WhatsApp this number to reserve fish in advance."
                    : "يمكن للزوار الاتصال أو المراسلة عبر واتساب لحجز الأسماك مسبقاً."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type="tel"
                    dir="ltr"
                    placeholder="+971 50 123 4567"
                    className="input flex-1 font-mono text-sm"
                    value={stallPhone}
                    onChange={(e) => {
                      setStallPhone(e.target.value);
                      setPhoneSaved(false);
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await patchStall({ phone: stallPhone.trim() || null });
                      setPhoneSaved(true);
                    }}
                    className="btn btn-primary btn-sm"
                  >
                    {phoneSaved
                      ? lang === "en" ? "Saved ✓" : "تم الحفظ ✓"
                      : lang === "en" ? "Save Number" : "حفظ الرقم"}
                  </button>
                </div>
              </div>

              <div className="card p-5">
                <p className="label-mono text-gulf/60">
                  {lang === "en" ? "GOOGLE MAPS LOCATION" : "الموقع على خرائط Google"}
                </p>
                <p className="mt-1 text-xs text-gulf/65">
                  {lang === "en"
                    ? "Choose your exact stall location in Google Maps, then paste its Share link below. This link is shown to buyers."
                    : "اختر موقع كشكك بدقة في خرائط Google، ثم ألصق رابط المشاركة أدناه ليظهر للمشترين."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    inputMode="url"
                    placeholder="https://maps.app.goo.gl/..."
                    className="input min-w-0 flex-1 font-mono text-sm"
                    value={stallMapsUrl}
                    onChange={(e) => {
                      setStallMapsUrl(e.target.value);
                      setMapsSaved(false);
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const value = stallMapsUrl.trim();
                      if (value && !isGoogleMapsUrl(value)) {
                        setNotice(lang === "en"
                          ? "Use a Google Maps share link (maps.app.goo.gl or google.com/maps)."
                          : "استخدم رابط مشاركة من خرائط Google.");
                        return;
                      }
                      const saved = await patchStall({ maps_url: value || null });
                      setMapsSaved(saved);
                    }}
                    className="btn btn-primary btn-sm"
                  >
                    {mapsSaved
                      ? lang === "en" ? "Saved ✓" : "تم الحفظ ✓"
                      : lang === "en" ? "Save Location" : "حفظ الموقع"}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Al+Mirfa+Fish+Market"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    {lang === "en" ? "Open Google Maps ↗" : "افتح خرائط Google ↗"}
                  </a>
                  {stallMapsUrl && isGoogleMapsUrl(stallMapsUrl) && (
                    <a
                      href={stallMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-emerald underline"
                    >
                      {lang === "en" ? "Preview saved location ↗" : "معاينة الموقع المحفوظ ↗"}
                    </a>
                  )}
                </div>
              </div>

              <div className="card p-5">
                <p className="label-mono text-gulf/60">
                  {lang === "en" ? "PAID SERVICES & EXTRA CHARGES" : "الخدمات الإضافية والرسوم"}
                </p>
                <p className="mt-1 text-xs text-gulf/65">
                  {lang === "en"
                    ? "Add cleaning, filleting, or ice-packing charges buyers can select."
                    : "أضف رسوم التنظيف أو التقطيع أو التغليف ليختارها المشتري."}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[
                    { en: "Freshly Cleaned & Gutted", ar: "تنظيف وتجهيز طازج", price: 5, unit: "per_kg" as const },
                    { en: "Filleting / Steaks", ar: "تقطيع شرائح (فيليه)", price: 8, unit: "per_kg" as const },
                    { en: "Ice Box Packing", ar: "تغليف صندوق ثلج", price: 10, unit: "flat" as const },
                  ].map((preset) => (
                    <button
                      key={preset.en}
                      type="button"
                      onClick={() => {
                        setSvcNameEn(preset.en);
                        setSvcNameAr(preset.ar);
                        setSvcPrice(String(preset.price));
                        setSvcUnit(preset.unit);
                      }}
                      className="chip text-[11px]"
                    >
                      + {lang === "en" ? preset.en : preset.ar}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder={lang === "en" ? "Service name (EN)" : "اسم الخدمة (إنجليزي)"}
                    className="input text-xs"
                    value={svcNameEn}
                    onChange={(e) => setSvcNameEn(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="rtl"
                    placeholder={lang === "en" ? "Arabic name (optional)" : "الاسم بالعربية"}
                    className="input font-arabic text-xs"
                    value={svcNameAr}
                    onChange={(e) => setSvcNameAr(e.target.value)}
                  />
                  <div className="flex gap-2 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      dir="ltr"
                      placeholder="AED"
                      className="input w-24 font-mono text-xs"
                      value={svcPrice}
                      onChange={(e) => setSvcPrice(e.target.value)}
                    />
                    <select
                      value={svcUnit}
                      onChange={(e) => setSvcUnit(e.target.value as "per_kg" | "flat")}
                      className="input flex-1 text-xs"
                    >
                      <option value="per_kg">{lang === "en" ? "AED per kg" : "درهم / كجم"}</option>
                      <option value="flat">{lang === "en" ? "Flat AED fee" : "رسوم ثابتة (درهم)"}</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy || !svcNameEn.trim()}
                      onClick={async () => {
                        const nextSvc: StallService = {
                          id: `svc-${Date.now()}`,
                          name_en: svcNameEn.trim(),
                          name_ar: svcNameAr.trim() || svcNameEn.trim(),
                          price_aed: Math.max(0, Number(svcPrice) || 0),
                          unit: svcUnit,
                        };
                        const nextList = [...(myStall.services ?? []), nextSvc];
                        await patchStall({ services: nextList });
                        setSvcNameEn("");
                        setSvcNameAr("");
                      }}
                      className="btn btn-primary btn-sm whitespace-nowrap"
                    >
                      {lang === "en" ? "Add Service" : "إضافة"}
                    </button>
                  </div>
                </div>
                {(myStall.services ?? []).length > 0 && (
                  <ul className="mt-3 divide-y divide-line border-t border-line">
                    {(myStall.services ?? []).map((svc) => (
                      <li key={svc.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <span className="text-gulf">
                          {lang === "en" ? svc.name_en : svc.name_ar || svc.name_en}
                        </span>
                        <span className="flex items-center gap-3">
                          <span dir="ltr" className="font-mono text-terracotta">
                            +{svc.price_aed.toFixed(2)} AED{svc.unit === "per_kg" ? "/kg" : ""}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              const nextList = (myStall.services ?? []).filter((x) => x.id !== svc.id);
                              await patchStall({ services: nextList });
                            }}
                            className="text-terracotta hover:underline"
                          >
                            {t.vendor.remove}
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* ── VIP escrow management ───────────────────────────────── */}
          <section className="mt-10">
            <p className="label-mono text-gulf/50">{t.vendor.escrowTitle}</p>
            {activeEscrow.length === 0 ? (
              <p className="mt-3 text-sm text-gulf/60">{t.vendor.escrowEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {activeEscrow.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <span dir="ltr" className="font-mono text-xs text-gulf/60">
                      {r.reference}
                    </span>
                    <span className="text-sm font-semibold text-gulf">
                      {r.buyer_name}
                      {r.buyer_phone && (
                        <span dir="ltr" className="ms-2 font-mono text-xs text-gulf/50">
                          {r.buyer_phone}
                        </span>
                      )}
                    </span>
                    <span className="label-mono text-gulf/60">
                      {t.vendor.escrowTotal}:{" "}
                      <span dir="ltr" className="font-mono">
                        {r.total_price_aed.toFixed(2)} AED
                      </span>
                    </span>
                    <span className="ms-auto">
                      <Countdown
                        deadlineISO={r.pickup_deadline}
                        labels={{
                          remaining: t.escrow.remaining,
                          closed: t.escrow.windowClosed,
                        }}
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => void settleEscrow(r.reference, "complete")}
                      className="btn btn-open btn-sm"
                    >
                      {t.vendor.escrowPickup}
                    </button>
                    <button
                      type="button"
                      onClick={() => void settleEscrow(r.reference, "no_show")}
                      className="btn btn-alert btn-sm"
                    >
                      {t.vendor.escrowNoShow}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ── Catch drop ─────────────────────────────────────────── */}
          <section className="mt-10">
            <p className="label-mono text-gulf/50">M2 · {t.vendor.catchTitle}</p>
            <h2 className="mt-2 font-display text-3xl text-gulf">
              {t.vendor.catchTitle}
            </h2>
            <p className="mt-2 text-sm text-gulf/70">{t.vendor.catchLede}</p>

            <form onSubmit={handleParse} className="card mt-5 p-6" noValidate>
              <div className="flex flex-wrap items-center gap-3">
                <label className="label label-inline" htmlFor="voice-lang">
                  {t.vendor.langLabel}
                </label>
                <select
                  id="voice-lang"
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as VoiceLang)}
                  className="input input-auto"
                >
                  {VOICE_LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={!speechSupported}
                  aria-pressed={listening}
                  className={`btn ${listening ? "btn-alert" : "btn-ghost"} ${!speechSupported ? "opacity-40" : ""}`}
                  title={speechSupported ? t.vendor.speak : t.vendor.micUnsupported}
                >
                  <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-current" />
                  {listening ? t.vendor.listening : t.vendor.speak}
                </button>
                {!speechSupported && (
                  <span className="font-mono text-[11px] text-gulf/50">
                    {t.vendor.micUnsupported}
                  </span>
                )}
              </div>

              <label className="label mt-5" htmlFor="vendor-note">
                {t.vendor.noteLabel}
              </label>
              <textarea
                id="vendor-note"
                rows={3}
                className="input"
                placeholder={t.vendor.notePlaceholder}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="submit" disabled={parsing || note.trim().length < 2} className="btn btn-primary">
                  {parsing ? t.vendor.parsing : t.vendor.parse}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setManualOpen((v) => !v)}
                >
                  {t.vendor.manualTitle}
                </button>
              </div>

              {aiNotice && (
                <p role="alert" className="mt-4 border border-line bg-limestone px-3 py-2 text-sm text-gulf/80">
                  {aiNotice}
                </p>
              )}
            </form>

            {/* Parsed preview */}
            {preview && (
              <div className="card mt-4 border-gulf p-6">
                <p className="label-mono flex items-center gap-2 text-emerald">
                  <span className="inline-block h-2 w-2 bg-emerald" aria-hidden />
                  {t.vendor.previewTitle}
                </p>
                <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="label">{t.vendor.fEn}</dt>
                    <dd className="font-semibold text-gulf">{preview.fish_en}</dd>
                  </div>
                  <div>
                    <dt className="label">{t.vendor.fAr}</dt>
                    <dd dir="rtl" className="font-arabic font-semibold text-gulf">
                      {preview.fish_ar}
                    </dd>
                  </div>
                  <div>
                    <dt className="label">{t.vendor.qty}</dt>
                    <dd className="font-mono text-gulf" dir="ltr">
                      {preview.qty_kg.toFixed(1)} kg
                    </dd>
                  </div>
                  <div>
                    <dt className="label">{t.vendor.price}</dt>
                    <dd className="font-mono text-gulf" dir="ltr">
                      {preview.price_aed.toFixed(2)} AED
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="label">{t.vendor.notesEn} / {t.vendor.notesAr}</dt>
                    <dd className="text-sm text-gulf/75">
                      {preview.notes_en || "—"}
                      <span dir="rtl" className="ms-2 font-arabic">
                        {preview.notes_ar}
                      </span>
                    </dd>
                  </div>
                </dl>
                <label className="mt-4 flex items-center gap-2 text-sm text-gulf">
                  <input
                    type="checkbox"
                    checked={previewVip}
                    onChange={(e) => setPreviewVip(e.target.checked)}
                    className="h-4 w-4 accent-[#C85A32]"
                  />
                  {t.vendor.vipFlag}
                </label>
                <button
                  type="button"
                  onClick={() => void handlePublish()}
                  disabled={busy}
                  className="btn btn-primary mt-4"
                >
                  {published ? t.vendor.published : t.vendor.publish}
                </button>
              </div>
            )}

            {/* Manual fallback */}
            {manualOpen && (
              <form onSubmit={handleManualPublish} className="card mt-4 p-6" noValidate>
                <p className="label-mono text-gulf/50">{t.vendor.manualTitle}</p>
                <div className="mt-4">
                  <label className="label" htmlFor="species-preset">
                    {lang === "en" ? "Quick-Pick Seafood (or choose Custom below)" : "اختر نوع السمك (أو اكتب نوعاً مخصصاً أدناه)"}
                  </label>
                  <select
                    id="species-preset"
                    className="input text-sm"
                    value={selectedSpeciesPreset}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedSpeciesPreset(val);
                      if (val !== "custom") {
                        const found = SPECIES.find((sp) => sp.key === val);
                        if (found) {
                          setMEn(found.en);
                          setMAr(found.ar);
                        }
                      }
                    }}
                  >
                    <option value="custom">
                      {lang === "en" ? "Custom / Other Species (e.g. Octopus, Oyster — type below)" : "نوع مخصص / آخر (مثل أخطبوط، محار — اكتب أدناه)"}
                    </option>
                    {SPECIES.map((sp) => (
                      <option key={sp.key} value={sp.key}>
                        {sp.en} — {sp.ar}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="m-en">{t.vendor.fEn}</label>
                    <input id="m-en" className="input" value={mEn} onChange={(e) => { const v = e.target.value; setMEn(v); const ar = autoArabicFish(v); if (ar) setMAr(ar); }} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-ar">{t.vendor.fAr}</label>
                    <input id="m-ar" dir="rtl" className="input font-arabic" value={mAr} onChange={(e) => setMAr(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-qty">{t.vendor.qty}</label>
                    <input id="m-qty" type="number" min="0" step="0.5" dir="ltr" className="input font-mono" value={mQty} onChange={(e) => setMQty(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-price">{t.vendor.price}</label>
                    <input id="m-price" type="number" min="0" step="0.25" dir="ltr" className="input font-mono" value={mPrice} onChange={(e) => setMPrice(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-notes-en">{t.vendor.notesEn}</label>
                    <input id="m-notes-en" className="input" value={mNotesEn} onChange={(e) => setMNotesEn(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-notes-ar">{t.vendor.notesAr}</label>
                    <input id="m-notes-ar" dir="rtl" className="input font-arabic" value={mNotesAr} onChange={(e) => setMNotesAr(e.target.value)} />
                  </div>
                </div>
                <label className="mt-4 flex items-center gap-2 text-sm text-gulf">
                  <input type="checkbox" checked={mVip} onChange={(e) => setMVip(e.target.checked)} className="h-4 w-4 accent-[#C85A32]" />
                  {t.vendor.vipFlag}
                </label>
                <button type="submit" disabled={busy} className="btn btn-primary mt-4">
                  {published ? t.vendor.published : t.vendor.publish}
                </button>
              </form>
            )}
          </section>

          {/* ── Today's log ────────────────────────────────────────── */}
          <section className="mt-10">
            <p className="label-mono text-gulf/50">{t.vendor.todayTitle}</p>
            {logRows.length === 0 ? (
              <p className="mt-3 text-sm text-gulf/60">{t.vendor.todayEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {logRows.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <span className="text-sm font-semibold text-gulf">
                      {lang === "en" ? c.species_en : c.species_ar}
                    </span>
                    {c.is_vip && (
                      <span className="label-mono bg-terracotta px-1.5 py-0.5 text-[10px] text-white">
                        VIP
                      </span>
                    )}
                    <span className="label-mono text-gulf/60" dir="ltr">
                      {c.quantity_kg.toFixed(1)} kg · {c.grade}
                    </span>
                    <span className="font-mono text-sm text-gulf" dir="ltr">
                      {c.price_per_kg_aed.toFixed(2)} {t.board.perKg}
                    </span>
                    <span
                      className={`label-mono ms-auto flex items-center gap-1.5 ${c.status === "sold" ? "text-gulf/40" : "text-emerald"}`}
                    >
                      <span
                        aria-hidden
                        className={`inline-block h-2 w-2 ${c.status === "sold" ? "border border-line" : "bg-emerald"}`}
                      />
                      {c.status === "sold" ? t.market.legend.closed : t.market.legend.open}
                    </span>
                    {c.status !== "sold" && (
                      <button type="button" onClick={() => void markSold(c.id)} className="btn btn-ghost btn-sm">
                        {t.vendor.markSold}
                      </button>
                    )}
                    <button type="button" onClick={() => void removeCatch(c.id)} className="text-xs text-terracotta underline-offset-4 hover:underline">
                      {t.vendor.remove}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ── Menu board ─────────────────────────────────────────── */}
          <section className="mt-12">
            <p className="label-mono text-gulf/50">{t.vendor.boardTitle}</p>
            <h2 className="mt-2 font-display text-3xl text-gulf">
              {t.vendor.boardTitle}
            </h2>
            <p className="mt-2 text-sm text-gulf/70">{t.vendor.boardLede}</p>
            <div className="print-board mt-5">
              <MenuBoard stall={myStall} catches={logRows} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <Link
                href={`/stall/${encodeURIComponent(myStall.code)}`}
                className="label-mono text-gulf underline-offset-4 hover:text-terracotta hover:underline"
              >
                {t.market.drawer.stallPage} →
              </Link>
              <BoardActions stall={myStall} catches={logRows} />
            </div>
          </section>
        </>
      )}
      {showTakeDownDialog && myStall && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => { if (!takingDown) setShowTakeDownDialog(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="stall-takedown-title"
            aria-describedby="stall-takedown-description" dir={lang === "ar" ? "rtl" : "ltr"}
            className="card w-full max-w-md border border-terracotta p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}>
            <p className="label-mono text-terracotta">
              {session?.isAdmin
                ? (lang === "en" ? "PORT SUPERVISOR CONTROL" : "صلاحيات مشرف الميناء")
                : (lang === "en" ? "VENDOR CONTROL" : "صلاحيات البائع")}
            </p>
            <h2 id="stall-takedown-title" className="mt-2 font-display text-2xl text-gulf">
              {lang === "en" ? "Take this stall offline?" : "هل تريد إيقاف هذا البساط؟"}
            </h2>
            <p id="stall-takedown-description" className="mt-3 text-sm leading-relaxed text-gulf/70">
              {session?.isAdmin
                ? (lang === "en"
                    ? "This will take the selected stall offline, hide its stall page and fish listings from the public market, and stop its active VIP alert. The stall can be reopened later."
                    : "سيؤدي ذلك إلى إيقاف البساط المحدد وإخفاء صفحته وقوائم الأسماك من السوق العام وإيقاف تنبيه VIP النشط. يمكن إعادة فتح البساط لاحقًا.")
                : (lang === "en"
                    ? "This will hide your stall page and fish listings from the public market and stop its active VIP alert. You can reopen the stall later from the vendor hub."
                    : "سيؤدي ذلك إلى إخفاء صفحة البساط وقوائم الأسماك من السوق العام وإيقاف تنبيه VIP النشط. يمكنك إعادة فتحه لاحقًا من لوحة البائع.")}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setShowTakeDownDialog(false)} disabled={takingDown} className="btn btn-ghost">
                {lang === "en" ? "Cancel" : "إلغاء"}
              </button>
              <button type="button" onClick={() => void confirmTakeDown()} disabled={takingDown}
                className="btn btn-ghost border-terracotta text-terracotta hover:border-terracotta">
                {takingDown
                  ? (lang === "en" ? "Taking offline…" : "جارٍ الإيقاف…")
                  : (lang === "en" ? "Confirm take-down" : "تأكيد الإيقاف")}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
