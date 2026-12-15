import json
import os
import urllib.error
import urllib.request

from django import forms
from django.contrib import admin, messages
from django.core.exceptions import ValidationError

from .models import Message, ParentStudent, Profile, SchoolClass, Student, TeacherClass, Thread


def _supabase_admin_request(method, path, payload=None):
    base_url = os.getenv('SUPABASE_URL')
    service_key = os.getenv('SUPABASE_SERVICE_KEY')
    if not base_url or not service_key:
        raise ValidationError(
            'SUPABASE_URL and SUPABASE_SERVICE_KEY must be configured to provision auth accounts.'
        )

    data = None
    if payload is not None:
        data = json.dumps(payload).encode('utf-8')

    req = urllib.request.Request(
        f"{base_url.rstrip('/')}{path}",
        data=data,
        headers={
            'apikey': service_key,
            'Authorization': f'Bearer {service_key}',
            'Content-Type': 'application/json',
        },
        method=method,
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            body = response.read().decode('utf-8')
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as exc:
        details = exc.read().decode('utf-8')
        raise ValidationError(f'Supabase admin request failed ({exc.code}): {details}') from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise ValidationError('Unable to contact Supabase admin API.') from exc


class ProfileAdminForm(forms.ModelForm):
    password = forms.CharField(
        required=False,
        widget=forms.PasswordInput(render_value=False),
        help_text=(
            'Set an initial password when creating a new parent/teacher account. '
            'The user will sign in with this email and this password. Leave blank when editing an existing linked account.'
        ),
    )
    supabase_uid = forms.CharField(
        required=False,
        help_text='Leave blank when creating a new account with a password. Fill only when linking an existing Supabase Auth user.',
    )

    class Meta:
        model = Profile
        fields = ['full_name', 'email', 'role', 'supabase_uid']

    def clean(self):
        cleaned = super().clean()
        email = (cleaned.get('email') or '').strip().lower()
        password = cleaned.get('password') or ''
        supabase_uid = (cleaned.get('supabase_uid') or '').strip()
        cleaned['email'] = email
        cleaned['supabase_uid'] = supabase_uid

        if self.instance.pk:
            return cleaned

        if not supabase_uid and not password:
            raise ValidationError('Provide an initial password to create the Supabase auth account, or provide an existing Supabase UID.')
        if not supabase_uid and len(password) < 8:
            raise ValidationError('Initial password must be at least 8 characters.')
        return cleaned

    def save(self, commit=True):
        profile = super().save(commit=False)
        password = self.cleaned_data.get('password') or ''

        if not profile.supabase_uid:
            payload = {
                'email': profile.email,
                'password': password,
                'email_confirm': True,
                'user_metadata': {'full_name': profile.full_name, 'role': profile.role},
            }
            created = _supabase_admin_request('POST', '/auth/v1/admin/users', payload)
            supabase_uid = created.get('id')
            if not supabase_uid:
                raise ValidationError('Supabase did not return a user id.')
            profile.supabase_uid = supabase_uid

        if commit:
            profile.save()
        return profile


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    form = ProfileAdminForm
    list_display = ('full_name', 'email', 'role', 'supabase_uid', 'created_at')
    list_filter = ('role',)
    search_fields = ('full_name', 'email', 'supabase_uid')
    ordering = ('full_name',)
    readonly_fields = ('created_at',)

    fieldsets = (
        ('Account details', {
            'fields': ('full_name', 'email', 'role'),
            'description': 'Create a parent or teacher account. Parents/teachers sign in with this email and the initial password you set.',
        }),
        ('Authentication link', {
            'fields': ('password', 'supabase_uid'),
            'description': 'For new accounts, set an initial password and leave Supabase UID empty to create the Supabase Auth user automatically.',
        }),
        ('System', {'fields': ('created_at',)}),
    )

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change:
            messages.success(
                request,
                f'Account created for {obj.email}. They can sign in with this email and the password you set.',
            )


@admin.register(SchoolClass)
class SchoolClassAdmin(admin.ModelAdmin):
    list_display = ('name', 'academic_year', 'created_at')
    search_fields = ('name', 'academic_year')
    ordering = ('name', 'academic_year')


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'admission_number', 'school_class', 'is_active', 'created_at')
    list_filter = ('school_class', 'is_active')
    search_fields = ('full_name', 'admission_number')
    ordering = ('full_name',)


@admin.register(ParentStudent)
class ParentStudentAdmin(admin.ModelAdmin):
    list_display = ('parent', 'student')
    search_fields = ('parent__full_name', 'parent__email', 'student__full_name')
    list_select_related = ('parent', 'student')


@admin.register(TeacherClass)
class TeacherClassAdmin(admin.ModelAdmin):
    list_display = ('teacher', 'school_class')
    search_fields = ('teacher__full_name', 'teacher__email', 'school_class__name')
    list_select_related = ('teacher', 'school_class')


@admin.register(Thread)
class ThreadAdmin(admin.ModelAdmin):
    list_display = ('id', 'subject', 'parent', 'teacher', 'student', 'created_at', 'updated_at')
    search_fields = ('subject', 'parent__full_name', 'teacher__full_name', 'student__full_name')
    list_select_related = ('parent', 'teacher', 'student')
    readonly_fields = ('created_at', 'updated_at')

    def has_add_permission(self, request):
        return False


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'thread', 'sender', 'short_body', 'created_at')
    search_fields = ('body', 'sender__full_name', 'thread__subject')
    list_select_related = ('thread', 'sender')
    readonly_fields = ('created_at',)

    def has_add_permission(self, request):
        return False

    @admin.display(description='Message')
    def short_body(self, obj):
        return (obj.body[:60] + '...') if len(obj.body) > 60 else obj.body


admin.site.site_header = 'ParentConnect Administration'
admin.site.site_title = 'ParentConnect Admin'
admin.site.index_title = 'Manage accounts, classes, and messaging access'
