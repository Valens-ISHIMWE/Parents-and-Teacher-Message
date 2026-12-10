# Parent--Teacher Messaging Board

Private, class-authorized communication between parents and teachers.

Built for the Client--Server Technology assignment. See `SPEC.md` for the full
specification and `AUDIT.md` for the Stage 1 audit of the existing application.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Python Django 6.1, Django REST Framework |
| Database | Supabase-hosted PostgreSQL |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime (postgres_changes) |
| API | Authenticated REST API (`/api/`) between Next.js and Django |

## Repository layout

```
backend/            Django project (config/ + messaging app)
  config/settings.py
  messaging/models.py        Profile, SchoolClass, Student, ParentStudent,
                             TeacherClass, Thread, Message (+ out-of-scope modules)
  messaging/views.py         REST API views incl. average-response-time analytics
  messaging/authentication.py Supabase JWT validation + server-side role resolution
  messaging/sql/001_rls_and_realtime.sql   RLS + Realtime security (apply in Supabase)
  messaging/migrations/      Django migrations
  tests.py                   API acceptance tests
frontend/            Next.js application
  src/app/login/           Sign-in page
  src/app/signup/          Sign-up page (created)
  src/app/parent/          Parent dashboard + messaging
  src/app/teacher/         Teacher dashboard + messaging
  src/app/conversations/new/   Conversation creation form (created)
  src/app/reset-password/  Password reset
  src/lib/supabase.ts      Supabase client
  src/lib/api.ts           Authenticated API helper (sends Supabase access token)
```

## Mandatory coverage (per SPEC.md)

- `threads` / `messages` tables: PK, FK, NOT NULL, indexes, sample data.
- Server-side parent → child → class → teacher authorisation on thread create and on every thread/message access.
- Django validates the Supabase access token (signature/issuer/expiry/audience via Supabase) and resolves the authoritative role from `Profile.role` — never from the browser.
- GET/POST/PATCH/DELETE endpoints under `/api/`.
- `400` for invalid input, `404` for missing records, `401` unauthenticated, `403` unauthorised.
- `GET /api/analytics/average-response-time/` — average response time per SPEC §7.3.
- Client pages: conversation list, create-conversation form, chat detail, login, sign-up.
- Loading / empty / error / success states.
- Realtime new-message updates with participant-only Realtime delivery (RLS).

## Configuration

Copy the example files and fill in real values (never commit real secrets):

```
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local   # or create frontend/.env.local
```

Required backend variables:
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` — Supabase PostgreSQL.
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` — for token validation.
- `DJANGO_SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`.

Required frontend variables:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Set `CORS_ALLOWED_ORIGINS` to your deployed frontend origin(s). Use HTTPS in production.

## Database

Migrations are in `backend/messaging/migrations/`. Apply them against the Supabase
PostgreSQL database:

```
cd backend
python manage.py migrate
```

Seed data is expected to provide at least 10 valid rows across `threads` and
`messages` with valid parent/child/class/teacher relationships. See
`backend/seed_secondary_data.py` for the class/student seeding pattern.

### Row Level Security and Realtime

Apply `backend/messaging/sql/001_rls_and_realtime.sql` in the Supabase SQL
Editor. This enables RLS on `messaging_thread` and `messaging_message` so that
only conversation participants can read them, and Realtime only delivers
new-message events to participants.

The Django database role must be allowed to write (it connects server-side, so
`auth.uid()` is null). Grant it bypass:

```
ALTER ROLE "<DJANGO_DB_USER>" BYPASSRLS;
```

Replace `<DJANGO_DB_USER>` with your `DB_USER` value. Test the Django write path
after applying RLS.

## Running locally

Backend:
```
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
python manage.py runserver
```

Frontend:
```
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The API runs on `http://localhost:8000/api/`.
Set `CORS_ALLOWED_ORIGINS=http://localhost:3000`.

## Authentication and roles

- Sign up at `/signup`. The account is registered in Supabase Auth and a Django
  `Profile` is created with role `parent`.
- Sign in at `/login`. Parents are redirected to `/parent`; teachers to `/teacher`.
- Teacher accounts are provisioned by a school administrator (role set to
  `teacher` through the Django admin or a secure server process). The teacher
  role cannot be self-selected during sign-up.
- Every protected request sends the Supabase access token as `Authorization:
  Bearer <token>`; Django validates it and resolves the role server-side.

## Conversation creation

A parent opens `/conversations/new`, selects one of their linked children, then
chooses a teacher assigned to that child's class, enters a subject and optional
initial message, and submits. Django re-checks parent/child/class/teacher
authorisation before creating the thread. The thread and first message appear in
the conversation list and chat view.

## Testing

Backend tests:
```
cd backend
.venv\Scripts\python manage.py test
```

These require a reachable Supabase PostgreSQL database (see `backend/.env`).
To run the API logic tests offline without a live database, a temporary
SQLite test settings module is provided:
```
.venv\Scripts\python manage.py test --settings=config.test_settings
```
This validates authorization, status codes, and validation behaviour, but not
the live Supabase database or RLS.

Static checks:
```
.venv\Scripts\python manage.py check
.venv\Scripts\python manage.py makemigrations --check --dry-run
```

Frontend typecheck/lint:
```
cd frontend
npx tsc --noEmit
npm run lint
```

## Acceptance testing

See `ACCEPTANCE_TESTS.md` for the recorded acceptance-test steps and results.
Note: live end-to-end tests against Supabase could not be executed in this
environment because the remote database host is not reachable from here; those
items are recorded as "not executable — verify against live Supabase".

## Security

- Secrets live in environment variables only. `.env` / `.env.local` are gitignored
  and must never be committed.
- The Supabase service-role key is never exposed to the browser.
- Authorization is enforced in Django for every protected request; the frontend
  never decides access.
- Role is resolved from `Profile.role`, never trusted from the client.
