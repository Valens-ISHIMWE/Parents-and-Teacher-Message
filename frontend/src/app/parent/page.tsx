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
type Child = {
  id: number;
  full_name: string;
  admission_number: string;
  school_class: { id: number; name: string; academic_year: string };
  class_teachers: { id: number; full_name: string }[];
};

function formatTime(value: string) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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
  return (
    <div className="space-y-1 p-2">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl p-2.5">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-36 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MessagesSkeleton() {
  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex justify-start"><div className="h-16 w-60 max-w-[75%] animate-pulse rounded-2xl rounded-bl-md bg-white ring-1 ring-slate-200/70" /></div>
      <div className="flex justify-end"><div className="h-14 w-48 max-w-[75%] animate-pulse rounded-2xl rounded-br-md bg-blue-100" /></div>
      <div className="flex justify-start"><div className="h-20 w-72 max-w-[75%] animate-pulse rounded-2xl rounded-bl-md bg-white ring-1 ring-slate-200/70" /></div>
    </div>
  );
}

export default function ParentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [threads, setThreads] = useState<ApiThread[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [messageText, setMessageText] = useState("");
  const [query, setQuery] = useState("");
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
    return threads.filter((t) => [t.teacher_name, t.subject, t.student_name].some((v) => v.toLowerCase().includes(q)));
  }, [threads, query]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) { router.replace("/login"); return; }
        const me = (await apiRequest("/profile/me/")) as Profile;
        if (!active) return;
        if (me.role !== "parent") { router.replace(me.role === "teacher" ? "/teacher" : "/login"); return; }
        setProfile(me);
        const [threadData, childrenData] = await Promise.all([
          apiRequest("/threads/"),
          apiRequest("/parent/students/").catch(() => ({ students: [] })),
        ]);
        if (!active) return;
        const list = unwrapList<ApiThread>(threadData);
        setThreads(list);
        setChildren(Array.isArray((childrenData as { students?: Child[] })?.students) ? (childrenData as { students: Child[] }).students : []);
        setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? null)));
      } catch (e) {
        if (!active) return;
        const status = (e as { status?: number })?.status;
        if (status === 401) {
          await supabase.auth.signOut().catch(() => undefined);
          router.replace("/login");
          return;
        }
        setError(e instanceof Error && e.message ? e.message : "Unable to load conversations.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!selectedId || !profile) return;
    let active = true;
    (async () => {
      setMessagesLoading(true);
      setMessageError("");
      try {
        const data = await apiRequest(`/threads/${selectedId}/messages/`);
        if (active) setMessages(unwrapList<ApiMessage>(data));
      } catch (e) {
        if (!active) return;
        const status = (e as { status?: number })?.status;
        if (status === 401) { await supabase.auth.signOut().catch(() => undefined); router.replace("/login"); return; }
        setMessageError(e instanceof Error ? e.message : "Unable to load messages.");
      } finally {
        if (active) setMessagesLoading(false);
      }
    })();
    return () => { active = false; };
  }, [selectedId, profile]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, selectedId]);

  useEffect(() => {
    if (!selectedId || !profile) return;
    const channel = supabase.channel(`parent-thread-${selectedId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messaging_message", filter: `thread_id=eq.${selectedId}` }, async () => {
        try {
          const [msgData, threadData] = await Promise.all([apiRequest(`/threads/${selectedId}/messages/`), apiRequest("/threads/")]);
          setMessages(unwrapList<ApiMessage>(msgData));
          setThreads(unwrapList<ApiThread>(threadData));
        } catch { /* ignore */ }
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [selectedId, profile]);

  async function refreshThreads(keepId?: number) {
    const list = unwrapList<ApiThread>(await apiRequest("/threads/"));
    setThreads(list);
    if (keepId) setSelectedId(keepId);
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const body = messageText.trim();
    if (!selectedId || !body || sending) return;
    setSending(true); setMessageError(""); setNotice("");
    try {
      const saved = (await apiRequest(`/threads/${selectedId}/messages/`, { method: "POST", body: JSON.stringify({ body }) })) as ApiMessage;
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      setMessageText("");
      setNotice("Sent.");
      await refreshThreads(selectedId);
    } catch (err) { setMessageError(err instanceof Error ? err.message : "Unable to send message."); }
    finally { setSending(false); }
  }

  async function handleLogout() { await supabase.auth.signOut(); router.replace("/login"); }
  function openThread(id: number) { setSelectedId(id); setMobileShowChat(true); setNotice(""); setMessageError(""); }

  return (
    <main className="relative isolate min-h-[100svh] overflow-hidden bg-[#f3f6fb]">
      <DashboardBackdrop image="desk" />
      <div className="relative z-[1] mx-auto max-w-[1520px] px-3 py-3 sm:px-4 sm:py-4">
        <header className="sticky top-3 z-20 mb-3 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size="md" />
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-100">Parent</span>
              </div>
              {loading ? <div className="mt-1 h-3.5 w-28 animate-pulse rounded bg-slate-200" /> : <p className="truncate text-xs text-slate-500">{profile?.full_name || "Parent dashboard"}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => router.push("/conversations/new")} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 sm:flex-none">
              <Icon><path d="M12 5v14M5 12h14" /></Icon>
              New message
            </button>
            <button onClick={handleLogout} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <Icon className="h-4 w-4 text-slate-500"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></Icon>
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        {error && <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <div className="mb-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <DashboardBanner image="/images/banner-parent.webp" position="center 40%" eyebrow="Parent dashboard" className="sm:col-span-3 lg:col-span-1" title={loading ? "Welcome back" : `Welcome back, ${(profile?.full_name || "Parent").split(" ")[0]}`} subtitle="Stay connected with your child&apos;s teachers." />
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
              <Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Conversations</p>
              {loading ? <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200" /> : <p className="text-xl font-bold tracking-tight text-slate-900">{threads.length}</p>}
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
              <Icon className="h-5 w-5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">My children</p>
              {loading ? <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200" /> : <p className="text-xl font-bold tracking-tight text-slate-900">{children.length}</p>}
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100">
              <Icon className="h-5 w-5"><path d="M12 22s8-4 8-10V7l-8-4-8 4v5c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></Icon>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Secure chat</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">Class-authorized</p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 lg:h-[calc(100svh-14rem)] lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside className={`flex h-[min(72svh,44rem)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm backdrop-blur lg:h-auto lg:min-h-0 ${mobileShowChat ? "hidden lg:flex" : "flex"}`}>
            <div className="border-b border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon className="h-4 w-4"><circle cx="12" cy="8" r="3" /><path d="M6 21v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" /></Icon></span>
                  <h2 className="text-sm font-semibold text-slate-900">My children</h2>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{loading ? "..." : children.length}</span>
              </div>
              <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
                {loading ? (
                  <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>
                ) : children.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs leading-5 text-slate-500">No children linked yet. Contact school admin.</div>
                ) : (
                  children.map((child) => (
                    <div key={child.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-[11px] font-bold text-white shadow-sm">{initials(child.full_name)}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{child.full_name}</p>
                        <p className="truncate text-[11px] text-slate-500">{child.school_class.name} <span className="text-slate-300">·</span> {child.admission_number}</p>
                      </div>
                      <span className="hidden shrink-0 rounded-md bg-white px-1.5 py-1 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200 xl:inline-flex">{child.class_teachers.length} teacher{child.class_teachers.length === 1 ? "" : "s"}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-b border-slate-100 px-3 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><Icon className="h-4 w-4"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></span>
                  <h2 className="text-sm font-semibold text-slate-900">Messages</h2>
                </div>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">{loading ? "..." : threads.length}</span>
              </div>
              <div className="relative mt-3">
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search teacher or subject..." disabled={loading} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 disabled:opacity-70" />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading ? <ThreadSkeleton /> : filteredThreads.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">{threads.length === 0 ? "No conversations yet" : "No matches found"}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{threads.length === 0 ? "Start a conversation with your child's teacher." : "Try a different search."}</p>
                  {threads.length === 0 && <button onClick={() => router.push("/conversations/new")} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"><Icon><path d="M12 5v14M5 12h14" /></Icon>New message</button>}
                </div>
              ) : (
                <ul className="space-y-1 p-2">
                  {filteredThreads.map((t) => {
                    const active = selectedId === t.id;
                    return (
                      <li key={t.id}>
                        <button onClick={() => openThread(t.id)} className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${active ? "bg-blue-50 ring-1 ring-blue-100" : "hover:bg-slate-50"}`}>
                          <div className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${active ? "bg-blue-700 text-white" : "bg-blue-100 text-blue-700"}`}>
                            {initials(t.teacher_name)}
                            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900">{t.teacher_name}</p>
                              <span className="shrink-0 pt-0.5 text-[10px] text-slate-400">{formatTime(t.updated_at)}</span>
                            </div>
                            <p className="truncate text-xs text-slate-600">{t.subject}</p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-400">{t.student_name}</p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          <section className={`flex min-h-[calc(100svh-230px)] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 shadow-sm backdrop-blur ${mobileShowChat ? "flex" : "hidden lg:flex"}`}>
            {loading ? (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                  <div className="h-10 w-10 animate-pulse rounded-full bg-slate-200" />
                  <div className="space-y-2"><div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" /><div className="h-3 w-44 animate-pulse rounded bg-slate-100" /></div>
                </div>
                <div className="flex-1 bg-[#f7f9fc]"><MessagesSkeleton /></div>
              </>
            ) : !selectedThread ? (
              <div className="flex flex-1 items-center justify-center bg-[#f7f9fc] px-6 py-16 text-center">
                <div className="max-w-sm">
                  <div className="relative mx-auto h-36 w-60 overflow-hidden rounded-2xl bg-cover bg-center shadow-md ring-4 ring-white" style={{ backgroundImage: "url('/images/empty-parent.webp')" }} aria-hidden="true"><div className="absolute inset-0 bg-gradient-to-t from-blue-950/55 via-blue-950/10 to-transparent" /><span className="absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-blue-700 shadow"><Icon className="h-5 w-5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon></span></div>
                  <p className="mt-4 text-base font-semibold text-slate-900">Select a conversation</p>
                  <p className="mt-1.5 text-sm leading-6 text-slate-500">Choose a teacher conversation to read and reply.</p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-4 py-3">
                  <button onClick={() => setMobileShowChat(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Back to conversations">
                    <Icon className="h-4 w-4"><path d="m15 18-6-6 6-6" /></Icon>
                  </button>
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    {initials(selectedThread.teacher_name)}
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{selectedThread.teacher_name}</p>
                      <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 sm:inline-flex">Teacher</span>
                    </div>
                    <p className="truncate text-xs text-slate-500">{selectedThread.subject} <span className="text-slate-300">·</span> {selectedThread.student_name}</p>
                  </div>
                  <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Active
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-[#f7f9fc] px-4 py-4 sm:px-5">
                  {messagesLoading ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />Loading messages...</div>
                      <MessagesSkeleton />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full items-center justify-center py-10">
                      <div className="max-w-sm rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="h-5 w-5"><path d="M12 5v14M5 12h14" /></Icon></div>
                        <p className="mt-3 text-sm font-semibold text-slate-900">No messages yet</p>
                        <p className="mt-1 text-sm leading-6 text-slate-500">Send the first message to start this conversation.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {messages.map((m) => {
                        const mine = m.sender === profile?.id;
                        return (
                          <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-200/80 bg-white text-slate-900"}`}>
                              <div className={`mb-1 flex items-center gap-2 text-[11px] ${mine ? "text-blue-100/90" : "text-slate-500"}`}>
                                <span className="font-semibold">{mine ? "You" : m.sender_name}</span>
                                <span className={mine ? "text-blue-100/70" : "text-slate-400"}>{formatTime(m.created_at)}</span>
                              </div>
                              <p className="whitespace-pre-wrap break-words text-[14px] leading-6">{m.body}</p>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={bottomRef} />
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 bg-white p-3 sm:p-4">
                  {notice && <p role="status" className="mb-2 text-xs font-medium text-emerald-700">{notice}</p>}
                  {messageError && <div role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{messageError}</div>}
                  <form onSubmit={handleSend} className="flex items-end gap-2">
                    <label htmlFor="message" className="sr-only">Message</label>
                    <textarea id="message" value={messageText} onChange={(e) => setMessageText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleSend(); } }} placeholder="Type your message..." rows={2} className="min-h-[46px] max-h-36 flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50" />
                    <button type="submit" disabled={sending || !messageText.trim()} className="inline-flex h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">
                      <Icon><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></Icon>
                      <span className="hidden sm:inline">{sending ? "Sending..." : "Send"}</span>
                    </button>
                  </form>
                  <p className="mt-2 text-[11px] text-slate-400">Enter to send <span className="text-slate-300">·</span> Shift+Enter for new line</p>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
