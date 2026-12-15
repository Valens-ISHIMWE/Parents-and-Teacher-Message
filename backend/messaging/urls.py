from django.urls import path

from .views import (
    AverageResponseTimeView,
    CurrentUserProfileView,
    MessageDetailView,
    MessageListCreateView,
    RegisterProfileView,
    ThreadDetailView,
    ThreadListCreateView,
    ParentStudentsView,
    TeacherStudentsView,
)

urlpatterns = [
    path('profile/me/', CurrentUserProfileView.as_view(), name='current-user-profile'),
    path('auth/register/', RegisterProfileView.as_view(), name='register-profile'),
    path('threads/', ThreadListCreateView.as_view(), name='thread-list-create'),
    path('threads/<int:thread_id>/', ThreadDetailView.as_view(), name='thread-detail'),
    path('threads/<int:thread_id>/messages/', MessageListCreateView.as_view(), name='message-list-create'),
    path('messages/<int:message_id>/', MessageDetailView.as_view(), name='message-detail'),
    path('analytics/average-response-time/', AverageResponseTimeView.as_view(), name='average-response-time'),
    path('parent/students/', ParentStudentsView.as_view(), name='parent-students'),
    path('teacher/students/', TeacherStudentsView.as_view(), name='teacher-students'),
]
