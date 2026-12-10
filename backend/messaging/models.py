from django.db import models


class Profile(models.Model):

    ROLE_CHOICES = [
        ('parent', 'Parent'),
        ('teacher', 'Teacher'),
    ]

    supabase_uid = models.CharField(
        max_length=255,
        unique=True
    )

    full_name = models.CharField(max_length=150)

    email = models.EmailField(unique=True)

    role = models.CharField(
        max_length=10,
        choices=ROLE_CHOICES
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.full_name} ({self.role})"


class SchoolClass(models.Model):

    name = models.CharField(max_length=100)

    academic_year = models.CharField(max_length=20)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.academic_year}"


class Student(models.Model):

    full_name = models.CharField(max_length=150)

    school_class = models.ForeignKey(
        SchoolClass,
        on_delete=models.CASCADE,
        related_name='students'
    )

    admission_number = models.CharField(
        max_length=50,
        unique=True
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.full_name


class ParentStudent(models.Model):

    parent = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='children_relationships'
    )

    student = models.ForeignKey(
        Student,
        on_delete=models.CASCADE,
        related_name='parent_relationships'
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['parent', 'student'],
                name='unique_parent_student'
            )
        ]

    def __str__(self):
        return f"{self.parent.full_name} - {self.student.full_name}"


class TeacherClass(models.Model):

    teacher = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='teaching_classes'
    )

    school_class = models.ForeignKey(
        SchoolClass,
        on_delete=models.CASCADE,
        related_name='class_teachers'
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['teacher', 'school_class'],
                name='unique_teacher_class'
            )
        ]

    def __str__(self):
        return f"{self.teacher.full_name} - {self.school_class.name}"


class Thread(models.Model):

    parent = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='parent_threads'
    )

    teacher = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='teacher_threads'
    )

    student = models.ForeignKey(
        Student,
        on_delete=models.CASCADE,
        related_name='message_threads'
    )

    subject = models.CharField(max_length=200)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.subject


class Message(models.Model):

    thread = models.ForeignKey(
        Thread,
        on_delete=models.CASCADE,
        related_name='messages'
    )

    sender = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='sent_messages'
    )

    body = models.TextField()

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Message from {self.sender.full_name}"
# ==========================================
# ATTENDANCE MANAGEMENT
# ==========================================

class Attendance(models.Model):

    STATUS_CHOICES = [
        ('present', 'Present'),
        ('absent', 'Absent'),
        ('late', 'Late'),
    ]

    student = models.ForeignKey(
        Student,
        on_delete=models.CASCADE,
        related_name='attendance_records'
    )

    attendance_date = models.DateField()

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES
    )

    marked_by = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='attendance_records'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'attendance_date'],
                name='unique_student_attendance_per_day'
            )
        ]

        ordering = ['student__full_name']

    def __str__(self):
        return (
            f"{self.student.full_name} - "
            f"{self.attendance_date} - {self.status}"
        )
# ==========================================
# ACADEMIC PERFORMANCE MANAGEMENT
# ==========================================

class AcademicResult(models.Model):

    TERM_CHOICES = [
        ('Term 1', 'Term 1'),
        ('Term 2', 'Term 2'),
        ('Term 3', 'Term 3'),
    ]

    student = models.ForeignKey(
        Student,
        on_delete=models.CASCADE,
        related_name='academic_results'
    )

    subject = models.CharField(max_length=100)

    academic_year = models.CharField(max_length=20)

    term = models.CharField(
        max_length=10,
        choices=TERM_CHOICES
    )

    assignment_marks = models.DecimalField(
        max_digits=5,
        decimal_places=2
    )

    test_marks = models.DecimalField(
        max_digits=5,
        decimal_places=2
    )

    examination_marks = models.DecimalField(
        max_digits=5,
        decimal_places=2
    )

    entered_by = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='academic_results_entered'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=[
                    'student',
                    'subject',
                    'academic_year',
                    'term'
                ],
                name='unique_student_subject_term_result'
            )
        ]

        ordering = ['student__full_name', 'subject']

    def __str__(self):
        return (
            f"{self.student.full_name} - "
            f"{self.subject} - {self.term}"
        )

# ==========================================
# PARENT NOTIFICATION MANAGEMENT
# ==========================================

class Notification(models.Model):

    TYPE_CHOICES = [
        ('attendance', 'Attendance'),
        ('academic_result', 'Academic Result'),
        ('message', 'Message'),
    ]

    recipient = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='notifications'
    )

    student = models.ForeignKey(
        Student,
        on_delete=models.CASCADE,
        related_name='notifications',
        null=True,
        blank=True
    )

    title = models.CharField(max_length=200)

    message = models.TextField()

    notification_type = models.CharField(
        max_length=30,
        choices=TYPE_CHOICES
    )

    is_read = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} - {self.recipient.full_name}"
    # ==========================================
# TEACHER ANNOUNCEMENT MANAGEMENT
# ==========================================

class Announcement(models.Model):

    teacher = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name='announcements'
    )

    school_class = models.ForeignKey(
        SchoolClass,
        on_delete=models.CASCADE,
        related_name='announcements',
        null=True,
        blank=True
    )

    title = models.CharField(max_length=200)

    message = models.TextField()

    is_published = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title
