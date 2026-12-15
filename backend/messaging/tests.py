from rest_framework import status
from rest_framework.test import APITestCase

from messaging.authentication import SupabaseUser
from messaging.models import (
    Message,
    ParentStudent,
    Profile,
    SchoolClass,
    Student,
    TeacherClass,
    Thread,
)


class MessagingAPITests(APITestCase):
    def setUp(self):
        self.school_class = SchoolClass.objects.create(name="P4A", academic_year="2026")
        self.other_class = SchoolClass.objects.create(name="P5A", academic_year="2026")

        self.parent = Profile.objects.create(
            supabase_uid="parent-1", full_name="Parent One", email="p1@example.com", role="parent"
        )
        self.other_parent = Profile.objects.create(
            supabase_uid="parent-2", full_name="Parent Two", email="p2@example.com", role="parent"
        )
        self.teacher = Profile.objects.create(
            supabase_uid="teacher-1", full_name="Teacher One", email="t1@example.com", role="teacher"
        )
        self.other_teacher = Profile.objects.create(
            supabase_uid="teacher-2", full_name="Teacher Two", email="t2@example.com", role="teacher"
        )

        self.student = Student.objects.create(
            full_name="Student One", school_class=self.school_class, admission_number="A-001"
        )
        self.other_student = Student.objects.create(
            full_name="Student Two", school_class=self.other_class, admission_number="A-002"
        )
        ParentStudent.objects.create(parent=self.parent, student=self.student)
        ParentStudent.objects.create(parent=self.other_parent, student=self.other_student)
        TeacherClass.objects.create(teacher=self.teacher, school_class=self.school_class)
        TeacherClass.objects.create(teacher=self.other_teacher, school_class=self.other_class)

        self.thread = Thread.objects.create(
            parent=self.parent, teacher=self.teacher, student=self.student, subject="Progress"
        )

    def auth(self, profile):
        self.client.force_authenticate(user=SupabaseUser(profile))

    def test_parent_can_create_thread_for_own_childs_teacher(self):
        self.auth(self.parent)
        res = self.client.post(
            "/api/threads/",
            {"student_id": self.student.id, "teacher_id": self.teacher.id, "subject": "Homework"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["parent"], self.parent.id)
        self.assertEqual(res.data["teacher"], self.teacher.id)

    def test_parent_cannot_create_thread_for_unrelated_teacher(self):
        self.auth(self.parent)
        res = self.client.post(
            "/api/threads/",
            {"student_id": self.student.id, "teacher_id": self.other_teacher.id, "subject": "Homework"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_invalid_thread_input_returns_400(self):
        self.auth(self.parent)
        res = self.client.post("/api/threads/", {"student_id": self.student.id}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_parent_can_send_and_view_messages(self):
        self.auth(self.parent)
        create = self.client.post(
            f"/api/threads/{self.thread.id}/messages/", {"body": "Hello teacher"}, format="json"
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create.data["sender"], self.parent.id)

        list_res = self.client.get(f"/api/threads/{self.thread.id}/messages/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data["results"]), 1)

    def test_empty_message_returns_400(self):
        self.auth(self.parent)
        res = self.client.post(f"/api/threads/{self.thread.id}/messages/", {"body": "   "}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_non_participant_cannot_access_thread_messages(self):
        self.auth(self.other_parent)
        res = self.client.get(f"/api/threads/{self.thread.id}/messages/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_missing_thread_returns_404(self):
        self.auth(self.parent)
        res = self.client.get("/api/threads/999999/messages/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_average_response_time_excludes_same_sender_and_unreplied(self):
        self.auth(self.parent)
        m1 = Message.objects.create(thread=self.thread, sender=self.parent, body="Hi")
        Message.objects.create(thread=self.thread, sender=self.parent, body="Following up")
        m3 = Message.objects.create(thread=self.thread, sender=self.teacher, body="Hello")
        Message.objects.filter(id=m1.id).update(created_at="2026-01-01T10:00:00Z")
        Message.objects.filter(thread=self.thread, sender=self.parent, body="Following up").update(
            created_at="2026-01-01T10:05:00Z"
        )
        Message.objects.filter(id=m3.id).update(created_at="2026-01-01T10:15:00Z")

        res = self.client.get("/api/analytics/average-response-time/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["total_responses"], 1)
        self.assertEqual(res.data["average_response_time_seconds"], 600.0)
        self.assertEqual(res.data["average_response_time_minutes"], 10.0)
