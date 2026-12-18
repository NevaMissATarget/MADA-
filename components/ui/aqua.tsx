import type { ReactNode } from "react";

/**
 * Aqua Wave design primitives: wave section edges, illustrated hero art and
 * the deep-teal page banner shared by inner pages. Server-safe (no hooks).
 */

const WAVE_PATHS = [
  "M0,56 C180,112 360,112 560,64 C760,16 940,8 1120,52 C1260,86 1360,88 1440,64 L1440,0 L0,0 Z",
  "M0,72 C200,8 380,8 600,60 C820,112 1020,116 1220,56 C1320,26 1390,30 1440,44 L1440,0 L0,0 Z",
];

/**
 * A wave edge between two sections. `from` is the colour of the section
 * ABOVE the edge, `to` the colour BELOW it. Both accept any CSS colour,
 * including theme variables such as `var(--color-abyss)`.
 */
export function Wave({
  from,
  to,
  variant = 0,
  className = "",
}: {
  from: string;
  to: string;
  variant?: 0 | 1;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={`wave-edge ${className}`}
      style={{ backgroundColor: to, lineHeight: 0 }}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="block h-10 w-full sm:h-16 lg:h-24"
        style={{ fill: from }}
      >
        <path d={WAVE_PATHS[variant]} />
      </svg>
    </div>
  );
}

/** Small pill label that sits above a section heading. */
export function Pill({
  children,
  tone = "dark",
}: {
  children: ReactNode;
  tone?: "dark" | "light";
}) {
  return (
    <span className={tone === "dark" ? "pill pill-dark" : "pill pill-light"}>
      {children}
    </span>
  );
}

/** Deep-teal banner with a wave e¶»§q«^