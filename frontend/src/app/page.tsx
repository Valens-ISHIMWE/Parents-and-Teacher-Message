import Link from "next/link";
import BrandLogo, { BrandMark } from "@/components/BrandLogo";

const highlights = [
  {
    title: "Private by default",
    text: "Only the parent and the assigned teacher in a conversation can read or send messages.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        <path d="M7 10V7.8a5 5 0 0 1 10 0V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  },
  {
    title: "Class-authorized",
    text: "Parents can only contact teachers assigned to their child’s class.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        <path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 3 19 6v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
    tone: "bg-blue-50 text-blue-700 ring-blue-100",
  },
  {
    title: "Simple & real-time",
    text: "A focused inbox and chat view, with new messages appearing as they arrive.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
    tone: "bg-amber-50 text-amber-700 ring-amber-100",
  },
];

const steps = [
  { label: "01", title: "Sign in", text: "Parents and teachers use their registered email and password." },
  { label: "02", title: "Choose the right contact", text: "Parents see only teachers assigned to their child’s class." },
  { label: "03", title: "Message with confidence", text: "Keep school communication clear, private, and in one place." },
];

export default function Home() {
  return (
    <div className="relative min-h-[100svh] overflow-x-clip bg-[#f4f7fb] text-slate-900">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(rgba(30,64,175,0.06)_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 shadow-[0_1px_12px_-6px_rgba(15,23,42,0.15)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Primary">
            <a href="#features" className="transition hover:text-slate-900">Features</a>
            <a href="#how-it-works" className="transition hover:text-slate-900">How it works</a>
            <Link href="/admin" className="transition hover:text-slate-900">Admin</Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="relative">
        <section className="relative isolate overflow-hidden">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-[url('/images/hero-classroom.webp')] bg-cover bg-[center_30%]" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(244,247,251,0.94)_0%,rgba(244,247,251,0.82)_34%,rgba(244,247,251,0.30)_60%,rgba(244,247,251,0.05)_100%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(234,242,255,0.30)_0%,rgba(244,247,251,0)_40%,rgba(244,247,251,0.15)_80%,rgba(244,247,251,0.95)_100%)]" />
            <div className="absolute inset-0 bg-[#f4f7fb]/55 lg:hidden" />
            <div className="absolute -top-20 right-[-4rem] h-72 w-72 rounded-full bg-blue-200/35 blur-3xl sm:h-96 sm:w-96" />
            <div className="absolute top-24 left-[8%] h-52 w-52 rounded-full bg-emerald-100/50 blur-3xl" />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#f4f7fb] to-transparent" />
          </div>

          <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-7 pt-5 sm:px-6 sm:pb-9 sm:pt-7 lg:grid-cols-[1.02fr_0.98fr] lg:items-start lg:gap-8 lg:px-8 lg:pb-10 lg:pt-6">
            <div className="max-w-2xl pt-1 lg:pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/85 px-3 py-1.5 text-xs font-semibold tracking-wide text-blue-800 shadow-sm backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Built for Rwandan schools
                </p>
                <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[9px] font-bold text-white">✓</span>
                  Safe & private
                </p>
              </div>

              <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.06]">
                Parent-teacher
                <span className="block text-blue-700">communication, made clear.</span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-[17px]">
                A private messaging space where parents and teachers support every learner through clear, class-authorized communication.
              </p>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-6 py-3 text-base font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100"
                >
                  Create parent account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white/90 px-6 py-3 text-base font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-white focus:outline-none focus:ring-4 focus:ring-slate-100"
                >
                  Sign in
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.2 7.25a1 1 0 0 1-1.42 0l-3.2-3.2a1 1 0 1 1 1.42-1.415l2.49 2.49 6.49-6.535a1 1 0 0 1 1.414-.004Z" clipRule="evenodd" />
                  </svg>
                  <span>Private</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.2 7.25a1 1 0 0 1-1.42 0l-3.2-3.2a1 1 0 1 1 1.42-1.415l2.49 2.49 6.49-6.535a1 1 0 0 1 1.414-.004Z" clipRule="evenodd" />
                  </svg>
                  <span>Class-authorized</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.2 7.25a1 1 0 0 1-1.42 0l-3.2-3.2a1 1 0 1 1 1.42-1.415l2.49 2.49 6.49-6.535a1 1 0 0 1 1.414-.004Z" clipRule="evenodd" />
                  </svg>
                  <span>Real-time</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2.5 max-w-[420px]">
                <div className="group overflow-hidden rounded-xl border border-white/80 bg-white/80 shadow-sm backdrop-blur">
                  <div className="h-14 bg-[url('/images/learning-teacher.webp')] bg-cover bg-center transition duration-300 group-hover:scale-[1.02] sm:h-16" />
                  <p className="px-2 py-1.5 text-[10px] font-medium text-slate-600">Classroom</p>
                </div>
                <div className="group overflow-hidden rounded-xl border border-white/80 bg-white/80 shadow-sm backdrop-blur">
                  <div className="h-14 bg-[url('/images/learning-kids.webp')] bg-cover bg-center transition duration-300 group-hover:scale-[1.02] sm:h-16" />
                  <p className="px-2 py-1.5 text-[10px] font-medium text-slate-600">Learning</p>
                </div>
                <div className="group overflow-hidden rounded-xl border border-white/80 bg-white/80 shadow-sm backdrop-blur">
                  <div className="h-14 bg-[url('/images/learning-together.webp')] bg-cover bg-center transition duration-300 group-hover:scale-[1.02] sm:h-16" />
                  <p className="px-2 py-1.5 text-[10px] font-medium text-slate-600">Parents & teachers</p>
                </div>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
              <div className="absolute -inset-3 -z-10 rounded-[2rem] bg-gradient-to-br from-blue-200/40 via-white/40 to-emerald-100/40 blur-xl" />
              <div className="overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-[#f3f6fb]/95 p-2.5 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.35)] backdrop-blur sm:p-3" aria-label="Preview of the ParentConnect parent dashboard">
                {/* App header, as in the parent dashboard */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandMark className="h-7 w-7 rounded-lg" />
                    <div className="hidden h-6 w-px bg-slate-200 sm:block" />
                    <div className="min-w-0">
                      <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-100">Parent</span>
                      <p className="truncate text-[10px] text-slate-500">Uwase Diane</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-3 w-3" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    New message
                  </span>
                </div>

                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[190px_minmax(0,1fr)]">
                  {/* Conversation list */}
                  <div className="hidden flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm sm:flex">
                    <div className="border-b border-slate-100 p-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                          </span>
                          <p className="text-xs font-semibold text-slate-900">Messages</p>
                        </div>
                        <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">3</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px] text-slate-400">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
                        Search teacher or subject...
                      </div>
                    </div>
                    <ul className="space-y-0.5 p-1.5">
                      {[
                        { i: "MK", name: "Ms. Kamanzi", subject: "Mathematics", student: "Amina · P6 Blue", time: "10:24", active: true },
                        { i: "JT", name: "Mr. Tumwine", subject: "English", student: "Amina · P6 Blue", time: "Mon" },
                        { i: "GN", name: "Mrs. Nyiraneza", subject: "Science", student: "Eric · P3 Green", time: "Fri" },
                      ].map((t) => (
                        <li key={t.i} className={`flex items-start gap-2 rounded-lg px-2 py-2 ${t.active ? "bg-blue-50 ring-1 ring-blue-100" : ""}`}>
                          <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${t.active ? "bg-blue-700 text-white" : "bg-blue-100 text-blue-700"}`}>
                            {t.i}
                            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px] border-white bg-emerald-500" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-1">
                              <span className="truncate text-[11px] font-semibold text-slate-900">{t.name}</span>
                              <span className="shrink-0 text-[9px] text-slate-400">{t.time}</span>
                            </span>
                            <span className="block truncate text-[10px] text-slate-600">{t.subject}</span>
                            <span className="block truncate text-[9px] text-slate-400">{t.student}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Open conversation */}
                  <div className="flex min-h-[300px] flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm sm:min-h-[330px]">
                    <div className="flex items-center gap-2.5 border-b border-slate-100 px-3 py-2.5">
                      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                        MK
                        <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border-[1.5px] border-white bg-emerald-500" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-slate-900">Ms. Kamanzi</p>
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600">Teacher</span>
                        </div>
                        <p className="truncate text-[10px] text-slate-500">Mathematics <span className="text-slate-300">·</span> Amina Uwase</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-100">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Active
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5 bg-[#f7f9fc] px-3 py-3">
                      <div className="flex justify-start">
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-3 py-2 shadow-sm">
                          <p className="mb-0.5 flex gap-2 text-[10px] text-slate-500"><span className="font-semibold">Ms. Kamanzi</span><span className="text-slate-400">10:12</span></p>
                          <p className="text-[12px] leading-5 text-slate-900">Hello! Amina did very well in today&apos;s maths quiz. I&apos;ve shared this week&apos;s homework.</p>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-blue-700 px-3 py-2 text-white shadow-sm">
                          <p className="mb-0.5 flex gap-2 text-[10px] text-blue-100/90"><span className="font-semibold">You</span><span className="text-blue-100/70">10:20</span></p>
                          <p className="text-[12px] leading-5">Thank you, teacher. I&apos;ll make sure she completes it this evening.</p>
                        </div>
                      </div>
                      <div className="flex justify-start">
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-3 py-2 shadow-sm">
                          <p className="mb-0.5 flex gap-2 text-[10px] text-slate-500"><span className="font-semibold">Ms. Kamanzi</span><span className="text-slate-400">10:24</span></p>
                          <p className="text-[12px] leading-5 text-slate-900">Perfect. Feel free to message me if you have any questions.</p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 bg-white p-2.5">
                      <div className="flex items-end gap-2">
                        <div className="flex h-9 flex-1 items-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-[11px] text-slate-400">Type your message...</div>
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-[11px] font-semibold text-white shadow-sm">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
                          Send
                        </span>
                      </div>
                      <p className="mt-1.5 text-[9px] text-slate-400">Enter to send <span className="text-slate-300">·</span> Shift+Enter for new line</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="relative isolate overflow-hidden border-y border-slate-200/70 bg-white">
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
            <div className="absolute inset-0 bg-[url('/images/dashboard-desk.webp')] bg-cover bg-center opacity-[0.14]" />
            <div className="absolute inset-0 bg-gradient-to-b from-white/90 via-white/60 to-white/90" />
            <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-blue-100/50 blur-3xl" />
          </div>
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-700">Why ParentConnect</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Everything needed for clear school communication.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Designed around the real relationship between a parent, a teacher, and a student with the right access controls built in.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {highlights.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-sm backdrop-blur shadow-slate-900/[0.03]"
                >
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${item.tone ?? "bg-blue-50 text-blue-700 ring-blue-100"}`}>
                    {item.icon}
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-700">How it works</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Simple for families. Safe for schools.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Parents create their own accounts. Teachers are provisioned by the school administrator, and messaging access follows class assignments.
              </p>
              <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
                <p className="text-sm font-semibold text-emerald-900">For school administrators</p>
                <p className="mt-2 text-sm leading-6 text-blue-800/90">
                  Manage users, classes, and teacher assignments from the admin area.
                </p>
                <Link href="/admin" className="mt-4 inline-flex text-sm font-semibold text-blue-800 underline decoration-blue-300 underline-offset-4 hover:text-emerald-900">
                  Go to admin access
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              {steps.map((step) => (
                <div key={step.label} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                    {step.label}
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-slate-900 px-6 py-10 text-white shadow-xl shadow-slate-900/10 sm:px-10 sm:py-12">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-0 bg-[url('/images/cta-students.webp')] bg-cover bg-center" />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-blue-950/70" />
              <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
              <div className="absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-blue-400/10 blur-3xl" />
            </div>
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-300">Get started</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Ready to connect parents and teachers?</h2>
                <p className="mt-4 text-base leading-7 text-slate-300">
                  Create a parent account or sign in to continue the conversation.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-xl bg-blue-500 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-emerald-400 focus:outline-none focus:ring-4 focus:ring-emerald-400/30"
                >
                  Create parent account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-white/10 focus:outline-none focus:ring-4 focus:ring-white/10"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8 rounded-lg" />
            <div>
              <p className="text-sm font-semibold text-slate-900">ParentConnect</p>
              <p className="text-xs text-slate-500">Parent–Teacher Messaging Board</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
            <Link href="/login" className="hover:text-slate-900">Sign in</Link>
            <Link href="/signup" className="hover:text-slate-900">Create account</Link>
            <Link href="/admin" className="hover:text-slate-900">Admin</Link>
          </div>
          <p className="text-xs font-medium text-slate-500">ISHIMWE VALENS &middot; 223003261</p>
        </div>
      </footer>
    </div>
  );
}
