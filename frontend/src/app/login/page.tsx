"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo, { BrandMark } from "@/components/BrandLogo";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";

type Profile = { id: number; full_name: string; email: string; role: "parent" | "teacher" };

function redirectByRole(router: ReturnType<typeof useRouter>, profile: Profile) {
  router.replace(profile.role === "teacher" ? "/teacher" : "/parent");
}

function getErrorMessage(err: unknown) {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return "Unable to sign in. Please try again.";
}

export default function LoginPage() {
  const router = useRouter();
  const mountedRef = useRef(true);
  const [email, setEmail] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("email") || "";
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(supabaseConfigured);
  const [error, setError] = useState("");
  const [info] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    if (!params.get("registered")) return "";
    return params.get("confirm") === "1"
      ? "Account created. Please confirm your email address, then sign in."
      : "Account created successfully. Please sign in with your email and password.";
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!supabaseConfigured) return;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) return;
        const profile = (await apiRequest("/profile/me/")) as Profile;
        if (active && mountedRef.current) redirectByRole(router, profile);
      } catch {
        /* no active app session */
      } finally {
        if (active && mountedRef.current) setCheckingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError("");

    if (!supabaseConfigured) {
      setError(
        "App is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local, then restart the dev server.",
      );
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (loginError) throw loginError;
      if (!data.session) {
        throw new Error("Sign-in did not create a session. Please try again.");
      }

      let profile: Profile;
      try {
        profile = (await apiRequest("/profile/me/")) as Profile;
      } catch (profileError) {
        const message = getErrorMessage(profileError);
        if (message.toLowerCase().includes("profile has not been registered")) {
          try {
            await apiRequest("/auth/register/", { method: "POST" });
            profile = (await apiRequest("/profile/me/")) as Profile;
          } catch (regErr) {
            const regMsg = getErrorMessage(regErr);
            if (regMsg.toLowerCase().includes("already registered")) {
              profile = (await apiRequest("/profile/me/")) as Profile;
            } else {
              await supabase.auth.signOut();
              throw regErr;
            }
          }
        } else {
          await supabase.auth.signOut();
          throw profileError;
        }
      }

      redirectByRole(router, profile);
    } catch (err) {
      if (mountedRef.current) {
        const message = getErrorMessage(err);
        const lower = message.toLowerCase();
        if (lower.includes("email not confirmed")) {
          setError("Email not confirmed. Please open the confirmation link sent to your email, then sign in.");
        } else if (lower.includes("invalid login credentials")) {
          setError("Incorrect email or password. If you just signed up, confirm your email first.");
        } else {
          setError(message);
        }
        setLoading(false);
      }
    }
  }

  return (
    <main className="min-h-[100svh] bg-[#f4f7fb] lg:h-[100svh] lg:overflow-hidden">
      <div className="grid min-h-[100svh] lg:h-full lg:grid-cols-2">
        <section className="relative hidden overflow-hidden bg-slate-900 lg:flex lg:flex-col lg:justify-between">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage:
                "url('/images/auth-login.webp')",
            }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(23,37,84,0.55)_0%,rgba(15,23,42,0.35)_40%,rgba(2,44,34,0.85)_100%)]" aria-hidden="true" />
          <div className="relative p-8">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="lg" tone="light" />
            </Link>
          </div>
          <div className="relative max-w-lg p-8 pb-10">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-100 ring-1 ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Built for Rwandan schools
            </p>
            <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
              Connecting parents and teachers for every learner.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-100/85">
              A private, trusted space where families and teachers communicate clearly and support students together.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
          <div className="w-full max-w-[430px]">
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)]">
              <div className="relative h-28 sm:h-32 lg:hidden">
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: "url('/images/auth-login.webp')" }}
                  aria-hidden="true"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-blue-950/45 to-blue-900/20" aria-hidden="true" />
                <div className="relative flex h-full items-end justify-between p-4">
                  <Link href="/" className="inline-flex items-center gap-2">
                    <BrandMark className="h-8 w-8 rounded-lg" />
                    <span className="text-sm font-bold text-white">ParentConnect</span>
                  </Link>
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white ring-1 ring-white/20 backdrop-blur">Rwandan schools</span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="hidden items-center justify-between gap-3 lg:flex">
                  <Link href="/" className="inline-flex items-center">
                    <BrandLogo size="sm" />
                  </Link>
                  <Link href="/" className="text-xs font-medium text-slate-500 hover:text-slate-900">Home</Link>
                </div>

                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-700 lg:mt-5">Sign in</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
                <p className="mt-1.5 text-sm text-slate-600">Sign in to message your child&apos;s teachers.</p>

                {!supabaseConfigured && (
                  <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">
                    Missing Supabase config in <code className="font-mono">frontend/.env.local</code>. Restart dev server after adding keys.
                  </div>
                )}
                {checkingSession && (
                  <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600" aria-live="polite">Checking your session...</p>
                )}
                {info && (
                  <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{info}</div>
                )}
                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>
                )}

                <form onSubmit={handleLogin} className="mt-4 space-y-4" noValidate>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email address</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50"
                      placeholder="you@example.com"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="password" className="block text-sm font-medium text-slate-700">Password</label>
                      <Link href="/reset-password" className="text-xs font-medium text-blue-700 hover:text-blue-800">Forgot password?</Link>
                    </div>
                    <div className="relative mt-1.5">
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-14 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50"
                        placeholder="Enter your password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        disabled={loading}
                        aria-pressed={showPassword}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-1 py-1 text-xs font-semibold text-blue-700 hover:text-blue-800 disabled:opacity-60"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || checkingSession}
                    className="w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Signing in..." : "Sign in"}
                  </button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-600">
                  Don&apos;t have an account?{" "}
                  <Link href="/signup" className="font-semibold text-blue-700 hover:text-blue-800">Create parent account</Link>
                </p>
              </div>
            </div>

            <p className="mt-3 text-center text-[11px] text-slate-500">Private access for parents and teachers.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
