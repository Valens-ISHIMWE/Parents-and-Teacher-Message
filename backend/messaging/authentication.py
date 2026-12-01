
import json
import os
import urllib.request
import urllib.error

from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Profile


class SupabaseUser:

    def __init__(self, profile):
        self.profile = profile
        self.id = profile.id
        self.role = profile.role
        self.full_name = profile.full_name
        self.email = profile.email

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False

    def __str__(self):
        return self.full_name


class SupabaseAuthentication(BaseAuthentication):

    def authenticate(self, request):

        authorization = request.headers.get('Authorization')

        if not authorization:
            return None

        parts = authorization.split()

        if len(parts) != 2 or parts[0].lower() != 'bearer':
            raise AuthenticationFailed(
                'Invalid authorization header.'
            )

        access_token = parts[1]

        supabase_url = os.getenv('SUPABASE_URL')
        publishable_key = os.getenv('SUPABASE_PUBLISHABLE_KEY')
        

        if not supabase_url or not publishable_key:
            raise AuthenticationFailed(
                'Supabase authentication is not configured.'
            )

        user_url = (
            f"{supabase_url.rstrip('/')}/auth/v1/user"
        )

        req = urllib.request.Request(
            user_url,
            headers={
                'apikey': publishable_key,
                'Authorization': f'Bearer {access_token}',
                'Content-Type': 'application/json'
            },
            method='GET'
        )

        try:
            with urllib.request.urlopen(req, timeout=10) as response:
                user_data = json.loads(
                    response.read().decode('utf-8')
                )

        except urllib.error.HTTPError as error:
            error_details = error.read().decode('utf-8')

            raise AuthenticationFailed(
                f'Supabase authentication failed. '
                f'Status: {error.code}. Details: {error_details}'
            )

        except (urllib.error.URLError, TimeoutError):
            raise AuthenticationFailed(
                'Unable to contact Supabase authentication service.'
            )

        supabase_uid = user_data.get('id')

        if not supabase_uid:
            raise AuthenticationFailed(
                'Supabase user identity was not found.'
            )

        try:
            profile = Profile.objects.get(
                supabase_uid=supabase_uid
            )

        except Profile.DoesNotExist:
            raise AuthenticationFailed(
                'Your parent or teacher profile has not been registered.'
            )

        return SupabaseUser(profile), access_token

    def authenticate_header(self, request):
        return 'Bearer'
