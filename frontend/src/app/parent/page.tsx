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

type ParentAttendanceSummary = {
  student_id: number;
  full_name: string;
  admission_number: string;
  total_days: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  attendance_percentage: number;
  latest_attendance: {
    date: string;
    status: string;
  } | null;
  records: {
    id: number;
    date: string;
    status: string;
    marked_by: string;
  }[];
};

type ParentAcademicResult = {
  id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  class_id: number;
  class_name: string;
  subject: string;
  academic_year: string;
  term: string;
  assignment_marks: number;
  test_marks: number;
  examination_marks: number;
  total_marks: number;
  percentage: number;
  grade: string;
  entered_by: string;
  updated_at: string;
};


type ParentNotification = {
  id: number;
  title: string;
  message: string;
  notification_type: "attendance" | "academic_result" | "message";
  is_read: boolean;
  created_at: string;
  student_name: string | null;
  student_id: number | null;
};

type ParentAnnouncement = {
  id: number;
  title: string;
  message: string;
  school_class: string;
  school_class_id: number | null;
  teacher_name: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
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
  const [attendanceSummaries, setAttendanceSummaries] = useState<ParentAttendanceSummary[]>([]);
  const [academicResults, setAcademicResults] = useState<ParentAcademicResult[]>([]);
  const [notifications, setNotifications] = useState<ParentNotification[]>([]);
  const [announcements, setAnnouncements] = useState<ParentAnnouncement[]>([]);
  const [announcementsError, setAnnouncementsError] = useState("");
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [selectedAcademicTerm, setSelectedAcademicTerm] = useState("All Terms");
  const [selectedAttendanceFilter, setSelectedAttendanceFilter] = useState("All Records");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatMessages, setChatMessages] = useState<Message[][]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isSending, setIsSending] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const sendingRef = useRef(false);


  async function markNotificationAsRead(notificationId: number) {
    try {
      await apiRequest(
        `/parent/notifications/${notificationId}/read/`,
        { method: "PATCH" }
      );

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );

      setUnreadNotificationCount((previous) =>
        Math.max(0, previous - 1)
      );

    } catch (readError) {
      console.error("Unable to mark notification as read:", readError);
      setNotificationError("Unable to update notification. Please try again.");
    }
  }

  async function loadNotifications() {
    try {
      setNotificationError("");

      const data = await apiRequest("/parent/notifications/");

      const result = data as {
        unread_count: number;
        notifications: ParentNotification[];
      };

      setNotifications(result.notifications ?? []);
      setUnreadNotificationCount(result.unread_count ?? 0);

    } catch (notificationLoadError) {
      console.error("Unable to load notifications:", notificationLoadError);
      setNotificationError(notificationLoadError instanceof Error ? notificationLoadError.message : String(notificationLoadError));
    }
  }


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

  const firstChildAttendance = attendanceSummaries.find(
    (item) => item.student_id === firstChild?.id
  );

  // Filter and organize the child's attendance history.
  const filteredAttendanceRecords = (
    firstChildAttendance?.records ?? []
  )
    .filter(
      (record) =>
        selectedAttendanceFilter === "All Records" ||
        record.status.toLowerCase() ===
          selectedAttendanceFilter.toLowerCase()
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const firstChildAcademicResults = academicResults.filter(
    (item) => item.student_id === firstChild?.id
  );

  const filteredAcademicResults = firstChildAcademicResults.filter(
    (result) =>
      selectedAcademicTerm === "All Terms" ||
      result.term === selectedAcademicTerm
  );

  // Calculate overall academic performance.
  const overallAcademicAverage =
    firstChildAcademicResults.length > 0
      ? firstChildAcademicResults.reduce(
          (sum, result) => sum + Number(result.total_marks),
          0
        ) / firstChildAcademicResults.length
      : 0;

  // Identify the best and lowest-performing results.
  const bestAcademicResult =
    firstChildAcademicResults.length > 0
      ? [...firstChildAcademicResults].sort(
          (a, b) => Number(b.total_marks) - Number(a.total_marks)
        )[0]
      : null;

  const lowestAcademicResult =
    firstChildAcademicResults.length > 0
      ? [...firstChildAcademicResults].sort(
          (a, b) => Number(a.total_marks) - Number(b.total_marks)
        )[0]
      : null;

  // Count different subjects assessed.
  const totalSubjectsAssessed = new Set(
    firstChildAcademicResults.map((result) => result.subject)
  ).size;

  // Calculate average performance for each academic term.
  const termPerformance = ["Term 1", "Term 2", "Term 3"].map((term) => {
    const termResults = firstChildAcademicResults.filter(
      (result) => result.term === term
    );

    const average =
      termResults.length > 0
        ? termResults.reduce(
            (sum, result) => sum + Number(result.total_marks),
            0
          ) / termResults.length
        : 0;

    return {
      term,
      average,
      totalResults: termResults.length
    };
  });

  // Load the logged-in user's profile and conversations.
  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setError("");

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          window.location.href = "/login";
          return;
        }

        const profileData = await apiRequest("/profile/me/");

        if (!active) return;

        const userProfile = profileData as Profile;

        if (userProfile.role !== "parent") {
          window.location.href =
            userProfile.role === "teacher" ? "/teacher" : "/login";
          return;
        }

        setProfile(userProfile);

        let threads: ApiThread[] = [];

        try {
          const threadsData = await apiRequest("/threads/");

          if (!active) return;

          threads = Array.isArray(threadsData)
            ? (threadsData as ApiThread[])
            : Array.isArray((threadsData as { results?: ApiThread[] })?.results)
              ? (threadsData as { results: ApiThread[] }).results
              : [];
        } catch (threadsError) {
          console.error("Unable to load conversations:", threadsError);
        }
        
        // Load published school announcements for the parent.
        if (userProfile.role === "parent") {
          try {
            const announcementData = await apiRequest("/announcements/");

            if (!active) return;

            const loadedAnnouncements = Array.isArray(announcementData)
              ? announcementData as ParentAnnouncement[]
              : Array.isArray((announcementData as { announcements?: ParentAnnouncement[] })?.announcements)
                ? (announcementData as { announcements: ParentAnnouncement[] }).announcements
                : [];

            setAnnouncements(
              loadedAnnouncements.filter((item) => item.is_published)
            );
            setAnnouncementsError("");
          } catch (announcementError) {
            console.error("Unable to load announcements:", announcementError);
            setAnnouncements([]);
            setAnnouncementsError("Unable to load school announcements.");
          }
        }

        // Load notifications for the logged-in parent.
        if (userProfile.role === "parent") {
          await loadNotifications();
        } else {
          setNotifications([]);
          setUnreadNotificationCount(0);
        }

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
          setAttendanceSummaries([]);
        }

        // Load actual attendance records for the parent's children.
        if (userProfile.role === "parent") {
          try {
            const attendanceData = await apiRequest("/parent/attendance/");

            if (!active) return;

            const result = attendanceData as {
              children?: ParentAttendanceSummary[];
            };

            setAttendanceSummaries(result.children ?? []);
          } catch (attendanceError) {
            console.error("Unable to load attendance:", attendanceError);
            setAttendanceSummaries([]);
          }
        }

        // Load academic results for the parent's linked children.
        if (userProfile.role === "parent") {
          try {
            const academicData = await apiRequest("/parent/academic-results/");

            if (!active) return;

            const result = academicData as {
              total_results?: number;
              results?: ParentAcademicResult[];
            };

            setAcademicResults(result.results ?? []);
          } catch (academicError) {
            console.error("Unable to load academic results:", academicError);
            setAcademicResults([]);
          }
        } else {
          setAcademicResults([]);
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
    <main className="dashboard parent-dashboard">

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
            className="w-full mb-4 rounded-lg border border-red-700 px-4 py-3 text-left !text-[25px] font-bold !text-white !bg-red-600 hover:!bg-red-700 transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingOut ? "Logging out..." : " Logout"}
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
              aria-expanded={isNotificationOpen}
              onClick={() => {
                setIsNotificationOpen((open) => !open);
                if (!isNotificationOpen) {
                  void loadNotifications();
                }
              }}
            >
              Notifications
              {unreadNotificationCount > 0 && (
                <span className="notification-badge">
                  {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                </span>
              )}
            </button>

            {isNotificationOpen && (
              <div className="notification-panel">
                <div className="notification-panel-header">
                  <div>
                    <h3>Notifications</h3>
                    <p>{unreadNotificationCount} unread notifications</p>
                  </div>
                  <button
                    className="notification-close"
                    onClick={() => setIsNotificationOpen(false)}
                  >
                    Close
                  </button>
                </div>

                {notificationError && (
                  <p className="notification-error" role="alert">
                    {notificationError}
                  </p>
                )}

                {notifications.length === 0 ? (
                  <div className="notification-empty">
                    <p>No notifications yet.</p>
                  </div>
                ) : (
                  <div className="notification-list">
                    {notifications.map((notification) => (
                      <article
                        key={notification.id}
                        className={`notification-item ${
                          notification.is_read ? "read" : "unread"
                        }`}
                      >
                        <span className={`notification-type ${notification.notification_type}`}>
                          {notification.notification_type === "attendance"
                            ? "Attendance"
                            : notification.notification_type === "academic_result"
                              ? "Academic Results"
                              : "Message"}
                        </span>

                        <h4>{notification.title}</h4>
                        <p>{notification.message}</p>

                        {notification.student_name && (
                          <small>Student: {notification.student_name}</small>
                        )}

                        <small>
                          {new Date(notification.created_at).toLocaleString([], {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </small>

                        {!notification.is_read && (
                          <button
                            className="mark-notification-read"
                            onClick={() =>
                              void markNotificationAsRead(notification.id)
                            }
                          >
                            Mark as Read
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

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
                
              </div>

            </section>

            {/* DASHBOARD STATISTICS */}
            <section className="stats-grid">

              <div className="stat-card">

                <div className="stat-icon purple">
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

                {/* SCHOOL ANNOUNCEMENTS */}
                <div className="content-card announcement-card">

                  <div className="announcement-icon">
                    &#128226;
                  </div>

                  <div className="card-heading">
                    <h2>School Announcements</h2>
                  </div>

                  {announcementsError ? (
                    <div className="announcement-content">
                      <p>{announcementsError}</p>
                    </div>
                  ) : announcements.length === 0 ? (
                    <div className="announcement-content">
                      <h3>No Announcements Yet</h3>
                      <p>There are currently no published school announcements.</p>
                    </div>
                  ) : (
                    announcements.map((announcement) => (
                      <div
                        className="announcement-content"
                        key={announcement.id}
                        style={{
                          padding: "16px 0",
                          borderBottom: "1px solid #e5e7eb"
                        }}
                      >
                        <h3>{announcement.title}</h3>

                        <p style={{ whiteSpace: "pre-wrap" }}>
                          {announcement.message}
                        </p>

                        <div style={{
                          marginTop: "12px",
                          fontSize: "13px",
                          color: "#64748b"
                        }}>
                          <p>
                            <strong>Posted by:</strong> {announcement.teacher_name}
                          </p>
                          <p>
                            <strong>Class:</strong> {announcement.school_class}
                          </p>
                          <p>
                            <strong>Published:</strong>{" "}
                            {new Date(announcement.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))
                  )}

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
                      {firstChildAcademicResults.length > 0
                        ? "Connected"
                        : "No Results Yet"}
                    </span>
                  </div>

                  <p>
                    View your child's examination results,
                    subject marks, grades and overall
                    academic progress.
                  </p>

                  {firstChildAcademicResults.length > 0 ? (
                    <div style={{ marginTop: "20px" }}>

                      {/* ACADEMIC PERFORMANCE SUMMARY */}
                      <div style={{ marginBottom: "28px" }}>

                        <h4 style={{ marginBottom: "15px" }}>
                          Academic Performance Summary
                        </h4>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                            gap: "15px"
                          }}
                        >

                          <div style={{
                            padding: "18px",
                            borderRadius: "10px",
                            background: "#eff6ff",
                            border: "1px solid #dbeafe"
                          }}>
                            <small>Overall Average</small>
                            <h2 style={{ margin: "8px 0", color: "#1d4ed8" }}>
                              {overallAcademicAverage.toFixed(1)}%
                            </h2>
                            <small>Across all recorded subjects</small>
                          </div>

                          <div style={{
                            padding: "18px",
                            borderRadius: "10px",
                            background: "#ecfdf5",
                            border: "1px solid #d1fae5"
                          }}>
                            <small>Best-Performing Subject</small>
                            <h3 style={{ margin: "8px 0", color: "#047857" }}>
                              {bestAcademicResult?.subject ?? "N/A"}
                            </h3>
                            <strong>
                              {bestAcademicResult
                                ? `${bestAcademicResult.total_marks}/100`
                                : "No result"}
                            </strong>
                          </div>

                          <div style={{
                            padding: "18px",
                            borderRadius: "10px",
                            background: "#fff7ed",
                            border: "1px solid #fed7aa"
                          }}>
                            <small>Lowest-Performing Subject</small>
                            <h3 style={{ margin: "8px 0", color: "#c2410c" }}>
                              {lowestAcademicResult?.subject ?? "N/A"}
                            </h3>
                            <strong>
                              {lowestAcademicResult
                                ? `${lowestAcademicResult.total_marks}/100`
                                : "No result"}
                            </strong>
                          </div>

                          <div style={{
                            padding: "18px",
                            borderRadius: "10px",
                            background: "#f5f3ff",
                            border: "1px solid #ddd6fe"
                          }}>
                            <small>Total Subjects Assessed</small>
                            <h2 style={{ margin: "8px 0", color: "#6d28d9" }}>
                              {totalSubjectsAssessed}
                            </h2>
                            <small>Different subjects recorded</small>
                          </div>

                        </div>

                        {/* TERM PERFORMANCE COMPARISON */}
                        <div style={{
                          marginTop: "22px",
                          padding: "20px",
                          border: "1px solid #e5e7eb",
                          borderRadius: "10px",
                          background: "#ffffff"
                        }}>

                          <h4 style={{ marginBottom: "18px" }}>
                            Term Performance Comparison
                          </h4>

                          {termPerformance.map((term) => (
                            <div key={term.term} style={{ marginBottom: "18px" }}>

                              <div style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginBottom: "7px",
                                gap: "10px"
                              }}>
                                <strong>{term.term}</strong>

                                <span>
                                  {term.totalResults > 0
                                    ? `${term.average.toFixed(1)}%`
                                    : "No results"}
                                </span>
                              </div>

                              <div style={{
                                height: "12px",
                                width: "100%",
                                background: "#e5e7eb",
                                borderRadius: "10px",
                                overflow: "hidden"
                              }}>
                                <div style={{
                                  height: "100%",
                                  width: `${term.average}%`,
                                  background: "#2563eb",
                                  borderRadius: "10px",
                                  transition: "width 0.4s ease"
                                }} />
                              </div>

                            </div>
                          ))}

                          <small>
                            Performance is calculated using the average total
                            marks recorded in each academic term.
                          </small>

                        </div>

                      </div>

                      <h4 style={{ marginBottom: "12px" }}>
                        Academic Results History
                      </h4>

                      <div style={{ marginBottom: "18px" }}>
                        <label
                          htmlFor="academic-term-filter"
                          style={{
                            display: "block",
                            marginBottom: "8px",
                            fontWeight: "600"
                          }}
                        >
                          Filter Results by Term
                        </label>

                        <select
                          id="academic-term-filter"
                          value={selectedAcademicTerm}
                          onChange={(event) =>
                            setSelectedAcademicTerm(event.target.value)
                          }
                          style={{
                            padding: "10px",
                            border: "1px solid #d1d5db",
                            borderRadius: "8px",
                            width: "100%",
                            maxWidth: "250px",
                            background: "#ffffff"
                          }}
                        >
                          <option value="All Terms">All Terms</option>
                          <option value="Term 1">Term 1</option>
                          <option value="Term 2">Term 2</option>
                          <option value="Term 3">Term 3</option>
                        </select>
                      </div>

                      {filteredAcademicResults.length > 0 ? (
                        <div style={{ overflowX: "auto" }}>

                          <table
                            style={{
                              width: "100%",
                              minWidth: "850px",
                              borderCollapse: "collapse",
                              textAlign: "left"
                            }}
                          >
                            <thead>
                              <tr style={{ background: "#f3f4f6" }}>
                                {[
                                  "Subject",
                                  "Term",
                                  "Academic Year",
                                  "Assignment",
                                  "Test",
                                  "Examination",
                                  "Total",
                                  "Grade"
                                ].map((heading) => (
                                  <th
                                    key={heading}
                                    style={{
                                      padding: "12px",
                                      borderBottom: "1px solid #e5e7eb",
                                      fontSize: "13px",
                                      whiteSpace: "nowrap"
                                    }}
                                  >
                                    {heading}
                                  </th>
                                ))}
                              </tr>
                            </thead>

                            <tbody>
                              {filteredAcademicResults.map((result) => (
                                <tr key={result.id}>
                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.subject}
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.term}
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.academic_year}
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.assignment_marks}/20
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.test_marks}/30
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                    {result.examination_marks}/50
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb", fontWeight: "600" }}>
                                    {result.total_marks}/100
                                  </td>

                                  <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb", fontWeight: "600" }}>
                                    {result.grade}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                        </div>
                      ) : (
                        <p style={{ marginTop: "15px" }}>
                          No academic results have been recorded for {selectedAcademicTerm}.
                        </p>
                      )}

                    </div>
                  ) : (
                    <p style={{ marginTop: "15px" }}>
                      {firstChild
                        ? "No academic results have been recorded for your child yet."
                        : "No child is currently linked to your account."}
                    </p>
                  )}
                  <div className="record-footer">
                    <span>Academic Results</span>

                    <strong>
                      {firstChildAcademicResults.length > 0
                        ? `${firstChildAcademicResults.length} Result(s)`
                        : "Awaiting Results"}
                    </strong>
                  </div>

                </div>
                {/* ATTENDANCE OVERVIEW */}
                <div className="content-card record-card">

                  <div className="record-icon attendance-icon">
                  </div>

                  <div className="record-heading">
                    <h3>Attendance Overview</h3>

                    <span className="record-status">
                      {firstChildAttendance && firstChildAttendance.total_days > 0
                        ? "Connected"
                        : "No Records Yet"}
                    </span>
                  </div>

                  <p>
                    Monitor your child's daily attendance,
                    school presence, absences and attendance
                    history.
                  </p>

                  {firstChildAttendance && firstChildAttendance.total_days > 0 ? (
                    <>
                      <div className="record-footer">
                        <span>Attendance Rate</span>
                        <strong>{firstChildAttendance.attendance_percentage}%</strong>
                      </div>

                      <div className="record-footer">
                        <span>Present</span>
                        <strong>{firstChildAttendance.present_count}</strong>
                      </div>

                      <div className="record-footer">
                        <span>Absent</span>
                        <strong>{firstChildAttendance.absent_count}</strong>
                      </div>

                      <div className="record-footer">
                        <span>Late</span>
                        <strong>{firstChildAttendance.late_count}</strong>
                      </div>

                      <div className="record-footer">
                        <span>Recorded School Days</span>
                        <strong>{firstChildAttendance.total_days}</strong>
                      </div>

                      <div className="record-footer">
                        <span>Latest Attendance</span>
                        <strong>
                          {firstChildAttendance.latest_attendance
                            ? `${firstChildAttendance.latest_attendance.date} - ${firstChildAttendance.latest_attendance.status}`
                            : "Not available"}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <div className="record-footer">
                      <span>Attendance Records</span>
                      <strong>No records available</strong>
                    </div>
                  )}

                </div>

                              {/* ATTENDANCE HISTORY */}
                <div className="content-card record-card" style={{ gridColumn: "1 / -1" }}>

                  <div className="record-heading">
                    <h3>Attendance History</h3>
                    <span className="record-status">
                      {filteredAttendanceRecords.length} Record(s)
                    </span>
                  </div>

                  <p>
                    Review your child's previous attendance records
                    and check who recorded each attendance entry.
                  </p>

                  <div style={{ margin: "20px 0" }}>
                    <label htmlFor="attendance-filter">
                      Filter by attendance status:
                    </label>

                    <select
                      id="attendance-filter"
                      value={selectedAttendanceFilter}
                      onChange={(event) =>
                        setSelectedAttendanceFilter(event.target.value)
                      }
                      style={{
                        display: "block",
                        marginTop: "8px",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid #ccc",
                        width: "100%",
                        maxWidth: "250px"
                      }}
                    >
                      <option value="All Records">All Records</option>
                      <option value="Present">Present</option>
                      <option value="Absent">Absent</option>
                      <option value="Late">Late</option>
                    </select>
                  </div>

                  {filteredAttendanceRecords.length > 0 ? (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        textAlign: "left"
                      }}>
                        <thead>
                          <tr>
                            <th style={{ padding: "12px", borderBottom: "1px solid #ddd" }}>Date</th>
                            <th style={{ padding: "12px", borderBottom: "1px solid #ddd" }}>Status</th>
                            <th style={{ padding: "12px", borderBottom: "1px solid #ddd" }}>Recorded By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAttendanceRecords.map((record) => (
                            <tr key={record.id}>
                              <td style={{ padding: "12px", borderBottom: "1px solid #eee" }}>
                                {record.date}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #eee" }}>
                                <span style={{
                                  fontWeight: 600,
                                  color:
                                    record.status.toLowerCase() === "present"
                                      ? "#15803d"
                                      : record.status.toLowerCase() === "absent"
                                      ? "#dc2626"
                                      : "#d97706"
                                }}>
                                  {record.status}
                                </span>
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #eee" }}>
                                {record.marked_by || "Not available"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p style={{ marginTop: "15px" }}>
                      {firstChildAttendance?.records?.length
                        ? "No attendance records match the selected filter."
                        : "No attendance history is available yet."}
                    </p>
                  )}

                </div>
</div>

            </section>

            <footer className="footer" style={{ width: "100%", minHeight: "90px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: "8px", padding: "16px", marginTop: "auto", background: "#172554", color: "#ffffff", fontSize: "18px", fontWeight: 600, boxSizing: "border-box" }}>
  <p style={{ margin: 0 }}>Name: ISHIMWE Valens | Reg Number: 223003261</p>
  <p style={{ margin: 0 }}>&copy; 2026 ParentConnect. All rights reserved.</p>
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

              <a
                href="/conversations/new"
                className="new-conversation-button"
              >
                New conversation
              </a>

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
                      : (
                        <div className="empty-message">
                          No conversations available.{" "}
                          <a href="/conversations/new" className="new-conversation-link">
                            Start a conversation with a teacher.
                          </a>
                        </div>
                      )}

                  </div>

                )}

              </div>

            </div>

          </section>

        ) : activePage === "Students" ? (
  <section className="placeholder-panel">
    <div className="content-card">
      <h2>My Students</h2>
      <p>Information about your registered children.</p>
      {children.length === 0 ? (
        <p>No students are currently linked to your account.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px", marginTop: "20px" }}>
          {children.map((child) => (
            <div key={child.id} style={{ border: "1px solid #e5e7eb", borderRadius: "12px", padding: "20px", background: "white" }}>
              <h3>{child.full_name}</h3>
              <p><strong>Admission Number:</strong> {child.admission_number}</p>
              <p><strong>Class:</strong> {child.school_class?.name || "Not assigned"}</p>
              <p><strong>Academic Year:</strong> {child.school_class?.academic_year || "Not available"}</p>
              <p><strong>Class Teacher:</strong> {child.class_teachers?.map((teacher) => teacher.full_name).join(", ") || "Not assigned"}</p>
              <button onClick={() => setActivePage("Teachers")} style={{ marginTop: "12px", padding: "10px 16px", borderRadius: "8px", border: "none", background: "#2563eb", color: "white", cursor: "pointer" }}>
                View Teachers
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  </section>
) : activePage === "Teachers" ? (
  <section className="placeholder-panel">
    <div className="content-card">
      <h2>My Child's Teachers</h2>
      <p>Teachers responsible for your children's classes.</p>
      {children.flatMap((child) => child.class_teachers || []).filter((teacher, index, all) => all.findIndex((item) => item.id === teacher.id) === index).length === 0 ? (
        <p>No class teachers are currently assigned to your children.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px", marginTop: "20px" }}>
          {children.flatMap((child) => child.class_teachers || []).filter((teacher, index, all) => all.findIndex((item) => item.id === teacher.id) === index).map((teacher) => (
            <div key={teacher.id} style={{ border: "1px solid #e5e7eb", borderRadius: "12px", padding: "20px", background: "white" }}>
              <h3>{teacher.full_name}</h3>
              <p><strong>Role:</strong> Class Teacher</p>
              <p><strong>Responsible for:</strong> {children.filter((child) => child.class_teachers.some((item) => item.id === teacher.id)).map((child) => `${child.full_name} (${child.school_class.name})`).join(", ")}</p>
              <button onClick={() => setActivePage("Messages")} style={{ marginTop: "12px", padding: "10px 16px", borderRadius: "8px", border: "none", background: "#2563eb", color: "white", cursor: "pointer" }}>
                Open Messages
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  </section>
) : activePage === "Settings" ? (
  <section className="content-card" style={{ marginTop: "25px", padding: "28px" }}>
    <h2>Parent Account Settings</h2>
    <p>Manage your account information and security.</p>

    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px", marginTop: "25px" }}>
      <div style={{ padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
        <h3>Profile Information</h3>
        <p><strong>Full Name:</strong> {profile?.full_name || "Not available"}</p>
        <p><strong>Email:</strong> {profile?.email || "Not available"}</p>
        <p><strong>Account Type:</strong> Parent</p>
      </div>

      <div style={{ padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
        <h3>Account Security</h3>
        <p>Your account is protected by Supabase authentication.</p>
        <p>Use a strong password to protect your account.</p>
      </div>
    </div>

    <div style={{ marginTop: "25px", padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
      <h3>Change Password</h3>
      <p>Enter and confirm your new password.</p>

      <form onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const password = String(data.get("newPassword") || "");
        const confirmation = String(data.get("confirmPassword") || "");

        if (password.length < 8) {
          alert("Password must contain at least 8 characters.");
          return;
        }

        if (password !== confirmation) {
          alert("Passwords do not match.");
          return;
        }

        const { error } = await supabase.auth.updateUser({ password });

        if (error) {
          alert("Password update failed: " + error.message);
          return;
        }

        alert("Password updated successfully.");
        form.reset();
      }} style={{ display: "grid", gap: "15px", maxWidth: "500px", marginTop: "18px" }}>
        <input name="newPassword" type="password" required minLength={8}
          placeholder="New password"
          style={{ padding: "13px", border: "1px solid #d1d5db", borderRadius: "8px" }} />

        <input name="confirmPassword" type="password" required minLength={8}
          placeholder="Confirm new password"
          style={{ padding: "13px", border: "1px solid #d1d5db", borderRadius: "8px" }} />

        <button type="submit"
          style={{ padding: "13px", background: "#047857", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
          Update Password
        </button>
      </form>
    </div>
  </section>
) : (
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













