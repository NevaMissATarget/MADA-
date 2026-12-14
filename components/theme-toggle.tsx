"use client";

import { useEffect, useState } from "react";
import {
  applyResolvedTheme,
  applyThemePreference,
  getStoredThemePreference,
  resolveThemePreference,
  type ResolvedTheme,
} from "@/lib/theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const syncTheme = (systemPrefersDark = media.matches) => {
      const preference = getStoredThemePreference();
      const resolved = resolveThemePreference(preference, systemPrefersDark);
      applyResolvedTheme(resolved);
      setTheme(resolved);
    };

    syncTheme();
    const handleSystemChange = (event: MediaQueryListEvent) => {
      if (getStoredThemePreference() === "system") {
        syncTheme(event.matches);
      }
    };

    const handleThemeChanged = () => {
      setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    };

    media.addEventListener("change", handleSystemChange);
    window.addEventListener("mada:theme-changed", handleThemeChanged);
    return () => {
      media.removeEventListener("change", handleSystemChange);
      window.removeEventListener("mada:theme-changed", handleThemeChanged);
    };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(applyThemePreference(next));
  }

  const nextLabel =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="btn btn-ghost btn-sm whitespace-nowrap"
      aria-label={nextLabel}
      title={nextLabel}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </>
        ) : (
          <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z" />
        )}
      </svg>
      <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
    </button>
  );
}
