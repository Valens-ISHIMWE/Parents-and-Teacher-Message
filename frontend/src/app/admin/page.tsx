import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import DashboardBackdrop from "@/components/DashboardBackdrop";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api";
const adminUrl = apiBase.replace(/\/api\/?$/, "/admin/");

const items = [
  {
    title: "Create parent accounts",
    text: "Add name and email, set an initial password, and the parent signs in with that email and password.",
  },
  {
    title: "Create teacher accounts",
    text: "Create teacher profiles with the Teacher role and an initial password.",
  },
  {
    title: "Set up school data",
    text: "Create classes, students, parent-student links, and teacher-class assignments.",
  },
  {
    title: "Keep messaging safe",
    text: "The app still enforces class-based authorization on every message and thread request.",
  },
];

export default function AdminEntryPage() {
  return (
    <main className="relative isolate min-h-[100svh] bg-[#f4f7fb]">
      <DashboardBackdrop image="classroom" />
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <BrandLogo size="md" />
          </Link>
          <Link href="/login" className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            App sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to home
        </Link>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="flex flex-col rounded-3xl border border-slate-200/80 bg-white/90 p-6 backdrop-blur shadow-[0_8px_30px_-16px_rgba(15,23,42,0.18)] sm:p-8">
            <p className="inline-flex items-center self-start rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-800 ring-1 ring-blue-100">
              Administration
            </p>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Manage ParentConnect</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
              The admin area is used to create parent and teacher accounts, set up classes, link parents to students, and assign teachers to classes.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={adminUrl}
                className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                Open admin dashboard
              </a>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Go to app sign in
              </Link>
            </div>

            <p className="mt-4 text-sm text-slate-500">Admin sign-in uses your Django admin credentials.</p>

            <div className="relative mt-6 min-h-[11rem] flex-1 overflow-hidden rounded-2xl bg-slate-900" aria-hidden="true">
              <div className="absolute inset-0 bg-[url('/images/banner-admin.webp')] bg-cover bg-center" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-blue-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-2 p-4">
                {["Accounts", "Classes", "Students", "Assignments"].map((tag) => (
                  <span key={tag} className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur">{tag}</span>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-[0_8px_30px_-16px_rgba(15,23,42,0.18)] backdrop-blur sm:p-8">
            <h2 className="text-lg font-semibold text-slate-900">What admin can do</h2>
            <ul className="mt-5 space-y-3">
              {items.map((item) => (
                <li key={item.title} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{item.text}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
