"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  LANG_STORAGE_KEY,
  dictionaries,
  type Dictionary,
  type Direction,
  type Language,
} from "./dictionary";

type LanguageContextValue = {
  lang: Language;
  dir: Direction;
  t: Dictionary;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Provides the EN ↔ العربية toggle. On change it persists locally and, for
 * signed-in users, saves the same preference to profiles.locale through the
 * Settings API. The homepage toggle remains available in the Navbar.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");
  const userChangedLanguage = useRef(false);

  // Local storage prevents a first-paint flash; the profile preference is
  // authoritative for a signed-in user and is loaded once after hydration.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (stored === "ar" || stored === "en") setLangState(stored);
    } catch {
      // Continue with English if browser storage is unavailable.
    }

    let cancelled = false;
    void fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          profile?: { locale?: Language };
        };
      })
      .then((data) => {
        const preferred = data?.profile?.locale;
        if (
          !cancelled &&
          !userChangedLanguage.current &&
          (preferred === "en" || preferred === "ar")
        ) {
          setLangState(preferred);
          try {
            window.localStorage.setItem(LANG_STORAGE_KEY, preferred);
          } catch {
            // The in-memory language still applies.
          }
        }
      })
      .catch(() => {
        // Guests or temporarily offline users keep their local preference.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep <html> attributes in sync whenever the language changes.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    userChangedLanguage.current = true;
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Private mode / storage disabled — the toggle still works for this page.
    }

    // The route verifies the signed-in user and only updates that profile's
    // locale column. Guests simply retain the local preference.
    void fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    }).catch(() => {
      // Local language switching must continue even when profile saving fails.
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "ar" : "en");
  }, [lang, setLang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      t: dictionaries[lang] as Dictionary,
      setLang,
      toggleLang,
    }),
    [lang, setLang, toggleLang],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside <LanguageProvider>.");
  }
  return ctx;
}
