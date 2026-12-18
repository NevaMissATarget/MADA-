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

/** Deep-teal banner with a wave edge, used at the top of inner pages. */
export function PageBanner({
  kicker,
  title,
  lede,
  children,
  meta,
}: {
  kicker?: string;
  title: string;
  lede?: string;
  children?: ReactNode;
  meta?: string;
}) {
  return (
    <>
      <section className="hero-sea relative overflow-hidden text-white">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pb-14 sm:pt-16">
          {kicker && <Pill>{kicker}</Pill>}
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-[1.1] sm:text-5xl">
            {title}
          </h1>
          {lede && (
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
              {lede}
            </p>
          )}
          {meta && <p className="mt-3 font-mono text-xs text-white/60">{meta}</p>}
          {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
        </div>
      </section>
      <Wave from="var(--color-abyss)" to="var(--color-limestone)" />
    </>
  );
}

/** Polar scalloped outline — the flower-like frame used for the about art. */
function scallop(cx: number, cy: number, r: number, lobes: number, amp: number) {
  const pts: string[] = [];
  const steps = lobes * 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + amp * Math.cos(lobes * a));
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}

const SCALLOP = scallop(200, 200, 168, 12, 0.045);

/** Underwater tuna in an organic blob frame (hero art). */
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label="A bluefin tuna swimming through sunlit water"
      className={className}
    >
      <defs>
        <clipPath id="hero-blob">
          <path d="M72 92C84 30 192 8 264 30c76 24 122 90 106 180-14 86-76 160-166 170C112 390 38 330 34 240c-3-62 26-92 38-148Z" />
        </clipPath>
        <linearGradient id="hero-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fd0ea" />
          <stop offset="0.45" stopColor="#1496c4" />
          <stop offset="1" stopColor="#0a4b86" />
        </linearGradient>
        <linearGradient id="hero-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12335a" />
          <stop offset="0.55" stopColor="#3f78a8" />
          <stop offset="1" stopColor="#e9f3f7" />
        </linearGradient>
        <linearGradient id="hero-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath="url(#hero-blob)">
        <rect width="400" height="400" fill="url(#hero-water)" />
        <g fill="url(#hero-ray)">
          <polygon points="120,0 170,0 250,400 150,400" />
          <polygon points="220,0 250,0 360,400 290,400" />
          <polygon points="40,0 70,0 90,400 30,400" />
        </g>
        {/* bubbles */}
        <g fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="2">
          <circle cx="318" cy="96" r="7" />
          <circle cx="336" cy="68" r="4" />
          <circle cx="300" cy="58" r="3" />
          <circle cx="92" cy="298" r="5" />
          <circle cx="110" cy="324" r="3" />
        </g>
        {/* tuna */}
        <g transform="translate(14 8) rotate(-8 200 200)">
          <path d="M296 206l62-44c4 22 4 44 0 66l-62-22Z" fill="#12335a" />
          <path d="M120 150c36-26 96-34 150-8 24 12 42 36 54 64-12 28-30 50-54 62-54 26-114 14-150-12-26-18-42-40-50-62 8-22 24-24 50-44Z" fill="url(#hero-body)" />
          <path d="M172 140c18-36 46-58 72-60-6 26-14 44-26 66Z" fill="#12335a" />
          <path d="M196 262c8 22 24 38 46 44-4-18-8-30-20-46Z" fill="#12335a" />
          <path d="M224 268l-34 40 18-6 24-30Z" fill="#2a5d8c" />
          <g fill="#ffe11a">
            <path d="M262 150l18-4-12 10Z" />
            <path d="M276 156l18-2-12 10Z" />
            <path d="M262 262l18 4-12-10Z" />
            <path d="M276 256l18 2-12-10Z" />
          </g>
          <path d="M150 190c10 14 10 34 0 50" fill="none" stroke="#0b2447" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
          <circle cx="116" cy="202" r="9" fill="#ffffff" />
          <circle cx="114" cy="202" r="5" fill="#0b2447" />
          <path d="M80 214c-10 4-20 4-28 0" fill="none" stroke="#0b2447" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
        </g>
        <path d="M0 372c60-18 110 14 170 0s120-26 230 4v60H0Z" fill="#073a63" fillOpacity="0.55" />
      </g>
    </svg>
  );
}

/** Dhow at sunrise in a scalloped frame (about art). */
export function DhowArt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label="A traditional dhow sailing at sunrise off Al Mirfa"
      className={className}
    >
      <defs>
        <clipPath id="dhow-frame">
          <path d={SCALLOP} />
        </clipPath>
        <linearGradient id="dhow-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fd3ea" />
          <stop offset="0.6" stopColor="#d9f3f8" />
          <stop offset="1" stopColor="#fff6cf" />
        </linearGradient>
        <linearGradient id="dhow-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1496c4" />
          <stop offset="1" stopColor="#04505f" />
        </linearGradient>
      </defs>
      <g clipPath="url(#dhow-frame)">
        <rect width="400" height="400" fill="url(#dhow-sky)" />
        <circle cx="288" cy="214" r="46" fill="#ffe11a" />
        <circle cx="288" cy="214" r="70" fill="#ffe11a" fillOpacity="0.25" />
        <g fill="none" stroke="#06323f" strokeWidth="3" strokeLinecap="round">
          <path d="M96 96q8-8 16 0q8-8 16 0" />
          <path d="M150 64q6-6 12 0q6-6 12 0" />
          <path d="M70 140q6-6 12 0q6-6 12 0" />
        </g>
        <rect y="236" width="400" height="164" fill="url(#dhow-sea)" />
        <g fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
          <path d="M40 268q20-10 40 0t40 0 40 0" />
          <path d="M240 290q20-10 40 0t40 0 40 0" />
          <path d="M80 330q20-10 40 0t40 0 40 0" />
        </g>
        {/* dhow */}
        <g>
          <path d="M196 70l-6 160h8Z" fill="#06323f" />
          <path d="M198 78c52 26 92 76 112 130h-112Z" fill="#fffaf0" />
          <path d="M194 92c-36 34-70 78-86 116h86Z" fill="#fffaf0" fillOpacity="0.92" />
          <path d="M70 226h262c-6 26-26 46-52 50H116c-24-6-40-26-46-50Z" fill="#06323f" />
          <path d="M72 232h258" stroke="#ffe11a" strokeWidth="7" />
          <path d="M70 226c-14-6-26-18-30-30 28 2 50 14 62 30Z" fill="#06323f" />
          <circle cx="150" cy="252" r="5" fill="#fffaf0" />
          <circle cx="190" cy="252" r="5" fill="#fffaf0" />
          <circle cx="230" cy="252" r="5" fill="#fffaf0" />
        </g>
        <path d="M60 300c40 16 80-14 120 0s80 16 160-4v110H60Z" fill="#032f3b" fillOpacity="0.4" />
      </g>
    </svg>
  );
}
