"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import {
  AuthShell,
  GoogleButton,
  OrDivider,
} from "@/components/auth/auth-shell";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type LoginMode = "password" | "otp";

export function LoginForm() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const [mode, setMode] = useState<LoginMode>("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function handlePasswordOrAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = identifier.trim();
    if (!trimmed) return setError(t.auth.errEmailRequired);
    if (!password) return setError(t.auth.errPasswordLength);

    setWorking(true);
    try {
      // Admin backdoor / username sign-in (no "@" required)
      if (!trimmed.includes("@")) {
        const res = await fetch("/api/auth/admin-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: trimmed, password }),
        });
        if (!res.ok) {
          setError(t.auth.errCredentials);
          return;
        }
        window.dispatchEvent(new CustomEvent("mada:auth-changed"));
        router.push(nextPath === "/" ? "/vendor" : nextPath);
        router.refresh();
        return;
      }

      if (!isSupabaseConfigured) {
        setError(
          lang === "en"
            ? "Use Email 6-Digit OTP below while Supabase is not connected."
            : "استخدم رمز التحقق عبر البريد أدناه قبل ربط Supabase.",
        );
        return;
      }

      if (password.length < 8) return setError(t.auth.errPasswordLength);
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: trimmed,
        password,
      });

      if (authError) {
        setError(
          authError.message === "Invalid login credentials"
            ? t.auth.errCredentials
            : t.auth.errGeneric,
        );
        return;
      }

      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.push(nextPath);
      router.refresh();
    } catch {
      setError(t.auth.errGeneric);
    } finally {
      setWorking(false);
    }
  }

  async function handleSendOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPreviewOtp(null);
    const email = identifier.trim();
    if (!email.includes("@")) return setError(t.auth.errEmailRequired);

    setWorking(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", email, role: "buyer" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        previewCode?: string;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.message ?? t.auth.errGeneric);
        return;
      }
      if (json.previewCode) setPreviewOtp(json.previewCode);
      setOtpSent(true);
    } catch {
      setError(t.auth.errGeneric);
    } finally {
      setWorking(false);
    }
  }

  async function handleVerifyOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setWorking(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          email: identifier.trim(),
          code: otpCode.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Invalid 6-digit code");
        return;
      }
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.push(nextPath);
      router.refresh();
    } catch {
      setError(t.auth.errGeneric);
    } finally {
      setWorking(false);
    }
  }

  return (
    <AuthShell
      kicker="24.1014° N, 53.4856° E"
      title={t.auth.signInTitle}
      lede={t.auth.signInLede}
      aside={
        <p>
          {t.auth.noAccount}{" "}
          <Link
            href="/signup"
            className="font-medium text-terracotta underline-offset-4 hover:underline"
          >
            {t.auth.signUp}
          </Link>
        </p>
      }
    >
      <div className="mt-6">
        <GoogleButton nextPath={nextPath} disabled={working} />
      </div>

      <OrDivider label={t.auth.orEmail} />

      {/* Mode tabs: Password/Admin vs Email OTP */}
      <div className="mb-4 grid grid-cols-2 border border-line">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError(null);
          }}
          className={`px-3 py-2 text-xs font-medium ${
            mode === "password"
              ? "bg-gulf text-limestone"
              : "bg-paper text-gulf/70 hover:text-gulf"
          }`}
        >
          {lang === "en" ? "Password" : "كلمة المرور"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("otp");
            setError(null);
          }}
          className={`px-3 py-2 text-xs font-medium ${
            mode === "otp"
              ? "bg-gulf text-limestone"
              : "bg-paper text-gulf/70 hover:text-gulf"
          }`}
        >
          {lang === "en" ? "Email 6-Digit OTP" : "رمز تحقق البريد (OTP)"}
        </button>
      </div>

      {mode === "password" ? (
        <form onSubmit={handlePasswordOrAdmin} noValidate>
          <div className="flex flex-col gap-4">
            <div>
              <label className="label" htmlFor="login-identifier">
                {lang === "en" ? "Email or Username" : "البريد الإلكتروني أو اسم المستخدم"}
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                dir="ltr"
                placeholder="you@example.com"
                className="input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="login-password">
                {t.auth.password}
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                dir="ltr"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[2px] border border-terracotta bg-terracotta/10 px-3 py-2 text-sm text-terracotta"
              >
                {error}
              </p>
            )}

            <button type="submit" disabled={working} className="btn btn-primary w-full">
              {working ? t.auth.working : t.auth.signIn}
            </button>
          </div>
        </form>
      ) : !otpSent ? (
        <form onSubmit={handleSendOtp} noValidate>
          <div className="flex flex-col gap-4">
            <div>
              <label className="label" htmlFor="otp-email">
                {t.auth.email}
              </label>
              <input
                id="otp-email"
                type="email"
                autoComplete="email"
                dir="ltr"
                className="input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-[2px] border border-terracotta bg-terracotta/10 px-3 py-2 text-sm text-terracotta"
              >
                {error}
              </p>
            )}
            <button type="submit" disabled={working} className="btn btn-primary w-full">
              {working
                ? t.auth.working
                : lang === "en"
                  ? "Send 6-Digit OTP Code"
                  : "إرسال رمز التحقق"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} noValidate>
          <div className="flex flex-col gap-4">
            {previewOtp && (
              <p className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-2 font-mono text-xs text-gulf">
                {lang === "en"
                  ? `Local preview OTP code: ${previewOtp}`
                  : `رمز التحقق التجريبي: ${previewOtp}`}
              </p>
            )}
            <div>
              <label className="label" htmlFor="otp-code">
                {lang === "en" ? "Enter 6-Digit Code" : "أدخل الرمز المكون من 6 أرقام"}
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                dir="ltr"
                placeholder="123456"
                className="input font-mono tracking-widest"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-[2px] border border-terracotta bg-terracotta/10 px-3 py-2 text-sm text-terracotta"
              >
                {error}
              </p>
            )}
            <button type="submit" disabled={working} className="btn btn-primary w-full">
              {working ? t.auth.working : lang === "en" ? "Verify & Sign In" : "تحقق وسجّل الدخول"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpCode("");
                setError(null);
              }}
              className="btn btn-ghost w-full text-xs"
            >
              {lang === "en" ? "Change email" : "تغيير البريد"}
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
