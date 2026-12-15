import type { Metadata } from "next";
import "./globals.css";
import "./polish.css";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

/*
 * Typography system (see the brief):
 *  - Instrument Serif       → EN display headings
 *  - IBM Plex Sans          → EN UI
 *  - IBM Plex Sans Arabic   → AR UI
 *  - IBM Plex Mono          → stall numbers, AED prices, coordinates, clock
 *
 * Fonts load through a Google Fonts stylesheet referenced in <head> and are
 * wired to CSS variables in app/globals.css. Keeping the fetch out of the
 * build step keeps `next build` hermetic (no network dependency, no font
 * loader flakiness on CI).
 */
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2" +
  "?family=IBM+Plex+Mono:wght@400;500" +
  "&family=IBM+Plex+Sans:wght@400;500;600;700" +
  "&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700" +
  "&family=Instrument+Serif:ital@0;1" +
  "&display=swap";

export const metadata: Metadata = {
  title: {
    default: "BAHRI.AI — Al Mirfa Port Smart Community & Heritage Hub",
    template: "%s · BAHRI.AI",
  },
  description:
    "BAHRI.AI is a bilingual seafood seller directory for Al Mirfa Port, with stall profiles, market location and supervisor-approved vendor contact details. Tatweer Hackathon, Track 2: Community.",
};

/*
 * Applies the saved language before first paint so switching to Arabic
 * never flashes an LTR layout. Kept tiny and dependency-free.
 */
const preHydrationPreferences = `try{var l=localStorage.getItem("mada.lang");if(l==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl";}var t=localStorage.getItem("mada.theme");var d=t==="dark"||(t!=="light"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){document.documentElement.dataset.theme="light";document.documentElement.style.colorScheme="light";}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: preHydrationPreferences }} />
        <LanguageProvider>
          <Navbar />
          <main className="min-h-[calc(100vh-8rem)]">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
