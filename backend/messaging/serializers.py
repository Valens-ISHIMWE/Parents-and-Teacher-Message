from rest_framework import serializers
from .models import (
    Profile,
    SchoolClass,
    Student,
    ParentStudent,
    TeacherClass,
    Thread,
    Message
)


class ProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = Profile
        fields = [
            'id',
            'supabase_uid',
            'full_name',
            'email',
            'role',
            'created_at'
        ]
        read_only_fields = ['id', 'supabase_uid', 'created_at']


class SchoolClassSerializer(serializers.ModelSerializer):

    class Meta:
        model = SchoolClass
        fields = '__all__'


class StudentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Student
        fields = '__all__'


class ParentStudentSerializer(serializers.ModelSerializer):

    class Meta:
        model = ParentStudent
        fields = '__all__'


class TeacherClassSerializer(serializers.ModelSerializer):

    class Meta:
        model = TeacherClass
        fields = '__all__'


class StudentCreateSerializer(serializers.ModelSerializer):

    class Meta:
        model = Student
        fields = ['full_name', 'admission_number', 'school_class']


class MessageSerializer(serializers.ModelSerializer):

    sender_name = serializers.CharField(
        source='sender.full_name',
        read_only=True
    )

    class Meta:
        model = Message
        fields = [
            'id',
            'thread',
            'sender',
            'sender_name',
            'body',
            'created_at'
        ]
        read_only_fields = ['id', 'sender', 'created_at']


class ThreadSerializer(serializers.ModelSerializer):

    messages = MessageSerializer(many=True, read_only=True)

    parent_name = serializers.CharField(
        source='parent.full_name',
        read_only=True
    )

    teacher_name = serializers.CharField(
        source='teacher.full_name',
        read_only=True
    )

    student_name = serializers.CharField(
        source='student.full_name',
        read_only=True
    )

    class Meta:
        model = Thread
        fields = [
            'id',
            'parent',
            'parent_name',
            'teacher',
            'teacher_name',
            'student',
            'student_name',
            'subject',
            'messages',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']