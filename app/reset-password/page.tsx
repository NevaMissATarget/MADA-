"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const { lang } = useLanguage();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [working, setWorking] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      return setError(
        lang === "en"
          ? "Password must be at least 8 characters."
          : "يجب أن تكون كلمة المرور 8 أحرف على الأقل.",
      );
    }
    if (password !== confirm) {
      return setError(
        lang === "en" ? "Passwords do not match." : "كلمتا المرور غير متطابقتين.",
      );
    }
    if (!isSupabaseConfigured) {
      return setError("Supabase Auth is not configured.");
    }

    setWorking(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1500);
    } catch {
      setError(lang === "en" ? "Could not update password." : "تعذر تحديث كلمة المرور.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <AuthShell
      kicker="24.1014° N, 53.4856° E"
      title={lang === "en" ? "Set New Password" : "تعيين كلمة مرور جديدة"}
      lede={
        lang === "en"
          ? "Choose a new password for your BAHRI.AI account."
          : "اختر كلمة مرور جديدة لحسابك في BAHRI.AI."
      }
      aside={
        <p>
          <Link href="/login" className="text-terracotta underline-offset-4 hover:underline">
            {lang === "en" ? "Back to Sign In" : "العودة لتسجيل الدخول"}
          </Link>
        </p>
      }
    >
      {done ? (
        <p className="rounded-[2px] border border-emerald bg-emerald/10 px-3 py-3 text-sm text-gulf">
          {lang === "en"
            ? "Password updated! Redirecting you to the market…"
            : "تم تحديث كلمة المرور! جاري تحويلك إلى السوق…"}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="label" htmlFor="new-pw">
              {lang === "en" ? "New Password" : "كلمة المرور الجديدة"}
            </label>
            <input
              id="new-pw"
              type="password"
              dir="ltr"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="confirm-pw">
              {lang === "en" ? "Confirm Password" : "تأكيد كلمة المرور"}
            </label>
            <input
              id="confirm-pw"
              type="password"
              dir="ltr"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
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
              ? lang === "en"
                ? "Updating…"
                : "جاري التحديث…"
              : lang === "en"
                ? "Update Password"
                : "تحديث كلمة المرور"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
