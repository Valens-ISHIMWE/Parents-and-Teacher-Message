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
  is_active: boolean;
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
useEffect(() => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  const currentDate = `${year}-${month}-${day}`;

  setAttendanceDate(currentDate);
  setReportStartDate(`${year}-${month}-01`);
  setReportEndDate(currentDate);
}, []);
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

  // Create Student states.
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [createStudentError, setCreateStudentError] = useState("");
  const [createStudentSuccess, setCreateStudentSuccess] = useState("");
  const [newStudentFullName, setNewStudentFullName] = useState("");
  const [newStudentAdmissionNumber, setNewStudentAdmissionNumber] = useState("");
  const [newStudentClassId, setNewStudentClassId] = useState("");

  // Create Parent states.
  const [creatingParent, setCreatingParent] = useState(false);
  const [createParentError, setCreateParentError] = useState("");
  const [createParentSuccess, setCreateParentSuccess] = useState("");
  const [newParentFullName, setNewParentFullName] = useState("");
  const [newParentEmail, setNewParentEmail] = useState("");

  // Reset Parent Passwords states.
  const [resettingPasswords, setResettingPasswords] = useState(false);
  const [resetPasswordsError, setResetPasswordsError] = useState("");
  const [resetPasswordsResults, setResetPasswordsResults] = useState<{
    id: number;
    full_name: string;
    email: string;
    default_password: string;
  }[]>([]);
  const [defaultPassword, setDefaultPassword] = useState("");

  // Edit Student states.
  const [editingStudent, setEditingStudent] = useState(false);
  const [editStudentError, setEditStudentError] = useState("");
  const [editStudentSuccess, setEditStudentSuccess] = useState("");
  const [editStudentId, setEditStudentId] = useState<number | null>(null);
  const [editStudentFullName, setEditStudentFullName] = useState("");
  const [editStudentAdmissionNumber, setEditStudentAdmissionNumber] = useState("");
  const [editStudentClassId, setEditStudentClassId] = useState("");
  const [editSelectedParentId, setEditSelectedParentId] = useState("");
  const [availableParents, setAvailableParents] = useState<{id: number; full_name: string; email: string}[]>([]);
  const [allParents, setAllParents] = useState<{id: number; full_name: string; email: string}[]>([]);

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

  const selectedThreadMessages = selectedThread?.messages || [];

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

        // Load all parents for the parents list and edit dropdown.
        const parentsData = await apiRequest("/teacher/parents/");
        if (!active) return;
        setAllParents(parentsData.parents || []);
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

  async function handleCreateStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newStudentFullName.trim() || !newStudentAdmissionNumber.trim() || !newStudentClassId) {
      setCreateStudentError("Full name, admission number and class are required.");
      return;
    }

    setCreatingStudent(true);
    setCreateStudentError("");
    setCreateStudentSuccess("");

    try {
      await apiRequest("/teacher/students/create/", {
        method: "POST",
        body: JSON.stringify({
          full_name: newStudentFullName.trim(),
          admission_number: newStudentAdmissionNumber.trim(),
          school_class_id: Number(newStudentClassId),
        }),
      });

      setCreateStudentSuccess("Student created successfully.");
      setNewStudentFullName("");
      setNewStudentAdmissionNumber("");
      setNewStudentClassId("");

      // Refresh the students list.
      const data = await apiRequest("/teacher/students/") as TeacherStudentsResponse;
      setTeacherStudents(data.students || []);
    } catch (err) {
      setCreateStudentError(
        err instanceof Error
          ? err.message
          : "Unable to create the student. Please try again."
      );
    } finally {
      setCreatingStudent(false);
    }
  }

  async function handleCreateParent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newParentFullName.trim() || !newParentEmail.trim()) {
      setCreateParentError("Full name and email are required.");
      return;
    }

    setCreatingParent(true);
    setCreateParentError("");
    setCreateParentSuccess("");

    try {
      const data = await apiRequest("/teacher/parents/create/", {
        method: "POST",
        body: JSON.stringify({
          full_name: newParentFullName.trim(),
          email: newParentEmail.trim(),
        }),
      });

      setCreateParentSuccess("Parent created successfully.");
      setNewParentFullName("");
      setNewParentEmail("");

      if (data.default_password && data.login_email) {
        setCreateParentSuccess(
          `Parent created. Login email: ${data.login_email}. Default password: ${data.default_password}. Share these with the parent.`
        );
      }

      // Refresh available parents for edit form.
      const parentsData = await apiRequest("/teacher/parents/");
      setAllParents(parentsData.parents || []);
    } catch (err) {
      setCreateParentError(
        err instanceof Error
          ? err.message
          : "Unable to create the parent. Please try again."
      );
    } finally {
      setCreatingParent(false);
    }
  }

  async function handleResetParentPasswords() {
    setResettingPasswords(true);
    setResetPasswordsError("");
    setResetPasswordsResults([]);
    setDefaultPassword("");

    try {
      const data = await apiRequest("/teacher/parents/reset-passwords/", {
        method: "POST",
      });

      setDefaultPassword(data.default_password || "");
      setResetPasswordsResults(data.parents || []);

      if (data.errors && data.errors.length > 0) {
        setResetPasswordsError(
          `${data.failed} parent(s) could not be updated. Check details below.`
        );
      } else {
        setCreateParentSuccess(
          `Default passwords generated for ${data.total} parent(s).`
        );
      }
    } catch (err) {
      setResetPasswordsError(
        err instanceof Error
          ? err.message
          : "Unable to reset parent passwords. Please try again."
      );
    } finally {
      setResettingPasswords(false);
    }
  }

  async function handleSelectStudentForEdit(student: TeacherStudent) {
    setEditStudentId(student.id);
    setEditStudentFullName(student.full_name);
    setEditStudentAdmissionNumber(student.admission_number);
    setEditStudentClassId(student.class_id ? student.class_id.toString() : "");
    setEditSelectedParentId("");
    setEditStudentError("");
    setEditStudentSuccess("");
    setEditingStudent(true);

    try {
      const parentsData = await apiRequest("/teacher/parents/");
      setAvailableParents(parentsData.parents || []);
    } catch {
      setAvailableParents([]);
    }
  }

  async function handleEditStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editStudentId) return;

    setEditStudentError("");
    setEditStudentSuccess("");

    try {
      await apiRequest(`/teacher/students/${editStudentId}/edit/`, {
        method: "PUT",
        body: JSON.stringify({
          full_name: editStudentFullName.trim(),
          admission_number: editStudentAdmissionNumber.trim(),
          parent_id: editSelectedParentId ? Number(editSelectedParentId) : null,
        }),
      });

      setEditStudentSuccess("Student updated successfully.");
      setEditingStudent(false);

      // Refresh students list.
      const data = await apiRequest("/teacher/students/") as TeacherStudentsResponse;
      setTeacherStudents(data.students || []);
    } catch (err) {
      setEditStudentError(
        err instanceof Error
          ? err.message
          : "Unable to update the student. Please try again."
      );
    }
  }

  async function handleDeleteStudent(studentId: number) {
    if (!window.confirm("Are you sure you want to delete this student?")) return;

    try {
      await apiRequest(`/teacher/students/${studentId}/delete/`, {
        method: "DELETE",
      });

      setTeacherStudents(teacherStudents.filter((s) => s.id !== studentId));
    } catch (err) {
      setEditStudentError(
        err instanceof Error
          ? err.message
          : "Unable to delete the student. Please try again."
      );
    }
  }

  async function handleSuspendStudent(studentId: number) {
    const student = teacherStudents.find((s) => s.id === studentId);
    if (!student) return;

    const willSuspend = student.is_active;
    if (
      !window.confirm(
        `Are you sure you want to ${willSuspend ? "suspend" : "reactivate"} this student?`
      )
    )
      return;

    try {
      await apiRequest(`/teacher/students/${studentId}/suspend/`, {
        method: "POST",
        body: JSON.stringify({ is_active: !willSuspend }),
      });

      setTeacherStudents(
        teacherStudents.map((s) =>
          s.id === studentId ? { ...s, is_active: !willSuspend } : s
        )
      );
    } catch (err) {
      setEditStudentError(
        err instanceof Error
          ? err.message
          : `Unable to ${willSuspend ? "suspend" : "reactivate"} the student. Please try again.`
      );
    }
  }

  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!messageText.trim() || !selectedThreadId) return;

    setIsSending(true);

    try {
      await apiRequest(`/threads/${selectedThreadId}/messages/`, {
        method: "POST",
        body: JSON.stringify({ body: messageText.trim() }),
      });

      setMessageText("");

      // Refresh messages for the selected thread.
      const data = await apiRequest(
        `/threads/${selectedThreadId}/messages/`
      );
      if (Array.isArray(data)) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === selectedThreadId
              ? { ...t, messages: data, updated_at: new Date().toISOString() }
              : t
          )
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send message. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  }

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
// (defaults initialized above)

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
  setNavNotice("");

  setActiveNav(label);

  if (
    label === "Dashboard" ||
    label === "My Classes" ||
    label === "My Students" ||
    label === "Create Parent"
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
    { label: "Create Parent", icon: "✚" },
    { label: "Parent Messages", icon: "✉" },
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
        {activeNav === "Dashboard" ? (
          <section className="dashboard-grid" style={{ marginTop: "25px" }}>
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
                  marginTop: "22px",
                }}
              >
                {statistics.map((stat) => (
                  <div className="stat-card" key={stat.label}>
                    <div className={`stat-icon ${stat.color}`}>
                      {stat.icon}
                    </div>
                    <div className="stat-info">
                      <h3>{loading && !overview ? "..." : stat.value}</h3>
                      <p>{stat.label}</p>
                      <small>{stat.description}</small>
                    </div>
                  </div>
                ))}
              </div>
            </section>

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
                    style={{
                      width: "55px",
                      height: "55px",
                      fontSize: "18px",
                    }}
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
                    onClick={() => handleNavigation("My Students")}
                  >
                    <span className="quick-action-icon green-bg">♧</span>
                    <span>
                      <strong>My Students</strong>
                      <small>View and create students</small>
                    </span>
                    <span></span>
                  </button>
                </div>
              </div>
            </section>
          </section>
        ) : activeNav === "My Classes" ? (
          <section className="content-card" style={{ marginTop: "25px" }}>
            <div className="card-heading">
              <div>
                <h3>My Assigned Classes</h3>
                <p>View your classes and the students assigned to each class.</p>
              </div>
            </div>
            {studentClassOptions.length === 0 ? (
              <div className="empty-state">
                <h3>No classes assigned</h3>
                <p>No classes are currently assigned to you.</p>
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
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Class
                      </th>
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Academic Year
                      </th>
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Students
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentClassOptions.map((schoolClass) => {
                      const classStudents = teacherStudents.filter(
                        (s) => s.class_id === schoolClass.id
                      );
                      const academicYear =
                        classStudents.length > 0
                          ? classStudents[0].academic_year
                          : "";
                      return (
                        <tr
                          key={schoolClass.id}
                          style={{ borderBottom: "1px solid #e5e7eb" }}
                        >
                          <td
                            style={{
                              padding: "14px",
                              fontWeight: 600,
                            }}
                          >
                            {schoolClass.name}
                          </td>
                          <td style={{ padding: "14px" }}>
                            {academicYear}
                          </td>
                          <td style={{ padding: "14px" }}>
                            {classStudents.length}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
                    <option key={schoolClass.id} value={schoolClass.id.toString()}>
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
                  No students are currently registered in your assigned classes.
                  Use &quot;Create Student&quot; below to add a new student to one of your
                  classes.
                </p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="empty-state">
                <h3>No matching students found</h3>
                <p>Try another student name, admission number, or class.</p>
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
                        Class
                      </th>
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Academic Year
                      </th>
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Status
                      </th>
                      <th
                        style={{
                          padding: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, index) => (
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
                          {student.class_name}
                        </td>
                        <td
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          {student.academic_year}
                        </td>
                        <td
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              color: student.is_active
                                ? "#166534"
                                : "#dc2626",
                              textTransform: "capitalize",
                            }}
                          >
                            {student.is_active ? "Active" : "Suspended"}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                          }}
                        >
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectStudentForEdit(student)
                              }
                              style={{
                                padding: "6px 10px",
                                background: "#e2e8f0",
                                border: "none",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#1e40af",
                                cursor: "pointer",
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(student.id)}
                              style={{
                                padding: "6px 10px",
                                background: "#fef2f2",
                                border: "none",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#dc2626",
                                cursor: "pointer",
                              }}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSuspendStudent(student.id)}
                              style={{
                                padding: "6px 10px",
                                background: student.is_active
                                  ? "#fef3c7"
                                  : "#d1d5db",
                                border: "none",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: 600,
                                color: student.is_active
                                  ? "#d97706"
                                  : "#9ca3af",
                                cursor: student.is_active
                                  ? "pointer"
                                  : "not-allowed",
                                opacity: student.is_active ? 1 : 0.5,
                              }}
                            >
                              {student.is_active ? "Suspend" : "Unsuspend"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p
              style={{
                marginTop: "18px",
                color: "#64748b",
                fontSize: "13px",
              }}
            >
              Showing {filteredStudents.length} of {teacherStudents.length} students.
            </p>

            {/* Create New Student form */}
            <div
              style={{
                margin: "20px 0",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
              }}
            >
              <h3
                style={{
                  marginBottom: "16px",
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                Create New Student
              </h3>
              {createStudentError && (
                <div
                  role="alert"
                  style={{
                    padding: "12px",
                    marginBottom: "16px",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    borderRadius: "8px",
                    color: "#991b1b",
                    fontSize: "14px",
                  }}
                >
                  {createStudentError}
                </div>
              )}
              {createStudentSuccess && (
                <div
                  role="status"
                  style={{
                    padding: "12px",
                    marginBottom: "16px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "8px",
                    color: "#166534",
                    fontSize: "14px",
                  }}
                >
                  {createStudentSuccess}
                </div>
              )}
              <form
                onSubmit={handleCreateStudent}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "16px",
                }}
              >
                <div>
                  <label
                    htmlFor="new-student-full-name"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "14px",
                      color: "#374151",
                    }}
                  >
                    Full Name <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <input
                    id="new-student-full-name"
                    type="text"
                    value={newStudentFullName}
                    onChange={(event) =>
                      setNewStudentFullName(event.target.value)
                    }
                    placeholder="Enter student's full name"
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "14px",
                      background: "#fff",
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-student-admission-number"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "14px",
                      color: "#374151",
                    }}
                  >
                    Admission Number <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <input
                    id="new-student-admission-number"
                    type="text"
                    value={newStudentAdmissionNumber}
                    onChange={(event) =>
                      setNewStudentAdmissionNumber(event.target.value)
                    }
                    placeholder="e.g. STU-2026-001"
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "14px",
                      background: "#fff",
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-student-class"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "14px",
                      color: "#374151",
                    }}
                  >
                    Class <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <select
                    id="new-student-class"
                    value={newStudentClassId}
                    onChange={(event) =>
                      setNewStudentClassId(event.target.value)
                    }
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "14px",
                      background: "#fff",
                    }}
                  >
                    <option value="">Select your assigned class</option>
                    {studentClassOptions.map((schoolClass) => (
                      <option
                        key={schoolClass.id}
                        value={schoolClass.id.toString()}
                      >
                        {schoolClass.name}
                      </option>
                    ))}
                  </select>
                  <p
                    style={{
                      marginTop: "6px",
                      fontSize: "12px",
                      color: "#64748b",
                    }}
                  >
                    You can only create students in your assigned classes.
                  </p>
                </div>
                <div
                  style={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    alignItems: "end",
                  }}
                >
                  <button
                    type="submit"
                    disabled={creatingStudent}
                    style={{
                      padding: "12px 24px",
                      background: creatingStudent ? "#94a3b8" : "#059669",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      fontWeight: 600,
                      fontSize: "14px",
                      cursor: creatingStudent ? "not-allowed" : "pointer",
                      opacity: creatingStudent ? 0.6 : 1,
                    }}
                  >
                    {creatingStudent ? "Creating..." : "Create Student"}
                  </button>
                </div>
              </form>
            </div>

            {/* Edit Student form */}
            {editingStudent && editStudentId && (
              <div
                style={{
                  margin: "20px 0",
                  padding: "20px",
                  background: "#fefdf3",
                  borderRadius: "10px",
                  border: "1px solid #d97706",
                }}
              >
                <h3
                  style={{
                    marginBottom: "16px",
                    fontSize: "18px",
                    fontWeight: 600,
                    color: "#0f172a",
                  }}
                >
                  Edit Student
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingStudent(false)}
                  style={{
                    marginBottom: "16px",
                    padding: "6px 12px",
                    background: "#f3f4f6",
                    border: "none",
                    borderRadius: "6px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                {editStudentError && (
                  <div
                    role="alert"
                    style={{
                      padding: "12px",
                      marginBottom: "16px",
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      borderRadius: "8px",
                      color: "#991b1b",
                      fontSize: "14px",
                    }}
                  >
                    {editStudentError}
                  </div>
                )}
                {editStudentSuccess && (
                  <div
                    role="status"
                    style={{
                      padding: "12px",
                      marginBottom: "16px",
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      borderRadius: "8px",
                      color: "#166534",
                      fontSize: "14px",
                    }}
                  >
                    {editStudentSuccess}
                  </div>
                )}
                <form
                  onSubmit={handleEditStudent}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: "16px",
                  }}
                >
                  <div>
                    <label
                      htmlFor="edit-student-full-name"
                      style={{
                        display: "block",
                        fontWeight: 600,
                        marginBottom: "8px",
                        fontSize: "14px",
                        color: "#374151",
                      }}
                    >
                      Full Name <span style={{ color: "#dc2626" }}>*</span>
                    </label>
                    <input
                      id="edit-student-full-name"
                      type="text"
                      value={editStudentFullName}
                      onChange={(event) =>
                        setEditStudentFullName(event.target.value)
                      }
                      required
                      style={{
                        width: "100%",
                        padding: "12px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        fontSize: "14px",
                        background: "#fff",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-student-admission-number"
                      style={{
                        display: "block",
                        fontWeight: 600,
                        marginBottom: "8px",
                        fontSize: "14px",
                        color: "#374151",
                      }}
                    >
                      Admission Number <span style={{ color: "#dc2626" }}>*</span>
                    </label>
                    <input
                      id="edit-student-admission-number"
                      type="text"
                      value={editStudentAdmissionNumber}
                      onChange={(event) =>
                        setEditStudentAdmissionNumber(event.target.value)
                      }
                      required
                      style={{
                        width: "100%",
                        padding: "12px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        fontSize: "14px",
                        background: "#fff",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-student-parent"
                      style={{
                        display: "block",
                        fontWeight: 600,
                        marginBottom: "8px",
                        fontSize: "14px",
                        color: "#374151",
                      }}
                    >
                      Assign Parent <span style={{ color: "#dc2626" }}>*</span>
                    </label>
                    <select
                      id="edit-student-parent"
                      value={editSelectedParentId}
                      onChange={(event) =>
                        setEditSelectedParentId(event.target.value)
                      }
                      required
                      style={{
                        width: "100%",
                        padding: "12px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        fontSize: "14px",
                        background: "#fff",
                      }}
                    >
                      <option value="">Select a parent</option>
                      {availableParents.map((parent) => (
                        <option key={parent.id} value={parent.id.toString()}>
                          {parent.full_name} ({parent.email})
                        </option>
                      ))}
                    </select>
                    <p
                      style={{
                        marginTop: "6px",
                        fontSize: "12px",
                        color: "#64748b",
                      }}
                    >
                      One parent can have multiple students.
                    </p>
                  </div>
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      display: "flex",
                      gap: "12px",
                    }}
                  >
                    <button
                      type="submit"
                      style={{
                        padding: "12px 24px",
                        background: "#d97706",
                        color: "#fff",
                        border: "none",
                        borderRadius: "8px",
                        fontWeight: 600,
                        fontSize: "14px",
                        cursor: "pointer",
                      }}
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Create Parent form */}
            <div
              style={{
                margin: "20px 0",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
              }}
            >
              <h3
                style={{
                  marginBottom: "16px",
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                Create New Parent
              </h3>
              {createParentError && (
                <div
                  role="alert"
                  style={{
                    padding: "12px",
                    marginBottom: "16px",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    borderRadius: "8px",
                    color: "#991b1b",
                    fontSize: "14px",
                  }}
                >
                  {createParentError}
                </div>
              )}
              {createParentSuccess && (
                <div
                  role="status"
                  style={{
                    padding: "12px",
                    marginBottom: "16px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "8px",
                    color: "#166534",
                    fontSize: "14px",
                  }}
                >
                  {createParentSuccess}
                </div>
              )}
              <form
                onSubmit={handleCreateParent}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "16px",
                }}
              >
                <div>
                  <label
                    htmlFor="new-parent-full-name"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "14px",
                      color: "#374151",
                    }}
                  >
                    Full Name <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <input
                    id="new-parent-full-name"
                    type="text"
                    value={newParentFullName}
                    onChange={(event) =>
                      setNewParentFullName(event.target.value)
                    }
                    placeholder="Enter parent's full name"
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "14px",
                      background: "#fff",
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-parent-email"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "14px",
                      color: "#374151",
                    }}
                  >
                    Email <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <input
                    id="new-parent-email"
                    type="email"
                    value={newParentEmail}
                    onChange={(event) =>
                      setNewParentEmail(event.target.value)
                    }
                    placeholder="parent@example.com"
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "14px",
                      background: "#fff",
                    }}
                  />
                </div>
                <div
                  style={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    alignItems: "end",
                  }}
                >
                  <button
                    type="submit"
                    disabled={creatingParent}
                    style={{
                      padding: "12px 24px",
                      background: creatingParent ? "#94a3b8" : "#059669",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      fontWeight: 600,
                      fontSize: "14px",
                      cursor: creatingParent ? "not-allowed" : "pointer",
                      opacity: creatingParent ? 0.6 : 1,
                    }}
                  >
                    {creatingParent ? "Creating..." : "Create Parent"}
                  </button>
                </div>
              </form>
            </div>

            {/* Parents List */}
            <div
              style={{
                margin: "20px 0",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
              }}
            >
              <h3
                style={{
                  marginBottom: "16px",
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                Parents
              </h3>
              {allParents.length === 0 ? (
                <div className="empty-state">
                  <p>No parents created yet.</p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      minWidth: "500px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f8fafc" }}>
                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                            fontWeight: 600,
                          }}
                        >
                          Name
                        </th>
                        <th
                          style={{
                            padding: "14px",
                            borderBottom: "1px solid #e5e7eb",
                            fontWeight: 600,
                          }}
                        >
                          Email
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {allParents.map((parent) => (
                        <tr key={parent.id}>
                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                              fontWeight: 500,
                            }}
                          >
                            {parent.full_name}
                          </td>
                          <td
                            style={{
                              padding: "14px",
                              borderBottom: "1px solid #e5e7eb",
                              color: "#64748b",
                            }}
                          >
                            {parent.email}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              )}

              {/* Reset Parent Passwords */}
              <div
                style={{
                  marginTop: "24px",
                  padding: "20px",
                  background: "#fffbeb",
                  borderRadius: "10px",
                  border: "1px solid #fde68a",
                }}
              >
                <h3
                  style={{
                    marginBottom: "16px",
                    fontSize: "18px",
                    fontWeight: 600,
                    color: "#713f12",
                  }}
                >
                  Default Parent Passwords
                </h3>
                <p style={{ marginBottom: "16px", fontSize: "13px", color: "#713f12" }}>
                  Generate a default password for all parents so they can log in
                  using their email and this password.
                </p>
                {defaultPassword && (
                  <div
                    style={{
                      padding: "12px",
                      marginBottom: "16px",
                      background: "#fef3c7",
                      border: "1px solid #fcd34d",
                      borderRadius: "8px",
                      color: "#713f12",
                      fontSize: "14px",
                    }}
                  >
                    <strong>Default password:</strong>{" "}
                    <code
                      style={{
                        fontWeight: 700,
                        marginLeft: "6px",
                        userSelect: "all",
                      }}
                    >
                      {defaultPassword}
                    </code>
                    <span style={{ marginLeft: "10px", fontSize: "12px" }}>
                      Share this with all parents.
                    </span>
                  </div>
                )}
                {resetPasswordsError && (
                  <div
                    role="alert"
                    style={{
                      padding: "12px",
                      marginBottom: "16px",
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      borderRadius: "8px",
                      color: "#991b1b",
                      fontSize: "14px",
                    }}
                  >
                    {resetPasswordsError}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleResetParentPasswords}
                  disabled={resettingPasswords}
                  style={{
                    padding: "12px 24px",
                    background: resettingPasswords
                      ? "#94a3b8"
                      : "#713f12",
                    color: "#fff",
                    border: "none",
                    borderRadius: "8px",
                    fontWeight: 600,
                    fontSize: "14px",
                    cursor: resettingPasswords ? "not-allowed" : "pointer",
                    opacity: resettingPasswords ? 0.6 : 1,
                  }}
                >
                  {resettingPasswords
                    ? "Generating passwords..."
                    : "Generate Default Passwords"}
                </button>
                {resetPasswordsResults.length > 0 && (
                  <div style={{ marginTop: "16px" }}>
                    <h4
                      style={{
                        marginBottom: "8px",
                        fontSize: "14px",
                        color: "#713f12",
                      }}
                    >
                      Parents ({resetPasswordsResults.length})
                    </h4>
                    <div
                      style={{
                        maxHeight: "300px",
                        overflowY: "auto",
                        border: "1px solid #e5e7eb",
                        borderRadius: "6px",
                      }}
                    >
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ background: "#fef3c7" }}>
                            <th
                              style={{
                                padding: "10px",
                                textAlign: "left",
                                fontSize: "12px",
                                color: "#713f12",
                              }}
                            >
                              Name
                            </th>
                            <th
                              style={{
                                padding: "10px",
                                textAlign: "left",
                                fontSize: "12px",
                                color: "#713f12",
                              }}
                            >
                              Email
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {resetPasswordsResults.map((parent) => (
                            <tr key={parent.id}>
                              <td
                                style={{
                                  padding: "10px",
                                  borderBottom: "1px solid #e5e7eb",
                                  fontSize: "13px",
                                }}
                              >
                                {parent.full_name}
                              </td>
                              <td
                                style={{
                                  padding: "10px",
                                  borderBottom: "1px solid #e5e7eb",
                                  fontSize: "13px",
                                  color: "#64748b",
                                }}
                              >
                                {parent.email}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : activeNav === "Parent Messages" ? (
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
                <p>
                  Parent conversations will appear here when available.
                </p>
              </div>
            ) : (
              <div
                className="chat-container"
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(230px, 0.85fr) minmax(0, 2fr)",
                  gap: "18px",
                  minHeight: "500px",
                }}
              >
                {/* CONVERSATION LIST */}
                <div
                  className="content-card"
                  style={{ padding: "15px" }}
                >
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
                  <div
                    style={{
                      marginTop: "16px",
                      maxHeight: "calc(100vh - 300px)",
                      overflowY: "auto",
                    }}
                  >
                    {filteredThreads.length === 0 ? (
                      <div className="empty-state">
                        <h3>No matching conversations</h3>
                        <p>Try another search term.</p>
                      </div>
                    ) : (
                      filteredThreads.map((thread) => (
                        <div
                          key={thread.id}
                          onClick={() =>
                            setSelectedThreadId(thread.id)
                          }
                          style={{
                            padding: "12px",
                            borderBottom: "1px solid #e5e7eb",
                            cursor: "pointer",
                            background:
                              selectedThreadId === thread.id
                                ? "#f0fdf4"
                                : "transparent",
                            borderRadius: "8px",
                            marginBottom: "8px",
                          }}
                        >
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: "14px",
                              marginBottom: "4px",
                            }}
                          >
                            {thread.parent_name || "Parent"}
                          </div>
                          <div
                            style={{
                              fontSize: "13px",
                              color: "#64748b",
                              marginBottom: "4px",
                            }}
                          >
                            {thread.student_name} — {thread.subject}
                          </div>
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#94a3b8",
                            }}
                          >
                            {thread.updated_at
                              ? new Date(thread.updated_at).toLocaleString()
                              : ""}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                {/* CHAT AREA */}
                {selectedThreadId !== null ? (
                  <div
                    className="content-card"
                    style={{
                      padding: "15px",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div className="card-heading">
                      <div>
                        <h3
                          style={{ marginBottom: "4px" }}
                        >
                          {selectedThread?.subject || "Conversation"}
                        </h3>
                        <p
                          style={{
                            fontSize: "12px",
                            color: "#64748b",
                            margin: 0,
                          }}
                        >
                          {selectedThread?.parent_name || "Parent"} •{" "}
                          {selectedThread?.student_name || ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedThreadId(null)}
                        style={{
                          padding: "6px 12px",
                          border: "1px solid #d1d5db",
                          borderRadius: "6px",
                          background: "transparent",
                          cursor: "pointer",
                        }}
                      >
                        Back to list
                      </button>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        overflowY: "auto",
                        marginTop: "16px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      {selectedThreadMessages.length === 0 ? (
                        <div className="empty-state">
                          <p>No messages yet. Start the conversation.</p>
                        </div>
                      ) : (
                        selectedThreadMessages.map((message) => (
                          <div
                            key={message.id}
                            style={{
                              display: "flex",
                              flexDirection:
                                message.sender === profile?.id
                                  ? "row-reverse"
                                  : "row",
                              alignItems: "flex-start",
                              gap: "8px",
                            }}
                          >
                            <div
                              style={{
                                maxWidth: "70%",
                                padding: "10px 14px",
                                borderRadius: "12px",
                                background:
                                  message.sender === profile?.id
                                    ? "#059669"
                                    : "#f1f5f9",
                                color:
                                  message.sender === profile?.id
                                    ? "#ffffff"
                                    : "#334155",
                                fontSize: "14px",
                              }}
                            >
                              {message.body}
                            </div>
                            <div
                              style={{
                                fontSize: "11px",
                                color: "#94a3b8",
                                marginTop: "4px",
                              }}
                            >
                              {message.sender_name || "Unknown"} •{" "}
                              {new Date(message.created_at).toLocaleTimeString(
                                [],
                                { hour: "2-digit", minute: "2-digit" }
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={handleSendMessage}
                      style={{
                        marginTop: "auto",
                        display: "flex",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        value={messageText}
                        onChange={(event) =>
                          setMessageText(event.target.value)
                        }
                        placeholder="Type a message..."
                        disabled={isSending || !selectedThreadId}
                        style={{
                          flex: 1,
                          padding: "10px 14px",
                          border: "1px solid #d1d5db",
                          borderRadius: "8px",
                          fontSize: "14px",
                        }}
                      />
                      <button
                        type="submit"
                        disabled={
                          !messageText.trim() ||
                          isSending ||
                          !selectedThreadId
                        }
                        style={{
                          padding: "10px 20px",
                          background: "#059669",
                          color: "#fff",
                          border: "none",
                          borderRadius: "8px",
                          fontWeight: 600,
                          cursor:
                            !messageText.trim() ||
                            isSending ||
                            !selectedThreadId
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        {isSending ? "Sending..." : "Send Message"}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="empty-state">
                    <h3>Select a conversation</h3>
                    <p>
                      Choose a parent conversation to view messages.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        ) : (
          <section className="welcome-section">
            <div>
              <div className="welcome-label">TEACHER DASHBOARD</div>
              <h1>
                Welcome back, {profile?.full_name || "Teacher"}!
              </h1>
              <p>
                Manage your teaching activities and stay connected with parents
                through ParentConnect.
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
        )}
        {navNotice && (
          <div className="success-message" role="status">{navNotice}</div>
        )}
        {error && (
          <div className="error-message" role="alert">{error}</div>
        )}
        {overviewError && (
          <div className="error-message" role="alert">
            Unable to load dashboard statistics: {overviewError}
          </div>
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











