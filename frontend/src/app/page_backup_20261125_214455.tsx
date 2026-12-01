"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/api";

type Profile = {
  id: number;
  full_name: string;
  email: string;
  role: "parent" | "teacher";
};

type ParentStudent = {
  id: number;
  full_name: string;
  admission_number: string;
  school_class: {
    id: number;
    name: string;
    academic_year: string;
  };
  class_teachers: {
    id: number;
    full_name: string;
  }[];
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
  parent: number;
  parent_name: string;
  teacher: number;
  teacher_name: string;
  student: number;
  student_name: string;
  subject: string;
  messages: ApiMessage[];
  updated_at: string;
};

type Conversation = {
  id: number;
  name: string;
  role: string;
  subject: string;
  message: string;
  time: string;
  initials: string;
  color: string;
  unread: number;
};

type Message = {
  sender: "parent" | "teacher";
  text: string;
  time: string;
};

function formatTime(dateString: string) {
  if (!dateString) return "";

  return new Date(dateString).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Home() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [selectedConversation, setSelectedConversation] = useState(0);
  const [messageText, setMessageText] = useState("");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<ParentStudent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatMessages, setChatMessages] = useState<Message[][]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isSending, setIsSending] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const sendingRef = useRef(false);

  const firstChild = children[0];

  const childInitials = firstChild
    ? firstChild.full_name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "--";

  const classTeacherName =
    firstChild?.class_teachers?.[0]?.full_name ??
    "No class teacher assigned";

  // Load the logged-in user's profile and conversations.
  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setError("");

        const [profileData, threadsData] = await Promise.all([
          apiRequest("/profile/me/"),
          apiRequest("/threads/"),
        ]);

        if (!active) return;

        const userProfile = profileData as Profile;
        const threads = threadsData as ApiThread[];

        setProfile(userProfile);

        // Load children linked to the logged-in parent.
        if (userProfile.role === "parent") {
          try {
            const childrenData = await apiRequest("/parent/students/");

            if (!active) return;

            const result = childrenData as {
              students?: ParentStudent[];
            };

            setChildren(result.students ?? []);
          } catch (childError) {
            console.error("Unable to load children:", childError);
            setChildren([]);
          }
        } else {
          setChildren([]);
        }

        const mappedConversations: Conversation[] = threads.map(
          (thread, index) => {
            const lastMessage =
              thread.messages?.[thread.messages.length - 1];

            const otherPerson =
              userProfile.role === "parent"
                ? thread.teacher_name
                : thread.parent_name;

            return {
              id: thread.id,
              name: otherPerson,
              role: userProfile.role === "parent" ? "Teacher" : "Parent",
              subject: thread.subject,
              message: lastMessage?.body ?? "No messages yet",
              time: formatTime(thread.updated_at),
              initials: otherPerson
                .split(" ")
                .map((part: string) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase(),
              color: ["purple", "blue", "orange"][index % 3],
              unread: 0,
            };
          }
        );

        const mappedMessages: Message[][] = threads.map((thread) =>
          (thread.messages ?? []).map((message) => ({
            sender:
              message.sender === userProfile.id
                ? userProfile.role
                : userProfile.role === "parent"
                  ? "teacher"
                  : "parent",
            text: message.body,
            time: formatTime(message.created_at),
          }))
        );

        setConversations(mappedConversations);
        setChatMessages(mappedMessages);
        setSelectedConversation(0);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load dashboard data."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const filteredConversations = conversations.filter((conversation) =>
    `${conversation.name} ${conversation.subject}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const currentConversation = conversations[selectedConversation];

  // Listen for new messages in the selected conversation.
  useEffect(() => {
    if (!currentConversation || !profile) return;

    const threadId = currentConversation.id;

    const channel = supabase
      .channel(`parent-thread-${threadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messaging_message",
          filter: `thread_id=eq.${threadId}`,
        },
        async () => {
          try {
            const messagesData = await apiRequest(
              `/threads/${threadId}/messages/`
            );

            const updatedMessages: Message[] = (
              messagesData as ApiMessage[]
            ).map((message) => ({
              sender:
                message.sender === profile.id
                  ? profile.role
                  : profile.role === "parent"
                    ? "teacher"
                    : "parent",
              text: message.body,
              time: formatTime(message.created_at),
            }));

            setChatMessages((previousMessages) =>
              previousMessages.map((messages, index) =>
                index === selectedConversation
                  ? updatedMessages
                  : messages
              )
            );

            const lastMessage =
              updatedMessages[updatedMessages.length - 1];

            if (lastMessage) {
              setConversations((previous) =>
                previous.map((conversation) =>
                  conversation.id === threadId
                    ? {
                        ...conversation,
                        message: lastMessage.text,
                        time: lastMessage.time,
                      }
                    : conversation
                )
              );
            }
          } catch (err) {
            console.error(
              "Unable to refresh parent messages:",
              err
            );
          }
        }
      )
      .subscribe((status) => {
        console.log("Parent Realtime status:", status);
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    currentConversation?.id,
    selectedConversation,
    profile?.id,
    profile?.role,
  ]);

  // Send a message and save it through the Django API.
  async function sendMessage() {
    if (
      !messageText.trim() ||
      !currentConversation ||
      sendingRef.current
    ) {
      return;
    }

    sendingRef.current = true;
    setIsSending(true);

    try {
      setError("");

      const savedMessage = await apiRequest(
        `/threads/${currentConversation.id}/messages/`,
        {
          method: "POST",
          body: JSON.stringify({
            body: messageText.trim(),
          }),
        }
      );

      const newMessage: Message = {
        sender: profile?.role ?? "parent",
        text: savedMessage.body,
        time: formatTime(savedMessage.created_at),
      };

      setChatMessages((previousMessages) =>
        previousMessages.map((messages, index) =>
          index === selectedConversation
            ? [...messages, newMessage]
            : messages
        )
      );

      setConversations((previous) =>
        previous.map((conversation, index) =>
          index === selectedConversation
            ? {
                ...conversation,
                message: savedMessage.body,
                time: newMessage.time,
              }
            : conversation
        )
      );

      setMessageText("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send message."
      );
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  // Handle parent logout.
  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setError("");

    try {
      const { error: logoutError } = await supabase.auth.signOut();

      if (logoutError) {
        throw logoutError;
      }

      window.location.href = "/login";
    } catch (err) {
      console.error("Logout failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to log out. Please try again."
      );

      setIsLoggingOut(false);
    }
  }

  function openConversation(id: number) {
    const index = conversations.findIndex(
      (conversation) => conversation.id === id
    );

    if (index !== -1) {
      setSelectedConversation(index);
      setActivePage("Messages");
    }
  }

  const navigation = [
    { name: "Dashboard", icon: "▦" },
    { name: "Messages", icon: "✉" },
    { name: "Teachers", icon: "♙" },
    { name: "Students", icon: "♧" },
    { name: "Settings", icon: "⚙" },
  ];

  const displayName = profile?.full_name || "ParentConnect User";
  const firstName = displayName.split(" ")[0];

  const totalMessages = chatMessages.reduce(
    (total, messages) => total + messages.length,
    0
  );

  return (
    <main className="dashboard">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">P</div>

          <div>
            <h2>ParentConnect</h2>
            <p>Communication Portal</p>
          </div>
        </div>

        <div className="profile">
          <div className="avatar parent-avatar">
            {displayName
              .split(" ")
              .map((part) => part[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </div>

          <div>
            <h3>{displayName}</h3>
            <p>{profile?.role || "User"} Account</p>
          </div>
        </div>

        <p className="menu-label">MAIN MENU</p>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActivePage(item.name)}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
            >
              <span className="nav-icon">{item.icon}</span>

              {item.name}

              {item.name === "Messages" &&
                conversations.length > 0 && (
                  <span className="nav-badge">
                    {conversations.length}
                  </span>
                )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full mb-4 rounded-lg border border-red-200 px-4 py-3 text-left font-medium text-red-600 hover:bg-red-50 transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingOut ? "Logging out..." : "↪ Logout"}
          </button>

          <div className="help-card">
            <h3>Need Help?</h3>

            <p>
              Contact our support team if you need assistance.
            </p>

            <button onClick={() => setActivePage("Settings")}>
              Get Support
            </button>
          </div>

          <p className="version">ParentConnect v1.0</p>

        </div>
      </aside>

      {/* MAIN CONTENT */}
      <section className="main-content">

        <header className="topbar">

          <div>
            <p className="breadcrumb">
              ParentConnect / {activePage}
            </p>

            <h2>{activePage}</h2>
          </div>

          <div className="topbar-right">

            <button
              className="notification-button"
              aria-label="Notifications"
            >
              ♧
            </button>

            <div className="topbar-user">

              <div className="avatar parent-avatar">
                {displayName
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>

              <div>
                <h4>{displayName}</h4>
                <p>{profile?.role || "User"}</p>
              </div>

            </div>
          </div>
        </header>

        {error && (
          <p className="empty-message" role="alert">
            {error}
          </p>
        )}

        {/* PARENT DASHBOARD */}
        {activePage === "Dashboard" ? (

          <>

            {/* WELCOME SECTION */}
            <section className="welcome-section">

              <div>
                <span className="welcome-label">
                  PARENT PORTAL
                </span>

                <h1>Welcome back, {firstName}!</h1>

                <p>
                  Stay connected with your child's teachers
                  and school.
                </p>
              </div>

              <div className="welcome-decoration">
                ♧
              </div>

            </section>

            {/* DASHBOARD STATISTICS */}
            <section className="stats-grid">

              <div className="stat-card">

                <div className="stat-icon purple">
                  ✉
                </div>

                <div className="stat-info">
                  <p>Total Messages</p>

                  <h2>
                    {totalMessages}
                  </h2>

                  <span>
                    Messages in your conversations
                  </span>
                </div>

              </div>

              <div className="stat-card">

                <div className="stat-icon blue">
                  ♙
                </div>

                <div className="stat-info">
                  <p>Active Conversations</p>

                  <h2>
                    {conversations.length}
                  </h2>

                  <span>
                    Connected school contacts
                  </span>
                </div>

              </div>

              <div className="stat-card">

                <div className="stat-icon orange">
                  ▤
                </div>

                <div className="stat-info">
                  <p>School Records Pending</p>

                  <h2>
                    Pending
                  </h2>

                  <span>
                    Academic and attendance records
                  </span>
                </div>

              </div>

            </section>

            {/* MAIN DASHBOARD CONTENT */}
            <section className="dashboard-grid">

              {/* RECENT CONVERSATIONS */}
              <div className="content-card recent-card">

                <div className="card-heading">

                  <div>
                    <h2>Recent Conversations</h2>

                    <p>
                      Your latest conversations with teachers
                    </p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setActivePage("Messages")}
                  >
                    View All
                  </button>

                </div>

                {loading ? (

                  <p className="empty-message">
                    Loading conversations...
                  </p>

                ) : filteredConversations.length === 0 ? (

                  <p className="empty-message">
                    No conversations available yet.
                  </p>

                ) : (

                  <div className="conversation-list">

                    {filteredConversations.map((conversation) => (

                      <button
                        key={conversation.id}
                        className="conversation-item"
                        onClick={() =>
                          openConversation(conversation.id)
                        }
                      >

                        <div
                          className={`avatar ${conversation.color}-avatar`}
                        >
                          {conversation.initials}
                        </div>

                        <div className="conversation-details">

                          <h3>
                            {conversation.name}
                          </h3>

                          <p>
                            {conversation.message}
                          </p>

                        </div>

                        <div className="conversation-meta">
                          <span>{conversation.time}</span>
                        </div>

                      </button>

                    ))}

                  </div>

                )}

              </div>

              {/* RIGHT COLUMN */}
              <div className="right-column">

                {/* CHILD INFORMATION */}
                <div className="content-card child-card">

                  <div className="card-heading">
                    <h2>My Child</h2>

                    <span className="child-status">
                      Student
                    </span>
                  </div>

                  <div className="child-profile">

                    <div className="avatar child-avatar">
                      {childInitials}
                    </div>

                    <div>
                      <h3>
                        {firstChild?.full_name ?? "No child linked to this account"}
                      </h3>

                      <p>
                        {firstChild
                          ? `${firstChild.school_class.name} - ${firstChild.school_class.academic_year}`
                          : "Class information unavailable"}
                      </p>
                    </div>

                  </div>

                  <div className="child-information">

                    <div>
                      <span>School</span>
                      <strong>Green Hills Academy</strong>
                    </div>

                    <div>
                      <span>Admission Number</span>
                      <strong>
                        {firstChild?.admission_number ?? "Not available"}
                      </strong>
                    </div>

                    <div>
                      <span>Class Teacher</span>
                      <strong>{classTeacherName}</strong>
                    </div>

                  </div>

                </div>

                {/* SCHOOL ANNOUNCEMENT */}
                <div className="content-card announcement-card">

                  <div className="announcement-icon">
                    ♧
                  </div>

                  <div className="card-heading">
                    <h2>School Announcement</h2>
                  </div>

                  <div className="announcement-content">

                    <h3>Welcome to ParentConnect</h3>

                    <p>
                      Stay informed about your child's learning
                      progress and communicate easily with
                      teachers through this platform.
                    </p>

                  </div>

                </div>

              </div>

            </section>

            {/* ACADEMIC AND ATTENDANCE RECORDS */}
            <section className="records-section">

              <div className="section-title">

                <div>
                  <h2>My Child's School Records</h2>

                  <p>
                    Monitor your child's academic progress
                    and school attendance.
                  </p>
                </div>

              </div>

              <div className="records-grid">

                {/* ACADEMIC PERFORMANCE */}
                <div className="content-card record-card">

                  <div className="record-icon academic-icon">
                    A+
                  </div>

                  <div className="record-heading">

                    <h3>Academic Performance</h3>

                    <span className="record-status">
                      Awaiting Data
                    </span>

                  </div>

                  <p>
                    View your child's examination results,
                    subject marks, grades and overall
                    academic progress.
                  </p>

                  <div className="record-footer">

                    <span>Academic Results</span>

                    <strong>Not Connected</strong>

                  </div>

                </div>

                {/* ATTENDANCE OVERVIEW */}
                <div className="content-card record-card">

                  <div className="record-icon attendance-icon">
                    ✓
                  </div>

                  <div className="record-heading">

                    <h3>Attendance Overview</h3>

                    <span className="record-status">
                      Awaiting Data
                    </span>

                  </div>

                  <p>
                    Monitor your child's daily attendance,
                    school presence, absences and attendance
                    history.
                  </p>

                  <div className="record-footer">

                    <span>Attendance Records</span>

                    <strong>Not Connected</strong>

                  </div>

                </div>

              </div>

            </section>

            <footer className="footer">

              <p>
                © 2026 ParentConnect. All rights reserved.
              </p>

            </footer>

          </>

        ) : activePage === "Messages" ? (

          /* MESSAGES PAGE */
          <section className="messages-page">

            <div className="messages-heading">

              <div>
                <h1>Messages</h1>

                <p>
                  Communicate directly with your teachers.
                </p>
              </div>

            </div>

            <div className="chat-container">

              {/* CONVERSATION SIDEBAR */}
              <div className="chat-sidebar">

                <div className="chat-search">

                  <input
                    type="text"
                    placeholder="Search conversations..."
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                  />

                </div>

                <div className="chat-list">

                  {loading ? (

                    <p className="empty-message">
                      Loading conversations...
                    </p>

                  ) : filteredConversations.length === 0 ? (

                    <p className="empty-message">
                      No conversations found.
                    </p>

                  ) : (

                    filteredConversations.map((conversation) => (

                      <button
                        key={conversation.id}
                        className={`chat-contact ${
                          currentConversation?.id === conversation.id
                            ? "selected"
                            : ""
                        }`}
                        onClick={() =>
                          openConversation(conversation.id)
                        }
                      >

                        <div
                          className={`avatar ${conversation.color}-avatar`}
                        >
                          {conversation.initials}
                        </div>

                        <div className="chat-contact-info">

                          <h3>{conversation.name}</h3>

                          <p>{conversation.message}</p>

                        </div>

                        <span className="chat-time">
                          {conversation.time}
                        </span>

                      </button>

                    ))

                  )}

                </div>

              </div>

              {/* CHAT WINDOW */}
              <div className="chat-main">

                {currentConversation ? (

                  <>

                    <div className="chat-header">

                      <div
                        className={`avatar ${currentConversation.color}-avatar`}
                      >
                        {currentConversation.initials}
                      </div>

                      <div>
                        <h3>{currentConversation.name}</h3>
                        <p>{currentConversation.role}</p>
                      </div>

                    </div>

                    <div className="chat-subject">

                      <strong>Subject:</strong>{" "}
                      {currentConversation.subject}

                    </div>

                    <div className="chat-messages">

                      {(chatMessages[selectedConversation] ?? []).map(
                        (message, index) => (

                          <div
                            key={index}
                            className={`message-row ${
                              message.sender === profile?.role
                                ? "sent"
                                : "received"
                            }`}
                          >

                            <div className="message-bubble">

                              <p>{message.text}</p>

                              <span>{message.time}</span>

                            </div>

                          </div>

                        )
                      )}

                    </div>

                    <form
                      className="message-composer"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void sendMessage();
                      }}
                    >

                      <input
                        type="text"
                        placeholder="Type your message..."
                        value={messageText}
                        onChange={(event) =>
                          setMessageText(event.target.value)
                        }
                      />

                      <button
                        type="submit"
                        disabled={!messageText.trim() || isSending}
                      >
                        {isSending ? "Sending..." : "Send"}
                      </button>

                    </form>

                  </>

                ) : (

                  <div className="empty-message">

                    {loading
                      ? "Loading conversations..."
                      : "No conversations available. Start a conversation with a teacher."}

                  </div>

                )}

              </div>

            </div>

          </section>

        ) : (

          /* OTHER NAVIGATION PAGES */
          <section className="placeholder-panel">

            <div className="content-card">

              <h2>{activePage}</h2>

              <p>
                The {activePage.toLowerCase()} section will be
                available as we continue developing ParentConnect.
              </p>

            </div>

          </section>

        )}

      </section>

    </main>
  );
}