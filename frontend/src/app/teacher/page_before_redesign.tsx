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

type ApiMessage = {
  id: number;
  thread: number;
  sender: number;
  sender_name: string;
  body: string;
  created_at: string;
};

type ApiThread = {
  id: number;
  parent_name: string;
  student_name: string;
  subject: string;
  messages: ApiMessage[];
  updated_at: string;
};

type DashboardOverview = {
  teacher_name: string;
  total_students: number;
  total_classes: number;
  total_conversations: number;
  total_messages: number;
};

function formatTime(dateString: string) {
  if (!dateString) return "";

  return new Date(dateString).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TeacherDashboard() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [threads, setThreads] = useState<ApiThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(
    null
  );

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");

  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const sendingRef = useRef(false);

  // Load teacher profile, dashboard overview and conversations.
  useEffect(() => {
    let active = true;

    async function loadTeacherDashboard() {
      try {
        setError("");
        setOverviewError("");

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active) return;

        if (!session) {
          router.replace("/login");
          return;
        }

        const user = await apiRequest("/profile/me/");

        if (!active) return;

        if (user.role !== "teacher") {
          router.replace("/");
          return;
        }

        setProfile(user);

        // Load dashboard statistics from Django.
        try {
          const overviewData = await apiRequest(
            "/teacher/dashboard/overview/"
          );

          if (!active) return;

          setOverview(overviewData as DashboardOverview);
        } catch (err) {
          if (active) {
            setOverviewError(
              err instanceof Error
                ? err.message
                : "Unable to load dashboard statistics."
            );
          }
        }

        // Load existing parent conversations.
        const data = await apiRequest("/threads/");

        if (!active) return;

        const loadedThreads = data as ApiThread[];

        setThreads(loadedThreads);

        if (loadedThreads.length > 0) {
          setSelectedThreadId(loadedThreads[0].id);
        }
      } catch (err) {
        if (active) {
          const errorMessage =
            err instanceof Error
              ? err.message
              : "Unable to load teacher dashboard.";

          if (
            errorMessage === "Please log in to continue." ||
            errorMessage.includes("401")
          ) {
            router.replace("/login");
            return;
          }

          setError(errorMessage);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTeacherDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  // Get the currently selected conversation.
  const selectedThread = threads.find(
    (thread) => thread.id === selectedThreadId
  );

  // Listen for new messages in the selected conversation.
  useEffect(() => {
    if (!selectedThreadId) return;

    const channel = supabase
      .channel(`teacher-thread-${selectedThreadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messaging_message",
          filter: `thread_id=eq.${selectedThreadId}`,
        },
        async () => {
          try {
            const messages = await apiRequest(
              `/threads/${selectedThreadId}/messages/`
            );

            setThreads((previousThreads) =>
              previousThreads.map((thread) =>
                thread.id === selectedThreadId
                  ? {
                      ...thread,
                      messages: messages as ApiMessage[],
                    }
                  : thread
              )
            );
          } catch (err) {
            console.error("Unable to refresh messages:", err);
          }
        }
      )
      .subscribe((status) => {
        console.log("Teacher Realtime status:", status);
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedThreadId]);

  // Send a reply to the parent.
  async function sendReply() {
    if (
      !messageText.trim() ||
      !selectedThread ||
      sendingRef.current
    ) {
      return;
    }

    sendingRef.current = true;
    setIsSending(true);

    try {
      setError("");

      const savedMessage = await apiRequest(
        `/threads/${selectedThread.id}/messages/`,
        {
          method: "POST",
          body: JSON.stringify({
            body: messageText.trim(),
          }),
        }
      );

      const newMessage: ApiMessage = savedMessage;

      setThreads((previousThreads) =>
        previousThreads.map((thread) =>
          thread.id === selectedThread.id
            ? {
                ...thread,
                messages: [
                  ...(thread.messages || []),
                  newMessage,
                ],
                updated_at: newMessage.created_at,
              }
            : thread
        )
      );

      // Update message statistics after sending a reply.
      setOverview((previous) =>
        previous
          ? {
              ...previous,
              total_messages: previous.total_messages + 1,
            }
          : previous
      );

      setMessageText("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send reply."
      );
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  // Log out the teacher.
  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setError("");

    try {
      const { error: logoutError } = await supabase.auth.signOut();

      if (logoutError) {
        setError("Unable to log out. Please try again.");
        setIsLoggingOut(false);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setError("An unexpected error occurred while logging out.");
      setIsLoggingOut(false);
    }
  }

  // Dashboard statistic card style.
  const statisticCardStyle = {
    background: "#ffffff",
    padding: "22px",
    borderRadius: "12px",
    border: "1px solid #e5e7eb",
    boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f4f6fb",
        padding: "25px",
        fontFamily: "Arial, sans-serif",
        color: "#243047",
      }}
    >
      {/* HEADER */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: "#ffffff",
          padding: "20px",
          borderRadius: "12px",
          marginBottom: "25px",
        }}
      >
        <div>
          <h1 style={{ margin: 0, color: "#243b70" }}>
            ParentConnect
          </h1>

          <p style={{ marginBottom: 0 }}>
            Teacher Communication Portal
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          style={{
            background: isLoggingOut ? "#9ca3af" : "#dc3545",
            color: "#ffffff",
            border: "none",
            padding: "11px 22px",
            borderRadius: "6px",
            cursor: isLoggingOut ? "not-allowed" : "pointer",
          }}
        >
          {isLoggingOut ? "Logging out..." : "Logout"}
        </button>
      </header>

      {/* TEACHER PROFILE */}
      <section
        style={{
          background: "#ffffff",
          padding: "25px",
          borderRadius: "12px",
          marginBottom: "25px",
        }}
      >
        <h2>
          Welcome, {profile?.full_name || "Teacher"}!
        </h2>

        <p>
          Welcome to your ParentConnect teacher account.
        </p>

        <p>
          <strong>Email:</strong> {profile?.email}
        </p>

        <p>
          <strong>Account type:</strong> Teacher
        </p>
      </section>

      {/* DASHBOARD OVERVIEW */}
      <section style={{ marginBottom: "25px" }}>
        <h2 style={{ color: "#243b70" }}>
          Dashboard Overview
        </h2>

        <p style={{ color: "#6b7280" }}>
          A summary of your teaching and communication activities.
        </p>

        {overviewError && (
          <p style={{ color: "#dc3545" }}>
            Unable to load dashboard statistics: {overviewError}
          </p>
        )}

        {!overview && !overviewError ? (
          <p>Loading dashboard statistics...</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "18px",
              marginTop: "20px",
            }}
          >
            <div style={statisticCardStyle}>
              <p style={{ color: "#6b7280", margin: 0 }}>
                Total Students
              </p>

              <h2 style={{ fontSize: "32px", color: "#3454a4" }}>
                {overview?.total_students ?? "--"}
              </h2>

              <p style={{ marginBottom: 0 }}>
                Students in your assigned classes
              </p>
            </div>

            <div style={statisticCardStyle}>
              <p style={{ color: "#6b7280", margin: 0 }}>
                Total Classes
              </p>

              <h2 style={{ fontSize: "32px", color: "#16845b" }}>
                {overview?.total_classes ?? "--"}
              </h2>

              <p style={{ marginBottom: 0 }}>
                Classes assigned to you
              </p>
            </div>

            <div style={statisticCardStyle}>
              <p style={{ color: "#6b7280", margin: 0 }}>
                Total Conversations
              </p>

              <h2 style={{ fontSize: "32px", color: "#d97706" }}>
                {overview?.total_conversations ?? "--"}
              </h2>

              <p style={{ marginBottom: 0 }}>
                Parent communication conversations
              </p>
            </div>

            <div style={statisticCardStyle}>
              <p style={{ color: "#6b7280", margin: 0 }}>
                Total Messages
              </p>

              <h2 style={{ fontSize: "32px", color: "#7c3aed" }}>
                {overview?.total_messages ?? "--"}
              </h2>

              <p style={{ marginBottom: 0 }}>
                Messages in your conversations
              </p>
            </div>
          </div>
        )}
      </section>

      {/* MESSAGES SECTION */}
      <section
        style={{
          background: "#ffffff",
          padding: "25px",
          borderRadius: "12px",
        }}
      >
        <h2 style={{ marginTop: 0 }}>
          Parent Conversations
        </h2>

        {error && (
          <p style={{ color: "#dc3545" }}>
            {error}
          </p>
        )}

        {loading ? (
          <p>Loading conversations...</p>
        ) : threads.length === 0 ? (
          <p>No parent conversations available.</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(220px, 1fr) 2fr",
              gap: "20px",
              marginTop: "20px",
            }}
          >
            {/* CONVERSATION LIST */}
            <div
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "10px",
                padding: "15px",
              }}
            >
              <h3>Messages</h3>

              {threads.map((thread) => {
                const lastMessage =
                  thread.messages?.[thread.messages.length - 1];

                return (
                  <button
                    key={thread.id}
                    onClick={() =>
                      setSelectedThreadId(thread.id)
                    }
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "14px",
                      marginBottom: "10px",
                      borderRadius: "8px",
                      border:
                        selectedThreadId === thread.id
                          ? "2px solid #3454a4"
                          : "1px solid #e5e7eb",
                      background:
                        selectedThreadId === thread.id
                          ? "#eef2ff"
                          : "#ffffff",
                      cursor: "pointer",
                    }}
                  >
                    <strong>{thread.parent_name}</strong>

                    <p style={{ marginBottom: "5px" }}>
                      {thread.subject}
                    </p>

                    <small>
                      {lastMessage?.body || "No messages yet"}
                    </small>
                  </button>
                );
              })}
            </div>

            {/* CHAT WINDOW */}
            <div
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "10px",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                minHeight: "450px",
              }}
            >
              {selectedThread ? (
                <>
                  {/* CHAT HEADER */}
                  <div
                    style={{
                      borderBottom: "1px solid #e5e7eb",
                      paddingBottom: "15px",
                    }}
                  >
                    <h3 style={{ marginTop: 0 }}>
                      {selectedThread.parent_name}
                    </h3>

                    <p>
                      <strong>Student:</strong>{" "}
                      {selectedThread.student_name}
                    </p>

                    <p>
                      <strong>Subject:</strong>{" "}
                      {selectedThread.subject}
                    </p>
                  </div>

                  {/* CHAT MESSAGES */}
                  <div
                    style={{
                      flex: 1,
                      padding: "20px 0",
                      overflowY: "auto",
                    }}
                  >
                    {selectedThread.messages?.map((message) => {
                      const isTeacher =
                        message.sender === profile?.id;

                      return (
                        <div
                          key={message.id}
                          style={{
                            display: "flex",
                            justifyContent: isTeacher
                              ? "flex-end"
                              : "flex-start",
                            marginBottom: "15px",
                          }}
                        >
                          <div
                            style={{
                              maxWidth: "75%",
                              padding: "12px 16px",
                              borderRadius: "12px",
                              background: isTeacher
                                ? "#3454a4"
                                : "#eef0f4",
                              color: isTeacher
                                ? "#ffffff"
                                : "#243047",
                            }}
                          >
                            <p
                              style={{
                                margin: "0 0 8px",
                                fontWeight: "bold",
                                fontSize: "12px",
                              }}
                            >
                              {message.sender_name}
                            </p>

                            <p style={{ margin: 0 }}>
                              {message.body}
                            </p>

                            <small
                              style={{
                                display: "block",
                                textAlign: "right",
                                marginTop: "8px",
                              }}
                            >
                              {formatTime(message.created_at)}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* MESSAGE COMPOSER */}
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void sendReply();
                    }}
                    style={{
                      display: "flex",
                      gap: "10px",
                      borderTop: "1px solid #e5e7eb",
                      paddingTop: "15px",
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Write your reply to the parent..."
                      value={messageText}
                      onChange={(event) =>
                        setMessageText(event.target.value)
                      }
                      style={{
                        flex: 1,
                        padding: "13px",
                        border: "1px solid #d1d5db",
                        borderRadius: "7px",
                        outline: "none",
                      }}
                    />

                    <button
                      type="submit"
                      disabled={!messageText.trim() || isSending}
                      style={{
                        opacity:
                          isSending || !messageText.trim() ? 0.6 : 1,
                        cursor:
                          isSending || !messageText.trim()
                            ? "not-allowed"
                            : "pointer",
                      }}
                    >
                      {isSending ? "Sending..." : "Send"}
                    </button>
                  </form>
                </>
              ) : (
                <p>Select a parent conversation to view messages.</p>
              )}
            </div>
          </div>
        )}
      </section>

      <footer
        style={{
          textAlign: "center",
          padding: "25px",
          color: "#6b7280",
        }}
      >
        © 2026 ParentConnect. All rights reserved.
      </footer>
    </main>
  );
}