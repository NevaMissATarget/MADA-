"use client";

import { useEffect, useState } from "react";

/**
 * Gulf Standard Time clock (UTC+4), computed from UTC so it is correct on
 * any device. Mono typeface per the design system. Renders a neutral
 * placeholder until mounted to avoid a hydration mismatch.
 */
export function GstClock({ className = "" }: { className?: string }) {
  const [time, setTime] = useState("--:--:--");

  useEffect(() => {
    const tick = () => {
      const now = new Date(Date.now() + 4 * 60 * 60 * 1000); // UTC + 4h
      const pad = (n: number) => String(n).padStart(2, "0");
      setTime(
        `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(
          now.getUTCSeconds(),
        )}`,
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    // dir="ltr" keeps the digits + "UTC+4" suffix in reading order inside RTL pages
    <span dir="ltr" className={`font-mono text-xs tabular-nums ${className}`}>
      {time}
      <span className="opacity-50"> UTC+4</span>
    </span>
  );
}
