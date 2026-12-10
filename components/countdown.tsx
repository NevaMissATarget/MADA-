"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Live ticking countdown chips. Two uses:
 *  - `Countdown` — the 30-minute VIP pickup/escrow window for a reservation.
 *  - `AlertCountdown` — the 30-minute priority window opened by a vendor's
 *    VIP alert (stall.vip_alert_at). Both derive from the server timestamp,
 *    tick locally every second, and flip to a closed state at zero.
 */

function remainingParts(target: number, now: number) {
  const total = Math.max(0, Math.floor((target - now) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return { total, mm: String(minutes).padStart(2, "0"), ss: String(seconds).padStart(2, "0") };
}

export function Countdown({
  deadlineISO,
  labels,
  onDone,
}: {
  deadlineISO: string;
  labels: { remaining: string; closed: string };
  onDone?: () => void;
}) {
  const target = useMemo(
    () => new Date(deadlineISO).getTime(),
    [deadlineISO],
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { total, mm, ss } = remainingParts(target, now);
  const closed = total <= 0;

  useEffect(() => {
    if (closed) onDone?.();
  }, [closed, onDone]);

  if (closed) {
    return (
      <span className="countdown-chip closed" dir="ltr">
        {labels.closed}
      </span>
    );
  }
  return (
    <span className="countdown-chip" dir="ltr" aria-live="off">
      <span className="countdown-label">{labels.remaining}</span>
      <span className="font-mono">
        {mm}:{ss}
      </span>
    </span>
  );
}

export function AlertCountdown({
  startedISO,
  labels,
}: {
  startedISO: string;
  labels: { remaining: string; closed: string };
}) {
  const target = useMemo(
    () => new Date(startedISO).getTime() + 30 * 60_000,
    [startedISO],
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { total, mm, ss } = remainingParts(target, now);
  if (total <= 0) {
    return (
      <span className="countdown-chip closed" dir="ltr">
        {labels.closed}
      </span>
    );
  }
  return (
    <span className="countdown-chip live" dir="ltr">
      <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-terracotta" />
      <span className="countdown-label">{labels.remaining}</span>
      <span className="font-mono">
        {mm}:{ss}
      </span>
    </span>
  );
}
