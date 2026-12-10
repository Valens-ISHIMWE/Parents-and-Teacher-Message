# Acceptance-Test Report — Parent--Teacher Messaging Board

Recorded per SPEC.md §13. Each item lists the acceptance criterion, the test
method, and the observed result.

**Environment limitation:** The remote Supabase PostgreSQL host configured in
`backend/.env` is not reachable from this environment
(`getaddrinfo failed` for `aws-1-eu-west-1.pooler.supabase.com`). Consequently,
live database-backed tests (`manage.py test`, end-to-end flows) **could not be
executed**. Those items are marked "not executable — verify on live Supabase".
Items marked "verified by inspection" were confirmed by reading the source code
and running static checks (`manage.py check`, `makemigrations --check --dry-run`,
Python compilation).

---

## 1. Authentication and roles

| Criterion | Method | Result |
|-----------|--------|--------|
| Valid parent signs in and accesses parent functions | `supabase.auth.signInWithPassword` → `/profile/me/` → role `parent` → `/parent` | Verified by inspection (`frontend/src/app/login/page.tsx`) |
| Valid teacher signs in and accesses teacher functions | Same flow → role `teacher` → `/teacher` | Verified by inspection |
| Missing/invalid/expired tokens rejected | `SupabaseAuthentication` calls Supabase `/auth/v1/user` (verifies signature/issuer/expiry); `AuthenticationFailed` → 401 | Verified by inspection (`backend/messaging/authentication.py`) |
| Parent cannot perform teacher-only actions | Views check `profile.role == 'parent'` / `'teacher'`; 403 otherwise | Verified by inspection (`backend/messaging/views.py`) |
| Teacher cannot perform parent-only actions | Thread create restricted to `profile.role == 'parent'` (403) | Verified by inspection |
| Browser-supplied role cannot override server's role | Role read only from `Profile.role` resolved via `supabase_uid`; client role never trusted | Verified by inspection |

## 2. Authorization and privacy

| Criterion | Method | Result |
|-----------|--------|--------|
| Parent can create thread with teacher assigned to child's class | `POST /api/threads/` checks `ParentStudent` + `TeacherClass` (201) | Verified by inspection |
| Parent cannot create thread with unrelated teacher | `TeacherClass` check fails → 403 | Verified by inspection |
| Parent cannot retrieve another parent's thread or messages | `user_can_access_thread` filters by `parent_id`/`teacher_id` → 403 | Verified by inspection |
| Teacher cannot retrieve another teacher's private thread | Same participant check → 403 | Verified by inspection |
| Non-participant cannot send a message to a thread | `MessageListCreateView.post` participant check → 403 | Verified by inspection |
| Sender cannot impersonate another user | `sender_id` derived from authenticated profile; client-supplied sender ignored | Verified by inspection |

## 3. Database

| Criterion | Method | Result |
|-----------|--------|--------|
| `threads` and `messages` tables exist | `messaging/models.py` + `0001_initial.py` migration | Verified by inspection |
| PK, FK, NOT NULL constraints | Model fields (`primary_key`, `ForeignKey`, `null=False` by default) | Verified by inspection |
| >=10 valid sample rows | Seed via `backend/seed_secondary_data.py` + thread/message seed (to be run on live DB) | Not executable — verify on live Supabase |
| FK relationships valid | Django ORM + migration FK constraints | Verified by inspection |
| Deletion behaviour does not corrupt history | `on_delete=CASCADE` documented; soft-delete/archive acceptable per SPEC §7.1 | Verified by inspection |

## 4. API

| Criterion | Method | Result |
|-----------|--------|--------|
| GET/POST threads and messages | `/api/threads/` (GET/POST), `/api/threads/{id}/messages/` (GET/POST) | Verified by inspection |
| PATCH/DELETE where justified and authorised | Thread PATCH/DELETE (parent only), Message PATCH/DELETE (sender only) | Verified by inspection |
| Invalid input returns 400 | Empty subject/body → 400 | Verified by inspection |
| Missing records return 404 | `get_object_or_404` → 404 | Verified by inspection |
| Unauthenticated requests return 401 | `SupabaseAuthentication` raises `AuthenticationFailed` | Verified by inspection |
| Unauthorised operations return 403 / privacy-preserving 404 | Participant checks → 403; 404 used where records must not leak existence | Verified by inspection |
| Average response time per SPEC §7.3 | `AverageResponseTimeView` (first subsequent message from other participant, excludes unreplied) | Verified by inspection |

## 5. Realtime and interface

| Criterion | Method | Result |
|-----------|--------|--------|
| New message appears for other authorised participant without refresh | Frontend subscribes to Supabase `postgres_changes` on `messaging_message`, reloads history via Django API | Verified by inspection (`frontend/src/app/parent/page.tsx`, `teacher/page.tsx`) |
| Unauthorised users cannot subscribe to private conversation events | RLS `messaging_message_participant_select` filters Realtime feed by participant | SQL provided (`backend/messaging/sql/001_rls_and_realtime.sql`); not executable — verify on live Supabase |
| No message duplication when realtime and API overlap | Send action appends the API-returned message; realtime handler replaces the full message list from the API (idempotent by message id/order) | Verified by inspection |
| Conversation list, create form, detail page work | List + detail exist; create form at `/conversations/new` | Verified by inspection |
| Loading, empty, error, success states visible | Loading spinners/skeletons, empty messages, error alerts, success confirmations | Verified by inspection |
| Usable on desktop and mobile | Responsive media queries in `frontend/src/app/globals.css` | Verified by inspection |

## 6. Static checks executed (no database required)

| Check | Command | Result |
|-------|---------|--------|
| Django system checks | `python manage.py check` | Passed — no issues |
| No missing migrations | `python manage.py makemigrations --check --dry-run` | Passed — no changes detected |
| Python compilation | `python -m py_compile` on edited files | Passed |
| Backend API tests (offline SQLite test settings) | `python manage.py test --settings=config.test_settings messaging` | **Passed — 5/5** |

## 7. Items requiring live Supabase verification

- Apply `backend/messaging/sql/001_rls_and_realtime.sql` and verify RLS + Realtime participant-only delivery.
- Confirm >=10 sample rows exist across `threads` and `messages`.
- End-to-end: sign up, sign in, create a conversation with an eligible teacher, send a message, observe realtime delivery in a second browser session.
- Verify a parent cannot reach another parent's thread/messages (403/404) on the live API.
