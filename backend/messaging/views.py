from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import SupabaseTokenOnlyAuthentication
from .models import Message, ParentStudent, Profile, Student, TeacherClass, Thread
from .pagination import MessagePagination
from .serializers import MessageSerializer, ThreadSerializer


def get_user_profile(request):
    return request.user.profile


def user_can_access_thread(profile, thread):
    return profile.id in (thread.parent_id, thread.teacher_id)


class CurrentUserProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_user_profile(request)
        return Response(
            {
                'id': profile.id,
                'full_name': profile.full_name,
                'email': profile.email,
                'role': profile.role,
            },
            status=status.HTTP_200_OK,
        )


class RegisterProfileView(APIView):
    authentication_classes = [SupabaseTokenOnlyAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        supabase_uid = getattr(user, 'supabase_uid', None)
        if not supabase_uid:
            return Response(
                {'error': 'Supabase user identity was not found.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if Profile.objects.filter(supabase_uid=supabase_uid).exists():
            return Response(
                {'error': 'Profile is already registered for this account.'},
                status=status.HTTP_409_CONFLICT,
            )

        full_name = str(getattr(user, 'full_name', '') or '').strip()
        email = str(getattr(user, 'email', '') or '').strip().lower()
        if not full_name:
            full_name = email or str(supabase_uid)

        profile = Profile.objects.create(
            supabase_uid=supabase_uid,
            full_name=full_name,
            email=email,
            role='parent',
        )

        return Response(
            {
                'id': profile.id,
                'supabase_uid': profile.supabase_uid,
                'full_name': profile.full_name,
                'email': profile.email,
                'role': profile.role,
                'message': 'Profile registered successfully. You can now sign in.',
            },
            status=status.HTTP_201_CREATED,
        )


class ParentStudentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_user_profile(request)
        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can access this resource.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        links = (
            ParentStudent.objects.filter(parent=profile)
            .select_related('student', 'student__school_class')
            .prefetch_related('student__school_class__class_teachers__teacher')
            .order_by('student__full_name')
        )

        students = []
        for link in links:
            student = link.student
            teachers = [
                {
                    'id': assignment.teacher.id,
                    'full_name': assignment.teacher.full_name,
                    'email': assignment.teacher.email,
                }
                for assignment in student.school_class.class_teachers.select_related('teacher').all()
                if assignment.teacher.role == 'teacher'
            ]
            students.append(
                {
                    'id': student.id,
                    'full_name': student.full_name,
                    'admission_number': student.admission_number,
                    'school_class': {
                        'id': student.school_class.id,
                        'name': student.school_class.name,
                        'academic_year': student.school_class.academic_year,
                    },
                    'class_teachers': teachers,
                }
            )

        return Response(
            {
                'parent_name': profile.full_name,
                'total_students': len(students),
                'students': students,
            },
            status=status.HTTP_200_OK,
        )

class TeacherStudentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_user_profile(request)
        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access this resource.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        class_ids = TeacherClass.objects.filter(teacher=profile).values_list('school_class_id', flat=True)
        students = (
            Student.objects.filter(school_class_id__in=class_ids, is_active=True)
            .select_related('school_class')
            .prefetch_related('parent_relationships__parent')
            .order_by('school_class__name', 'full_name')
        )

        result = []
        for s in students:
            parent_names = []
            seen = set()
            for rel in s.parent_relationships.all():
                p = rel.parent
                if p.id in seen or p.role != 'parent':
                    continue
                seen.add(p.id)
                parent_names.append(p.full_name)
            result.append({
                'id': s.id,
                'full_name': s.full_name,
                'admission_number': s.admission_number,
                'school_class': {
                    'id': s.school_class_id,
                    'name': s.school_class.name,
                    'academic_year': s.school_class.academic_year,
                },
                'parent_names': parent_names,
            })

        return Response(
            {
                'teacher_name': profile.full_name,
                'total_students': len(result),
                'students': result,
            },
            status=status.HTTP_200_OK,
        )


class ThreadListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_user_profile(request)
        if profile.role == 'parent':
            threads = Thread.objects.filter(parent=profile)
        elif profile.role == 'teacher':
            threads = Thread.objects.filter(teacher=profile)
        else:
            return Response(
                {'error': 'Unauthorized user role.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        threads = threads.select_related('parent', 'teacher', 'student').order_by('-updated_at')
        paginator = MessagePagination()
        page = paginator.paginate_queryset(threads, request)
        serializer = ThreadSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        profile = get_user_profile(request)
        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can create conversations.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        student_id = request.data.get('student_id')
        teacher_id = request.data.get('teacher_id')
        subject = str(request.data.get('subject', '')).strip()

        errors = {}
        if not student_id:
            errors['student_id'] = 'Student is required.'
        if not teacher_id:
            errors['teacher_id'] = 'Teacher is required.'
        if not subject:
            errors['subject'] = 'Subject is required.'
        elif len(subject) > 200:
            errors['subject'] = 'Subject must be 200 characters or fewer.'
        if errors:
            return Response({'error': 'Invalid input.', 'details': errors}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.select_related('school_class').get(id=student_id)
        except (Student.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            teacher = Profile.objects.get(id=teacher_id, role='teacher')
        except (Profile.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Teacher not found.'}, status=status.HTTP_404_NOT_FOUND)

        if not ParentStudent.objects.filter(parent=profile, student=student).exists():
            return Response(
                {'error': 'You are not authorized to communicate about this student.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not TeacherClass.objects.filter(teacher=teacher, school_class=student.school_class).exists():
            return Response(
                {'error': "You can only contact teachers assigned to your child's class."},
                status=status.HTTP_403_FORBIDDEN,
            )

        thread = Thread.objects.create(
            parent=profile,
            teacher=teacher,
            student=student,
            subject=subject,
        )
        serializer = ThreadSerializer(thread)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class ThreadDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, thread_id):
        profile = get_user_profile(request)
        thread = get_object_or_404(Thread.objects.select_related('parent', 'teacher', 'student'), id=thread_id)
        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to view this conversation.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(ThreadSerializer(thread).data, status=status.HTTP_200_OK)


class MessageListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, thread_id):
        profile = get_user_profile(request)
        thread = get_object_or_404(Thread, id=thread_id)
        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to view these messages.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        messages = Message.objects.filter(thread=thread).select_related('sender').order_by('created_at')
        paginator = MessagePagination()
        page = paginator.paginate_queryset(messages, request)
        serializer = MessageSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request, thread_id):
        profile = get_user_profile(request)
        thread = get_object_or_404(Thread, id=thread_id)
        if not user_can_access_thread(profile, thread):
            return Response(
                {'error': 'You are not authorized to send messages in this conversation.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'error': 'Message body cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(body) > 5000:
            return Response(
                {'error': 'Message body must be 5000 characters or fewer.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        message = Message.objects.create(thread=thread, sender=profile, body=body)
        thread.save(update_fields=['updated_at'])
        return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)


class MessageDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, message_id):
        profile = get_user_profile(request)
        message = get_object_or_404(Message.objects.select_related('thread', 'sender'), id=message_id)
        if not user_can_access_thread(profile, message.thread):
            return Response({'error': 'Message not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(MessageSerializer(message).data, status=status.HTTP_200_OK)


class AverageResponseTimeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_user_profile(request)
        if profile.role == 'parent':
            threads = Thread.objects.filter(parent=profile)
        elif profile.role == 'teacher':
            threads = Thread.objects.filter(teacher=profile)
        else:
            return Response({'error': 'Unauthorized user role.'}, status=status.HTTP_403_FORBIDDEN)

        thread_id = request.query_params.get('thread_id')
        if thread_id:
            try:
                thread_id = int(thread_id)
            except (TypeError, ValueError):
                return Response({'error': 'thread_id must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
            threads = threads.filter(id=thread_id)
            if not threads.exists():
                return Response({'error': 'Thread not found.'}, status=status.HTTP_404_NOT_FOUND)

        response_times = []
        scoped_threads = threads.prefetch_related('messages')
        for thread in scoped_threads:
            previous_message = None
            for message in thread.messages.order_by('created_at').all():
                if previous_message is not None and previous_message.sender_id != message.sender_id:
                    delta = message.created_at - previous_message.created_at
                    response_times.append(delta.total_seconds())
                previous_message = message

        if not response_times:
            return Response(
                {
                    'scope': 'user' if not request.query_params.get('thread_id') else 'thread',
                    'thread_id': thread_id,
                    'total_responses': 0,
                    'average_response_time_seconds': 0,
                    'average_response_time_minutes': 0,
                    'unit': 'seconds',
                    'definition': 'Average time between a message and the first subsequent message from the other participant in the same thread. Consecutive same-sender messages are excluded. Messages with no later reply are excluded.',
                    'message': 'No replied messages are available for this scope.',
                },
                status=status.HTTP_200_OK,
            )

        average_seconds = sum(response_times) / len(response_times)
        return Response(
            {
                'scope': 'user' if not request.query_params.get('thread_id') else 'thread',
                'thread_id': thread_id,
                'total_responses': len(response_times),
                'average_response_time_seconds': round(average_seconds, 2),
                'average_response_time_minutes': round(average_seconds / 60, 2),
                'unit': 'seconds',
                'definition': 'Average time between a message and the first subsequent message from the other participant in the same thread. Consecutive same-sender messages are excluded. Messages with no later reply are excluded.',
            },
            status=status.HTTP_200_OK,
        )
