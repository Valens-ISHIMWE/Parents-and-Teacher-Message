"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";
import DashboardBackdrop from "@/components/DashboardBackdrop";
import DashboardBanner from "@/components/DashboardBanner";

type Profile = { id: number; full_name: string; email: string; role: "parent" | "teacher" };
type TeacherOption = { id: number; full_name: string };
type ChildOption = {
  id: number;
  full_name: string;
  admission_number: string;
  school_class: { id: number; name: string; academic_year: string };
  class_teachers: TeacherOption[];
};

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";
}

function Icon({ children, className = "h-4 w-4" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export default function NewConversationPage() {
  const router = useRouter();
  const [children, setChildren] = useState<ChildOption[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number | "">("");
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | "">("");
  const [subject, setSubject] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedChild = useMemo(() => children.find((c) => c.id === selectedChildId) ?? null, [children, selectedChildId]);
  const teachers = useMemo(() => selectedChild?.class_teachers ?? [], [selectedChild]);
  const selectedTeacher = useMemo(() => teachers.find((t) => t.id === selectedTeacherId) ?? null, [teachers, selectedTeacherId]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) { router.replace("/login"); return; }
        const me = (await apiRequest("/profile/me/")) as Profile;
        if (!active) return;
        if (me.role !== "parent") { router.replace(me.role === "teacher" ? "/teacher" : "/login"); return; }
        const data = await apiRequest("/parent/students/") as { students?: ChildOption[] };
        if (!active) return;
        const list = data.students ?? [];
        setChildren(list);
        if (list.length === 1) setSelectedChildId(list[0].id);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load your information.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [router]);

  function handleChildChange(id: number) {
    setSelectedChildId(id);
    setSelectedTeacherId("");
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!selectedChildId || !selectedTeacherId || !subject.trim()) {
      setError("Please select a child, select a teacher, and enter a subject.");
      return;
    }
    setSubmitting(true);
    try {
      const thread = await apiRequest("/threads/", {
        method: "POST",
        body: JSON.stringify({ student_id: selectedChildId, teacher_id: selectedTeacherId, subject: subject.trim() }),
      }) as { id: number };
      if (initialMessage.trim()) {
        await apiRequest(`/threads/${thread.id}/messages/`, { method: "POST", body: JSON.stringify({ body: initialMessage.trim() }) });
      }
      setSuccess("Conversation created. Redirecting...");
      router.push("/parent");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create conversation.");
    } finally {
      setSubmitting(false);
    }
  }

  const step = !selectedChild ? 1 : !selectedTeacher ? 2 : 3;

  return (
    <main className="relative isolate min-h-[100svh] bg-[#f3f6fb]">
      <DashboardBackdrop image="desk" />
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/parent" className="inline-flex items-center"><BrandLogo size="sm" /></Link>
            <div className="hidden h-7 w-px bg-slate-200 sm:block" />
            <p className="hidden text-sm font-medium text-slate-500 sm:block">New message</p>
          </div>
          <Link href="/parent" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Icon className="h-4 w-4"><path d="m15 18-6-6 6-6" /></Icon>
            <span className="hidden sm:inline">Back to dashboard</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5">
        <DashboardBanner
          image="/images/banner-parent.webp"
          position="center 40%"
          eyebrow="Parent dashboard"
          title="Start a new conversation"
          subtitle="Message a teacher assigned to your child&apos;s class."
          className="mb-4"
        >
          <div className="flex items-center gap-2 text-xs">
            {[
              { n: 1, label: "Child" },
              { n: 2, label: "Teacher" },
              { n: 3, label: "Message" },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center gap-2">
                <div className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${step >= s.n ? "bg-emerald-400 text-slate-900" : "bg-white/15 text-white/70 ring-1 ring-white/25"}`}>{s.n}</div>
                <span className={`hidden sm:inline ${step >= s.n ? "font-medium text-white" : "text-white/60"}`}>{s.label}</span>
                {i < 2 && <div className={`h-px w-5 sm:w-8 ${step > s.n ? "bg-emerald-300" : "bg-white/25"}`} />}
              </div>
            ))}
          </div>
        </DashboardBanner>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm backdrop-blur sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                  <Icon><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon>
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">1. Choose your child</h2>
                  <p className="text-xs text-slate-500">Select which child this conversation is about.</p>
                </div>
              </div>

              <div className="mt-4">
                {loading ? (
                  <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />)}</div>
                ) : children.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-semibold text-amber-900">No child is linked to this account yet.</p>
                    <p className="mt-1 text-sm text-amber-800">A school administrator needs to link your child before you can start a conversation.</p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {children.map((child) => {
                      const active = selectedChildId === child.id;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => handleChildChange(child.id)}
                          className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${active ? "border-emerald-300 bg-emerald-50 ring-2 ring-emerald-100" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}
                        >
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? "bg-emerald-600 text-white" : "bg-emerald-100 text-emerald-800"}`}>{initials(child.full_name)}</div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">{child.full_name}</p>
                            <p className="truncate text-xs text-slate-500">{child.school_class.name}</p>
                            <p className="truncate text-[11px] text-slate-400">{child.admission_number}</p>
                          </div>
                          <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white"}`}>
                            {active && <Icon className="h-3 w-3"><path d="m5 12 4 4 10-8" /></Icon>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className={`rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm backdrop-blur sm:p-5 ${!selectedChild ? "opacity-70" : ""}`}>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-100">
                  <Icon><path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="7" r="4" /></Icon>
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">2. Choose a teacher</h2>
                  <p className="text-xs text-slate-500">{selectedChild ? `Teachers assigned to ${selectedChild.school_class.name}.` : "Select a child first to see available teachers."}</p>
                </div>
              </div>

              <div className="mt-4">
                {!selectedChild ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Select a child above to continue.</div>
                ) : teachers.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">No teachers are assigned to {selectedChild.school_class.name} yet. Please contact the school administrator.</div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {teachers.map((teacher) => {
                      const active = selectedTeacherId === teacher.id;
                      return (
                        <button
                          key={teacher.id}
                          type="button"
                          onClick={() => { setSelectedTeacherId(teacher.id); setError(""); }}
                          className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-300 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}
                        >
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? "bg-blue-700 text-white" : "bg-blue-100 text-blue-700"}`}>{initials(teacher.full_name)}</div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">{teacher.full_name}</p>
                            <p className="truncate text-xs text-slate-500">Class teacher</p>
                          </div>
                          <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white"}`}>
                            {active && <Icon className="h-3 w-3"><path d="m5 12 4 4 10-8" /></Icon>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm backdrop-blur sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-100">
                  <Icon><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Icon>
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">3. Write your message</h2>
                  <p className="text-xs text-slate-500">Add a subject and an optional first message.</p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="subject" className="block text-sm font-medium text-slate-700">Subject <span className="text-red-500">*</span></label>
                  <input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} required placeholder="e.g. Homework question" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50" />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="message" className="block text-sm font-medium text-slate-700">First message <span className="font-normal text-slate-400">(optional)</span></label>
                    <span className="text-[11px] text-slate-400">{initialMessage.length}/5000</span>
                  </div>
                  <textarea id="message" value={initialMessage} onChange={(e) => setInitialMessage(e.target.value)} rows={5} maxLength={5000} placeholder="Write a clear message to the teacher..." className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50" />
                  <p className="mt-1.5 text-xs text-slate-500">Tip: include your child&apos;s name and the specific question or concern.</p>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <Link href="/parent" className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Cancel</Link>
                  <button type="submit" disabled={submitting || !selectedChildId || !selectedTeacherId || !subject.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">
                    <Icon>{submitting ? <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></> : <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>}</Icon>
                    {submitting ? "Creating..." : "Create conversation"}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm backdrop-blur sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Icon><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></Icon>
                </span>
                <h2 className="text-sm font-semibold text-slate-900">Preview</h2>
              </div>
              <div className="mt-4 space-y-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Child</p>
                  {selectedChild ? (
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800">{initials(selectedChild.full_name)}</div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{selectedChild.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{selectedChild.school_class.name}</p>
                      </div>
                    </div>
                  ) : <p className="mt-2 text-sm text-slate-400">Not selected</p>}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Teacher</p>
                  {selectedTeacher ? (
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700">{initials(selectedTeacher.full_name)}</div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{selectedTeacher.full_name}</p>
                        <p className="truncate text-xs text-slate-500">Assigned class teacher</p>
                      </div>
                    </div>
                  ) : <p className="mt-2 text-sm text-slate-400">Not selected</p>}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Subject</p>
                  <p className={`mt-2 text-sm ${subject.trim() ? "text-slate-900" : "text-slate-400"}`}>{subject.trim() || "Add a subject"}</p>
                </div>
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">Message preview</p>
                  <div className="mt-3 flex justify-end">
                    <div className="max-w-[92%] rounded-2xl rounded-br-md bg-blue-700 px-3 py-2 text-sm text-white shadow-sm">
                      <p className="whitespace-pre-wrap break-words leading-6">{initialMessage.trim() || "Your first message will appear here..."}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 ring-1 ring-emerald-100">
                  <Icon><path d="M12 22s8-4 8-10V7l-8-4-8 4v5c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></Icon>
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-900">Private & safe</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800">Only teachers assigned to your child&apos;s class can be selected. Messages are visible only to participants.</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
