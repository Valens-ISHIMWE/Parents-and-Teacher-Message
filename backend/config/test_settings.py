from .settings import *  # noqa

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
    }
}

# Disable SSL requirement for local SQLite testing.
DATABASES['default']['OPTIONS'] = {}

# Use a fixed in-memory secret for tests.
SECRET_KEY = 'test-secret-key-not-for-production'
DEBUG = False
ALLOWED_HOSTS = ['*']
CORS_ALLOWED_ORIGINS = ['http://localhost:3000']
CSRF_TRUSTED_ORIGINS = ['http://localhost:3000']

# Supabase auth is unreachable offline; authentication tests use force_authenticate.
SUPABASE_URL = 'http://localhost'
SUPABASE_PUBLISHABLE_KEY = 'test-key'
