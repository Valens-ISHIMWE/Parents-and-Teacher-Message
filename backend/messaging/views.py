from datetime import timedelta

from django.shortcuts import get_object_or_404
from django.db import transaction
from django.db.models import Q
from django.utils.dateparse import parse_date

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from .pagination import MessagePagination

from .models import (
    Profile,
    SchoolClass,
    Student,
    ParentStudent,
    TeacherClass,
    Thread,
    Message,
    Attendance,
    AcademicResult,
    Notification,
    Announcement,
)

from decimal import Decimal, InvalidOperation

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

        paginator = MessagePagination()
        page = paginator.paginate_queryset(threads, request)

        serializer = ThreadSerializer(
            page,
            many=True
        )

        return paginator.get_paginated_response(serializer.data)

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

        paginator = MessagePagination()
        page = paginator.paginate_queryset(messages, request)

        serializer = MessageSerializer(
            page,
            many=True
        )

        return paginator.get_paginated_response(serializer.data)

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

        if profile.role == 'teacher':
            Notification.objects.create(
                recipient=thread.parent,
                student=thread.student,
                notification_type='message',
                title='New message from your teacher',
                message=(
                    f'{profile.full_name} sent you a message '
                    f'about {thread.student.full_name}.'
                )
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
# ==========================================
# 8. TEACHER MY STUDENTS API
# ==========================================

class TeacherStudentsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access their students.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Get IDs of classes assigned to the logged-in teacher.
        teacher_class_ids = TeacherClass.objects.filter(
            teacher=profile
        ).values_list(
            'school_class_id',
            flat=True
        )

        # Retrieve students from the teacher's assigned classes.
        students = Student.objects.filter(
            school_class_id__in=teacher_class_ids
        ).select_related(
            'school_class'
        ).order_by(
            'school_class__name',
            'full_name'
        )

        students_data = []

        for student in students:

            students_data.append({
                'id': student.id,
                'full_name': student.full_name,
                'admission_number': student.admission_number,
                'class_id': student.school_class_id,
                'class_name': student.school_class.name,
                'academic_year': student.school_class.academic_year
            })

        return Response({

            'teacher_name': profile.full_name,

            'total_students': len(students_data),

            'students': students_data

        }, status=status.HTTP_200_OK)
    # ==========================================
# ATTENDANCE MANAGEMENT API
# ==========================================

class TeacherAttendanceView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can manage attendance.'},
                status=status.HTTP_403_FORBIDDEN
            )

        class_id = request.query_params.get('class_id')
        attendance_date = request.query_params.get('date')

        if not class_id or not attendance_date:
            return Response(
                {'error': 'Class ID and attendance date are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        parsed_date = parse_date(attendance_date)

        if not parsed_date:
            return Response(
                {'error': 'Invalid date format. Use YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        teacher_class = TeacherClass.objects.filter(
            teacher=profile,
            school_class_id=class_id
        ).select_related('school_class').first()

        if not teacher_class:
            return Response(
                {'error': 'You are not assigned to this class.'},
                status=status.HTTP_403_FORBIDDEN
            )

        school_class = teacher_class.school_class

        students = Student.objects.filter(
            school_class=school_class
        ).order_by('full_name')

        attendance_records = Attendance.objects.filter(
            student__school_class=school_class,
            attendance_date=parsed_date
        ).select_related('student', 'marked_by')

        attendance_map = {
            record.student_id: record
            for record in attendance_records
        }

        students_data = []

        for student in students:

            record = attendance_map.get(student.id)

            students_data.append({
                'id': student.id,
                'full_name': student.full_name,
                'admission_number': student.admission_number,
                'attendance_id': record.id if record else None,
                'status': record.status if record else None,
            })

        total_students = len(students_data)

        present_count = sum(
            1 for item in students_data
            if item['status'] == 'present'
        )

        absent_count = sum(
            1 for item in students_data
            if item['status'] == 'absent'
        )

        late_count = sum(
            1 for item in students_data
            if item['status'] == 'late'
        )

        unmarked_count = total_students - (
            present_count + absent_count + late_count
        )

        attendance_percentage = (
            round(((present_count + late_count) / total_students) * 100, 2)
            if total_students else 0
        )

        return Response({
            'class_id': school_class.id,
            'class_name': school_class.name,
            'academic_year': school_class.academic_year,
            'attendance_date': str(parsed_date),
            'total_students': total_students,
            'present_count': present_count,
            'absent_count': absent_count,
            'late_count': late_count,
            'unmarked_count': unmarked_count,
            'attendance_percentage': attendance_percentage,
            'students': students_data,
        }, status=status.HTTP_200_OK)

    def post(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can record attendance.'},
                status=status.HTTP_403_FORBIDDEN
            )

        class_id = request.data.get('class_id')
        attendance_date = request.data.get('attendance_date')
        records = request.data.get('records')

        if not class_id or not attendance_date or not isinstance(records, list):
            return Response(
                {
                    'error': (
                        'Class ID, attendance date and records are required.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        parsed_date = parse_date(attendance_date)

        if not parsed_date:
            return Response(
                {'error': 'Invalid date format. Use YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not records:
            return Response(
                {'error': 'At least one attendance record is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        teacher_class = TeacherClass.objects.filter(
            teacher=profile,
            school_class_id=class_id
        ).first()

        if not teacher_class:
            return Response(
                {'error': 'You are not assigned to this class.'},
                status=status.HTTP_403_FORBIDDEN
            )

        valid_statuses = ['present', 'absent', 'late']

        student_ids = []

        for item in records:

            if not isinstance(item, dict):
                return Response(
                    {'error': 'Each record must contain student_id and status.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            student_id = item.get('student_id')
            attendance_status = item.get('status')

            if not student_id or attendance_status not in valid_statuses:
                return Response(
                    {
                        'error': (
                            'Each record needs a valid student_id '
                            'and status: present, absent or late.'
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            student_ids.append(student_id)

        if len(student_ids) != len(set(student_ids)):
            return Response(
                {'error': 'Duplicate students were found in the records.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        valid_students = Student.objects.filter(
            id__in=student_ids,
            school_class_id=teacher_class.school_class_id
        )

        if valid_students.count() != len(student_ids):
            return Response(
                {
                    'error': (
                        'One or more students do not belong '
                        'to your assigned class.'
                    )
                },
                status=status.HTTP_403_FORBIDDEN
            )

        saved_records = []

        with transaction.atomic():

            for item in records:

                student = valid_students.get(
                    id=item['student_id']
                )

                previous_attendance = Attendance.objects.filter(
                    student=student,
                    attendance_date=parsed_date
                ).first()

                status_changed = (
                    previous_attendance is None
                    or previous_attendance.status != item['status']
                )

                attendance, created = Attendance.objects.update_or_create(
                    student=student,
                    attendance_date=parsed_date,
                    defaults={
                        'status': item['status'],
                        'marked_by': profile,
                    }
                )

                if status_changed:
                    parent_links = ParentStudent.objects.filter(
                        student=student
                    ).select_related('parent')

                    for parent_link in parent_links:
                        Notification.objects.create(
                            recipient=parent_link.parent,
                            student=student,
                            notification_type='attendance',
                            title='Attendance recorded or updated',
                            message=(
                                f'{profile.full_name} marked '
                                f'{student.full_name} as '
                                f'{attendance.status.title()} '
                                f'on {parsed_date}.'
                            )
                        )

                saved_records.append({
                    'student_id': student.id,
                    'student_name': student.full_name,
                    'status': attendance.status,
                    'attendance_id': attendance.id,
                    'updated': not created,
                })

        return Response({
            'message': 'Attendance saved successfully.',
            'class_id': teacher_class.school_class_id,
            'attendance_date': str(parsed_date),
            'saved_count': len(saved_records),
            'records': saved_records,
        }, status=status.HTTP_200_OK)


# ==========================================
# PARENT DASHBOARD: MY CHILDREN API
# ==========================================

class ParentStudentsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can access their children.'},
                status=status.HTTP_403_FORBIDDEN
            )

        relationships = ParentStudent.objects.filter(
            parent=profile
        ).select_related(
            'student',
            'student__school_class'
        ).prefetch_related(
            'student__school_class__class_teachers__teacher'
        ).order_by(
            'student__full_name'
        )

        students_data = []

        for relationship in relationships:

            student = relationship.student
            school_class = student.school_class

            class_teachers = [
                {
                    'id': assignment.teacher.id,
                    'full_name': assignment.teacher.full_name
                }
                for assignment in school_class.class_teachers.all()
            ]

            students_data.append({
                'id': student.id,
                'full_name': student.full_name,
                'admission_number': student.admission_number,
                'school_class': {
                    'id': school_class.id,
                    'name': school_class.name,
                    'academic_year': school_class.academic_year
                },
                'class_teachers': class_teachers
            })

        return Response(
            {'students': students_data},
            status=status.HTTP_200_OK
        )



# ==========================================
# PARENT DASHBOARD: CHILD ATTENDANCE API
# ==========================================

class ParentAttendanceView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can access their children attendance.'},
                status=status.HTTP_403_FORBIDDEN
            )

        relationships = ParentStudent.objects.filter(
            parent=profile
        ).select_related(
            'student',
            'student__school_class'
        ).order_by(
            'student__full_name'
        )

        children_data = []

        for relationship in relationships:

            student = relationship.student

            attendance_records = list(
                Attendance.objects.filter(
                    student=student
                ).select_related(
                    'marked_by'
                ).order_by(
                    '-attendance_date',
                    '-created_at'
                )
            )

            total_days = len(attendance_records)

            present_count = sum(
                1 for record in attendance_records
                if record.status == 'present'
            )

            absent_count = sum(
                1 for record in attendance_records
                if record.status == 'absent'
            )

            late_count = sum(
                1 for record in attendance_records
                if record.status == 'late'
            )

            attendance_percentage = (
                round(
                    ((present_count + late_count) / total_days) * 100,
                    2
                )
                if total_days > 0 else 0
            )

            latest_attendance = None

            if attendance_records:
                latest = attendance_records[0]

                latest_attendance = {
                    'date': str(latest.attendance_date),
                    'status': latest.status
                }

            records_data = [
                {
                    'id': record.id,
                    'date': str(record.attendance_date),
                    'status': record.status,
                    'marked_by': record.marked_by.full_name
                }
                for record in attendance_records[:10]
            ]

            children_data.append({
                'student_id': student.id,
                'full_name': student.full_name,
                'admission_number': student.admission_number,
                'total_days': total_days,
                'present_count': present_count,
                'absent_count': absent_count,
                'late_count': late_count,
                'attendance_percentage': attendance_percentage,
                'latest_attendance': latest_attendance,
                'records': records_data
            })

        return Response(
            {'children': children_data},
            status=status.HTTP_200_OK
        )
    # ==========================================
# ACADEMIC PERFORMANCE MANAGEMENT API
# ==========================================

def calculate_academic_grade(total):
    if total >= 80:
        return 'A'
    elif total >= 70:
        return 'B'
    elif total >= 60:
        return 'C'
    elif total >= 50:
        return 'D'
    return 'F'


def academic_result_data(result):
    total = (
        result.assignment_marks +
        result.test_marks +
        result.examination_marks
    )

    return {
        'id': result.id,
        'student_id': result.student_id,
        'student_name': result.student.full_name,
        'admission_number': result.student.admission_number,
        'class_id': result.student.school_class_id,
        'class_name': result.student.school_class.name,
        'subject': result.subject,
        'academic_year': result.academic_year,
        'term': result.term,
        'assignment_marks': float(result.assignment_marks),
        'test_marks': float(result.test_marks),
        'examination_marks': float(result.examination_marks),
        'total_marks': float(total),
        'percentage': float(total),
        'grade': calculate_academic_grade(total),
        'entered_by': result.entered_by.full_name,
        'updated_at': result.updated_at,
    }


class TeacherAcademicResultsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access academic results.'},
                status=status.HTTP_403_FORBIDDEN
            )

        class_ids = TeacherClass.objects.filter(
            teacher=profile
        ).values_list('school_class_id', flat=True)

        results = AcademicResult.objects.filter(
            student__school_class_id__in=class_ids
        ).select_related(
            'student',
            'student__school_class',
            'entered_by'
        )

        class_id = request.query_params.get('class_id')
        student_id = request.query_params.get('student_id')
        term = request.query_params.get('term')

        if class_id:
            results = results.filter(student__school_class_id=class_id)

        if student_id:
            results = results.filter(student_id=student_id)

        if term:
            results = results.filter(term=term)

        return Response({
            'total_results': results.count(),
            'results': [
                academic_result_data(result)
                for result in results
            ]
        }, status=status.HTTP_200_OK)

    def post(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can enter academic results.'},
                status=status.HTTP_403_FORBIDDEN
            )

        student_id = request.data.get('student_id')
        class_id = request.data.get('class_id')
        subject = str(request.data.get('subject', '')).strip()
        term = request.data.get('term')

        if not all([student_id, class_id, subject, term]):
            return Response(
                {'error': 'Student, class, subject and term are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if term not in ['Term 1', 'Term 2', 'Term 3']:
            return Response(
                {'error': 'Invalid academic term.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            student = Student.objects.select_related(
                'school_class'
            ).get(
                id=student_id,
                school_class_id=class_id
            )
        except Student.DoesNotExist:
            return Response(
                {'error': 'Student not found in the selected class.'},
                status=status.HTTP_404_NOT_FOUND
            )

        assigned = TeacherClass.objects.filter(
            teacher=profile,
            school_class_id=class_id
        ).exists()

        if not assigned:
            return Response(
                {'error': 'You are not assigned to this class.'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            assignment = Decimal(str(request.data.get('assignment_marks')))
            test = Decimal(str(request.data.get('test_marks')))
            examination = Decimal(str(request.data.get('examination_marks')))

            if not all(value.is_finite() for value in [
                assignment, test, examination
            ]):
                raise InvalidOperation

        except (InvalidOperation, TypeError, ValueError):
            return Response(
                {'error': 'Please enter valid numeric marks.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not (0 <= assignment <= 20):
            return Response(
                {'error': 'Assignment marks must be between 0 and 20.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not (0 <= test <= 30):
            return Response(
                {'error': 'Test marks must be between 0 and 30.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not (0 <= examination <= 50):
            return Response(
                {'error': 'Examination marks must be between 0 and 50.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        result, created = AcademicResult.objects.update_or_create(
            student=student,
            subject=subject,
            academic_year=student.school_class.academic_year,
            term=term,
            defaults={
                'assignment_marks': assignment,
                'test_marks': test,
                'examination_marks': examination,
                'entered_by': profile,
            }
        )

        parent_links = ParentStudent.objects.filter(
            student=student
        ).select_related('parent')

        for parent_link in parent_links:
            Notification.objects.create(
                recipient=parent_link.parent,
                student=student,
                notification_type='academic_result',
                title=(
                    'New academic results available'
                    if created else
                    'Academic results updated'
                ),
                message=(
                    f'{profile.full_name} has '
                    f'{"published" if created else "updated"} '
                    f'{student.full_name}\'s {subject} results '
                    f'for {term}.'
                )
            )

        return Response({
            'message': (
                'Academic result saved successfully.'
                if created else
                'Academic result updated successfully.'
            ),
            'result': academic_result_data(result)
        }, status=status.HTTP_201_CREATED)


class ParentAcademicResultsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'parent':
            return Response(
                {'error': 'Only parents can access this information.'},
                status=status.HTTP_403_FORBIDDEN
            )

        child_ids = ParentStudent.objects.filter(
            parent=profile
        ).values_list('student_id', flat=True)

        results = AcademicResult.objects.filter(
            student_id__in=child_ids
        ).select_related(
            'student',
            'student__school_class',
            'entered_by'
        )

        student_id = request.query_params.get('student_id')
        term = request.query_params.get('term')

        if student_id:
            results = results.filter(student_id=student_id)

        if term:
            results = results.filter(term=term)

        return Response({
            'total_results': results.count(),
            'results': [
                academic_result_data(result)
                for result in results
            ]
        }, status=status.HTTP_200_OK)

# ==========================================
# TEACHER ATTENDANCE REPORTS API
# ==========================================

class TeacherAttendanceReportsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can access attendance reports.'},
                status=status.HTTP_403_FORBIDDEN
            )

        class_id = request.query_params.get('class_id')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        if not class_id or not start_date or not end_date:
            return Response(
                {
                    'error': (
                        'Class ID, start date and end date are required.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            class_id = int(class_id)
        except (ValueError, TypeError):
            return Response(
                {'error': 'Invalid class ID.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        parsed_start_date = parse_date(start_date)
        parsed_end_date = parse_date(end_date)

        if not parsed_start_date or not parsed_end_date:
            return Response(
                {'error': 'Invalid date format. Use YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if parsed_start_date > parsed_end_date:
            return Response(
                {'error': 'Start date cannot be after end date.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        teacher_class = TeacherClass.objects.filter(
            teacher=profile,
            school_class_id=class_id
        ).select_related('school_class').first()

        if not teacher_class:
            return Response(
                {'error': 'You are not assigned to this class.'},
                status=status.HTTP_403_FORBIDDEN
            )

        school_class = teacher_class.school_class

        students = Student.objects.filter(
            school_class=school_class
        )

        attendance_records = Attendance.objects.filter(
            student__school_class=school_class,
            attendance_date__range=(
                parsed_start_date,
                parsed_end_date
            )
        ).select_related(
            'student',
            'student__school_class',
            'marked_by'
        ).order_by(
            '-attendance_date',
            'student__full_name'
        )

        present_count = attendance_records.filter(
            status='present'
        ).count()

        absent_count = attendance_records.filter(
            status='absent'
        ).count()

        late_count = attendance_records.filter(
            status='late'
        ).count()

        total_records = attendance_records.count()

        attendance_percentage = (
            round(
                ((present_count + late_count) / total_records) * 100,
                2
            )
            if total_records else 0
        )

        total_attendance_days = (
            attendance_records.values('attendance_date')
            .distinct()
            .count()
        )

        records_data = []

        for record in attendance_records:

            records_data.append({
                'id': record.id,
                'student_id': record.student_id,
                'student_name': record.student.full_name,
                'admission_number': record.student.admission_number,
                'class_id': school_class.id,
                'class_name': school_class.name,
                'attendance_date': str(record.attendance_date),
                'status': record.status,
                'marked_by': record.marked_by.full_name,
            })

        return Response({
            'class_id': school_class.id,
            'class_name': school_class.name,
            'academic_year': school_class.academic_year,
            'start_date': str(parsed_start_date),
            'end_date': str(parsed_end_date),
            'total_students': students.count(),
            'total_records': total_records,
            'total_attendance_days': total_attendance_days,
            'present_count': present_count,
            'absent_count': absent_count,
            'late_count': late_count,
            'attendance_percentage': attendance_percentage,
            'records': records_data,
        }, status=status.HTTP_200_OK)



# ==========================================
# PARENT NOTIFICATIONS API
# ==========================================

class ParentNotificationsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # Get the authenticated user's profile.
        profile = get_user_profile(request)

        # Only parents can access notifications.
        if profile.role != 'parent':
            return Response(
                {
                    'error': 'Only parents can access notifications.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Retrieve notifications belonging only to this parent.
        notifications = Notification.objects.filter(
            recipient=profile
        ).select_related(
            'student'
        ).order_by(
            '-created_at'
        )

        # Count unread notifications.
        unread_count = notifications.filter(
            is_read=False
        ).count()

        notifications_data = []

        for notification in notifications:

            notifications_data.append({

                'id': notification.id,

                'title': notification.title,

                'message': notification.message,

                'notification_type': notification.notification_type,

                'is_read': notification.is_read,

                'created_at': notification.created_at,

                'student_name': (
                    notification.student.full_name
                    if notification.student else None
                ),

                'student_id': notification.student_id,

            })

        return Response({

            'unread_count': unread_count,

            'notifications': notifications_data,

        }, status=status.HTTP_200_OK)


# ==========================================
# PARENT MARK NOTIFICATION AS READ API
# ==========================================

class ParentNotificationReadView(APIView):

    permission_classes = [IsAuthenticated]

    def patch(self, request, notification_id):

        # Get the authenticated user's profile.
        profile = get_user_profile(request)

        # Only parents can update notifications.
        if profile.role != 'parent':
            return Response(
                {
                    'error': 'Only parents can update notifications.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Find the notification belonging to this parent.
        notification = Notification.objects.filter(
            id=notification_id,
            recipient=profile
        ).first()

        if not notification:
            return Response(
                {
                    'error': 'Notification not found.'
                },
                status=status.HTTP_404_NOT_FOUND
            )

        # Mark the notification as read.
        notification.is_read = True

        notification.save(
            update_fields=['is_read']
        )

        return Response({

            'message': 'Notification marked as read.',

            'id': notification.id,

            'is_read': True,

        }, status=status.HTTP_200_OK)
    # ==========================================
# TEACHER ANNOUNCEMENT MANAGEMENT
# ==========================================

class AnnouncementListCreateView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        profile = get_user_profile(request)

        if profile.role == 'teacher':

            announcements = Announcement.objects.filter(
                teacher=profile
            )

        elif profile.role == 'parent':

            class_ids = ParentStudent.objects.filter(
                parent=profile
            ).values_list(
                'student__school_class_id',
                flat=True
            )

            announcements = Announcement.objects.filter(
                is_published=True
            ).filter(
                Q(school_class__isnull=True) |
                Q(school_class_id__in=class_ids)
            )

        else:
            return Response(
                {'error': 'Unauthorized role.'},
                status=status.HTTP_403_FORBIDDEN
            )

        data = [
            {
                'id': item.id,
                'title': item.title,
                'message': item.message,
                'school_class': (
                    item.school_class.name
                    if item.school_class else 'All Classes'
                ),
                'school_class_id': item.school_class_id,
                'teacher_name': item.teacher.full_name,
                'is_published': item.is_published,
                'created_at': item.created_at,
                'updated_at': item.updated_at,
            }
            for item in announcements
        ]

        return Response(data)

    def post(self, request):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can create announcements.'},
                status=status.HTTP_403_FORBIDDEN
            )

        title = request.data.get('title', '').strip()
        message = request.data.get('message', '').strip()
        school_class_id = request.data.get('school_class_id')

        if not title or not message:
            return Response(
                {'error': 'Title and message are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        school_class = None

        if school_class_id:

            school_class = get_object_or_404(
                SchoolClass,
                id=school_class_id
            )

            assigned = TeacherClass.objects.filter(
                teacher=profile,
                school_class=school_class
            ).exists()

            if not assigned:
                return Response(
                    {'error': 'You are not assigned to this class.'},
                    status=status.HTTP_403_FORBIDDEN
                )

        announcement = Announcement.objects.create(
            teacher=profile,
            school_class=school_class,
            title=title,
            message=message,
            is_published=True
        )

        return Response(
            {
                'id': announcement.id,
                'title': announcement.title,
                'message': announcement.message,
                'school_class': (
                    announcement.school_class.name
                    if announcement.school_class else 'All Classes'
                ),
                'school_class_id': announcement.school_class_id,
                'teacher_name': profile.full_name,
                'is_published': announcement.is_published,
                'created_at': announcement.created_at,
            },
            status=status.HTTP_201_CREATED
        )


# ==========================================
# UPDATE AND DELETE ANNOUNCEMENTS
# ==========================================

class AnnouncementDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get_object(self, request, announcement_id):

        profile = get_user_profile(request)

        announcement = get_object_or_404(
            Announcement,
            id=announcement_id
        )

        if profile.role == 'teacher':

            if announcement.teacher_id != profile.id:
                return None

        elif profile.role == 'parent':

            class_ids = ParentStudent.objects.filter(
                parent=profile
            ).values_list(
                'student__school_class_id',
                flat=True
            )

            if not announcement.is_published:
                return None

            if (
                announcement.school_class_id is not None
                and announcement.school_class_id not in class_ids
            ):
                return None

        else:
            return None

        return announcement

    def get(self, request, announcement_id):

        announcement = self.get_object(
            request,
            announcement_id
        )

        if announcement is None:
            return Response(
                {'error': 'Announcement not found or access denied.'},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response({
            'id': announcement.id,
            'title': announcement.title,
            'message': announcement.message,
            'school_class': (
                announcement.school_class.name
                if announcement.school_class else 'All Classes'
            ),
            'school_class_id': announcement.school_class_id,
            'teacher_name': announcement.teacher.full_name,
            'is_published': announcement.is_published,
            'created_at': announcement.created_at,
            'updated_at': announcement.updated_at,
        })

    def patch(self, request, announcement_id):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can edit announcements.'},
                status=status.HTTP_403_FORBIDDEN
            )

        announcement = self.get_object(
            request,
            announcement_id
        )

        if announcement is None:
            return Response(
                {'error': 'Announcement not found or access denied.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if 'title' in request.data:
            title = request.data['title'].strip()

            if not title:
                return Response(
                    {'error': 'Title cannot be empty.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            announcement.title = title

        if 'message' in request.data:
            message = request.data['message'].strip()

            if not message:
                return Response(
                    {'error': 'Message cannot be empty.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            announcement.message = message

        if 'is_published' in request.data:
            announcement.is_published = request.data['is_published']

        announcement.save()

        return Response({
            'message': 'Announcement updated successfully.',
            'id': announcement.id,
            'title': announcement.title,
            'message': announcement.message,
            'is_published': announcement.is_published,
        })

    def delete(self, request, announcement_id):

        profile = get_user_profile(request)

        if profile.role != 'teacher':
            return Response(
                {'error': 'Only teachers can delete announcements.'},
                status=status.HTTP_403_FORBIDDEN
            )

        announcement = self.get_object(
            request,
            announcement_id
        )

        if announcement is None:
            return Response(
                {'error': 'Announcement not found or access denied.'},
                status=status.HTTP_404_NOT_FOUND
            )

        announcement.delete()

        return Response(
            {'message': 'Announcement deleted successfully.'},
            status=status.HTTP_200_OK
        )