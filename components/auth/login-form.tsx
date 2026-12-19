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

type LoginMode = "password" | "otp" | "forgot";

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
  const [resetSent, setResetSent] = useState(false);
  const callbackErr = searchParams.get("error");
  const [error, setError] = useState<string | null>(
    callbackErr === "auth_callback"
      ? lang === "en"
        ? "Sign-in link expired or opened in a different browser. Please request a fresh link or use Password / Google."
        : "انتهت صلاحية رابط الدخول أو فُتح في متصفح آخر. اطلب رابطاً جديداً أو استخدم كلمة المرور / جوجل."
      : callbackErr === "role_setup"
        ? lang === "en"
          ? "Google sign-in worked, but we couldn't save the selected account type. Please try again or contact support."
          : "تم تسجيل الدخول عبر جوجل، لكن تعذر حفظ نوع الحساب المختار. حاول مرة أخرى أو تواصل مع الدعم."
        : null,
  );
  const [working, setWorking] = useState(false);

  async function handlePasswordOrAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = identifier.trim();
    if (!trimmed) return setError(t.auth.errEmailRequired);
    if (!password) return setError(t.auth.errPasswordLength);

    setWorking(true);
    try {
      // Username sign-in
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
            ? "Use the email code below while Supabase is not connected."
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
      if (isSupabaseConfigured) {
        const supabase = createClient();
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: true,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
            data: {
              full_name: email.split("@")[0] || "Member",
              role: "buyer",
            },
          },
        });
        if (otpErr) {
          setError(otpErr.message);
          return;
        }
        setOtpSent(true);
        return;
      }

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
      if (isSupabaseConfigured) {
        const supabase = createClient();
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: identifier.trim(),
          token: otpCode.trim(),
          type: "email",
        });
        if (verifyErr) {
          setError(verifyErr.message);
          return;
        }
        window.dispatchEvent(new CustomEvent("mada:auth-changed"));
        router.push(nextPath);
        router.refresh();
        return;
      }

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

  async function handleForgotPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const email = identifier.trim();
    if (!email.includes("@")) return setError(t.auth.errEmailRequired);
    if (!isSupabaseConfigured) {
      return setError(
        lang === "en"
          ? "Password recovery requires Supabase Auth."
          : "استعادة كلمة المرور تتطلب تفعيل Supabase.",
      );
    }
    setWorking(true);
    try {
      const supabase = createClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setResetSent(true);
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

      {/* Mode tabs */}
      <div className="mb-4 grid grid-cols-2 border border-line">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError(null);
            setResetSent(false);
          }}
          className={`px-3 py-2 text-xs font-medium ${
            mode === "password" || mode === "forgot"
              ? "bg-terracotta text-white"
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
            setResetSent(false);
          }}
          className={`px-3 py-2 text-xs font-medium ${
            mode === "otp"
              ? "bg-terracotta text-white"
              : "bg-paper text-gulf/70 hover:text-gulf"
          }`}
        >
          {lang === "en" ? "Email Code" : "رمز البريد الإلكتروني"}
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
              <div className="flex items-center justify-between">
                <label className="label mb-0" htmlFor="login-password">
                  {t.auth.password}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError(null);
                    setResetSent(false);
                  }}
                  className="text-xs text-terracotta underline-offset-4 hover:underline"
                >
                  {lang === "en" ? "Forgot password?" : "نسيت كلمة المرور؟"}
                </button>
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                dir="ltr"
                className="input mt-1.5"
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
      ) : mode === "forgot" ? (
        resetSent ? (
          <div className="space-y-4">
            <p className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-3 text-sm text-gulf">
              {lang === "en"
                ? `Password recovery link sent to ${identifier.trim()}. Check your inbox (and spam folder) and click the link to set a new password.`
                : `تم إرسال رابط استعادة كلمة المرور إلى ${identifier.trim()}. تحقق من بريدك واضغط على الرابط لتعيين كلمة مرور جديدة.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setResetSent(false);
              }}
              className="btn btn-ghost w-full text-xs"
            >
              {lang === "en" ? "Back to Sign In" : "العودة لتسجيل الدخول"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleForgotPassword} noValidate>
            <div className="flex flex-col gap-4">
              <p className="text-xs leading-relaxed text-gulf/75">
                {lang === "en"
                  ? "Enter your account email and we will send you a link to reset your password."
                  : "أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور."}
              </p>
              <div>
                <label className="label" htmlFor="forgot-email">
                  {t.auth.email}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  placeholder="you@example.com"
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
                    ? "Send Recovery Email"
                    : "إرسال رابط الاستعادة"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                }}
                className="btn btn-ghost w-full text-xs"
              >
                {lang === "en" ? "Back to Sign In" : "العودة لتسجيل الدخول"}
              </button>
            </div>
          </form>
        )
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
                  ? "Send Email Code / Sign-In Link"
                  : "إرسال رمز التحقق / رابط الدخول"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} noValidate>
          <div className="flex flex-col gap-4">
            <p className="rounded-[2px] border border-line bg-limestone/60 px-3 py-2 text-xs text-gulf/80">
              {lang === "en"
                ? "Check your inbox: enter the code from the email below, or click the sign-in button in the email."
                : "تحقق من بريدك: أدخل الرمز الموجود في الرسالة أدناه، أو اضغط على زر الدخول في الرسالة."}
            </p>
            {previewOtp && (
              <p className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-2 font-mono text-xs text-gulf">
                {lang === "en"
                  ? `Local preview OTP code: ${previewOtp}`
                  : `رمز التحقق التجريبي: ${previewOtp}`}
              </p>
            )}
            <div>
              <label className="label" htmlFor="otp-code">
                {lang === "en" ? "Enter Email Code" : "أدخل رمز البريد الإلكتروني"}
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={8}
                dir="ltr"
                placeholder="12345678"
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
