from rest_framework.test import APITestCase

from messaging.models import (
    Profile, SchoolClass, Student,
    ParentStudent, Thread, Message
)
from messaging.authentication import SupabaseUser


class MessagingAPITests(APITestCase):

    def setUp(self):
        self.parent = Profile.objects.create(
            supabase_uid="test-parent-001",
            full_name="Test Parent",
            email="parent@test.com",
            role="parent"
        )

        self.other_parent = Profile.objects.create(
            supabase_uid="test-parent-002",
            full_name="Other Parent",
            email="otherparent@test.com",
            role="parent"
        )

        self.teacher = Profile.objects.create(
            supabase_uid="test-teacher-001",
            full_name="Test Teacher",
            email="teacher@test.com",
            role="teacher"
        )

        school_class = SchoolClass.objects.create(
            name="Test Class",
            academic_year="2026-2027"
        )

        student = Student.objects.create(
            full_name="Test Student",
            school_class=school_class,
            admission_number="TEST-001"
        )

        ParentStudent.objects.create(
            parent=self.parent,
            student=student
        )

        self.thread = Thread.objects.create(
            parent=self.parent,
            teacher=self.teacher,
            student=student,
            subject="Academic Progress"
        )

        self.url = f"/api/threads/{self.thread.id}/messages/"

        self.client.force_authenticate(
            user=SupabaseUser(self.parent)
        )

    def test_parent_can_send_message(self):
        response = self.client.post(
            self.url,
            {"body": "Hello teacher"},
            format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Message.objects.filter(
                thread=self.thread,
                body="Hello teacher"
            ).exists()
        )

    def test_parent_can_view_messages(self):
        Message.objects.create(
            thread=self.thread,
            sender=self.parent,
            body="Previous message"
        )
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']), 1)

    def test_empty_message_is_rejected(self):
        response = self.client.post(
            self.url,
            {"body": ""},
            format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_other_parent_cannot_access_messages(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.other_parent)
        )
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 403)

    def test_unauthorized_role_cannot_send_message(self):
        unauthorized = Profile.objects.create(
            supabase_uid="test-user-003",
            full_name="Unauthorized User",
            email="unauthorized@test.com",
            role="student"
        )

        self.client.force_authenticate(
            user=SupabaseUser(unauthorized)
        )

        response = self.client.post(
            self.url,
            {"body": "Unauthorized message"},
            format="json"
        )
        self.assertEqual(response.status_code, 403)
