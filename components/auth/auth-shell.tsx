"use client";

import { useState, type ReactNode } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { isSupabaseConfigured } from "@/lib/supabase/client";

/** Centered panel shared by /login and /signup. */
export function AuthShell({
  kicker,
  title,
  lede,
  children,
  aside,
}: {
  kicker: string;
  title: string;
  lede: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="blueprint border-b border-line">
      <div className="mx-auto flex min-h-[calc(100vh-16rem)] max-w-6xl flex-col justify-center px-4 py-12 sm:px-6">
        <div className="mx-auto w-full max-w-md">
          <div className="card px-6 py-8 sm:px-8">
            <p dir="ltr" className="label-mono flex items-center gap-2 text-terracotta">
              <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
              {kicker}
            </p>
            <h1 className="mt-3 font-display text-3xl text-gulf">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-gulf/70">{lede}</p>
            <div className="mt-6">{children}</div>
          </div>
          {aside && <div className="mt-4 text-center text-sm text-gulf/70">{aside}</div>}
        </div>
      </div>
    </div>
  );
}

/** Official Google “G” mark as an inline SVG (no external image request). */
function GoogleMark() {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 48 48" className="shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Google OAuth button — redirects through Supabase Auth, back to /auth/callback. */
export function GoogleButton({
  disabled,
  nextPath = "/",
  signupRole,
}: {
  disabled?: boolean;
  nextPath?: string;
  signupRole?: "buyer" | "vendor";
}) {
  const { t, lang } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);

  async function signInWithGoogle() {
    if (!isSupabaseConfigured) {
      setOauthError(
        lang === "en"
          ? "Google sign-in requires Supabase OAuth configuration."
          : "تسجيل الدخول عبر جوجل يتطلب إعداد Supabase OAuth.",
      );
      return;
    }
    setBusy(true);
    setOauthError(null);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", safeNext);
      if (signupRole) callbackUrl.searchParams.set("signup_role", signupRole);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (error) {
        setOauthError(error.message);
        setBusy(false);
      }
    } catch {
      setOauthError(
        lang === "en"
          ? "Could not start Google sign-in. Please try again."
          : "تعذر بدء تسجيل الدخول عبر جوجل. حاول مرة أخرى.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void signInWithGoogle()}
        disabled={disabled || busy}
        className="btn btn-ghost w-full"
      >
        <GoogleMark />
        {busy ? (lang === "en" ? "Redirecting to Google…" : "جاري التوجيه إلى جوجل…") : t.auth.continueGoogle}
      </button>
      {oauthError && (
        <p role="alert" className="text-xs text-terracotta">
          {oauthError}
        </p>
      )}
    </div>
  );
}

/** Divider line with centered mono caption. */
export function OrDivider({ label }: { label: string }) {
  return (
    <div className="my-5 flex items-center gap-3" aria-hidden>
      <span className="h-px flex-1 bg-line" />
      <span className="label-mono text-gulf/50">{label}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
