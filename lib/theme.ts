export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "mada.theme";

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" || value === "system"
      ? value
      : "system";
  } catch {
    return "system";
  }
}

export function resolveThemePreference(
  preference: ThemePreference,
  systemPrefersDark?: boolean,
): ResolvedTheme {
  if (preference === "light" || preference === "dark") return preference;
  const prefersDark =
    systemPrefersDark ??
    (typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  return prefersDark ? "dark" : "light";
}

export function applyResolvedTheme(theme: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  window.dispatchEvent(new CustomEvent("mada:theme-changed", { detail: theme }));
}

export function applyThemePreference(
  preference: ThemePreference,
): ResolvedTheme {
  const theme = resolveThemePreference(preference);
  applyResolvedTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // The selected theme still applies for this visit if storage is unavailable.
  }
  return theme;
}
