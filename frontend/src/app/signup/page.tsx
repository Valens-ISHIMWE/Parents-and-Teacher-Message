"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo, { BrandMark } from "@/components/BrandLogo";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";

type Profile = { id: number; full_name: string; email: string; role: "parent" | "teacher" };

export default function SignUpPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const profile = (await apiRequest("/profile/me/")) as Profile;
        if (active) router.replace(profile.role === "teacher" ? "/teacher" : "/parent");
      } catch {
        /* allow signup */
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => { active = false; };
  }, [router]);

  async function handleSignUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail || !password) {
      setError("Please fill in your full name, email, and password.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: { data: { full_name: trimmedName } },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        try {
          await apiRequest("/auth/register/", { method: "POST" });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          if (!msg.toLowerCase().includes("already registered")) throw err;
        }
        await supabase.auth.signOut();
        setSuccess("Account created. Redirecting to sign in...");
        router.push(`/login?registered=1&email=${encodeURIComponent(trimmedEmail)}`);
        return;
      }

      setSuccess("Account created. Please confirm your email, then sign in.");
      router.push(`/login?registered=1&email=${encodeURIComponent(trimmedEmail)}&confirm=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[100svh] bg-[#f4f7fb] lg:h-[100svh] lg:overflow-hidden">
      <div className="grid min-h-[100svh] lg:h-full lg:grid-cols-2">
        <section className="relative hidden overflow-hidden bg-slate-900 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/images/auth-signup.webp')" }} aria-hidden="true" />
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(23,37,84,0.55)_0%,rgba(15,23,42,0.35)_40%,rgba(2,44,34,0.85)_100%)]" aria-hidden="true" />
          <div className="relative p-8">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="lg" tone="light" />
            </Link>
          </div>
          <div className="relative max-w-lg p-8 pb-10">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-100 ring-1 ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              For parents in Rwanda
            </p>
            <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">Stay close to your child&apos;s learning journey.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-100/85">Create your account and communicate directly with teachers in a safe, school-connected space.</p>
          </div>
        </section>

        <section className="flex items-center justify-center px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
          <div className="w-full max-w-[430px]">
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)]">
              <div className="relative h-24 sm:h-28 lg:hidden">
                <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/images/auth-signup.webp')" }} aria-hidden="true" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-blue-950/45 to-blue-900/20" aria-hidden="true" />
                <div className="relative flex h-full items-end justify-between p-4">
                  <Link href="/" className="inline-flex items-center gap-2">
                    <BrandMark className="h-8 w-8 rounded-lg" />
                    <span className="text-sm font-bold text-white">ParentConnect</span>
                  </Link>
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white ring-1 ring-white/20 backdrop-blur">Parent account</span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="hidden items-center justify-between gap-3 lg:flex">
                  <Link href="/" className="inline-flex items-center">
                    <BrandLogo size="sm" />
                  </Link>
                  <Link href="/" className="text-xs font-medium text-slate-500 hover:text-slate-900">Home</Link>
                </div>

                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-700 lg:mt-5">Parent account</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Create your account</h1>
                <p className="mt-1.5 text-sm text-slate-600">Use your email and password to get started.</p>

                {checkingSession && <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600" aria-live="polite">Checking your session...</p>}
                {error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>}
                {success && <div role="status" className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-sm text-blue-800">{success}</div>}

                <form onSubmit={handleSignUp} className="mt-4 space-y-3.5" noValidate>
                  <div>
                    <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">Full name</label>
                    <input id="fullName" name="fullName" type="text" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={loading} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50" placeholder="Your full name" />
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email address</label>
                    <input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50" placeholder="you@example.com" />
                  </div>
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-slate-700">Password</label>
                    <div className="relative mt-1.5">
                      <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} disabled={loading} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-14 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50" placeholder="At least 8 characters" />
                      <button type="button" onClick={() => setShowPassword((v) => !v)} disabled={loading} aria-pressed={showPassword} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-1 py-1 text-xs font-semibold text-blue-700 hover:text-blue-800 disabled:opacity-60">{showPassword ? "Hide" : "Show"}</button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">Use at least 8 characters.</p>
                  </div>

                  <button type="submit" disabled={loading || checkingSession} className="w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">
                    {loading ? "Creating account..." : "Create account"}
                  </button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-600">
                  Already have an account? <Link href="/login" className="font-semibold text-blue-700 hover:text-blue-800">Sign in</Link>
                </p>
              </div>
            </div>

            <p className="mt-3 text-center text-[11px] text-slate-500">Teachers are added by the school administrator.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
