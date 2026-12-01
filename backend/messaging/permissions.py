from rest_framework.permissions import BasePermission


class IsParent(BasePermission):
    """
    Allow access only to authenticated parents.
    """

    message = "Access denied. Only parents can perform this action."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'parent'
        )


class IsTeacher(BasePermission):
    """
    Allow access only to authenticated teachers.
    """

    message = "Access denied. Only teachers can perform this action."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'teacher'
        )


class IsParentOrTeacher(BasePermission):
    """
    Allow access to authenticated parents and teachers.
    """

    message = "Access denied. Only parents and teachers can access this resource."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ['parent', 'teacher']
        )