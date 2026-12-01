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

type TeacherClassStudent = {
  id: number;
  full_name: string;
  admission_number: string;
};

type TeacherClass = {
  id: number;
  name: string;
  academic_year: string;
  student_count: number;
  students: TeacherClassStudent[];
};

type TeacherClassesResponse = {
  teacher_name: string;
  total_classes: number;
  classes: TeacherClass[];
};

type AttendanceStudent = {
  id: number;
  full_name: string;
  admission_number: string;
  attendance_id: number | null;
  status: "present" | "absent" | "late" | null;
};

type AttendanceResponse = {
  class_id: number;
  class_name: string;
  academic_year: string;
  attendance_date: string;
  total_students: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  unmarked_count: number;
  attendance_percentage: number;
  students: AttendanceStudent[];
};
type TeacherStudent = {
  id: number;
  full_name: string;
  admission_number: string;
  class_id: number;
  class_name: string;
  academic_year: string;
};

type TeacherStudentsResponse = {
  teacher_name: string;
  total_students: number;
  students: TeacherStudent[];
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
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [messageText, setMessageText] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [navNotice, setNavNotice] = useState("");
// Attendance Management states.
const [selectedAttendanceClassId, setSelectedAttendanceClassId] =
  useState<number | null>(null);

const [attendanceDate, setAttendanceDate] = useState("");

useEffect(() => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  setAttendanceDate(`${year}-${month}-${day}`);
}, []);

const [attendanceStudents, setAttendanceStudents] =
  useState<AttendanceStudent[]>([]);

const [attendanceLoading, setAttendanceLoading] = useState(false);
const [attendanceSaving, setAttendanceSaving] = useState(false);
const [attendanceError, setAttendanceError] = useState("");
const [attendanceSuccess, setAttendanceSuccess] = useState("");
const [attendanceSummary, setAttendanceSummary] =
  useState<AttendanceResponse | null>(null);

  const [teacherClasses, setTeacherClasses] = useState<TeacherClass[]>([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [classesError, setClassesError] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  // My Students states.
  const [teacherStudents, setTeacherStudents] = useState<TeacherStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentClass, setSelectedStudentClass] = useState("all");

  const sendingRef = useRef(false);

  // Load teacher profile, dashboard statistics and conversations.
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

  const filteredThreads = threads.filter((thread) => {
    const search = conversationSearch.trim().toLowerCase();

    return (
      thread.parent_name.toLowerCase().includes(search) ||
      thread.student_name.toLowerCase().includes(search) ||
      thread.subject.toLowerCase().includes(search)
    );
  });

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

  // Send a reply to a parent.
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
  // Update the attendance status of a student.
  function updateAttendanceStatus(
    studentId: number,
    status: "present" | "absent" | "late"
  ) {
    setAttendanceStudents((previousStudents) =>
      previousStudents.map((student) =>
        student.id === studentId
          ? { ...student, status }
          : student
      )
    );

    setAttendanceSuccess("");
    setAttendanceError("");
  }

  // Save attendance records to the database.
  async function saveAttendance() {
    if (!selectedAttendanceClassId) {
      setAttendanceError("Please select a class.");
      return;
    }

    if (attendanceStudents.length === 0) {
      setAttendanceError("There are no students to mark.");
      return;
    }

    const unmarkedStudents = attendanceStudents.filter(
      (student) => student.status === null
    );

    if (unmarkedStudents.length > 0) {
      setAttendanceError(
        `Please mark attendance for all students. ${unmarkedStudents.length} student(s) are still unmarked.`
      );
      return;
    }

    setAttendanceSaving(true);
    setAttendanceError("");
    setAttendanceSuccess("");

    try {
      const records = attendanceStudents.map((student) => ({
        student_id: student.id,
        status: student.status,
      }));

      const result = await apiRequest(
        "/teacher/attendance/",
        {
          method: "POST",
          body: JSON.stringify({
            class_id: selectedAttendanceClassId,
            attendance_date: attendanceDate,
            records,
          }),
        }
      );

      // Refresh attendance after saving.
      const refreshedData = await apiRequest(
        `/teacher/attendance/?class_id=${selectedAttendanceClassId}&date=${attendanceDate}`
      ) as AttendanceResponse;

      setAttendanceSummary(refreshedData);
      setAttendanceStudents(refreshedData.students || []);

      setAttendanceSuccess(
        result.message || "Attendance saved successfully."
      );
    } catch (err) {
      setAttendanceError(
        err instanceof Error
          ? err.message
          : "Unable to save attendance. Please try again."
      );
    } finally {
      setAttendanceSaving(false);
    }
  }

  // Log out the teacher.
  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setError("");

    try {
      const { error: logoutError } = await supabase.auth.signOut({
  scope: "local",
});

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

  // Load classes assigned to the logged-in teacher.
  useEffect(() => {
    if (activeNav !== "My Classes") return;

    let active = true;

    async function loadTeacherClasses() {
      setClassesLoading(true);
      setClassesError("");

      try {
        const data = await apiRequest(
          "/teacher/classes/"
        ) as TeacherClassesResponse;

        if (!active) return;

        const loadedClasses = data.classes || [];

        setTeacherClasses(loadedClasses);

        setSelectedClassId((current) =>
          current && loadedClasses.some((item) => item.id === current)
            ? current
            : loadedClasses[0]?.id ?? null
        );
      } catch (err) {
        if (active) {
          setClassesError(
            err instanceof Error
              ? err.message
              : "Unable to load your assigned classes."
          );
        }
      } finally {
        if (active) {
          setClassesLoading(false);
        }
      }
    }

    void loadTeacherClasses();

    return () => {
      active = false;
    };
  }, [activeNav]);

  // Load students assigned to the logged-in teacher.
  useEffect(() => {
    if (activeNav !== "My Students") return;

    let active = true;

    async function loadTeacherStudents() {
      setStudentsLoading(true);
      setStudentsError("");

      try {
        const data = await apiRequest(
          "/teacher/students/"
        ) as TeacherStudentsResponse;

        if (!active) return;

        setTeacherStudents(data.students || []);
      } catch (err) {
        if (active) {
          setStudentsError(
            err instanceof Error
              ? err.message
              : "Unable to load your students."
          );
        }
      } finally {
        if (active) {
          setStudentsLoading(false);
        }
      }
    }

    void loadTeacherStudents();

    return () => {
      active = false;
    };
  }, [activeNav]);

  // Load classes for Attendance Management.
  useEffect(() => {
    if (activeNav !== "Attendance") return;

    let active = true;

    async function loadAttendanceClasses() {
      // Reuse classes already loaded in the dashboard.
      if (teacherClasses.length > 0) {
        setSelectedAttendanceClassId((current) =>
          current &&
          teacherClasses.some((item) => item.id === current)
            ? current
            : teacherClasses[0].id
        );

        return;
      }

      setClassesLoading(true);
      setClassesError("");

      try {
        const data = await apiRequest(
          "/teacher/classes/"
        ) as TeacherClassesResponse;

        if (!active) return;

        const loadedClasses = data.classes || [];

        setTeacherClasses(loadedClasses);

        setSelectedAttendanceClassId(
          loadedClasses[0]?.id ?? null
        );
      } catch (err) {
        if (active) {
          setClassesError(
            err instanceof Error
              ? err.message
              : "Unable to load classes for attendance."
          );
        }
      } finally {
        if (active) {
          setClassesLoading(false);
        }
      }
    }

    void loadAttendanceClasses();

    return () => {
      active = false;
    };
  }, [activeNav, teacherClasses]);

  // Load attendance records for the selected class and date.
  useEffect(() => {
    if (
      activeNav !== "Attendance" ||
      !selectedAttendanceClassId ||
      !attendanceDate
    ) {
      return;
    }

    let active = true;

    async function loadAttendance() {
      setAttendanceLoading(true);
      setAttendanceError("");
      setAttendanceSuccess("");
      setAttendanceStudents([]);
      setAttendanceSummary(null);

      try {
        const data = await apiRequest(
          `/teacher/attendance/?class_id=${selectedAttendanceClassId}&date=${attendanceDate}`
        ) as AttendanceResponse;

        if (!active) return;

        setAttendanceSummary(data);
        setAttendanceStudents(data.students || []);
      } catch (err) {
        if (active) {
          setAttendanceError(
            err instanceof Error
              ? err.message
              : "Unable to load attendance records."
          );
        }
      } finally {
        if (active) {
          setAttendanceLoading(false);
        }
      }
    }

    void loadAttendance();

    return () => {
      active = false;
    };
  }, [
    activeNav,
    selectedAttendanceClassId,
    attendanceDate,
  ]);

    // Handle dashboard navigation.
  function handleNavigation(label: string) {
    setActiveNav(label);
    setNavNotice("");

    if (
      label === "Dashboard" ||
      label === "My Classes" ||
      label === "My Students" ||
      label === "Attendance"
    ) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (label === "Parent Messages") {
      document.getElementById("parent-messages")?.scrollIntoView({
        behavior: "smooth",
      });
      return;
    }

    setNavNotice(
      `${label} will be available in a future development stage.`
    );
  }

  const navigationItems = [
    { label: "Dashboard", icon: "â–¦" },
    { label: "My Classes", icon: "â–¤" },
    { label: "My Students", icon: "â™™" },
    { label: "Parent Messages", icon: "âœ‰" },
    { label: "Attendance", icon: "âœ“" },
    { label: "Academic Performance", icon: "â–¥" },
    { label: "Announcements", icon: "â—‰" },
    { label: "Settings", icon: "âš™" },
  ];

  const teacherInitials = profile?.full_name
    ? profile.full_name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "T";

  const statistics = [
    {
      label: "Total Students",
      value: overview?.total_students ?? "--",
      description: "Students in your assigned classes",
      icon: "â™™",
      color: "purple",
    },
    {
      label: "Total Classes",
      value: overview?.total_classes ?? "--",
      description: "Classes assigned to you",
      icon: "â–¤",
      color: "blue",
    },
    {
      label: "Conversations",
      value: overview?.total_conversations ?? "--",
      description: "Parent communication conversations",
      icon: "âœ‰",
      color: "orange",
    },
    {
      label: "Total Messages",
      value: overview?.total_messages ?? "--",
      description: "Messages in your conversations",
      icon: "â–£",
      color: "green",
    },
  ];

  const studentClassOptions = Array.from(
    new Map<number, { id: number; name: string }>(
      teacherStudents.map((student) => [
        student.class_id,
        {
          id: student.class_id,
          name: student.class_name,
        },
      ])
    ).values()
  );

  const filteredStudents = teacherStudents.filter((student) => {
    const search = studentSearch.trim().toLowerCase();

    const matchesSearch =
      student.full_name.toLowerCase().includes(search) ||
      student.admission_number.toLowerCase().includes(search);

    const matchesClass =
      selectedStudentClass === "all" ||
      student.class_id.toString() === selectedStudentClass;

    return matchesSearch && matchesClass;
  });

  return (
    <div className="dashboard">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">P</div>
          <div>
            <h2>ParentConnect</h2>
            <span>Communication Portal</span>
          </div>
        </div>

        <div className="profile">
          <div className="avatar">{teacherInitials}</div>
          <div className="profile-info">
            <h4>{profile?.full_name || "Teacher"}</h4>
            <p>Teacher Account</p>
          </div>
        </div>

        <div className="nav-label">MAIN MENU</div>

        <nav className="navigation">
          {navigationItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`nav-item ${
                activeNav === item.label ? "active" : ""
              }`}
              onClick={() => handleNavigation(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {[
                "Attendance",
                "Academic Performance",
                "Announcements",
                "Settings",
              ].includes(item.label) && (
                <span className="nav-soon">SOON</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <strong>Need assistance?</strong>
            <p>ParentConnect teacher support.</p>
            <button
              type="button"
              onClick={() =>
                setNavNotice(
                  "Please contact your school administrator for assistance."
                )
              }
            >
              Get Support
            </button>
          </div>

          <button
            type="button"
            className="nav-item logout-button"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
          </button>

          <div className="version">ParentConnect Â· 2026</div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        {/* TOP HEADER */}
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Home / Teacher Portal / {activeNav}
            </div>
            <h1>{activeNav}</h1>
          </div>

          <div className="topbar-actions">
            <div className="topbar-user">
              <div className="avatar">{teacherInitials}</div>
              <div>
                <h4>{profile?.full_name || "Teacher"}</h4>
                <p>Teacher Account</p>
              </div>
            </div>
          </div>
        </header>

        {activeNav === "My Classes" ? (
          <section className="content-card" style={{ marginTop: "25px" }}>
            <div
              className="card-heading"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "15px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h3>My Assigned Classes</h3>
                <p>View your classes and the students assigned to each class.</p>
              </div>
            </div>

            {classesLoading ? (
              <div className="empty-state">
                <h3>Loading your classes...</h3>
                <p>Please wait while we retrieve your assigned classes.</p>
              </div>
            ) : classesError ? (
              <div className="error-message" role="alert">
                Unable to load your classes: {classesError}
              </div>
            ) : teacherClasses.length === 0 ? (
              <div className="empty-state">
                <h3>No classes assigned</h3>
                <p>
                  No classes are currently assigned to your teacher account.
                  Please contact your school administrator.
                </p>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "16px",
                    margin: "20px 0",
                  }}
                >
                  <div className="stat-card">
                    <h3>{teacherClasses.length}</h3>
                    <p>Assigned Classes</p>
                  </div>

                  <div className="stat-card">
                    <h3>
                      {teacherClasses.reduce(
                        (total, item) => total + item.student_count,
                        0
                      )}
                    </h3>
                    <p>Total Students</p>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "18px",
                  }}
                >
                  {teacherClasses.map((schoolClass) => (
                    <div
                      key={schoolClass.id}
                      className="content-card"
                      style={{
                        border: "1px solid #e5e7eb",
                        padding: "20px",
                      }}
                    >
                      <h3>{schoolClass.name}</h3>

                      <p style={{ marginTop: "10px" }}>
                        <strong>Academic Year:</strong>{" "}
                        {schoolClass.academic_year}
                      </p>

                      <p style={{ marginTop: "8px" }}>
                        <strong>Students:</strong> {schoolClass.student_count}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedClassId(
                            selectedClassId === schoolClass.id
                              ? null
                              : schoolClass.id
                          )
                        }
                        style={{ marginTop: "15px" }}
                      >
                        {selectedClassId === schoolClass.id
                          ? "Hide Students"
                          : "View Students"}
                      </button>

                      {selectedClassId === schoolClass.id && (
                        <div style={{ marginTop: "20px" }}>
                          <h4>Students in {schoolClass.name}</h4>

                          {schoolClass.students.length === 0 ? (
                            <p style={{ marginTop: "12px" }}>
                              No students are currently registered in this class.
                            </p>
                          ) : (
                            <div
                              style={{
                                overflowX: "auto",
                                marginTop: "12px",
                              }}
                            >
                              <table
                                style={{
                                  width: "100%",
                                  borderCollapse: "collapse",
                                  textAlign: "left",
                                }}
                              >
                                <thead>
                                  <tr>
                                    <th style={{ padding: "10px", borderBottom: "1px solid #e5e7eb" }}>
                                      Student Name
                                    </th>
                                    <th style={{ padding: "10px", borderBottom: "1px solid #e5e7eb" }}>
                                      Admission Number
                                    </th>
                                  </tr>
                                </thead>

                                <tbody>
                                  {schoolClass.students.map((student) => (
                                    <tr key={student.id}>
                                      <td style={{ padding: "10px", borderBottom: "1px solid #e5e7eb" }}>
                                        {student.full_name}
                                      </td>
                                      <td style={{ padding: "10px", borderBottom: "1px solid #e5e7eb" }}>
                                        {student.admission_number}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                      </>
            )}
          </section>
        ) : activeNav === "Attendance" ? (
          <section
            className="content-card"
            style={{ marginTop: "25px" }}
          >
            <div
              className="card-heading"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "15px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h3>Attendance Management</h3>
                <p>
                  Record and manage daily attendance for students
                  in your assigned classes.
                </p>
              </div>

              <span className="child-status">
                Daily Attendance
              </span>
            </div>

            {/* CLASS AND DATE SELECTION */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "18px",
                margin: "25px 0",
              }}
            >
              <div>
                <label
                  htmlFor="attendance-class"
                  style={{
                    display: "block",
                    fontWeight: 600,
                    marginBottom: "8px",
                  }}
                >
                  Select Class
                </label>

                <select
                  id="attendance-class"
                  value={selectedAttendanceClassId ?? ""}
                  onChange={(event) =>
                    setSelectedAttendanceClassId(
                      event.target.value
                        ? Number(event.target.value)
                        : null
                    )
                  }
                  disabled={classesLoading}
                  style={{
                    width: "100%",
                    padding: "12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    background: "#fff",
                    fontSize: "14px",
                  }}
                >
                  <option value="">
                    Select your assigned class
                  </option>

                  {teacherClasses.map((schoolClass) => (
                    <option
                      key={schoolClass.id}
                      value={schoolClass.id}
                    >
                      {schoolClass.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="attendance-date"
                  style={{
                    display: "block",
                    fontWeight: 600,
                    marginBottom: "8px",
                  }}
                >
                  Attendance Date
                </label>

                <input
                  id="attendance-date"
                  type="date"
                  value={attendanceDate}
                  onChange={(event) =>
                    setAttendanceDate(event.target.value)
                  }
                  style={{
                    width: "100%",
                    padding: "12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>
            </div>

            {/* LOADING AND ERROR MESSAGES */}
            {classesLoading && (
              <div className="empty-state">
                <h3>Loading assigned classes...</h3>
                <p>Please wait while we retrieve your classes.</p>
              </div>
            )}

            {classesError && (
              <div className="error-message" role="alert">
                {classesError}
              </div>
            )}

            {attendanceError && (
              <div className="error-message" role="alert">
                {attendanceError}
              </div>
            )}

            {attendanceSuccess && (
              <div className="success-message" role="status">
                {attendanceSuccess}
              </div>
            )}

            {!classesLoading &&
              !classesError &&
              teacherClasses.length === 0 && (
                <div className="empty-state">
                  <h3>No assigned classes</h3>
                  <p>
                    You do not currently have any assigned classes.
                    Please contact your school administrator.
                  </p>
                </div>
              )}

            {/* ATTENDANCE SUMMARY */}
            {selectedAttendanceClassId &&
              !attendanceLoading &&
              attendanceSummary && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(140px, 1fr))",
                      gap: "15px",
                      margin: "20px 0",
                    }}
                  >
                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.total_students}
                      </h3>
                      <p>Total Students</p>
                    </div>

                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.present_count}
                      </h3>
                      <p>Present</p>
                    </div>

                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.absent_count}
                      </h3>
                      <p>Absent</p>
                    </div>

                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.late_count}
                      </h3>
                      <p>Late</p>
                    </div>

                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.unmarked_count}
                      </h3>
                      <p>Unmarked</p>
                    </div>

                    <div className="stat-card">
                      <h3>
                        {attendanceSummary.attendance_percentage}%
                      </h3>
                      <p>Attendance Rate</p>
                    </div>
                  </div>

                  <div style={{ margin: "20px 0" }}>
                    <h3>
                      {attendanceSummary.class_name}
                    </h3>

                    <p style={{ marginTop: "7px", color: "#64748b" }}>
                      Academic Year: {attendanceSummary.academic_year}
                    </p>

                    <p style={{ marginTop: "5px", color: "#64748b" }}>
                      Date: {attendanceSummary.attendance_date}
                    </p>
                  </div>
                </>
              )}

            {/* ATTENDANCE TABLE */}
            {attendanceLoading ? (
              <div className="empty-state">
                <h3>Loading attendance records...</h3>
                <p>
                  Please wait while we retrieve student attendance.
                </p>
              </div>
            ) : selectedAttendanceClassId &&
              attendanceSummary &&
              attendanceStudents.length === 0 ? (
              <div className="empty-state">
                <h3>No students found</h3>
                <p>
                  There are no students registered in this class.
                </p>
              </div>
            ) : attendanceStudents.length > 0 ? (
              <>
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      minWidth: "750px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f8fafc" }}>
                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          No.
                        </th>

                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          Student Name
                        </th>

                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          Admission Number
                        </th>

                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          Attendance Status
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {attendanceStudents.map((student, index) => (
                        <tr key={student.id}>
                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                            }}
                          >
                            {index + 1}
                          </td>

                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                              fontWeight: 600,
                            }}
                          >
                            {student.full_name}
                          </td>

                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                            }}
                          >
                            {student.admission_number}
                          </td>

                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateAttendanceStatus(
                                    student.id,
                                    "present"
                                  )
                                }
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: "6px",
                                  border: "1px solid #16a34a",
                                  background:
                                    student.status === "present"
                                      ? "#16a34a"
                                      : "#fff",
                                  color:
                                    student.status === "present"
                                      ? "#fff"
                                      : "#16a34a",
                                  cursor: "pointer",
                                  fontWeight: 600,
                                }}
                              >
                                Present
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  updateAttendanceStatus(
                                    student.id,
                                    "absent"
                                  )
                                }
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: "6px",
                                  border: "1px solid #dc2626",
                                  background:
                                    student.status === "absent"
                                      ? "#dc2626"
                                      : "#fff",
                                  color:
                                    student.status === "absent"
                                      ? "#fff"
                                      : "#dc2626",
                                  cursor: "pointer",
                                  fontWeight: 600,
                                }}
                              >
                                Absent
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  updateAttendanceStatus(
                                    student.id,
                                    "late"
                                  )
                                }
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: "6px",
                                  border: "1px solid #d97706",
                                  background:
                                    student.status === "late"
                                      ? "#d97706"
                                      : "#fff",
                                  color:
                                    student.status === "late"
                                      ? "#fff"
                                      : "#d97706",
                                  cursor: "pointer",
                                  fontWeight: 600,
                                }}
                              >
                                Late
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* SAVE ATTENDANCE BUTTON */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: "25px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void saveAttendance()}
                    disabled={
                      attendanceSaving ||
                      attendanceLoading ||
                      attendanceStudents.some(
                        (student) => student.status === null
                      )
                    }
                    style={{
                      padding: "13px 24px",
                      border: "none",
                      borderRadius: "8px",
                      background:
                        attendanceSaving ||
                        attendanceStudents.some(
                          (student) => student.status === null
                        )
                          ? "#94a3b8"
                          : "#2563eb",
                      color: "#fff",
                      fontWeight: 600,
                      cursor:
                        attendanceSaving ||
                        attendanceStudents.some(
                          (student) => student.status === null
                        )
                          ? "not-allowed"
                          : "pointer",
                    }}
                  >
                    {attendanceSaving
                      ? "Saving Attendance..."
                      : "Save Attendance"}
                  </button>
                </div>

                {attendanceStudents.some(
                  (student) => student.status === null
                ) && (
                  <p
                    style={{
                      marginTop: "12px",
                      textAlign: "right",
                      color: "#d97706",
                      fontSize: "13px",
                    }}
                  >
                    Please mark all students before saving attendance.
                  </p>
                )}
              </>
            ) : null}
          </section>
        ) : activeNav === "My Students" ? (
          <section className="content-card" style={{ marginTop: "25px" }}>
            <div className="card-heading">
              <div>
                <h3>Student Management</h3>
                <p>View and search students in your assigned classes.</p>
              </div>

              <span className="child-status">
                {teacherStudents.length} Registered Students
              </span>
            </div>

            {studentsLoading ? (
              <div className="empty-state">
                <h3>Loading your students...</h3>
                <p>Please wait while we retrieve your student records.</p>
              </div>
            ) : studentsError ? (
              <div className="error-message" role="alert">
                Unable to load students: {studentsError}
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "16px",
                    margin: "20px 0",
                  }}
                >
                  <div className="stat-card">
                    <h3>{teacherStudents.length}</h3>
                    <p>Total Students</p>
                  </div>

                  <div className="stat-card">
                    <h3>{studentClassOptions.length}</h3>
                    <p>Assigned Classes</p>
                  </div>

                  <div className="stat-card">
                    <h3>{filteredStudents.length}</h3>
                    <p>Displayed Students</p>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "15px",
                    marginBottom: "22px",
                  }}
                >
                  <div>
                    <label
                      htmlFor="student-search"
                      style={{
                        display: "block",
                        fontWeight: 600,
                        marginBottom: "8px",
                      }}
                    >
                      Search Students
                    </label>

                    <input
                      id="student-search"
                      type="search"
                      placeholder="Search by name or admission number..."
                      value={studentSearch}
                      onChange={(event) =>
                        setStudentSearch(event.target.value)
                      }
                      style={{
                        width: "100%",
                        padding: "12px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        fontSize: "14px",
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student-class-filter"
                      style={{
                        display: "block",
                        fontWeight: 600,
                        marginBottom: "8px",
                      }}
                    >
                      Filter by Class
                    </label>

                    <select
                      id="student-class-filter"
                      value={selectedStudentClass}
                      onChange={(event) =>
                        setSelectedStudentClass(event.target.value)
                      }
                      style={{
                        width: "100%",
                        padding: "12px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        background: "#fff",
                        fontSize: "14px",
                      }}
                    >
                      <option value="all">All Assigned Classes</option>

                      {studentClassOptions.map((schoolClass) => (
                        <option
                          key={schoolClass.id}
                          value={schoolClass.id.toString()}
                        >
                          {schoolClass.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {teacherStudents.length === 0 ? (
                  <div className="empty-state">
                    <h3>No students assigned</h3>
                    <p>
                      No students are currently registered in your assigned
                      classes. Please contact your school administrator.
                    </p>
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="empty-state">
                    <h3>No matching students found</h3>
                    <p>
                      Try another student name, admission number, or class.
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setStudentSearch("");
                        setSelectedStudentClass("all");
                      }}
                      style={{ marginTop: "12px" }}
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        textAlign: "left",
                        minWidth: "650px",
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          <th style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>No.</th>
                          <th style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>Student Name</th>
                          <th style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>Admission Number</th>
                          <th style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>Class</th>
                          <th style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>Academic Year</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredStudents.map((student, index) => (
                          <tr key={student.id}>
                            <td style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>
                              {index + 1}
                            </td>

                            <td style={{ padding: "14px", borderBottom: "1px solid #e5e7eb", fontWeight: 600 }}>
                              {student.full_name}
                            </td>

                            <td style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>
                              {student.admission_number}
                            </td>

                            <td style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>
                              {student.class_name}
                            </td>

                            <td style={{ padding: "14px", borderBottom: "1px solid #e5e7eb" }}>
                              {student.academic_year}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <p style={{ marginTop: "18px", color: "#64748b", fontSize: "13px" }}>
                  Showing {filteredStudents.length} of {teacherStudents.length} students.
                </p>
              </>
            )}
          </section>
        ) : (
          <>
        {/* WELCOME BANNER */}
        <section className="welcome-section">
          <div>
            <div className="welcome-label">TEACHER DASHBOARD</div>
            <h1>
              Welcome back, {profile?.full_name || "Teacher"}!
            </h1>
            <p>
              Manage your teaching activities and stay connected
              with parents through ParentConnect.
            </p>

            <button
              type="button"
              onClick={() => handleNavigation("Parent Messages")}
            >
              View Parent Messages â†’
            </button>
          </div>

          <div className="welcome-decoration" aria-hidden="true">
            <span>âœ¦</span>
          </div>
        </section>

        {/* NOTIFICATIONS AND ERRORS */}
        {navNotice && (
          <div className="success-message" role="status">
            {navNotice}
          </div>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {overviewError && (
          <div className="error-message" role="alert">
            Unable to load dashboard statistics: {overviewError}
          </div>
        )}

        {/* DASHBOARD STATISTICS */}
        <section>
          <div className="card-heading">
            <div>
              <h3>Dashboard Overview</h3>
              <p>A summary of your teaching and communication activities.</p>
            </div>
          </div>

          <div
            className="stats-grid"
            style={{
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            }}
          >
            {statistics.map((stat) => (
              <div className="stat-card" key={stat.label}>
                <div className={`stat-icon ${stat.color}`}>
                  {stat.icon}
                </div>
                <div className="stat-info">
                  <h3>
                    {loading && !overview ? "..." : stat.value}
                  </h3>
                  <p>{stat.label}</p>
                  <small>{stat.description}</small>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* TEACHER PROFILE AND QUICK ACTIONS */}
        <section className="dashboard-grid" style={{ marginTop: "25px" }}>
          <div className="content-card">
            <div className="card-heading">
              <div>
                <h3>Teacher Profile</h3>
                <p>Your account information</p>
              </div>
              <span className="child-status">Active Account</span>
            </div>

            <div className="topbar-user" style={{ marginBottom: "20px" }}>
              <div
                className="avatar"
                style={{ width: "55px", height: "55px", fontSize: "18px" }}
              >
                {teacherInitials}
              </div>
              <div>
                <h4 style={{ fontSize: "15px" }}>
                  {profile?.full_name || "Loading teacher..."}
                </h4>
                <p>Teacher</p>
              </div>
            </div>

            <div className="contact-info">
              <p>
                <strong>Email address</strong>
              </p>
              <p>{profile?.email || "Loading..."}</p>
              <p style={{ marginTop: "13px" }}>
                <strong>Account type</strong>
              </p>
              <p>Teacher</p>
            </div>
          </div>

          <div className="content-card">
            <div className="card-heading">
              <div>
                <h3>Quick Actions</h3>
                <p>Access your main activities</p>
              </div>
            </div>

            <div className="quick-actions">
              <button
                type="button"
                onClick={() => handleNavigation("Parent Messages")}
              >
                <span className="quick-action-icon purple-bg">âœ‰</span>
                <span>
                  <strong>Parent Messages</strong>
                  <small>Communicate with parents</small>
                </span>
                <span>â†’</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigation("My Classes")}
              >
                <span className="quick-action-icon blue-bg">â–¤</span>
                <span>
                  <strong>My Classes</strong>
                  <small>View assigned classes</small>
                </span>
                <span>â†’</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigation("Attendance")}
              >
                <span className="quick-action-icon green-bg">âœ“</span>
                <span>
                  <strong>Attendance</strong>
                  <small>Manage student attendance</small>
                </span>
                <span>â†’</span>
              </button>
            </div>
          </div>
        </section>

        {/* PARENT COMMUNICATION */}
        <section
          id="parent-messages"
          className="content-card"
          style={{ marginTop: "25px" }}
        >
          <div className="card-heading">
            <div>
              <h3>Parent Communication</h3>
              <p>View conversations and communicate with parents.</p>
            </div>
            <span className="realtime-status">â— Communication</span>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading parent conversations...</p>
            </div>
          ) : threads.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">âœ‰</div>
              <h3>No conversations available</h3>
              <p>Parent conversations will appear here when available.</p>
            </div>
          ) : (
            <div
              className="chat-container"
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(230px, 0.85fr) minmax(0, 2fr)",
                gap: "18px",
                minHeight: "500px",
              }}
            >
              {/* CONVERSATION LIST */}
              <div className="content-card" style={{ padding: "15px" }}>
                <div className="card-heading">
                  <div>
                    <h3>Messages</h3>
                    <p>{threads.length} conversation(s)</p>
                  </div>
                </div>

                <div className="conversation-search">
                  <span aria-hidden="true">âŒ•</span>
                  <input
                    type="search"
                    placeholder="Search parent or student..."
                    value={conversationSearch}
                    onChange={(event) =>
                      setConversationSearch(event.target.value)
                    }
                    aria-label="Search parent conversations"
                  />
                </div>

                <div className="conversation-list">
                  {filteredThreads.length === 0 ? (
                    <div className="conversation-no-results">
                      No matching conversations found.
                    </div>
                  ) : (
                  filteredThreads.map((thread) => {
                    const lastMessage =
                      thread.messages?.[thread.messages.length - 1];

                    return (
                      <button
                        key={thread.id}
                        type="button"
                        className={`conversation-item ${
                          selectedThreadId === thread.id ? "active" : ""
                        }`}
                        onClick={() => setSelectedThreadId(thread.id)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <div className="chat-contact">
                          <div className="avatar">
                            {thread.parent_name
                              .split(" ")
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join("")
                              .toUpperCase()}
                          </div>

                          <div className="chat-contact-info">
                            <strong>{thread.parent_name}</strong>
                            <p>{thread.student_name}</p>
                            <small>{thread.subject}</small>
                            <small className="chat-time">
                              {lastMessage
                                ? formatTime(lastMessage.created_at)
                                : "No messages yet"}
                            </small>
                          </div>
                        </div>

                        <p className="conversation-preview">
                          {lastMessage?.body || "No messages yet"}
                        </p>
                      </button>
                    );
                  })
                  )}
                </div>
              </div>

              {/* CHAT WINDOW */}
              <div className="chat-main">
                {selectedThread ? (
                  <>
                    <div className="chat-header">
                      <div className="chat-teacher">
                        <div className="avatar">
                          {selectedThread.parent_name
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <h3>{selectedThread.parent_name}</h3>
                          <p>
                            Parent of {selectedThread.student_name}
                          </p>
                        </div>
                      </div>

                      <div className="chat-subject">
                        {selectedThread.subject}
                      </div>
                    </div>

                    <div className="chat-messages">
                      {selectedThread.messages?.length ? (
                        selectedThread.messages.map((message) => {
                          const isTeacher =
                            message.sender === profile?.id;

                          return (
                            <div
                              key={message.id}
                              className={`message-row ${
                                isTeacher ? "my-message" : ""
                              }`}
                            >
                              <div
                                className={`message-bubble ${
                                  isTeacher ? "teacher-message" : ""
                                }`}
                              >
                                <strong>{message.sender_name}</strong>
                                <p>{message.body}</p>
                                <small>
                                  {formatTime(message.created_at)}
                                </small>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="empty-state">
                          <p>No messages in this conversation yet.</p>
                        </div>
                      )}
                    </div>

                    {/* MESSAGE COMPOSER */}
                    <form
                      className="message-composer"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void sendReply();
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Write your reply to the parent..."
                        value={messageText}
                        onChange={(event) =>
                          setMessageText(event.target.value)
                        }
                      />

                      <button
                        type="submit"
                        disabled={!messageText.trim() || isSending}
                      >
                        {isSending ? "Sending..." : "Send Message âž¤"}
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="empty-state">
                    <h3>Select a conversation</h3>
                    <p>Choose a parent conversation to view messages.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

          </>
        )}
        {/* FOOTER */}
        <footer className="footer">
          Â© 2026 ParentConnect. All rights reserved.
        </footer>
      </main>
    </div>
  );
}







