"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BrandLogo from "@/components/BrandLogo";
import DashboardBackdrop from "@/components/DashboardBackdrop";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) { setError("Please enter your email address."); return; }
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/login`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, { redirectTo });
      if (resetError) throw resetError;
      setSuccess("If an account exists for this email, a password reset link has been sent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative isolate min-h-[100svh] bg-[#f4f7fb] px-4 py-10 sm:px-6">
      <DashboardBackdrop image="collab" />
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo size="md" />
        </Link>

        <div className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-700">Account access</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Reset password</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Enter your account email and we&apos;ll send a password reset link.</p>

          {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {success && <div role="status" className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">{success}</div>}

          <form onSubmit={handleReset} className="mt-7 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email address</label>
              <input id="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50" placeholder="you@example.com" />
            </div>
            <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-700 px-5 py-3.5 text-base font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            <Link href="/login" className="font-semibold text-blue-700 hover:text-blue-800">Back to sign in</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
