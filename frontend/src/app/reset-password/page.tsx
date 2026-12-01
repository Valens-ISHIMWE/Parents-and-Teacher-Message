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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function redirectByRole(profile: Profile) {
    if (profile.role === "teacher") {
      router.replace("/teacher");
    } else if (profile.role === "parent") {
      router.replace("/parent");
    } else {
      throw new Error("Your account role is not recognized.");
    }
  }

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
      <main className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-lg font-semibold text-emerald-800">
          Checking your account...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-2">

      {/* LEFT: BRANDING SECTION */}

      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-green-800 px-12 py-12 text-white lg:flex xl:px-20">

        {/* Decorative Background Elements */}

        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full border border-white/10" />

        <div className="absolute right-20 top-48 h-48 w-48 rounded-full bg-green-400/10 blur-3xl" />

        {/* Logo */}

        <div className="relative z-10 flex items-center gap-4">

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl font-black text-emerald-800 shadow-xl">
            P
          </div>

          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              ParentConnect
            </h1>

            <p className="mt-1 text-sm font-medium text-emerald-200">
              Parent-Teacher Messaging Board
            </p>
          </div>

        </div>

        {/* Main Message */}

        <div className="relative z-10 my-auto max-w-xl">

          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm font-semibold text-emerald-100">
            <span className="h-2 w-2 rounded-full bg-green-400" />
            Connecting Education Communities
          </div>

          <h2 className="text-5xl font-extrabold leading-tight tracking-tight xl:text-6xl">
            Better
            <span className="block text-green-300">
              Communication.
            </span>
            Brighter
            <span className="block text-green-300">
              Futures.
            </span>
          </h2>

          <p className="mt-7 max-w-lg text-lg leading-8 text-emerald-100">
            Bringing parents and teachers together to support
            student success through meaningful communication,
            collaboration and engagement.
          </p>

          {/* Feature Cards */}

          <div className="mt-12 grid grid-cols-2 gap-4">

            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">

              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-green-400/20 text-2xl">
                💬
              </div>

              <h3 className="text-base font-bold">
                Easy Communication
              </h3>

              <p className="mt-2 text-sm leading-6 text-emerald-100">
                Stay connected with teachers and parents.
              </p>

            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">

              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-green-400/20 text-2xl">
                🎓
              </div>

              <h3 className="text-base font-bold">
                Student Support
              </h3>

              <p className="mt-2 text-sm leading-6 text-emerald-100">
                Work together for better learning outcomes.
              </p>

            </div>

          </div>

        </div>

        {/* Bottom Branding */}

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-7 text-sm text-emerald-200">

          <p>© 2026 ParentConnect</p>

          <p>Connecting Schools and Families</p>

        </div>

      </section>

      {/* RIGHT: LOGIN SECTION */}

      <section className="flex min-h-screen items-center justify-center bg-gradient-to-br from-white via-green-50/50 to-emerald-50 px-5 py-12 sm:px-10 lg:px-12 xl:px-20">

        <div className="w-full max-w-lg">

          {/* Mobile Branding */}

          <div className="mb-10 text-center lg:hidden">

            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-800 text-3xl font-black text-white shadow-lg">
              P
            </div>

            <h1 className="text-3xl font-extrabold text-emerald-900">
              ParentConnect
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Parent-Teacher Messaging Board
            </p>

          </div>

          {/* Login Card */}

          <div className="rounded-3xl border border-emerald-100 bg-white p-7 shadow-2xl shadow-emerald-900/10 sm:p-10">

            {/* Heading */}

            <div className="mb-9">

              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-2xl text-emerald-800">
                👋
              </div>

              <p className="mb-3 text-sm font-bold uppercase tracking-widest text-emerald-700">
                Welcome to ParentConnect
              </p>

              <h2 className="text-4xl font-extrabold tracking-tight text-slate-900">
                Welcome Back!
              </h2>

              <p className="mt-3 text-base leading-7 text-slate-500">
                Sign in to your account and stay connected
                with your school community.
              </p>

            </div>

            {/* Error Message */}

            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
              >
                {error}
              </div>
            )}

            {/* Login Form */}

            <form onSubmit={handleLogin} className="space-y-7">

              {/* Email */}

              <div>

                <label
                  htmlFor="email"
                  className="mb-3 block text-base font-bold text-slate-800"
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
                  className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-5 py-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />

              </div>

              {/* Password */}

              <div>

                <div className="mb-3 flex items-center justify-between">

                  <label
                    htmlFor="password"
                    className="text-base font-bold text-slate-800"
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
                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-5 py-4 pr-20 text-base text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-700 transition hover:text-emerald-900"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>

                </div>

              </div>

              {/* Forgot Password */}

              <div className="flex justify-end">

                <a
                  href="/reset-password"
                  className="text-base font-bold text-emerald-700 transition hover:text-emerald-900 hover:underline"
                >
                  Forgot Password?
                </a>

              </div>

              {/* Sign In Button */}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-700 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In to ParentConnect"}
              </button>

            </form>

            {/* Security Information */}

            <div className="mt-9 border-t border-slate-100 pt-6">

              <div className="flex items-center justify-center gap-2 text-sm font-medium text-slate-500">

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 text-emerald-700"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>

                Secure authentication powered by Supabase.

              </div>

            </div>

          </div>

          {/* Copyright without personal footer */}

          <p className="mt-7 text-center text-sm text-slate-400">
            © 2026 ParentConnect. All rights reserved.
          </p>

        </div>

      </section>

    </main>
  );
}