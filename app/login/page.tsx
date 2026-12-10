import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center font-mono text-xs text-gulf/60">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
