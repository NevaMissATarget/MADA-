"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";

type EnquiryStatus = "new" | "in_progress" | "responded" | "closed";
type EnquiryMessage = {
  id: string;
  author_id: string | null;
  author_role: "buyer" | "vendor";
  body: string;
  created_at: string;
};
type Enquiry = {
  id: string;
  reference: string;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
  listing: {
    catchId?: string;
    speciesEn?: string;
    speciesAr?: string;
    quantityKg?: number;
    pricePerKgAed?: number;
    grade?: string;
  };
  stall: { id: string; code: string; name_en: string; name_ar: string } | null;
  buyerName: string | null;
  messages: EnquiryMessage[];
};

function dateLabel(value: string, lang: "en" | "ar") {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

export function EnquiryInbox({ mode }: { mode: "buyer" | "vendor" }) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadEnquiries(silent = false) {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/enquiries", { cache: "no-store" });
      const result = await response.json() as {
        enquiries?: Enquiry[];
        message?: string;
      };
      if (!response.ok) {
        throw new Error(result.message ?? (ar
          ? "تعذر تحميل الاستفسارات."
          : "Could not load enquiries."));
      }
      const rows = result.enquiries ?? [];
      setEnquiries(rows);
      setSelectedId((current) =>
        current && rows.some((row) => row.id === current)
          ? current
          : rows[0]?.id ?? null,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar
        ? "حدث خطأ أثناء تحميل الاستفسارات."
        : "An error occurred while loading enquiries."));
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function initialLoad() {
      try {
        const response = await fetch("/api/enquiries", { cache: "no-store" });
        const result = await response.json() as { enquiries?: Enquiry[]; message?: string };
        if (!response.ok) throw new Error(result.message ?? "Could not load enquiries.");
        if (!cancelled) {
          const rows = result.enquiries ?? [];
          setEnquiries(rows);
          setSelectedId(rows[0]?.id ?? null);
        }
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "Could not load enquiries.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void initialLoad();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let active = true;
    async function refreshInbox() {
      try {
        const response = await fetch("/api/enquiries", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { enquiries?: Enquiry[] };
        if (!active) return;
        const rows = result.enquiries ?? [];
        setEnquiries(rows);
        setSelectedId((current) =>
          current && rows.some((row) => row.id === current)
            ? current
            : rows[0]?.id ?? null,
        );
      } catch {
        // Keep the last successfully loaded inbox visible during temporary network errors.
      }
    }
    const interval = window.setInterval(() => void refreshInbox(), 15000);
    window.addEventListener("focus", refreshInbox);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshInbox);
    };
  }, []);

  const selected = useMemo(
    () => enquiries.find((enquiry) => enquiry.id === selectedId) ?? null,
    [enquiries, selectedId],
  );
  const newCount = useMemo(
    () => enquiries.filter((enquiry) => enquiry.status === "new").length,
    [enquiries],
  );

  async function sendReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !reply.trim() || sending || selected.status === "closed") return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/enquiries/${selected.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply.trim() }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? (ar ? "تعذر إرسال الرد." : "Could not send reply."));
      setReply("");
      setNotice(ar ? "تم إرسال رسالتك." : "Your message was sent.");
      await loadEnquiries(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? "تعذر إرسال الرد." : "Could not send reply."));
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(status: "in_progress" | "closed") {
    if (!selected || updating) return;
    setUpdating(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/enquiries/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? (ar ? "تعذر تحديث الحالة." : "Could not update status."));
      setNotice(ar ? "تم تحديث حالة الاستفسار." : "Enquiry status updated.");
      await loadEnquiries(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? "تعذر تحديث الحالة." : "Could not update status."));
    } finally {
      setUpdating(false);
    }
  }

  const labels: Record<EnquiryStatus, string> = {
    new: ar ? "جديد" : "New",
    in_progress: ar ? "قيد المعالجة" : "In progress",
    responded: ar ? "تم الرد" : "Responded",
    closed: ar ? "مغلق" : "Closed",
  };
  const statusClass: Record<EnquiryStatus, string> = {
    new: "border-amber-400/50 bg-amber-400/10 text-amber-700 dark:text-amber-300",
    in_progress: "border-sky-400/50 bg-sky-400/10 text-sky-700 dark:text-sky-300",
    responded: "border-emerald-400/50 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300",
    closed: "border-line bg-limestone text-gulf/60",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-mono text-gulf/60">{ar ? "السوق · الرسائل" : "MARKETPLACE · MESSAGES"}</p>
          <h1 className="mt-2 font-display text-3xl text-gulf">
            {mode === "vendor"
              ? (ar ? "استفسارات المشترين" : "Buyer enquiries")
              : (ar ? "سجل استفساراتي" : "My enquiries")}
          </h1>
          <p className="mt-2 text-sm text-gulf/60">
            {mode === "vendor"
              ? (ar ? "تواصل مع المشترين الذين أرسلوا استفسارات إلى بساطك." : "Respond to buyers who have contacted your stall.")
              : (ar ? "تابع رسائلك وردود البائعين في مكان واحد." : "Follow your messages and vendor replies in one place.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mode === "vendor" && (
            <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              {newCount} {ar ? "جديد" : "new"}
            </span>
          )}
          <button type="button" onClick={() => void loadEnquiries()} disabled={loading} className="btn btn-ghost btn-sm">
            {ar ? "تحديث" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-gulf/60" aria-live="polite">
          {ar ? "جارٍ تحميل الاستفسارات…" : "Loading enquiries…"}
        </div>
      ) : enquiries.length === 0 ? (
        <div className="card px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-limestone text-2xl" aria-hidden>✉</div>
          <h2 className="mt-4 text-lg font-semibold text-gulf">
            {mode === "vendor"
              ? (ar ? "لا توجد استفسارات بعد" : "No enquiries yet")
              : (ar ? "لم ترسل أي استفسار بعد" : "You haven't sent an enquiry yet")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gulf/60">
            {mode === "vendor"
              ? (ar ? "ستظهر هنا رسائل المشترين المرسلة إلى بساطك." : "Buyer messages sent to your stall will appear here.")
              : (ar ? "عندما تسأل بائعاً عن أحد المنتجات، ستجد المحادثة هنا." : "When you ask a seller about a seafood listing, the conversation will appear here.")}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.65fr)]">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-gulf">{ar ? "المحادثات" : "Conversations"} ({enquiries.length})</h2>
            </div>
            <div className="max-h-[70vh] overflow-y-auto divide-y divide-line">
              {enquiries.map((enquiry) => {
                const active = selected?.id === enquiry.id;
                const fish = ar ? enquiry.listing?.speciesAr || enquiry.listing?.speciesEn : enquiry.listing?.speciesEn || enquiry.listing?.speciesAr;
                return (
                  <button
                    key={enquiry.id}
                    type="button"
                    onClick={() => { setSelectedId(enquiry.id); setNotice(null); }}
                    aria-pressed={active}
                    className={`w-full p-4 text-start transition-colors hover:bg-limestone ${active ? "bg-limestone" : "bg-transparent"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-gulf">{enquiry.reference}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass[enquiry.status]}`}>{labels[enquiry.status]}</span>
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold text-gulf">{fish || (ar ? "منتج بحري" : "Seafood listing")}</p>
                    <p className="mt-1 text-xs text-gulf/60">
                      {mode === "vendor" ? (enquiry.buyerName || (ar ? "مشتري" : "Buyer")) : (enquiry.stall ? (ar ? enquiry.stall.name_ar : enquiry.stall.name_en) : (ar ? "البائع" : "Seller"))}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gulf/60">
                      {enquiry.messages.at(-1)?.body ?? ""}
                    </p>
                    <p className="mt-2 text-[10px] text-gulf/60">{dateLabel(enquiry.updated_at, lang)}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {selected && (
            <section className="card flex min-h-[520px] flex-col overflow-hidden">
              <header className="border-b border-line p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-gulf/60">{selected.reference}</p>
                    <h2 className="mt-1 text-lg font-semibold text-gulf">
                      {ar ? selected.listing?.speciesAr || selected.listing?.speciesEn : selected.listing?.speciesEn || selected.listing?.speciesAr}
                    </h2>
                    <p className="mt-1 text-xs text-gulf/60">
                      {selected.stall ? (ar ? selected.stall.name_ar : selected.stall.name_en) : ""}
                      {selected.stall ? ` · ${selected.stall.code}` : ""}
                      {selected.buyerName ? ` · ${selected.buyerName}` : ""}
                    </p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusClass[selected.status]}`}>{labels[selected.status]}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gulf/60">
                  {typeof selected.listing?.quantityKg === "number" && <span>{selected.listing.quantityKg} kg {ar ? "متاح" : "listed"}</span>}
                  {typeof selected.listing?.pricePerKgAed === "number" && <span dir="ltr">{selected.listing.pricePerKgAed.toFixed(2)} AED/kg</span>}
                  <span>{dateLabel(selected.created_at, lang)}</span>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto bg-limestone/40 p-4 sm:p-5" aria-live="polite">
                {selected.messages.map((message) => {
                  const mine = message.author_role === mode;
                  return (
                    <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <article className={`max-w-[88%] rounded-2xl border px-4 py-3 shadow-sm ${mine ? "border-lagoon/35 bg-lagoon/10 text-gulf" : "border-line bg-paper text-gulf"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[11px] font-semibold">
                            {mine
                              ? (ar ? "أنت" : "You")
                              : message.author_role === "vendor"
                                ? (ar ? "البائع" : "Vendor")
                                : (ar ? "المشتري" : "Buyer")}
                          </span>
                          <time className="text-[10px] text-gulf/60">{dateLabel(message.created_at, lang)}</time>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p>
                      </article>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-line p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap gap-2">
                  {mode === "vendor" && selected.status === "new" && (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={updating} onClick={() => void changeStatus("in_progress")}>
                      {ar ? "بدء المعالجة" : "Mark in progress"}
                    </button>
                  )}
                  {selected.status !== "closed" && (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={updating} onClick={() => void changeStatus("closed")}>
                      {ar ? "إغلاق الاستفسار" : "Close enquiry"}
                    </button>
                  )}
                </div>
                {selected.status === "closed" ? (
                  <p className="rounded-lg bg-limestone px-3 py-3 text-xs text-gulf/60">
                    {ar ? "تم إغلاق هذا الاستفسار. لا يمكن إرسال رسائل جديدة." : "This enquiry is closed. New messages can no longer be sent."}
                  </p>
                ) : (
                  <form onSubmit={(event) => void sendReply(event)} className="space-y-2">
                    <label htmlFor="enquiry-reply" className="text-xs font-semibold text-gulf">
                      {ar ? "رسالتك" : "Your message"}
                    </label>
                    <textarea
                      id="enquiry-reply"
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      rows={3}
                      maxLength={2000}
                      required
                      placeholder={ar ? "اكتب ردك هنا…" : "Write your reply…"}
                      className="w-full resize-y rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-gulf outline-none transition focus:border-lagoon focus:ring-2 focus:ring-lagoon/20"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[10px] text-gulf/60">{reply.length}/2000</span>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !reply.trim()}>
                        {sending ? (ar ? "جارٍ الإرسال…" : "Sending…") : (ar ? "إرسال الرد" : "Send reply")}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
