"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";
import DashboardBackdrop from "@/components/DashboardBackdrop";
import DashboardBanner from "@/components/DashboardBanner";

type Profile = { id: number; full_name: string; email: string; role: "parent" | "teacher" };
type ApiMessage = { id: number; thread: number; sender: number; sender_name: string; body: string; created_at: string };
type ApiThread = { id: number; parent: number; parent_name: string; teacher: number; teacher_name: string; student: number; student_name: string; subject: string; updated_at: string };
type StudentRow = { id: number; full_name: string; admission_number: string; school_class: { id: number; name: string; academic_year: string } | null; parent_names: string[] };
type TeacherStudentsResponse = { teacher_name: string; total_students: number; students: StudentRow[] };

function formatTime(value: string) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function initials(name: string) { return name.split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?"; }
function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown[] }).results)) return (data as { results: T[] }).results;
  return [];
}
function Icon({ children, className = "h-4 w-4" }: { children: React.ReactNode; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}
function ThreadSkeleton() {
  return <div className="space-y-1 p-2">{[0,1,2,3].map((i)=>(<div key={i} className="flex items-center gap-3 rounded-xl p-2.5"><div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200" /><div className="min-w-0 flex-1 space-y-1.5"><div className="h-3 w-28 animate-pulse rounded bg-slate-200" /><div className="h-3 w-36 animate-pulse rounded bg-slate-100" /></div></div>))}</div>;
}
function MessagesSkeleton() {
  return <div className="space-y-3 px-4 py-4"><div className="flex justify-start"><div className="h-16 w-60 max-w-[75%] animate-pulse rounded-2xl rounded-bl-md bg-white ring-1 ring-slate-200/70" /></div><div className="flex justify-end"><div className="h-14 w-48 max-w-[75%] animate-pulse rounded-2xl rounded-br-md bg-blue-100" /></div><div className="flex justify-start"><div className="h-20 w-72 max-w-[75%] animate-pulse rounded-2xl rounded-bl-md bg-white ring-1 ring-slate-200/70" /></div></div>;
}
function StudentsSkeleton() {
  return <div className="divide-y divide-slate-100">{[0,1,2,3,4].map((i)=>(<div key={i} className="flex items-center gap-4 px-5 py-3.5"><div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" /><div className="h-4 w-36 animate-pulse rounded bg-slate-200" /><div className="hidden h-4 w-20 animate-pulse rounded bg-slate-100 sm:block" /><div className="hidden h-4 w-28 animate-pulse rounded bg-slate-100 md:block" /><div className="ml-auto h-6 w-24 animate-pulse rounded-full bg-slate-100" /></div>))}</div>;
}

export default function TeacherPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [threads, setThreads] = useState<ApiThread[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [messageText, setMessageText] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"messages" | "students">("messages");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [studentQuery, setStudentQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [notice, setNotice] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const selectedThread = useMemo(() => threads.find((t) => t.id === selectedId) ?? null, [threads, selectedId]);
  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => [t.parent_name, t.subject, t.student_name].some((v) => v.toLowerCase().includes(q)));
  }, [threads, query]);
  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => [s.full_name, s.admission_number, s.school_class?.name || "", s.school_class?.academic_year || "", ...s.parent_names].some((v) => v.toLowerCase().includes(q)));
  }, [students, studentQuery]);
  const classes = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of students) if (s.school_class) map.set(s.school_class.id, `${s.school_class.name} (${s.school_class.academic_year})`);
    return Array.from(map.values()).sort();
  }, [students]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) { router.replace("/login"); return; }
        const me = (await apiRequest("/profile/me/")) as Profile;
        if (!active) return;
        if (me.role !== "teacher") { router.replace(me.role === "parent" ? "/parent" : "/login"); return; }
        setProfile(me);
        const list = unwrapList<ApiThread>(await apiRequest("/threads/"));
        if (!active) return;
        setThreads(list);
        setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? null)));
      } catch (e) {
        if (!active) return;
        const status = (e as { status?: number })?.status;
        if (status === 401) { await supabase.auth.signOut().catch(() => undefined); router.replace("/login"); return; }
        setError(e instanceof Error && e.message ? e.message : "Unable to load conversations.");
      }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    (async () => {
      setStudentsLoading(true); setStudentsError("");
      try {
        const data = (await apiRequest("/teacher/students/")) as TeacherStudentsResponse;
        if (active) { setStudents(Array.isArray(data?.students) ? data.students : []); setStudentsLoaded(true); }
      } catch (e) { if (active) setStudentsError(e instanceof Error ? e.message : "Unable to load students."); }
      finally { if (active) setStudentsLoading(false); }
    })();
    return () => { active = false; };
  }, [profile]);

  useEffect(() => {
    if (!selectedId || !profile) return;
    let active = true;
    (async () => {
      setMessagesLoading(true); setMessageError("");
      try { const data = await apiRequest(`/threads/${selectedId}/messages/`); if (active) setMessages(unwrapList<ApiMessage>(data)); }
      catch (e) { if (active) setMessageError(e instanceof Error ? e.message : "Unable to load messages."); }
      finally { if (active) setMessagesLoading(false); }
    })();
    return () => { active = false; };
  }, [selectedId, profile]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, selectedId]);

  useEffect(() => {
    if (!selectedId || !profile) return;
    const channel = supabase.channel(`teacher-thread-${selectedId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messaging_message", filter: `thread_id=eq.${selectedId}` }, async () => {
        try {
          const [msgData, threadData] = await Promise.all([apiRequest(`/threads/${selectedId}/messages/`), apiRequest("/threads/")]);
          setMessages(unwrapList<ApiMessage>(msgData)); setThreads(unwrapList<ApiThread>(threadData));
        } catch { /* ignore */ }
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [selectedId, profile]);

  async function refreshThreads(keepId?: number) { const list = unwrapList<ApiThread>(await apiRequest("/threads/")); setThreads(list); if (keepId) setSelectedId(keepId); }
  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const body = messageText.trim();
    if (!selectedId || !body || sending) return;
    setSending(true); setMessageError(""); setNotice("");
    try {
      const saved = (await apiRequest(`/threads/${selectedId}/messages/`, { method: "POST", body: JSON.stringify({ body }) })) as ApiMessage;
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      setMessageText(""); setNotice("Sent."); await refreshThreads(selectedId);
    } catch (err) { setMessageError(err instanceof Error ? err.message : "Unable to send message."); }
    finally { setSending(false); }
  }
  async function handleLogout() { await supabase.auth.signOut(); router.replace("/login"); }
  function openThread(id: number) { setSelectedId(id); setMobileShowChat(true); setNotice(""); setMessageError(""); }

  return (
    <main className="relative isolate min-h-[100svh] bg-[#f3f6fb]">
      <DashboardBackdrop image="classroom" />
      <div className="mx-auto max-w-[1520px] px-3 py-3 sm:px-4 sm:py-4">
        <header className="sticky top-3 z-20 mb-3 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size="md" />
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">Teacher</span>
              </div>
              {loading ? <div className="mt-1 h-3.5 w-28 animate-pulse rounded bg-slate-200" /> : <p className="truncate text-xs text-slate-500">{profile?.full_name || "Teacher dashboard"}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button onClick={() => setView("messages")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${view === "messages" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                <Icon className="h-4 w-4"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon><span className="hidden sm:inline">Messages</span>
              </button>
              <button onClick={() => { setView("students"); setMobileShowChat(false); }} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${view === "students" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                <Icon className="h-4 w-4"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon><span className="hidden sm:inline">My students</span>
              </button>
            </div>
            <button onClick={handleLogout} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <Icon className="h-4 w-4 text-slate-500"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></Icon><span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        {error && <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <div className="mb-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <DashboardBanner image="/images/banner-teacher.webp" position="center 30%" eyebrow="Teacher dashboard" className="sm:col-span-3 lg:col-span-1" title={loading ? "Welcome back" : `Welcome back, ${(profile?.full_name || "Teacher").split(" ")[0]}`} subtitle="Keep families informed about every learner." />
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100"><Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></div>
            <div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Conversations</p>{loading ? <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200" /> : <p className="text-xl font-bold tracking-tight text-slate-900">{threads.length}</p>}</div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"><Icon className="h-5 w-5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon></div>
            <div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">My students</p>{studentsLoading && !studentsLoaded ? <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200" /> : <p className="text-xl font-bold tracking-tight text-slate-900">{students.length}</p>}</div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100"><Icon className="h-5 w-5"><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></Icon></div>
            <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">My classes</p>{studentsLoading && !studentsLoaded ? <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200" /> : <p className="text-xl font-bold tracking-tight text-slate-900">{classes.length}</p>}<p className="truncate text-[11px] text-slate-500" title={classes.join(", ")}>{classes.length ? classes.join(", ") : (studentsLoaded ? "No classes assigned" : "Loading...")}</p></div>
          </div>
        </div>

        {view === "students" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm backdrop-blur">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></Icon></span><h2 className="text-base font-semibold text-slate-900">Students in my classes</h2></div>
                <p className="mt-1 text-sm text-slate-500">Students assigned to classes you teach, with linked parents.</p>
              </div>
              <div className="w-full sm:max-w-xs">
                <label htmlFor="student-search" className="sr-only">Search students</label>
                <div className="relative">
                  <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
                  <input id="student-search" value={studentQuery} onChange={(e) => setStudentQuery(e.target.value)} placeholder="Search student, class, parent..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50" />
                </div>
              </div>
            </div>
            {studentsError && <div role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{studentsError}</div>}
            {studentsLoading && !studentsLoaded ? (
              <div><div className="flex items-center gap-2 px-5 py-4 text-sm text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />Loading students...</div><StudentsSkeleton /></div>
            ) : filteredStudents.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><Icon className="h-5 w-5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></Icon></div>
                <p className="mt-3 text-sm font-semibold text-slate-900">{students.length === 0 ? "No students found" : "No matches found"}</p>
                <p className="mt-1 text-sm text-slate-500">{students.length === 0 ? "Students will appear here when your classes have enrolled students." : "Try a different search."}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                    <tr><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Admission no.</th><th className="px-5 py-3 font-semibold">Class</th><th className="px-5 py-3 font-semibold">Parents</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id} className="align-top hover:bg-blue-50/30">
                        <td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{initials(s.full_name)}</div><span className="font-medium text-slate-900">{s.full_name}</span></div></td>
                        <td className="px-5 py-3.5 text-slate-600">{s.admission_number}</td>
                        <td className="px-5 py-3.5 text-slate-600">{s.school_class ? <span><span className="font-medium text-slate-800">{s.school_class.name}</span><span className="text-slate-400"> · </span><span>{s.school_class.academic_year}</span></span> : "—"}</td>
                        <td className="px-5 py-3.5 text-slate-600">{s.parent_names.length ? <div className="flex flex-wrap gap-1.5">{s.parent_names.map((name, i) => <span key={`${s.id}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-100"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{name}</span>)}</div> : <span className="text-slate-400">No parent linked</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
          <div className="grid gap-3 lg:h-[calc(100svh-14rem)] lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
            <aside className={`flex h-[min(72svh,44rem)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm backdrop-blur lg:h-auto lg:min-h-0 ${mobileShowChat ? "hidden lg:flex" : "flex"}`}>
              <div className="border-b border-slate-100 px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><Icon className="h-4 w-4"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></span><h2 className="text-sm font-semibold text-slate-900">Parent conversations</h2></div>
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">{loading ? "..." : threads.length}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Messages from parents of your students</p>
                <div className="relative mt-3">
                  <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search parent or subject..." disabled={loading} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 disabled:opacity-70" />
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {loading ? <ThreadSkeleton /> : filteredThreads.length === 0 ? (
                  <div className="px-5 py-10 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></div><p className="mt-3 text-sm font-semibold text-slate-900">{threads.length === 0 ? "No conversations yet" : "No matches found"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{threads.length === 0 ? "When a parent starts a conversation, it will appear here." : "Try a different search."}</p></div>
                ) : (
                  <ul className="space-y-1 p-2">{filteredThreads.map((t) => { const active = selectedId === t.id; return (
                    <li key={t.id}><button onClick={() => openThread(t.id)} className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${active ? "bg-blue-50 ring-1 ring-blue-100" : "hover:bg-slate-50"}`}>
                      <div className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${active ? "bg-blue-700 text-white" : "bg-blue-100 text-blue-700"}`}>{initials(t.parent_name)}<span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" /></div>
                      <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><p className="truncate text-sm font-semibold text-slate-900">{t.parent_name}</p><span className="shrink-0 pt-0.5 text-[10px] text-slate-400">{formatTime(t.updated_at)}</span></div><p className="truncate text-xs text-slate-600">{t.subject}</p><p className="mt-0.5 truncate text-[11px] text-slate-400">{t.student_name}</p></div>
                    </button></li>); })}</ul>
                )}
              </div>
            </aside>

            <section className={`flex min-h-[calc(100svh-230px)] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm backdrop-blur ${mobileShowChat ? "flex" : "hidden lg:flex"}`}>
              {loading ? (<><div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3"><div className="h-10 w-10 animate-pulse rounded-full bg-slate-200" /><div className="space-y-2"><div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" /><div className="h-3 w-44 animate-pulse rounded bg-slate-100" /></div></div><div className="flex-1 bg-[#f7f9fc]"><MessagesSkeleton /></div></>) : !selectedThread ? (
                <div className="flex flex-1 items-center justify-center bg-[#f7f9fc] px-6 py-16 text-center"><div className="max-w-sm"><div className="relative mx-auto h-36 w-60 overflow-hidden rounded-2xl bg-cover bg-center shadow-md ring-4 ring-white" style={{ backgroundImage: "url('/images/empty-teacher.webp')" }} aria-hidden="true"><div className="absolute inset-0 bg-gradient-to-t from-blue-950/55 via-blue-950/10 to-transparent" /><span className="absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-blue-700 shadow"><Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></span></div><p className="mt-4 text-base font-semibold text-slate-900">Select a conversation</p><p className="mt-1.5 text-sm leading-6 text-slate-500">Choose a parent conversation to read and reply.</p></div></div>
              ) : (
                <>
                  <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-4 py-3">
                    <button onClick={() => setMobileShowChat(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Back to conversations"><Icon className="h-4 w-4"><path d="m15 18-6-6 6-6" /></Icon></button>
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{initials(selectedThread.parent_name)}<span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" /></div>
                    <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="truncate text-sm font-semibold text-slate-900">{selectedThread.parent_name}</p><span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 sm:inline-flex">Parent</span></div><p className="truncate text-xs text-slate-500">{selectedThread.subject} <span className="text-slate-300">·</span> {selectedThread.student_name}</p></div>
                    <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Active</div>
                  </div>
                  <div className="flex-1 overflow-y-auto bg-[#f7f9fc] px-4 py-4 sm:px-5">
                    {messagesLoading ? (<div className="space-y-3"><div className="flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />Loading messages...</div><MessagesSkeleton /></div>) : messages.length === 0 ? (
                      <div className="flex h-full items-center justify-center py-10"><div className="max-w-sm rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center"><p className="text-sm font-semibold text-slate-900">No messages yet</p><p className="mt-1 text-sm leading-6 text-slate-500">When the parent sends a message, it will appear here.</p></div></div>
                    ) : (
                      <div className="space-y-3">{messages.map((m) => { const mine = m.sender === profile?.id; return (
                        <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-200/80 bg-white text-slate-900"}`}>
                            <div className={`mb-1 flex items-center gap-2 text-[11px] ${mine ? "text-blue-100/90" : "text-slate-500"}`}><span className="font-semibold">{mine ? "You" : m.sender_name}</span><span className={mine ? "text-blue-100/70" : "text-slate-400"}>{formatTime(m.created_at)}</span></div>
                            <p className="whitespace-pre-wrap break-words text-[14px] leading-6">{m.body}</p>
                          </div>
                        </div>); })}<div ref={bottomRef} /></div>
                    )}
                  </div>
                  <div className="border-t border-slate-100 bg-white p-3 sm:p-4">
                    {notice && <p role="status" className="mb-2 text-xs font-medium text-emerald-700">{notice}</p>}
                    {messageError && <div role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{messageError}</div>}
                    <form onSubmit={handleSend} className="flex items-end gap-2">
                      <label htmlFor="teacher-message" className="sr-only">Message</label>
                      <textarea id="teacher-message" value={messageText} onChange={(e) => setMessageText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleSend(); } }} placeholder="Write a reply..." rows={2} className="min-h-[46px] max-h-36 flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50" />
                      <button type="submit" disabled={sending || !messageText.trim()} className="inline-flex h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">
                        <Icon><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></Icon><span className="hidden sm:inline">{sending ? "Sending..." : "Send"}</span>
                      </button>
                    </form>
                    <p className="mt-2 text-[11px] text-slate-400">Enter to send <span className="text-slate-300">·</span> Shift+Enter for new line</p>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
