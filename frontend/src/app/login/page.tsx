"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";

type Profile = {
  id: number;
  full_name: string;
  email: string;
  role: "parent" | "teacher";
};

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function redirectByRole(profile: Profile) {
    if (profile.role === "teacher") {
      router.replace("/teacher");
    } else if (profile.role === "parent") {
      router.replace("/parent");
    } else {
      throw new Error("Your account role is not recognized.");
    }
  }

  // Redirect users who are already logged in.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) return;

        const profile = (await apiRequest("/profile/me/")) as Profile;

        if (active) {
          redirectByRole(profile);
        }
      } catch (err) {
        console.error("Session check:", err);
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        throw loginError;
      }

      const profile = (await apiRequest("/profile/me/")) as Profile;

      redirectByRole(profile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600"></div>
          <p className="text-sm font-medium text-slate-600">
            Checking your account...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-2">

      {/* LEFT SIDE - BRANDING */}
      <section className="relative flex min-h-[380px] flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-green-800 px-7 py-10 text-white sm:px-12 sm:py-12 lg:min-h-screen lg:px-16 lg:py-14">

        {/* Decorative Background */}
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10"></div>
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10"></div>
        <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl"></div>

        {/* Brand */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl font-extrabold text-emerald-800 shadow-lg">
              P
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                ParentConnect
              </h1>
              <p className="text-xs font-medium tracking-wider text-emerald-200">
                EDUCATION COMMUNICATION PLATFORM
              </p>
            </div>
          </div>
        </div>

        {/* Main Message */}
        <div className="relative z-10 my-12 max-w-xl lg:my-0">

          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-white/10 px-4 py-2 text-sm font-medium text-emerald-100 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-green-400"></span>
            Connecting Schools and Families
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Better Communication.
            <span className="mt-2 block text-emerald-300">
              Brighter Futures.
            </span>
          </h2>

          <p className="mt-6 max-w-lg text-base leading-8 text-emerald-100/80 sm:text-lg">
            Bringing parents and teachers together through simple,
            secure, and effective communication to support every
            student's success.
          </p>

          {/* Features */}
          <div className="mt-10 grid gap-4 sm:grid-cols-2">

            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/20 text-2xl">
                ??
              </div>

              <h3 className="font-bold text-white">
                Easy Communication
              </h3>

              <p className="mt-2 text-sm leading-6 text-emerald-100/70">
                Stay connected with teachers and receive important
                updates.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/20 text-2xl">
                ??
              </div>

              <h3 className="font-bold text-white">
                Student Support
              </h3>

              <p className="mt-2 text-sm leading-6 text-emerald-100/70">
                Work together to encourage learning and student
                development.
              </p>
            </div>

          </div>
        </div>

        {/* Left Footer */}
        <div className="relative z-10 border-t border-white/10 pt-6">
          <p className="text-sm text-emerald-100/70">
            Building stronger partnerships between schools and families.
          </p>
        </div>

      </section>

      {/* RIGHT SIDE - LOGIN */}
      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 sm:px-12 lg:px-16">

        <div className="w-full max-w-md">

          {/* Mobile Brand */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-xl font-extrabold text-white">
              P
            </div>

            <h1 className="text-xl font-extrabold text-slate-900">
              ParentConnect
            </h1>
          </div>

          {/* Heading */}
          <div className="mb-9">
            <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-2xl text-emerald-700">
              
            </div>

            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
              Welcome to ParentConnect
            </p>

            <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Welcome Back!
            </h2>

            <p className="mt-4 text-base leading-7 text-slate-500">
              Sign in to access your account and stay connected
              with your school community.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-6">

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
              >
                Email Address
              </label>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-bold text-slate-700 sm:text-base"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 pr-20 text-base text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-sm sm:text-base font-semibold text-emerald-700 transition hover:text-emerald-900"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Forgot Password */}
            <div className="flex justify-end">
              <a
                href="/reset-password"
                className="text-sm sm:text-base font-bold text-emerald-700 transition hover:text-emerald-900 hover:underline"
              >
                Forgot Password?
              </a>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-700 px-5 py-4 text-sm sm:text-base font-bold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? "Signing in..." : "Sign In to ParentConnect"}
            </button>

          </form>

          {/* Security Information */}
          <div className="mt-8 flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
            <span className="text-lg text-emerald-700"></span>

            <p className="text-xs leading-6 text-slate-600">
              Your account is protected. Sign in securely to access
              your ParentConnect communication portal.
            </p>
          </div>

          {/* Copyright */}
          <div className="mt-10 border-t border-slate-200 pt-6 text-center">
            <p className="text-xs text-slate-400">
              © 2026 ParentConnect. All rights reserved.
            </p>
          </div>

        </div>

      </section>

    </main>
  );
}

