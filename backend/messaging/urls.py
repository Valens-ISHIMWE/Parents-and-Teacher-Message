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
    ParentAttendanceView,
    TeacherAcademicResultsView,
    ParentAcademicResultsView,
    TeacherAttendanceReportsView,
    ParentNotificationsView,
    ParentNotificationReadView,
    AnnouncementListCreateView,
    AnnouncementDetailView,
)


urlpatterns = [
    # User Profile
    path(
        'profile/me/',
        CurrentUserProfileView.as_view(),
        name='current-user-profile'
    ),
# Teacher Academic Performance
path(
    'teacher/academic-results/',
    TeacherAcademicResultsView.as_view(),
    name='teacher-academic-results'
),

    # Parent Dashboard
    path(
        'parent/students/',
        ParentStudentsView.as_view(),
        name='parent-students'
    ),
    path(
        'parent/attendance/',
        ParentAttendanceView.as_view(),
        name='parent-attendance'
    ),
path(
    'parent/academic-results/',
    ParentAcademicResultsView.as_view(),
    name='parent-academic-results'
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
    path(
        'teacher/attendance-reports/',
        TeacherAttendanceReportsView.as_view(),
        name='teacher-attendance-reports'
    ),

    # Parent Notifications
    path(
        'parent/notifications/',
        ParentNotificationsView.as_view(),
        name='parent-notifications'
    ),
    path(
        'parent/notifications/<int:notification_id>/read/',
        ParentNotificationReadView.as_view(),
        name='parent-notification-read'
    ),

    # Announcements
    path('announcements/', AnnouncementListCreateView.as_view(),
         name='announcement-list-create'),
    path('announcements/<int:announcement_id>/',
         AnnouncementDetailView.as_view(),
         name='announcement-detail'),
]