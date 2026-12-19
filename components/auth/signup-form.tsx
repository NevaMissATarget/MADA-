"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import {
  AuthShell,
  GoogleButton,
  OrDivider,
} from "@/components/auth/auth-shell";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type Role = "buyer" | "vendor";

export function SignupForm() {
  const { t, lang } = useLanguage();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [otpStep, setOtpStep] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!fullName.trim()) return setError(t.auth.errNameRequired);
    if (!role) return setError(t.auth.errRoleRequired);
    if (!email.includes("@")) return setError(t.auth.errEmailRequired);
    if (password.length < 8) return setError(t.auth.errPasswordLength);
    if (password !== confirm) return setError(t.auth.errPasswordMismatch);

    setWorking(true);
    try {
      if (isSupabaseConfigured) {
        const supabase = createClient();
        const { data: signUpData, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim(), role },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (authError) {
          setError(authError.message || t.auth.errGeneric);
          return;
        }
        // Supabase intentionally returns an obfuscated user with no identities
        // when this email already belongs to a confirmed account.
        if (signUpData.user?.identities?.length === 0) {
          setError(
            lang === "en"
              ? "An account with this email already exists. Sign in instead, or use Forgot password if you need to reset it."
              : "يوجد حساب بهذا البريد الإلكتروني بالفعل. سجّل الدخول، أو استخدم «نسيت كلمة المرور» لإعادة تعيينها.",
          );
          return;
        }
        // When email confirmation is enabled, Supabase sends the confirmation
        // email as part of signUp. Never send a second OTP request.
        if (signUpData.session) {
          window.dispatchEvent(new CustomEvent("mada:auth-changed"));
          router.push(role === "vendor" ? "/vendor" : "/");
          router.refresh();
          return;
        }
        setMagicLinkSent(true);
        setOtpStep(true);
        return;
      }

      // Standalone / local OTP challenge
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          email: email.trim(),
          fullName: fullName.trim(),
          role,
        }),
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
      setOtpStep(true);
    } catch {
      setError(t.auth.errGeneric);
    } finally {
      setWorking(false);
    }
  }

  async function resendConfirmationEmail() {
    if (!isSupabaseConfigured || resendingConfirmation) return;
    setResendingConfirmation(true);
    setResendMessage(null);
    setError(null);
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (resendError) {
        if (resendError.message.toLowerCase().includes("already confirmed")) {
          throw new Error(lang === "en"
            ? "This email address is already confirmed. Try signing in instead."
            : "تم تأكيد هذا البريد الإلكتروني بالفعل. حاول تسجيل الدخول.");
        }
        throw resendError;
      }
      setResendMessage(lang === "en"
        ? "Supabase accepted the resend request. Check your inbox and spam folder."
        : "تم قبول طلب إعادة الإرسال. تحقق من صندوق الوارد ومجلد الرسائل غير المرغوب فيها.");
    } catch (resendFailure) {
      setError(resendFailure instanceof Error ? resendFailure.message : (lang === "en"
        ? "Could not resend the confirmation email. Please try again."
        : "تعذرت إعادة إرسال رسالة التأكيد. حاول مرة أخرى."));
    } finally {
      setResendingConfirmation(false);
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
          email: email.trim(),
          code: otpCode.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Invalid or expired verification code");
        return;
      }
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.push(role === "vendor" ? "/vendor" : "/");
      router.refresh();
    } catch {
      setError(t.auth.errGeneric);
    } finally {
      setWorking(false);
    }
  }

  if (otpStep && magicLinkSent) {
    return (
      <AuthShell
        kicker={lang === "en" ? "EMAIL CONFIRMATION" : "تأكيد البريد الإلكتروني"}
        title={lang === "en" ? "Check your inbox" : "تحقق من بريدك"}
        lede={
          lang === "en"
            ? `Check ${email.trim()} for a confirmation link. If it does not arrive, you can request another email below.`
            : `تحقق من ${email.trim()} بحثًا عن رابط التأكيد. إذا لم يصلك، يمكنك طلب رسالة أخرى أدناه.`
        }
        aside={
          <Link href="/login" className="font-medium text-terracotta underline-offset-4 hover:underline">
            {t.auth.backToSignIn}
          </Link>
        }
      >
        <div className="space-y-4">
          <p className="rounded-[2px] border border-line bg-paper px-3 py-3 text-sm text-gulf/80">
            {lang === "en"
              ? "Check your spam folder too. Email delivery depends on the email provider configured for this project."
              : "تحقق أيضًا من مجلد الرسائل غير المرغوب فيها. يعتمد وصول الرسالة على مزود البريد الإلكتروني المُعدّ للمشروع."}
          </p>
          {error && <p role="alert" className="rounded-[2px] border border-terracotta bg-terracotta/10 px-3 py-2 text-sm text-terracotta">{error}</p>}
          {resendMessage && <p role="status" className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-2 text-sm text-emerald">{resendMessage}</p>}
          <button type="button" onClick={() => void resendConfirmationEmail()} disabled={resendingConfirmation} className="btn btn-ghost block w-full">
            {resendingConfirmation
              ? (lang === "en" ? "Requesting another email…" : "جارٍ طلب رسالة أخرى…")
              : (lang === "en" ? "Resend confirmation email" : "إعادة إرسال رسالة التأكيد")}
          </button>
          <Link href="/login" className="btn btn-primary block w-full text-center">
            {t.auth.backToSignIn}
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (otpStep) {
    return (
      <AuthShell
        kicker={lang === "en" ? "ANTI-SPAM VERIFICATION" : "التحقق عبر البريد"}
        title={lang === "en" ? "Verify your email OTP" : "تأكيد رمز التحقق"}
        lede={
          lang === "en"
            ? `Enter the verification code sent to ${email.trim()} to activate your ${role} account.`
            : `أدخل رمز التحقق المرسل إلى ${email.trim()} لتفعيل حسابك.`
        }
        aside={
          <Link
            href="/login"
            className="font-medium text-terracotta underline-offset-4 hover:underline"
          >
            {t.auth.backToSignIn}
          </Link>
        }
      >
        <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4" noValidate>
          {previewOtp && (
            <p className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-2 font-mono text-xs text-gulf">
              {lang === "en"
                ? `Local preview OTP code: ${previewOtp}`
                : `رمز التحقق التجريبي: ${previewOtp}`}
            </p>
          )}
          <div>
            <label className="label" htmlFor="signup-otp">
              {lang === "en" ? "Email Verification Code" : "رمز التحقق عبر البريد الإلكتروني"}
            </label>
            <input
              id="signup-otp"
              type="text"
              inputMode="numeric"
              maxLength={8}
              dir="ltr"
              placeholder="Enter code"
              className="input font-mono tracking-widest"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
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
                ? "Verify & Activate Account"
                : "تأكيد وتفعيل الحساب"}
          </button>
        </form>
      </AuthShell>
    );
  }

  const roleOptions: Array<{ value: Role; title: string; body: string }> = [
    { value: "buyer", title: t.roles.buyer.title, body: t.roles.buyer.body },
    { value: "vendor", title: t.roles.vendor.title, body: t.roles.vendor.body },
  ];

  return (
    <AuthShell
      kicker="TADWEER · TRACK 2"
      title={t.auth.signUpTitle}
      lede={t.auth.signUpLede}
      aside={
        <p>
          {t.auth.haveAccount}{" "}
          <Link
            href="/login"
            className="font-medium text-terracotta underline-offset-4 hover:underline"
          >
            {t.auth.signIn}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-4">
          <div>
            <label className="label" htmlFor="signup-name">
              {t.auth.fullName}
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <fieldset>
            <legend className="label">{t.roles.legend}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {roleOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={role === option.value}
                  data-checked={role === option.value}
                  className="role-card"
                  onClick={() => setRole(option.value)}
                >
                  <span className="block text-sm font-semibold text-gulf">
                    {option.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-gulf/60">
                    {option.body}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-gulf/60">
              {lang === "en"
                ? "Choose Buyer or Vendor above before continuing with Google."
                : "اختر مشتري أو بائع أعلاه قبل المتابعة باستخدام جوجل."}
            </p>
            <GoogleButton
              disabled={working || !role}
              signupRole={role ?? undefined}
              nextPath={role === "vendor" ? "/vendor" : "/"}
            />
          </div>

          <OrDivider label={t.auth.orEmail} />

          <div>
            <label className="label" htmlFor="signup-email">
              {t.auth.email}
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              dir="ltr"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="signup-password">
                {t.auth.password}
              </label>
              <input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                dir="ltr"
                className="input"
                aria-describedby="signup-password-hint"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p
                id="signup-password-hint"
                className="mt-1 font-mono text-[11px] text-gulf/50"
              >
                {t.auth.passwordHint}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="signup-confirm">
                {t.auth.confirmPassword}
              </label>
              <input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                dir="ltr"
                className="input"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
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
            {working ? t.auth.working : t.auth.signUp}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
