# Parent--Teacher Messaging Board

Private, class-authorized messaging between parents and teachers (Client--Server Technology assignment). See `SPEC.md` for the full specification.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js (React, TypeScript, Tailwind CSS) |
| Backend | Python Django + Django REST Framework |
| Database | Supabase-hosted PostgreSQL |
| Authentication | Supabase Auth (email/password) |
| Realtime | Supabase Realtime (`postgres_changes`, participant-only via RLS) |
| API | Authenticated REST API (`/api/`) between Next.js and Django |

## What the system does (spec scope)

- Private parent--teacher conversations, authorized by class.
- Required data: `threads` and `messages` (PK/FK/NOT NULL, indexed) plus minimal supporting records for the authorization rule (profiles/roles, parent-student, class, teacher-class).
- Parent creates a conversation only with a teacher assigned to their child's class (enforced server-side in Django on every relevant request).
- Realtime new-message updates for open conversations (RLS ensures only participants receive events).
- Analytics: `GET /api/analytics/average-response-time/` (first reply from the other participant; excludes same-sender/unreplied).

Out of scope by design: attendance, grades, fees, announcements, file uploads, and other school-management modules.

## Repository layout

```
backend/
  config/                 Django settings/urls
  messaging/
    models.py             Profile, SchoolClass, Student, ParentStudent, TeacherClass, Thread, Message
    views.py              Auth/profile + threads/messages/analytics + parent students
    authentication.py     Supabase JWT validation + server-side role resolution
    admin.py              Admin provisioning for parents/teachers/classes/links
    urls.py               /api/ routes
    sql/001_rls_and_realtime.sql  RLS + Realtime policies (run in Supabase SQL editor)
    tests.py              API/authorization/validation tests
  .env.example
frontend/
  src/app/
    page.tsx              Public welcome screen
    login/, signup/, reset-password/
    parent/               Parent conversation list + chat
    teacher/              Teacher conversation list + chat
    conversations/new/    Create conversation (parent, class-authorized)
    admin/                Admin entry page (links to Django admin)
  src/lib/                Supabase client + authenticated API helper
```

## Setup

### 1. Prerequisites
- Python 3.11+ and Node.js 18+
- A Supabase project (PostgreSQL + Auth)

### 2. Environment variables

Create `backend/.env` (see `backend/.env.example`):

```env
DB_NAME=postgres
DB_USER=<supabase_db_user>
DB_PASSWORD=<supabase_db_password>
DB_HOST=<supabase_pooler_host>
DB_PORT=6543

SUPABASE_URL=https://<project>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable_key>
SUPABASE_SERVICE_KEY=<service_role_key>   # required for admin-created accounts

DJANGO_SECRET_KEY=<strong-random-secret>
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000
CSRF_TRUSTED_ORIGINS=http://localhost:3000
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable_key>
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api
```

Never commit real secrets. The service-role key must never be exposed to the browser.

### 3. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser   # Django admin login
python manage.py runserver
```

### 4. Database security (Supabase)

Run `backend/messaging/sql/001_rls_and_realtime.sql` in the Supabase SQL Editor to enable participant-only RLS/Realtime on `messaging_thread` and `messaging_message`. The Django DB role must be able to write server-side (grant `BYPASSRLS` to your `DB_USER` or equivalent) because server connections do not carry a Supabase end-user JWT.

### 5. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Accounts and roles (important)

There are two app roles: `parent` and `teacher`. Roles are resolved server-side from `Profile.role` (never trusted from the browser).

- **Admin (school administrator):** sign in at `/admin/` (Django admin). The `/admin` page in the frontend links there.
  - Can create **parent** and **teacher** accounts (Profiles), classes, students, parent-student links, and teacher-class assignments.
  - When creating a Profile in admin, set an initial password (leave Supabase UID blank) — the system creates the Supabase Auth user automatically (requires `SUPABASE_SERVICE_KEY`). The person signs in with that email and that password.
  - If the service key is not configured, create the Supabase Auth user manually and paste its UID into the profile.
- **Parents:** may self-register at `/signup` (role is forced to `parent`). They sign in with the email and password they set during creation. A parent can only message teachers assigned to their child's class and must be linked to a child by an admin.
- **Teachers:** provisioned by admin only (no self-signup as teacher). They sign in with the email and password set by the admin.

No default accounts are created by the application.

## Main API endpoints (authenticated)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/profile/me/` | Current user profile/role |
| POST | `/api/auth/register/` | Register parent profile after Supabase sign-up |
| GET | `/api/parent/students/` | Parent's linked children + eligible class teachers |
| GET/POST | `/api/threads/` | List/create conversations (parent create is class-authorized) |
| GET | `/api/threads/{id}/` | Thread detail (participant only) |
| GET/POST | `/api/threads/{id}/messages/` | List/send messages (participant only, sender = auth user) |
| GET | `/api/messages/{id}/` | Message detail (participant only) |
| GET | `/api/analytics/average-response-time/` | Average response time (scoped to the user) |

Error behavior: `400` invalid input, `401` unauthenticated, `403` forbidden, `404` missing/not accessible.

## Running tests

```bash
cd backend
python manage.py check --settings=config.test_settings
python manage.py test --settings=config.test_settings
```

Tests cover authentication/role resolution assumptions, class-based authorization, validation (400), not-found/access (404), and average-response-time calculation.

## Manual acceptance checklist (run against a configured Supabase env)

- Parent/teacher sign-in works; invalid/expired token rejected.
- Parent sees only own conversations; teacher sees only own conversations.
- Parent can create a thread only for a teacher assigned to their child's class; unrelated teacher is rejected.
- Non-participant cannot read/send messages (no data leak).
- New message appears in the other participant's open chat without refresh; no duplicates.
- `GET /api/analytics/average-response-time/` returns the documented average.
- Admin can create parent/teacher accounts and link class/student/teacher relationships.

See `ACCEPTANCE_TESTS.md` for the test record.
