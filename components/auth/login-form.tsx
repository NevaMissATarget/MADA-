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
      : null,
  );
  const [working, setWorking] = u���q�^