from datetime import timedelta

from django.shortcuts import get_object_or_404
from django.db.models import Q

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from .models import (
    Profile,
    Student,
    ParentStudent,
    TeacherClass,
    Thread,
    Message,
)

from .serializers import (
    ThreadSerializer,
    MessageSerializer,
)


# ==========================================
# HELPER FUNCTION: GET USER PROFILE
# ==========================================

def get_user_profile(request):
    return request.user.profile


# ==========================================
# PROFILE API: GET LOGGED-IN USER
# ==========================================

class CurrentUserProfileView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        return Response({
            'id': profile.id,
            'full_name': profile.full_name,
            'email': profile.email,
            'role': profile.role
        }, status=status.HTTP_200_OK)


# ==========================================
# HELPER FUNCTION: CHECK THREAD ACCESS
# ==========================================

def user_can_access_thread(profile, thread):

    if profile.role == 'parent':
        return thread.parent_id == profile.id

    if profile.role == 'teacher':
        return thread.teacher_id == profile.id

    return False


# ==========================================
# 1. THREAD LIST AND CREATE API
# ==========================================

class ThreadListCreateView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role == 'parent':
            threads = Thread.objects.filter(
                parent=profile
            ).order_by('-updated_at')

        elif profile.role == 'teacher':
            threads = Thread.objects.filter(
                teacher=profile
            ).order_by('-updated_at')

        else:
            return Response(
                {'error': 'Unauthorized user role.'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = ThreadSerializer(
            threads,
            many=True
        )

        return Response(serializer.data)

    def post(self, request):

        profile = get_user_profile(request)

        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can create conversations.'},
                status=status.HTTP_403_FORBIDDEN
            )

        student_id = request.data.get('student_id')
        teacher_id = request.data.get('teacher_id')
        subject = request.data.get('subject')

        if not student_id or not teacher_id or not subject:
            return Response(
                {
                    'error': 'Student ID, teacher ID and subject are required.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            student = Student.objects.get(id=student_id)
            teacher = Profile.objects.get(
                id=teacher_id,
                role='teacher'
            )

        except (Student.DoesNotExist, Profile.DoesNotExist):
            return Response(
                {'error': 'Student or teacher not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Check whether this student belongs to the parent.

        parent_relationship = ParentStudent.objects.filter(
            parent=profile,
            student=student
        ).exists()

        if not parent_relationship:
            return Response(
                {
                    'error': 'You are not authorized to communicate about this student.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Check whether the teacher teaches this student's class.

        teacher_relationship = TeacherClass.objects.filter(
            teacher=teacher,
            school_class=student.school_class
        ).exists()

        if not teacher_relationship:
            return Response(
                {
                    'error': 'You can only contact teachers assigned to your child\'s class.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        thread = Thread.objects.create(
            parent=profile,
            teacher=teacher,
            student=student,
            subject=subject
        )

        serializer = ThreadSerializer(thread)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


# ==========================================
# 2. THREAD DETAIL API
# ==========================================

class ThreadDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, thread_id):

        profile = get_user_profile(request)

        thread = get_object_or_404(
            Thread,
            id=thread_id
        )

        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to view this conversation.'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = ThreadSerializer(thread)

        return Response(serializer.data)

    def patch(self, request, thread_id):

        profile = get_user_profile(request)

        thread = get_object_or_404(
            Thread,
            id=thread_id
        )

        if thread.parent_id != profile.id:
            return Response(
                {'error': 'Only the parent who created this conversation can update it.'},
                status=status.HTTP_403_FORBIDDEN
            )

        subject = request.data.get('subject')

        if not subject or not str(subject).strip():
            return Response(
                {'error': 'A valid subject is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        thread.subject = str(subject).strip()
        thread.save()

        serializer = ThreadSerializer(thread)

        return Response(serializer.data)

    def delete(self, request, thread_id):

        profile = get_user_profile(request)

        thread = get_object_or_404(
            Thread,
            id=thread_id
        )

        if thread.parent_id != profile.id:
            return Response(
                {'error': 'Only the parent who created this conversation can delete it.'},
                status=status.HTTP_403_FORBIDDEN
            )

        thread.delete()

        return Response(
            {'message': 'Conversation deleted successfully.'},
            status=status.HTTP_200_OK
        )


# ==========================================
# 3. MESSAGE LIST AND CREATE API
# ==========================================

class MessageListCreateView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, thread_id):

        profile = get_user_profile(request)

        thread = get_object_or_404(
            Thread,
            id=thread_id
        )

        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to view these messages.'},
                status=status.HTTP_403_FORBIDDEN
            )

        messages = Message.objects.filter(
            thread=thread
        ).order_by('created_at')

        serializer = MessageSerializer(
            messages,
            many=True
        )

        return Response(serializer.data)

    def post(self, request, thread_id):

        profile = get_user_profile(request)

        thread = get_object_or_404(
            Thread,
            id=thread_id
        )

        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to send messages in this conversation.'},
                status=status.HTTP_403_FORBIDDEN
            )

        body = request.data.get('body')

        if not body or not str(body).strip():
            return Response(
                {'error': 'Message body cannot be empty.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        message = Message.objects.create(
            thread=thread,
            sender=profile,
            body=str(body).strip()
        )

        thread.save()

        serializer = MessageSerializer(message)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


# ==========================================
# 4. MESSAGE DETAIL API
# ==========================================

class MessageDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def patch(self, request, message_id):

        profile = get_user_profile(request)

        message = get_object_or_404(
            Message,
            id=message_id
        )

        if message.sender_id != profile.id:
            return Response(
                {'error': 'You can only edit your own messages.'},
                status=status.HTTP_403_FORBIDDEN
            )

        body = request.data.get('body')

        if not body or not str(body).strip():
            return Response(
                {'error': 'Message body cannot be empty.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        message.body = str(body).strip()
        message.save()

        serializer = MessageSerializer(message)

        return Response(serializer.data)

    def delete(self, request, message_id):

        profile = get_user_profile(request)

        message = get_object_or_404(
            Message,
            id=message_id
        )

        if message.sender_id != profile.id:
            return Response(
                {'error': 'You can only delete your own messages.'},
                status=status.HTTP_403_FORBIDDEN
            )

        message.delete()

        return Response(
            {'message': 'Message deleted successfully.'},
            status=status.HTTP_200_OK
        )


# ==========================================
# 5. AVERAGE RESPONSE TIME ANALYTICS API
# ==========================================

class AverageResponseTimeView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role == 'parent':

            threads = Thread.objects.filter(
                parent=profile
            )

        elif profile.role == 'teacher':

            threads = Thread.objects.filter(
                teacher=profile
            )

        else:

            return Response(
                {'error': 'Unauthorized user role.'},
                status=status.HTTP_403_FORBIDDEN
            )

        response_times = []

        for thread in threads:

            messages = Message.objects.filter(
                thread=thread
            ).order_by('created_at')

            previous_message = None

            for message in messages:

                if previous_message is not None:

                    if previous_message.sender_id != message.sender_id:

                        response_time = (
                            message.created_at -
                            previous_message.created_at
                        )

                        response_times.append(
                            response_time.total_seconds()
                        )

                previous_message = message

        if not response_times:

            return Response({
                'total_responses': 0,
                'average_response_time_seconds': 0,
                'average_response_time_minutes': 0,
                'message': 'No responses are available yet.'
            })

        average_seconds = (
            sum(response_times) / len(response_times)
        )

        return Response({

            'total_responses': len(response_times),

            'average_response_time_seconds': round(
                average_seconds, 2
            ),

            'average_response_time_minutes': round(
                average_seconds / 60, 2
            )

        })
# ==========================================
# 6. TEACHER DASHBOARD OVERVIEW API
# ==========================================

class TeacherDashboardOverviewView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access this dashboard.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Get classes assigned to the teacher.

        teacher_classes = TeacherClass.objects.filter(
            teacher=profile
        )

        class_ids = teacher_classes.values_list(
            'school_class_id',
            flat=True
        )

        # Count assigned classes.

        total_classes = teacher_classes.count()

        # Count students in assigned classes.

        total_students = Student.objects.filter(
            school_class_id__in=class_ids
        ).distinct().count()

        # Get conversations belonging to the teacher.

        teacher_threads = Thread.objects.filter(
            teacher=profile
        )

        total_conversations = teacher_threads.count()

        # Count messages in the teacher's conversations.

        total_messages = Message.objects.filter(
            thread__teacher=profile
        ).count()

        return Response({

            'teacher_name': profile.full_name,

            'total_students': total_students,

            'total_classes': total_classes,

            'total_conversations': total_conversations,

            'total_messages': total_messages

        }, status=status.HTTP_200_OK)
# ==========================================
# 7. TEACHER MY CLASSES API
# ==========================================

class TeacherClassesView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access their classes.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Get classes assigned to the logged-in teacher.

        teacher_classes = TeacherClass.objects.filter(
            teacher=profile
        ).select_related(
            'school_class'
        ).prefetch_related(
            'school_class__students'
        )

        classes_data = []

        for assignment in teacher_classes:

            school_class = assignment.school_class

            students = school_class.students.all().order_by(
                'full_name'
            )

            students_data = []

            for student in students:

                students_data.append({
                    'id': student.id,
                    'full_name': student.full_name,
                    'admission_number': student.admission_number
                })

            classes_data.append({

                'id': school_class.id,

                'name': school_class.name,

                'academic_year': school_class.academic_year,

                'student_count': len(students_data),

                'students': students_data

            })

        return Response({

            'teacher_name': profile.full_name,

            'total_classes': len(classes_data),

            'classes': classes_data

        }, status=status.HTTP_200_OK)