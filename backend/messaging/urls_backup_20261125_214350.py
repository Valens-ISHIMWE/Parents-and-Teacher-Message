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

    # Parent Dashboard
    path(
        'parent/students/',
        ParentStudentsView.as_view(),
        name='parent-students'
    ),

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
    path(
        'teacher/classes/',
        TeacherClassesView.as_view(),
        name='teacher-classes'
    ),
    path(
        'teacher/students/',
        TeacherStudentsView.as_view(),
        name='teacher-students'
    ),
    path(
        'teacher/attendance/',
        TeacherAttendanceView.as_view(),
        name='teacher-attendance'
    ),
]
