"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { upsertDeviceReservation, updateDeviceCatchStatus } from "@/lib/device-store";
import { useLanguage } from "@/lib/i18n/language-context";
import { Countdown } from "@/components/countdown";
import {
  escrowTotal,
  PENALTY_DONATION_AED,
  SALE_DONATION_AED,
} from "@/lib/escrow";
import type { Catch, Stall, VipLotReservation } from "@/types/database";

/**
 * VIP escrow reservation flow, embedded in the map drawer and the public
 * stall page. Shows the escrow terms first, books the lot via the protected
 * /api/vip/reserve route, then runs the live 30-minute pickup countdown.
 * In demo mode (no Supabase) the reservation lives in this session only.
 */
export function ReservePanel({
  lot,
  stall,
  onStatusChange,
  demo,
}: {
  lot: Catch;
  stall: Stall;
  onStatusChange?: (status: Catch["status"]) => void;
  demo: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reservation, setReservation] = useState<VipLotReservation | null>(null);
  const [settled, setSettled] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const check = () => {
      fetch("/api/auth/session", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { user?: unknown }) => setSignedIn(Boolean(d.user)))
        .catch(() => setSignedIn(false));
    };
    check();
    window.addEventListener("mada:auth-changed", check);
    return () => window.removeEventListener("mada:auth-changed", check);
  }, []);

  const total = escrowTotal(lot.quantity_kg, lot.price_per_kg_aed);

  async function handleReserve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/vip/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catch_id: lot.id,
          buyer_name: name.trim(),
          buyer_phone: phone.trim(),
        }),
      });
      const json = (await res.json()) as {
        reservation?: VipLotReservation;
        error?: string;
        message?: string;
        source?: string;
      };

      if (res.status === 401) {
        setNotice(t.escrow.signInFirst);
        return;
      }
      if (!res.ok || !json.reservation) {
        setNotice(json.message ?? json.error ?? "reserve failed");
        return;
      }
      const finalRes = {
        ...json.reservation,
        stall_id: stall.id,
        total_price_aed: json.reservation.total_price_aed || total,
      };
      setReservation(finalRes);
      if (json.source === "fallback") {
        upsertDeviceReservation(finalRes);
        updateDeviceCatchStatus(lot.id, "reserved");
      }
      onStatusChange?.("reserved");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!reservation) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/vip/reserve", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reference: reservation.reference }),
      });
      const json = (await res.json()) as {
        charged_penalty_aed?: number;
        reservation?: VipLotReservation;
        message?: string;
        error?: string;
        source?: string;
      };
      if (!res.ok) {
        setNotice(json.message ?? json.error ?? "cancel failed");
        return;
      }
      if ((json.charged_penalty_aed ?? 0) > 0) {
        setSettled(`${t.escrow.penaltyCharged}: ${json.charged_penalty_aed!.toFixed(2)} AED`);
      } else {
        setSettled(t.escrow.released);
      }
      if (json.source === "fallback") {
        upsertDeviceReservation({
          ...reservation,
          status: (json.charged_penalty_aed ?? 0) > 0 ? "no_show_penalty" : "cancelled",
          penalty_aed: json.charged_penalty_aed ?? 0,
        });
        updateDeviceCatchStatus(lot.id, "available");
      }
      setReservation(null);
      onStatusChange?.("available");
    } finally {
      setBusy(false);
    }
  }

  /* ── Booked state: countdown + reference ── */
  if (reservation) {
    return (
      <div className="escrow-card booked">
        <p className="label-mono flex items-center gap-2 text-emerald">
          <span aria-hidden className="inline-block h-2 w-2 bg-emerald" />
          {t.escrow.booked}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="label-mono text-gulf/50">{t.escrow.reference}</dt>
            <dd dir="ltr" className="font-mono text-sm text-gulf">
              {reservation.reference}
            </dd>
          </div>
          <div>
            <dt className="label-mono text-gulf/50">{t.escrow.total}</dt>
            <dd dir="ltr" className="font-mono text-sm text-gulf">
              {reservation.total_price_aed.toFixed(2)} AED
            </dd>
          </div>
        </dl>
        <div className="mt-3">
          <Countdown
            deadlineISO={reservation.pickup_deadline}
            labels={{ remaining: t.escrow.remaining, closed: t.escrow.windowClosed }}
          />
        </div>
        {demo && <p className="label-mono mt-3 text-gulf/50">{t.escrow.demoNote}</p>}
        <button
          type="button"
          onClick={() => void handleCancel()}
          disabled={busy}
          className="btn btn-ghost btn-sm mt-3"
        >
          {t.escrow.cancel}
        </button>
        {notice && <p className="mt-2 text-xs text-terracotta">{notice}</p>}
      </div>
    );
  }

  if (settled) {
    return (
      <p className="escrow-card label-mono text-gulf/70">
        {settled}
      </p>
    );
  }

  /* ── Terms + booking form ── */
  return (
    <div className="escrow-card">
      {signedIn === false ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-gulf/75">
            {t.escrow.signInFirst}
          </p>
          <Link href="/login" className="btn btn-primary w-full text-center">
            {t.actions.signIn} (Email OTP / Google)
          </Link>
        </div>
      ) : !open ? (
        <button
          type="button"
          className="btn btn-alert w-full"
          onClick={() => setOpen(true)}
        >
          {t.escrow.reserve} — {total.toFixed(2)} AED
        </button>
      ) : (
        <>
          <p className="label-mono text-terracotta">{t.escrow.termsTitle}</p>
          <ol className="escrow-terms mt-2">
            {t.escrow.terms.map((term, i) => (
              <li key={i}>
                <span className="font-mono">{String(i + 1).padStart(2, "0")}</span>
                <span>{term}</span>
              </li>
            ))}
            <li className="text-gulf/60">
              <span className="font-mono">+</span>
              <span>
                {SALE_DONATION_AED.toFixed(2)} / {PENALTY_DONATION_AED.toFixed(2)} AED →{" "}
                {t.impact.kicker}
              </span>
            </li>
          </ol>
          <form onSubmit={handleReserve} className="mt-4" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor={`r-name-${lot.id}`}>
                  {t.escrow.yourName}
                </label>
                <input
                  id={`r-name-${lot.id}`}
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor={`r-phone-${lot.id}`}>
                  {t.escrow.yourPhone}
                </label>
                <input
                  id={`r-phone-${lot.id}`}
                  type="tel"
                  dir="ltr"
                  className="input font-mono"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy || name.trim().length < 2} className="btn btn-primary">
                {busy ? t.escrow.confirming : t.escrow.confirm}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                {t.escrow.cancel}
              </button>
            </div>
            {notice === t.escrow.signInFirst ? (
              <p className="mt-3 text-sm text-gulf/75">
                {t.escrow.signInFirst} —{" "}
                <Link href="/login" className="text-terracotta underline-offset-4 hover:underline">
                  {t.actions.signIn}
                </Link>
              </p>
            ) : (
              notice && <p className="mt-3 text-sm text-terracotta">{notice}</p>
            )}
            {demo && <p className="label-mono mt-3 text-gulf/50">{t.escrow.demoNote}</p>}
          </form>
        </>
      )}
    </div>
  );
}
