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
type AttendanceReportRecord = {
  id: number;
  student_id: number;
  student_name: string;
  admission_number: string;
  class_id: number;
  class_name: string;
  attendance_date: string;
  status: "present" | "absent" | "late";
  marked_by: string;
};

type AttendanceReportResponse = {
  class_id: number;
  class_name: string;
  academic_year: string;
  start_date: string;
  end_date: string;
  total_students: number;
  total_records: number;
  total_attendance_days: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  attendance_percentage: number;
  records: AttendanceReportRecord[];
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
type AcademicResult = {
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

type AcademicResultsResponse = {
  total_results: number;
  results: AcademicResult[];
};
type TeacherAnnouncement = {
  id: number;
  title: string;
  message: string;
  school_class: string | null;
  school_class_id: number | null;
  teacher_name: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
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

// Attendance Reports states.
const [reportClassId, setReportClassId] = useState<number | null>(null);
const [reportStartDate, setReportStartDate] = useState("");
const [reportEndDate, setReportEndDate] = useState("");
const [attendanceReport, setAttendanceReport] =
  useState<AttendanceReportResponse | null>(null);
const [reportLoading, setReportLoading] = useState(false);
const [reportError, setReportError] = useState("");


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

  // Academic Performance states.
const [academicResults, setAcademicResults] = useState<AcademicResult[]>([]);
const [academicLoading, setAcademicLoading] = useState(false);
const [academicSaving, setAcademicSaving] = useState(false);
const [academicError, setAcademicError] = useState("");
const [academicSuccess, setAcademicSuccess] = useState("");

const [academicClassId, setAcademicClassId] = useState("");
const [academicStudentId, setAcademicStudentId] = useState("");
const [academicSubject, setAcademicSubject] = useState("");
const [academicTerm, setAcademicTerm] = useState("Term 1");

const [assignmentMarks, setAssignmentMarks] = useState("");
const [testMarks, setTestMarks] = useState("");
const [examinationMarks, setExaminationMarks] = useState("");

// Teacher Announcements states.
const [announcements, setAnnouncements] = useState<TeacherAnnouncement[]>([]);
const [announcementsLoading, setAnnouncementsLoading] = useState(false);
const [announcementSaving, setAnnouncementSaving] = useState(false);
const [announcementError, setAnnouncementError] = useState("");
const [announcementSuccess, setAnnouncementSuccess] = useState("");

const [announcementTitle, setAnnouncementTitle] = useState("");
const [announcementMessage, setAnnouncementMessage] = useState("");
const [announcementClassId, setAnnouncementClassId] = useState("");

const [editingAnnouncementId, setEditingAnnouncementId] = useState<number | null>(null);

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
          router.replace("/parent");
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

        const loadedThreads = Array.isArray(data)
          ? (data as ApiThread[])
          : Array.isArray((data as { results?: ApiThread[] })?.results)
            ? (data as { results: ApiThread[] }).results
            : [];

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

  const filteredThreads = (Array.isArray(threads) ? threads : []).filter((thread) => {
    const search = conversationSearch.trim().toLowerCase();

    return (
      thread.parent_name.toLowerCase().includes(search) ||
      thread.student_name.toLowerCase().includes(search) ||
      thread.subject.toLowerCase().includes(search)
    );
  });

  const selectedThread = (Array.isArray(threads) ? threads : []).find(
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
// Load data for Academic Performance.
useEffect(() => {

  
  if (activeNav !== "Academic Performance") return;

  let active = true;

  async function loadAcademicData() {
    setAcademicLoading(true);
    setAcademicError("");

    try {
      const [classData, studentData, resultData] = await Promise.all([
        apiRequest("/teacher/classes/") as Promise<TeacherClassesResponse>,
        apiRequest("/teacher/students/") as Promise<TeacherStudentsResponse>,
        apiRequest("/teacher/academic-results/") as Promise<AcademicResultsResponse>,
      ]);

      if (!active) return;

      const loadedClasses = classData.classes || [];

      setTeacherClasses(loadedClasses);
      setTeacherStudents(studentData.students || []);
      setAcademicResults(resultData.results || []);

      setAcademicClassId((current) =>
        current && loadedClasses.some((item) => item.id.toString() === current)
          ? current
          : loadedClasses[0]?.id.toString() || ""
      );
    } catch (err) {
      if (active) {
        setAcademicError(
          err instanceof Error
            ? err.message
            : "Unable to load academic performance data."
        );
      }
    } finally {
      if (active) {
        setAcademicLoading(false);
      }
    }
  }

  void loadAcademicData();

  return () => {
    active = false;
  };
}, [activeNav]);

  // Load teacher announcements and assigned classes.
useEffect(() => {
  if (activeNav !== "Announcements") return;

  let active = true;

  async function loadAnnouncements() {
    setAnnouncementsLoading(true);
    setAnnouncementError("");
    setAnnouncementSuccess("");

    try {
      const [announcementData, classData] = await Promise.all([
        apiRequest("/announcements/"),
        apiRequest("/teacher/classes/") as Promise<TeacherClassesResponse>,
      ]);

      if (!active) return;

      const loadedAnnouncements = Array.isArray(announcementData)
        ? announcementData
        : announcementData.announcements || [];

      setAnnouncements(loadedAnnouncements);
      setTeacherClasses(classData.classes || []);
    } catch (err) {
      if (active) {
        setAnnouncementError(
          err instanceof Error
            ? err.message
            : "Unable to load announcements."
        );
      }
    } finally {
      if (active) {
        setAnnouncementsLoading(false);
      }
    }
  }

  void loadAnnouncements();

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

  // Load classes for Attendance Reports.
  useEffect(() => {
    if (activeNav !== "Attendance Reports") return;

    let active = true;

    async function loadReportClasses() {
      if (teacherClasses.length > 0) {
        setReportClassId((current) =>
          current && teacherClasses.some((item) => item.id === current)
            ? current
            : teacherClasses[0].id
        );
        return;
      }

      setReportError("");

      try {
        const data = await apiRequest(
          "/teacher/classes/"
        ) as TeacherClassesResponse;

        if (!active) return;

        const loadedClasses = data.classes || [];
        setTeacherClasses(loadedClasses);
        setReportClassId(loadedClasses[0]?.id ?? null);
      } catch (err) {
        if (active) {
          setReportError(
            err instanceof Error
              ? err.message
              : "Unable to load classes for attendance reports."
          );
        }
      }
    }

    void loadReportClasses();

    return () => {
      active = false;
    };
  }, [activeNav, teacherClasses, reportClassId]);

  // Set the default Attendance Reports date range.
  useEffect(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    if (!reportStartDate) {
      setReportStartDate(`${year}-${month}-01`);
    }

    if (!reportEndDate) {
      setReportEndDate(`${year}-${month}-${day}`);
    }
  }, [reportStartDate, reportEndDate]);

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

    // Generate attendance report for the selected class and date range.
  // Export attendance records as an Excel-compatible CSV file.
  function exportAttendanceCSV() {
    if (!attendanceReport) return;

    const escapeCSV = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;

    const rows = [
      ["ParentConnect - Attendance Report"],
      ["Class", attendanceReport.class_name],
      ["Academic Year", attendanceReport.academic_year],
      ["Start Date", attendanceReport.start_date],
      ["End Date", attendanceReport.end_date],
      [],
      ["Total Students", attendanceReport.total_students],
      ["Attendance Records", attendanceReport.total_records],
      ["Attendance Days", attendanceReport.total_attendance_days],
      ["Present", attendanceReport.present_count],
      ["Absent", attendanceReport.absent_count],
      ["Late", attendanceReport.late_count],
      ["Attendance Rate", `${attendanceReport.attendance_percentage}%`],
      [],
      ["Date", "Student", "Admission Number", "Status", "Marked By"],
      ...attendanceReport.records.map((record) => [
        record.attendance_date,
        record.student_name,
        record.admission_number,
        record.status.toUpperCase(),
        record.marked_by,
      ]),
    ];

    const csvContent =
      "\uFEFF" +
      rows
        .map((row) => row.map((value) => escapeCSV(value ?? "")).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `Attendance_Report_${attendanceReport.class_name.replace(/[^a-z0-9]/gi, "_")}_${attendanceReport.start_date}_${attendanceReport.end_date}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  // Open a print-ready attendance report that can also be saved as PDF.
  function printAttendanceReport() {
    if (!attendanceReport) return;

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setReportError(
        "The report window was blocked. Please allow pop-ups and try again."
      );
      return;
    }

    const escapeHTML = (value: string | number) =>
      String(value).replace(/[&<>"']/g, (character) => {
        const entities: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return entities[character];
      });

    const tableRows = attendanceReport.records
      .map(
        (record) => `
          <tr>
            <td>${escapeHTML(record.attendance_date)}</td>
            <td>${escapeHTML(record.student_name)}</td>
            <td>${escapeHTML(record.admission_number)}</td>
            <td>${escapeHTML(record.status.toUpperCase())}</td>
            <td>${escapeHTML(record.marked_by)}</td>
          </tr>
        `
      )
      .join("");

    const reportHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>ParentConnect Attendance Report</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 35px;
            color: #1e293b;
          }
          h1 { color: #1d4ed8; margin-bottom: 5px; }
          h2 { margin-top: 28px; }
          .subtitle { color: #64748b; }
          .summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            margin: 25px 0;
          }
          .summary div {
            border: 1px solid #cbd5e1;
            padding: 12px;
            border-radius: 6px;
          }
          .summary strong { display: block; margin-top: 8px; font-size: 20px; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 9px;
            text-align: left;
            font-size: 12px;
          }
          th { background: #e2e8f0; }
          footer {
            margin-top: 35px;
            text-align: center;
            font-size: 11px;
            color: #64748b;
          }
          @media print {
            body { margin: 15px; }
            .summary { grid-template-columns: repeat(4, 1fr); }
          }
        </style>
      </head>
      <body>
        <h1>ParentConnect</h1>
        <h2>Attendance Report</h2>
        <p><strong>Class:</strong> ${escapeHTML(attendanceReport.class_name)}</p>
        <p><strong>Academic Year:</strong> ${escapeHTML(attendanceReport.academic_year)}</p>
        <p><strong>Reporting Period:</strong> ${escapeHTML(attendanceReport.start_date)} to ${escapeHTML(attendanceReport.end_date)}</p>

        <h2>Attendance Summary</h2>
        <div class="summary">
          <div>Total Students<strong>${attendanceReport.total_students}</strong></div>
          <div>Present<strong>${attendanceReport.present_count}</strong></div>
          <div>Absent<strong>${attendanceReport.absent_count}</strong></div>
          <div>Late<strong>${attendanceReport.late_count}</strong></div>
          <div>Attendance Records<strong>${attendanceReport.total_records}</strong></div>
          <div>Attendance Days<strong>${attendanceReport.total_attendance_days}</strong></div>
          <div>Attendance Rate<strong>${attendanceReport.attendance_percentage}%</strong></div>
        </div>

        <h2>Detailed Attendance Records</h2>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Student</th>
              <th>Admission Number</th>
              <th>Status</th>
              <th>Marked By</th>
            </tr>
          </thead>
          <tbody>${tableRows || '<tr><td colspan="5">No attendance records found.</td></tr>'}</tbody>
        </table>

        <footer>
          ParentConnect - Attendance Management System | 2026
        </footer>
        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(reportHTML);
    printWindow.document.close();
    setReportError("");
  }

  async function generateAttendanceReport() {
    if (!reportClassId || !reportStartDate || !reportEndDate) {
      setReportError("Please select a class, start date and end date.");
      return;
    }

    if (reportStartDate > reportEndDate) {
      setReportError("Start date cannot be after end date.");
      return;
    }

    setReportLoading(true);
    setReportError("");
    setAttendanceReport(null);

    try {
      const params = new URLSearchParams({
        class_id: String(reportClassId),
        start_date: reportStartDate,
        end_date: reportEndDate,
      });

      const data = await apiRequest(
        `/teacher/attendance-reports/?${params.toString()}`
      ) as AttendanceReportResponse;

      setAttendanceReport(data);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : "Unable to generate attendance report."
      );
    } finally {
      setReportLoading(false);
    }
  }
  // Create or update an announcement.
async function saveAnnouncement(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();

  setAnnouncementError("");
  setAnnouncementSuccess("");

  if (!announcementTitle.trim() || !announcementMessage.trim()) {
    setAnnouncementError("Please enter both the announcement title and message.");
    return;
  }

  setAnnouncementSaving(true);

  try {
    const payload: {
      title: string;
      message: string;
      school_class_id?: number;
    } = {
      title: announcementTitle.trim(),
      message: announcementMessage.trim(),
    };

    // Only include school_class_id when a specific class is selected.
    if (announcementClassId) {
      payload.school_class_id = Number(announcementClassId);
    }

    if (editingAnnouncementId !== null) {
      await apiRequest(`/announcements/${editingAnnouncementId}/`, {
        method: "PATCH",
        body: JSON.stringify({
          title: payload.title,
          message: payload.message,
        }),
      });

      setAnnouncementSuccess("Announcement updated successfully.");
    } else {
      await apiRequest("/announcements/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setAnnouncementSuccess("Announcement published successfully.");
    }

    // Clear the form.
    setAnnouncementTitle("");
    setAnnouncementMessage("");
    setAnnouncementClassId("");
    setEditingAnnouncementId(null);

    // Refresh announcements.
    const data = await apiRequest("/announcements/");

    setAnnouncements(
      Array.isArray(data) ? data : data.announcements || []
    );
  } catch (err) {
    setAnnouncementError(
      err instanceof Error
        ? err.message
        : "Unable to save announcement."
    );
  } finally {
    setAnnouncementSaving(false);
  }
}

// Load an announcement into the editing form.
function editAnnouncement(announcement: TeacherAnnouncement) {
  setEditingAnnouncementId(announcement.id);
  setAnnouncementTitle(announcement.title);
  setAnnouncementMessage(announcement.message);

  setAnnouncementError("");
  setAnnouncementSuccess("");

  // The backend PATCH endpoint does not support changing the class.
  setAnnouncementClassId(
    announcement.school_class_id?.toString() || ""
  );

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Publish or unpublish an announcement.
async function toggleAnnouncementStatus(
  announcement: TeacherAnnouncement
) {
  setAnnouncementError("");
  setAnnouncementSuccess("");

  try {
    await apiRequest(`/announcements/${announcement.id}/`, {
      method: "PATCH",
      body: JSON.stringify({
        is_published: !announcement.is_published,
      }),
    });

    setAnnouncements((previous) =>
      previous.map((item) =>
        item.id === announcement.id
          ? { ...item, is_published: !item.is_published }
          : item
      )
    );

    setAnnouncementSuccess(
      announcement.is_published
        ? "Announcement unpublished successfully."
        : "Announcement published successfully."
    );
  } catch (err) {
    setAnnouncementError(
      err instanceof Error
        ? err.message
        : "Unable to update announcement status."
    );
  }
}

// Delete an announcement.
async function deleteAnnouncement(id: number) {
  const confirmed = window.confirm(
    "Are you sure you want to delete this announcement?"
  );

  if (!confirmed) return;

  setAnnouncementError("");
  setAnnouncementSuccess("");

  try {
    await apiRequest(`/announcements/${id}/`, {
      method: "DELETE",
    });

    setAnnouncements((previous) =>
      previous.filter((item) => item.id !== id)
    );

    setAnnouncementSuccess("Announcement deleted successfully.");

    if (editingAnnouncementId === id) {
      cancelAnnouncementEdit();
    }
  } catch (err) {
    setAnnouncementError(
      err instanceof Error
        ? err.message
        : "Unable to delete announcement."
    );
  }
}

// Cancel announcement editing.
function cancelAnnouncementEdit() {
  setEditingAnnouncementId(null);
  setAnnouncementTitle("");
  setAnnouncementMessage("");
  setAnnouncementClassId("");
  setAnnouncementError("");
}

// Handle dashboard navigation.
function handleNavigation(label: string) {
  setActiveNav(label);
  setNavNotice("");

  if (
    label === "Dashboard" ||
    label === "My Classes" ||
    label === "My Students" ||
    label === "Attendance" ||
    label === "Attendance Reports" ||
    label === "Academic Performance" ||
    label === "Announcements" ||
    label === "Settings"
  ) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  if (label === "Parent Messages") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  setNavNotice(
    `${label} will be available in a future development stage.`
  );
}
  const navigationItems = [
    { label: "Dashboard", icon: "▦" },
    { label: "My Classes", icon: "▤" },
    { label: "My Students", icon: "♧" },
    { label: "Parent Messages", icon: "✉" },
    { label: "Attendance", icon: "✓" },
    { label: "Attendance Reports", icon: "R" },
    { label: "Academic Performance", icon: "▥" },
    { label: "Announcements", icon: "▣" },
    { label: "Settings", icon: "⚙" },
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
      icon: "▦",
      color: "purple",
    },
    {
      label: "Total Classes",
      value: overview?.total_classes ?? "--",
      description: "Classes assigned to you",
      icon: "▦",
      color: "blue",
    },
    {
      label: "Conversations",
      value: overview?.total_conversations ?? "--",
      description: "Parent communication conversations",
      icon: "▦",
      color: "orange",
    },
    {
      label: "Total Messages",
      value: overview?.total_messages ?? "--",
      description: "Messages in your conversations",
      icon: "▦",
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
// Academic Performance calculations.
const academicStudents = teacherStudents.filter(
  (student) => student.class_id.toString() === academicClassId
);

const academicTotal =
  (Number(assignmentMarks) || 0) +
  (Number(testMarks) || 0) +
  (Number(examinationMarks) || 0);

const academicGrade =
  academicTotal >= 80 ? "A" :
  academicTotal >= 70 ? "B" :
  academicTotal >= 60 ? "C" :
  academicTotal >= 50 ? "D" : "F";

// Save or update academic results.
async function saveAcademicResult() {
  setAcademicError("");
  setAcademicSuccess("");

  if (
    !academicClassId ||
    !academicStudentId ||
    !academicSubject.trim()
  ) {
    setAcademicError("Please select a class, student and subject.");
    return;
  }

  if (
    assignmentMarks.trim() === "" ||
    testMarks.trim() === "" ||
    examinationMarks.trim() === ""
  ) {
    setAcademicError("Please enter all three assessment marks.");
    return;
  }

  const assignment = Number(assignmentMarks);
  const test = Number(testMarks);
  const examination = Number(examinationMarks);

  if (
    !Number.isFinite(assignment) ||
    !Number.isFinite(test) ||
    !Number.isFinite(examination) ||
    assignment < 0 || assignment > 20 ||
    test < 0 || test > 30 ||
    examination < 0 || examination > 50
  ) {
    setAcademicError(
      "Marks must be valid: Assignment 0?20, Test 0?30, Examination 0?50."
    );
    return;
  }

  setAcademicSaving(true);

  try {
    const response = await apiRequest("/teacher/academic-results/", {
      method: "POST",
      body: JSON.stringify({
        class_id: Number(academicClassId),
        student_id: Number(academicStudentId),
        subject: academicSubject.trim(),
        term: academicTerm,
        assignment_marks: assignment,
        test_marks: test,
        examination_marks: examination,
      }),
    });

    setAcademicSuccess(response.message || "Academic result saved successfully.");

    const data = await apiRequest(
      `/teacher/academic-results/?class_id=${academicClassId}&student_id=${academicStudentId}&term=${encodeURIComponent(academicTerm)}`
    ) as AcademicResultsResponse;

    setAcademicResults(data.results || []);

    setAssignmentMarks("");
    setTestMarks("");
    setExaminationMarks("");
  } catch (err) {
    setAcademicError(
      err instanceof Error
        ? err.message
        : "Unable to save academic result."
    );
  } finally {
    setAcademicSaving(false);
  }
}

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
            {item.label === "Settings" && (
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

          <div className="version">ParentConnect &copy; 2026</div>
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

        {activeNav === "Settings" ? (
<section className="content-card" style={{ marginTop: "25px", padding: "28px" }}>
  <div className="card-heading">
    <div>
      <h2>Teacher Account Settings</h2>
      <p>Manage your profile and account security.</p>
    </div>
  </div>

  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px", marginTop: "25px" }}>
    <div style={{ padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
      <h3>Profile Information</h3>
      <p><strong>Full Name:</strong> {profile?.full_name || "Not available"}</p>
      <p><strong>Email:</strong> {profile?.email || "Not available"}</p>
      <p><strong>Account Type:</strong> Teacher</p>
    </div>

    <div style={{ padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
      <h3>Account Security</h3>
      <p>Your account is protected by Supabase authentication.</p>
      <p>Use a strong password to protect your account.</p>
    </div>
  </div>

  <div style={{ marginTop: "25px", padding: "22px", border: "1px solid #e5e7eb", borderRadius: "12px" }}>
    <h3>Change Password</h3>
    <p>Enter a new password for your account.</p>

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
        alert("Unable to update password: " + error.message);
        return;
      }

      alert("Your password has been updated successfully.");
      form.reset();
    }} style={{ display: "grid", gap: "15px", maxWidth: "500px", marginTop: "18px" }}>

      <input name="newPassword" type="password" required minLength={8}
        placeholder="Enter new password"
        style={{ padding: "13px", border: "1px solid #d1d5db", borderRadius: "8px" }} />

      <input name="confirmPassword" type="password" required minLength={8}
        placeholder="Confirm new password"
        style={{ padding: "13px", border: "1px solid #d1d5db", borderRadius: "8px" }} />

      <button type="submit"
        style={{ padding: "13px 20px", background: "#047857", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
        Update Password
      </button>
    </form>
  </div>
</section>
) : activeNav === "My Classes" ? (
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
        ) : activeNav === "Attendance Reports" ? (
          <section
            className="content-card"
            style={{ marginTop: "25px", padding: "25px" }}
          >
            <div className="card-heading">
              <div>
                <h2>Attendance Reports</h2>
                <p style={{ marginTop: "8px", color: "#64748b" }}>
                  Generate and review attendance reports for your assigned classes.
                </p>
              </div>
            </div>

            {/* Report filters */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "18px",
                marginTop: "25px",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "10px",
              }}
            >
              <div>
                <label
                  htmlFor="report-class"
                  style={{ display: "block", fontWeight: 600, marginBottom: "8px" }}
                >
                  Select Class
                </label>
                <select
                  id="report-class"
                  value={reportClassId ?? ""}
                  onChange={(event) => {
                    setReportClassId(
                      event.target.value ? Number(event.target.value) : null
                    );
                    setAttendanceReport(null);
                    setReportError("");
                  }}
                  style={{
                    width: "100%",
                    padding: "11px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "7px",
                  }}
                >
                  <option value="">Select a class</option>
                  {teacherClasses.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-start-date"
                  style={{ display: "block", fontWeight: 600, marginBottom: "8px" }}
                >
                  Start Date
                </label>
                <input
                  id="report-start-date"
                  type="date"
                  value={reportStartDate}
                  onChange={(event) => {
                    setReportStartDate(event.target.value);
                    setAttendanceReport(null);
                  }}
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "7px",
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="report-end-date"
                  style={{ display: "block", fontWeight: 600, marginBottom: "8px" }}
                >
                  End Date
                </label>
                <input
                  id="report-end-date"
                  type="date"
                  value={reportEndDate}
                  onChange={(event) => {
                    setReportEndDate(event.target.value);
                    setAttendanceReport(null);
                  }}
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "7px",
                  }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "end" }}>
                <button
                  type="button"
                  onClick={generateAttendanceReport}
                  disabled={reportLoading}
                  style={{
                    width: "100%",
                    padding: "12px 18px",
                    background: "#2563eb",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "7px",
                    cursor: reportLoading ? "not-allowed" : "pointer",
                    fontWeight: 600,
                  }}
                >
                  {reportLoading ? "Generating..." : "Generate Report"}
                </button>
              </div>
            </div>

            {reportError && (
              <p
                style={{
                  marginTop: "18px",
                  padding: "12px",
                  color: "#b91c1c",
                  background: "#fef2f2",
                  borderRadius: "7px",
                }}
              >
                {reportError}
              </p>
            )}

            {teacherClasses.length === 0 && !reportError && (
              <p style={{ marginTop: "18px", color: "#64748b" }}>
                Loading your assigned classes...
              </p>
            )}

            {/* Report summary */}
            {attendanceReport && (
              <div style={{ marginTop: "30px" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginTop: "20px",
                    marginBottom: "20px",
                  }}
                >
                  <button
                    type="button"
                    onClick={printAttendanceReport}
                    style={{
                      padding: "11px 18px",
                      background: "#2563eb",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Download PDF
                  </button>

                  <button
                    type="button"
                    onClick={exportAttendanceCSV}
                    style={{
                      padding: "11px 18px",
                      background: "#15803d",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Export to Excel
                  </button>

                  <button
                    type="button"
                    onClick={printAttendanceReport}
                    style={{
                      padding: "11px 18px",
                      background: "#475569",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Print Report
                  </button>
                </div>

                <h3>{attendanceReport.class_name} - Attendance Summary</h3>

                <p style={{ marginTop: "8px", color: "#64748b" }}>
                  Academic Year: {attendanceReport.academic_year}
                  {" | "}
                  Period: {attendanceReport.start_date} to {attendanceReport.end_date}
                </p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "15px",
                    marginTop: "20px",
                  }}
                >
                  {[
                    {
                      label: "Total Students",
                      value: attendanceReport.total_students,
                    },
                    {
                      label: "Attendance Records",
                      value: attendanceReport.total_records,
                    },
                    {
                      label: "Attendance Days",
                      value: attendanceReport.total_attendance_days,
                    },
                    {
                      label: "Attendance Rate",
                      value: `${attendanceReport.attendance_percentage}%`,
                    },
                    {
                      label: "Present",
                      value: attendanceReport.present_count,
                    },
                    {
                      label: "Absent",
                      value: attendanceReport.absent_count,
                    },
                    {
                      label: "Late",
                      value: attendanceReport.late_count,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: "18px",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "9px",
                      }}
                    >
                      <p style={{ color: "#64748b", fontSize: "13px" }}>
                        {item.label}
                      </p>
                      <h2 style={{ marginTop: "8px" }}>{item.value}</h2>
                    </div>
                  ))}
                </div>

                <h3 style={{ marginTop: "30px", marginBottom: "15px" }}>
                  Detailed Attendance Records
                </h3>

                {attendanceReport.records.length === 0 ? (
                  <p style={{ color: "#64748b", padding: "15px 0" }}>
                    No attendance records were found for the selected period.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        minWidth: "700px",
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
                          {[
                            "Date",
                            "Student",
                            "Admission Number",
                            "Status",
                            "Marked By",
                          ].map((heading) => (
                            <th
                              key={heading}
                              style={{
                                padding: "13px",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceReport.records.map((record) => (
                          <tr key={record.id}>
                            <td style={{ padding: "13px", borderBottom: "1px solid #e2e8f0" }}>
                              {record.attendance_date}
                            </td>
                            <td style={{ padding: "13px", borderBottom: "1px solid #e2e8f0" }}>
                              {record.student_name}
                            </td>
                            <td style={{ padding: "13px", borderBottom: "1px solid #e2e8f0" }}>
                              {record.admission_number}
                            </td>
                            <td style={{ padding: "13px", borderBottom: "1px solid #e2e8f0" }}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "5px 10px",
                                  borderRadius: "20px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  background:
                                    record.status === "present"
                                      ? "#dcfce7"
                                      : record.status === "absent"
                                      ? "#fee2e2"
                                      : "#fef3c7",
                                  color:
                                    record.status === "present"
                                      ? "#166534"
                                      : record.status === "absent"
                                      ? "#991b1b"
                                      : "#92400e",
                                }}
                              >
                                {record.status.toUpperCase()}
                              </span>
                            </td>
                            <td style={{ padding: "13px", borderBottom: "1px solid #e2e8f0" }}>
                              {record.marked_by}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {!attendanceReport && !reportLoading && !reportError && (
              <p style={{ marginTop: "25px", color: "#64748b" }}>
                Select a class and date range, then click Generate Report to view
                attendance statistics and detailed records.
              </p>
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
        ) : activeNav === "Academic Performance" ? (
          <section className="content-card" style={{ marginTop: "25px" }}>
            <div className="card-heading">
              <div>
                <h3>Academic Performance Management</h3>
                <p>Enter, manage and review students' academic results.</p>
              </div>
              <span className="child-status">
                {academicResults.length} Results
              </span>
            </div>

            {academicLoading ? (
              <div className="empty-state">
                <h3>Loading academic records...</h3>
                <p>Please wait while we retrieve your data.</p>
              </div>
            ) : (
              <>
                {academicError && (
                  <div className="error-message" role="alert">
                    {academicError}
                  </div>
                )}

                {academicSuccess && (
                  <div className="success-message" role="status">
                    {academicSuccess}
                  </div>
                )}

                <div style={{ marginTop: "20px" }}>
                  <h3>Enter Student Marks</h3>

                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "16px",
                    marginTop: "16px"
                  }}>
                    <div>
                      <label>Class</label>
                      <select
                        value={academicClassId}
                        onChange={(e) => {
                          setAcademicClassId(e.target.value);
                          setAcademicStudentId("");
                        }}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      >
                        <option value="">Select Class</option>
                        {teacherClasses.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label>Student</label>
                      <select
                        value={academicStudentId}
                        onChange={(e) => setAcademicStudentId(e.target.value)}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      >
                        <option value="">Select Student</option>
                        {academicStudents.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.full_name} ({student.admission_number})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label>Subject</label>
                      <input
                        type="text"
                        value={academicSubject}
                        onChange={(e) => setAcademicSubject(e.target.value)}
                        placeholder="e.g. Mathematics"
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      />
                    </div>

                    <div>
                      <label>Academic Term</label>
                      <select
                        value={academicTerm}
                        onChange={(e) => setAcademicTerm(e.target.value)}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      >
                        <option>Term 1</option>
                        <option>Term 2</option>
                        <option>Term 3</option>
                      </select>
                    </div>

                    <div>
                      <label>Assignment (0?20)</label>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        step="0.01"
                        value={assignmentMarks}
                        onChange={(e) => setAssignmentMarks(e.target.value)}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      />
                    </div>

                    <div>
                      <label>Test (0?30)</label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        step="0.01"
                        value={testMarks}
                        onChange={(e) => setTestMarks(e.target.value)}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      />
                    </div>

                    <div>
                      <label>Examination (0?50)</label>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        step="0.01"
                        value={examinationMarks}
                        onChange={(e) => setExaminationMarks(e.target.value)}
                        style={{ width: "100%", padding: "12px", marginTop: "6px" }}
                      />
                    </div>
                  </div>

                  <div style={{
                    marginTop: "20px",
                    padding: "18px",
                    background: "#f8fafc",
                    borderRadius: "10px",
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "15px"
                  }}>
                    <div>
                      <strong>Total Marks:</strong> {academicTotal.toFixed(2)} / 100
                    </div>
                    <div>
                      <strong>Grade:</strong> {academicGrade}
                    </div>
                  </div>

                 <button
  type="button"
  onClick={saveAcademicResult}
  disabled={academicSaving || academicLoading}
  style={{
    marginTop: "18px",
    padding: "12px 24px",
    backgroundColor: academicSaving || academicLoading ? "#93C5FD" : "#2563EB",
    color: "#FFFFFF",
    fontSize: "15px",
    fontWeight: "600",
    border: "none",
    borderRadius: "8px",
    cursor: academicSaving || academicLoading ? "not-allowed" : "pointer",
    boxShadow: "0 3px 6px rgba(37, 99, 235, 0.25)",
    transition: "all 0.2s ease",
  }}
  onMouseOver={(e) => {
    if (!academicSaving && !academicLoading) {
      e.currentTarget.style.backgroundColor = "#1D4ED8";
    }
  }}
  onMouseOut={(e) => {
    if (!academicSaving && !academicLoading) {
      e.currentTarget.style.backgroundColor = "#2563EB";
    }
  }}
>
  {academicSaving ? "Saving..." : "Save Academic Result"}
</button>
                </div>

                <div style={{ marginTop: "35px" }}>
                  <h3>Academic Results</h3>

                  {academicResults.length === 0 ? (
                    <p style={{ marginTop: "15px", color: "#64748b" }}>
                      No academic results have been recorded yet.
                    </p>
                  ) : (
                    <div style={{ overflowX: "auto", marginTop: "15px" }}>
                      <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        minWidth: "900px",
                        textAlign: "left"
                      }}>
                        <thead>
                          <tr style={{ background: "#f8fafc" }}>
                            {[
                              "Student",
                              "Admission No.",
                              "Subject",
                              "Term",
                              "Assignment",
                              "Test",
                              "Examination",
                              "Total",
                              "Grade"
                            ].map((heading) => (
                              <th key={heading} style={{
                                padding: "12px",
                                borderBottom: "1px solid #e5e7eb"
                              }}>
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody>
                          {academicResults.map((result) => (
                            <tr key={result.id}>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.student_name}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.admission_number}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.subject}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.term}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.assignment_marks}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.test_marks}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                                {result.examination_marks}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb", fontWeight: 600 }}>
                                {result.total_marks}
                              </td>
                              <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb", fontWeight: 600 }}>
                                {result.grade}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        ) : activeNav === "My Students" ? (
          <section className="content-card" style={{ marginTop: "25px" }}>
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
          </section>
        ) : activeNav === "Announcements" ? (
  <section className="content-card" style={{ marginTop: "25px" }}>
    <div className="card-heading">
      <div>
        <h3>Announcements Management</h3>
        <p>Create and manage announcements for parents.</p>
      </div>
      <span className="child-status">
        {announcements.length} Announcements
      </span>
    </div>

    {announcementError && (
      <div className="error-message" role="alert">
        {announcementError}
      </div>
    )}

    {announcementSuccess && (
      <div className="success-message" role="status">
        {announcementSuccess}
      </div>
    )}

    <div style={{ marginTop: "25px", padding: "22px", background: "#f8fafc", borderRadius: "10px" }}>
      <h3>
        {editingAnnouncementId !== null ? "Edit Announcement" : "Create New Announcement"}
      </h3>

      <form onSubmit={saveAnnouncement}>
        <div style={{ marginTop: "18px" }}>
          <label htmlFor="announcement-title">Announcement Title</label>
          <input
            id="announcement-title"
            type="text"
            value={announcementTitle}
            onChange={(event) => setAnnouncementTitle(event.target.value)}
            placeholder="Enter announcement title"
            maxLength={200}
            required
            style={{ display: "block", width: "100%", padding: "12px", marginTop: "8px", border: "1px solid #cbd5e1", borderRadius: "8px" }}
          />
        </div>

        <div style={{ marginTop: "18px" }}>
          <label htmlFor="announcement-message">Announcement Message</label>
          <textarea
            id="announcement-message"
            value={announcementMessage}
            onChange={(event) => setAnnouncementMessage(event.target.value)}
            placeholder="Write your announcement here..."
            rows={5}
            required
            style={{ display: "block", width: "100%", padding: "12px", marginTop: "8px", border: "1px solid #cbd5e1", borderRadius: "8px" }}
          />
        </div>

        <div style={{ marginTop: "18px" }}>
          <label htmlFor="announcement-class">Target Class</label>
          <select
            id="announcement-class"
            value={announcementClassId}
            onChange={(event) => setAnnouncementClassId(event.target.value)}
            disabled={editingAnnouncementId !== null}
            style={{ display: "block", width: "100%", padding: "12px", marginTop: "8px", border: "1px solid #cbd5e1", borderRadius: "8px" }}
          >
            <option value="">All Assigned Classes</option>
            {teacherClasses.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
          <button type="submit" disabled={announcementSaving}>
            {announcementSaving
              ? "Saving..."
              : editingAnnouncementId !== null
              ? "Update Announcement"
              : "Publish Announcement"}
          </button>

          {editingAnnouncementId !== null && (
            <button type="button" onClick={cancelAnnouncementEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>

    <div style={{ marginTop: "35px" }}>
      <h3>My Announcements</h3>

      {announcementsLoading ? (
        <p>Loading announcements...</p>
      ) : announcements.length === 0 ? (
        <p>No announcements yet. Create your first announcement above.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "18px", marginTop: "20px" }}>
          {announcements.map((announcement) => (
            <div key={announcement.id} style={{ padding: "20px", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
              <span>
                {announcement.is_published ? "Published" : "Unpublished"}
              </span>

              <h3 style={{ marginTop: "12px" }}>{announcement.title}</h3>

              <p style={{ marginTop: "10px", whiteSpace: "pre-wrap" }}>
                {announcement.message}
              </p>

              <p style={{ marginTop: "12px" }}>
                <strong>Target:</strong>{" "}
                {announcement.school_class || "All eligible classes"}
              </p>

              <p>
                <small>
                  {new Date(announcement.created_at).toLocaleDateString()}
                </small>
              </p>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "15px" }}>
                <button type="button" onClick={() => editAnnouncement(announcement)}>
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => void toggleAnnouncementStatus(announcement)}
                >
                  {announcement.is_published ? "Unpublish" : "Publish"}
                </button>

                <button
                  type="button"
                  onClick={() => void deleteAnnouncement(announcement.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </section>
        ) : activeNav === "Parent Messages" ? (
          <>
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
            <span className="realtime-status">● Communication</span>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading parent conversations...</p>
            </div>
          ) : threads.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">✉</div>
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
                  <span aria-hidden="true">⌕</span>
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
                        {isSending ? "Sending..." : "Send Message ?"}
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
              View Parent Messages 
            </button>
          </div>

          <div className="welcome-decoration" aria-hidden="true">
            <span></span>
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
                <span className="quick-action-icon purple-bg">✉</span>
                <span>
                  <strong>Parent Messages</strong>
                  <small>Communicate with parents</small>
                </span>
                <span></span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigation("My Classes")}
              >
                <span className="quick-action-icon blue-bg">▦</span>
                <span>
                  <strong>My Classes</strong>
                  <small>View assigned classes</small>
                </span>
                <span></span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigation("Attendance")}
              >
                <span className="quick-action-icon green-bg">✓</span>
                <span>
                  <strong>Attendance</strong>
                  <small>Manage student attendance</small>
                </span>
                <span></span>
              </button>
            </div>
          </div>
        </section>



          </>
        )}
        {/* FOOTER */}
        <footer className="footer" style={{ width: "100%", minHeight: "90px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: "8px", padding: "16px", marginTop: "auto", background: "#172554", color: "#ffffff", fontSize: "18px", fontWeight: 600, boxSizing: "border-box" }}>
  <p style={{ margin: 0 }}>Name: ISHIMWE Valens | Reg Number: 223003261</p>
  <p style={{ margin: 0 }}>&copy; 2026 ParentConnect. All rights reserved.</p>
</footer>
      </main>
    </div>
  );
}











