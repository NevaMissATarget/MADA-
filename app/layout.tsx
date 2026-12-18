import type { Metadata } from "next";
import "./globals.css";
import "./polish.css";
import "./aqua.css";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

/*
 * Typography system (see the brief):
 *  - Plus Jakarta Sans      â†’ EN display headings and UI
 *  - IBM Plex Sans Arabic   â†’ AR UI
 *  - IBM Plex Mono          â†’ stall numbers, AED prices, coordinates, clock
 *
 * Fonts load through a Google Fonts stylesheet referenced in <head> and are
 * wired to CSS variables in app/globals.css. Keeping the fetch out of the
 * build step keeps `next build` hermetic (no network dependency, no font
 * loader flakiness on CI).
 */
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2" +
  "?family=IBM+Plex+Mono:wght@400;500" +
  "&family=Plus+Jakarta+Sans:wght@400;500;600;700;800" +
  "&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700" +
  "&display=swap";

export const metadata: Metadata = {
  title: {
    default: "BAHRI.AI â€” Al Mirfa Port Smart Community & Heritage Hub",
    template: "%s Â· BAHRI.AI",
  },
  description:
    "BAHRI.AI is a bilingual seafood seller directory for Al Mirfa Port, with stall profiles, market location and supervisor-approved vendor contact details. Tatweer Hackathon, Track 2: Community.",
};

/*
 * Applies the saved language before first paint so switching to Arabic
 * never flashes an LTR layout. Kept tiny and dependency-free.
 */¶»§q«^