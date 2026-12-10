"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";

type Profile = {
  id: number;
  full_name: string;
  email: string;
  role: "parent" | "teacher";
};

function redirectByRole(router: { replace: (path: string) => void }, profile: Profile) {
  if (profile.role === "teacher") {
    router.replace("/teacher");
  } else {
    router.replace("/parent");
  }
}

export default function SignUpPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const active = useRef(true);

  // Redirect users who are already logged in.
  useEffect(() => {
    let activeSession = true;

    async function checkSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) return;

        const profile = (await apiRequest("/profile/me/")) as Profile;

        if (activeSession) {
          redirectByRole(router, profile);
        }
      } catch {
        // No profile registered yet: let the user complete sign-up.
        console.error("Session check failed.");
      } finally {
        if (activeSession) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();

    return () => {
      activeSession = false;
    };
  }, [router]);

  useEffect(() => {
    return () => {
      active.current = false;
    };
  }, []);

  async function handleSignUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!active.current) return;

    if (!email.trim() || !password || !fullName.trim()) {
      setError("Please enter your full name, email and password.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        try {
          await apiRequest("/auth/register/", {
            method: "POST",
          });
        } catch (registerError) {
          const message =
            registerError instanceof Error
              ? registerError.message
              : "Unable to register your profile.";
          if (message !== "Profile is already registered for this account.") {
            throw new Error(message);
          }
        }

        setSuccess("Account created successfully. You are now signed in.");

        const profile = (await apiRequest("/profile/me/")) as Profile;

        if (active.current) {
          redirectByRole(router, profile);
        }

        return;
      }

      setSuccess(
        "Account created. A confirmation email has been sent to your address. " +
        "Please confirm your email, then log in."
      );
    } catch (err) {
      if (!active.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create account. Please try again."
      );
    } finally {
      if (active.current) {
        setLoading(false);
      }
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

        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10"></div>
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10"></div>
        <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl"></div>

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

        <div className="relative z-10 my-12 max-w-xl lg:my-0">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-white/10 px-4 py-2 text-sm font-medium text-emerald-100 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-green-400"></span>
            Connecting Schools and Families
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Create your account.
            <span className="mt-2 block text-emerald-300">
              Stay connected.
            </span>
          </h2>

          <p className="mt-6 max-w-lg text-base leading-8 text-emerald-100/80 sm:text-lg">
            Join ParentConnect to communicate privately with your
            child&rsquo;s teachers.
          </p>
        </div>

        <div className="relative z-10 border-t border-white/10 pt-6">
          <p className="text-sm text-emerald-100/70">
            Building stronger partnerships between schools and families.
          </p>
        </div>
      </section>

      {/* RIGHT SIDE - SIGN UP */}
      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 sm:px-12 lg:px-16">

        <div className="w-full max-w-md">

          <div className="mb-9">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
              Create an account
            </p>
            <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Join ParentConnect
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-500">
              Sign up to access your account and stay connected with your
              school community.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSignUp} className="space-y-6">

            <div>
              <label
                htmlFor="fullName"
                className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
              >
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Jane Doe"
                autoComplete="name"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
            </div>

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
                className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="new-password"
                required
                minLength={8}
                className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
              />
            </div>

            <div className="text-xs text-slate-500">
              Accounts are registered as a parent. Teacher accounts are
              provisioned and approved by a school administrator; the
              teacher role cannot be selected during sign-up.
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-700 px-5 py-4 text-sm sm:text-base font-bold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>

            <p className="mt-6 text-center text-sm text-slate-600">
              Already have an account?&nbsp;
              <a
                href="/login"
                className="font-bold text-emerald-700 hover:underline"
              >
                Sign in
              </a>
            </p>

          </form>

          <div className="mt-10 border-t border-slate-200 pt-6 text-center">
            <p className="text-xs text-slate-400">
              &copy; 2026 ParentConnect. All rights reserved.
            </p>
          </div>

        </div>

      </section>

    </main>
  );
}
