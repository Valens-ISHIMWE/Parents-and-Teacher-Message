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

type TeacherOption = {
  id: number;
  full_name: string;
};

type ChildOption = {
  id: number;
  full_name: string;
  admission_number: string;
  school_class: {
    id: number;
    name: string;
    academic_year: string;
  };
  class_teachers: TeacherOption[];
};

export default function NewConversationPage() {
  const router = useRouter();

  const [children, setChildren] = useState<ChildOption[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(
    null
  );
  const [subject, setSubject] = useState("");
  const [initialMessage, setInitialMessage] = useState("");

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const active = useRef(true);

  const selectedChild =
    children.find((child) => child.id === selectedChildId) ?? null;

  const eligibleTeachers: TeacherOption[] = selectedChild
    ? selectedChild.class_teachers
    : [];

  useEffect(() => {
    let activeSession = true;

    async function checkSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.replace("/login");
          return;
        }

        const user = (await apiRequest("/profile/me/")) as Profile;

        if (!activeSession) return;

        if (user.role !== "parent") {
          router.replace(user.role === "teacher" ? "/teacher" : "/login");
          return;
        }

        try {
          const data = await apiRequest("/parent/students/");

          if (!activeSession) return;

          const result = data as { students?: ChildOption[] };

          const loaded = result.students ?? [];

          setChildren(loaded);

          if (loaded.length > 0) {
            setSelectedChildId(loaded[0].id);
          }
        } catch {
          setError("Unable to load your children. Please try again.");
        }
      } catch {
        router.replace("/login");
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!active.current) return;

    if (!selectedChildId || !selectedTeacherId || !subject.trim()) {
      setError("Please select a child and teacher, and enter a subject.");
      return;
    }

    const teacher = eligibleTeachers.find((t) => t.id === selectedTeacherId);

    if (!teacher) {
      setError(
        "The selected teacher is not assigned to your child's class."
      );
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const thread = (await apiRequest("/threads/", {
        method: "POST",
        body: JSON.stringify({
          student_id: selectedChildId,
          teacher_id: selectedTeacherId,
          subject: subject.trim(),
        }),
      })) as { id: number };

      if (!active.current) return;

      if (initialMessage.trim()) {
        await apiRequest(`/threads/${thread.id}/messages/`, {
          method: "POST",
          body: JSON.stringify({ body: initialMessage.trim() }),
        });
      }

      if (!active.current) return;

      setSuccess("Conversation created successfully.");

      setTimeout(() => {
        if (active.current) {
          router.replace("/parent");
        }
      }, 800);
    } catch (err) {
      if (!active.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the conversation. Please try again."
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
    <main className="min-h-screen bg-white">
      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
              New conversation
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Start a conversation
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-500">
              Choose your child, their class teacher, and a subject.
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

          {children.length === 0 ? (
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-6 text-center">
              <p className="text-sm text-emerald-700">
                No child is linked to your account, so a conversation cannot be
                started yet.
              </p>
            </div>
          ) : eligibleTeachers.length === 0 ? (
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-6 text-center">
              <p className="text-sm text-emerald-700">
                No teachers are assigned to <strong>{selectedChild?.school_class.name}</strong>&#39;s class.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label
                  htmlFor="child"
                  className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
                >
                  Your child
                </label>
                <select
                  id="child"
                  value={String(selectedChildId ?? "")}
                  onChange={(event) =>
                    setSelectedChildId(Number(event.target.value))
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                >
                  {children.map((child) => (
                    <option key={child.id} value={String(child.id)}>
                      {child.full_name} &mdash; {child.school_class.name} ({child.school_class.academic_year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="teacher"
                  className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
                >
                  Teacher
                </label>
                <select
                  id="teacher"
                  value={String(selectedTeacherId ?? "")}
                  onChange={(event) =>
                    setSelectedTeacherId(
                      event.target.value ? Number(event.target.value) : null
                    )
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">Select a class teacher</option>
                  {eligibleTeachers.map((teacher) => (
                    <option key={teacher.id} value={String(teacher.id)}>
                      {teacher.full_name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Only teachers assigned to your child&rsquo;s class are shown.
                </p>
              </div>

              <div>
                <label
                  htmlFor="subject"
                  className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
                >
                  Subject
                </label>
                <input
                  id="subject"
                  type="text"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="e.g. Progress in mathematics"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label
                  htmlFor="initialMessage"
                  className="mb-2 block text-sm font-bold text-slate-700 sm:text-base"
                >
                  Initial message (optional)
                </label>
                <textarea
                  id="initialMessage"
                  value={initialMessage}
                  onChange={(event) => setInitialMessage(event.target.value)}
                  placeholder="Type your first message..."
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !selectedTeacherId || !subject.trim()}
                className="w-full rounded-xl bg-emerald-700 px-5 py-4 text-sm sm:text-base font-bold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? "Creating..." : "Create conversation"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have conversations?&nbsp;
            <a
              href="/parent"
              className="font-bold text-emerald-700 hover:underline"
            >
              Go to your messages
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
