
from django.urls import path

from .views import (
    CurrentUserProfileView,
    ThreadListCreateView,
    ThreadDetailView,
    MessageListCreateView,
    MessageDetailView,
    AverageResponseTimeView,
    TeacherDashboardOverviewView,
    TeacherClassesView,
    TeacherStudentsView,
    TeacherAttendanceView,
    ParentStudentsView,
)


urlpatterns = [
    # User Profile
    path(
        'profile/me/',
        CurrentUserProfileView.as_view(),
        name='current-user-profile'
    ),
    path(
        'parent/students/', ParentStudentsView.as_view(), name='parent-students'),

    # Conversations
    path(
        'threads/',
        ThreadListCreateView.as_view(),
        name='thread-list-create'
    ),

    path(
        'threads/<int:thread_id>/',
        ThreadDetailView.as_view(),
        name='thread-detail'
    ),

    # Messages
    path(
        'threads/<int:thread_id>/messages/',
        MessageListCreateView.as_view(),
        name='message-list-create'
    ),

    path(
        'messages/<int:message_id>/',
        MessageDetailView.as_view(),
        name='message-detail'
    ),

    # Analytics
    path(
        'analytics/average-response-time/',
        AverageResponseTimeView.as_view(),
        name='average-response-time'
    ),

    # Teacher Dashboard
    path(
        'teacher/dashboard/overview/',
        TeacherDashboardOverviewView.as_view(),
        name='teacher-dashboard-overview'
    ),

    # Teacher My Classes
    path(
        'teacher/classes/',
        TeacherClassesView.as_view(),
        name='teacher-classes'
    ),

    # Teacher My Students
    path(
        'teacher/students/',
        TeacherStudentsView.as_view(),
        name='teacher-students'
    ),

    # Teacher Attendance Management
    path(
        'teacher/attendance/',
        TeacherAttendanceView.as_view(),
        name='teacher-attendance'
    ),
]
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
            {
                'students': students_data
            },
            status=status.HTTP_200_OK
        )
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
            {
                'students': students_data
            },
            status=status.HTTP_200_OK
        )