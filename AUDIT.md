# Stage 1 Audit Report — Parent--Teacher Messaging Board

**Source of truth:** `SPEC.md` (baseline specification for refactoring).\
**Inspected:** backend (`config/`, `messaging/`, `.env`, `requirements.txt`), frontend (`src/app/`, `src/lib/`, `package.json`, `.env.local`, `globals.css`), migrations, existing tests.

## 1. Mandatory requirement coverage

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | `threads` + `messages` tables, PK/FK/NOT NULL, >=10 sample rows | Partial | Models exist (`messaging/models.py:116`, `146`) with PK/FK/NOT NULL. Migrations `0001_initial` create them. Sample rows not yet verified against the live DB. |
| 2 | Realtime updates for new messages | Partial | Frontend subscribes to Supabase `postgres_changes` on `messaging_message` (`app/page.tsx:463`, `app/parent/page.tsx:527`, `app/teacher/page.tsx:379`). RLS/realtime authorization **not verified** — no RLS SQL found in repo. |
| 3 | Django GET/POST endpoints, PATCH/DELETE where appropriate | Complete | `/api/threads/` (GET/POST), `/api/threads/{id}/` (GET/PATCH/DELETE), `/api/threads/{id}/messages/` (GET/POST), `/api/messages/{id}/` (PATCH/DELETE) in `messaging/urls.py`. |
| 4 | Server-side parent→child→class→teacher enforcement | Complete (backend) | `ThreadListCreateView.post` checks `ParentStudent` + `TeacherClass` (`views.py:153-181`). Participant checks on retrieve/send (`user_can_access_thread`, `views.py:69-77`). |
| 5 | HTTP 400 invalid input, 404 missing records | Complete | Views return 400/404/403/401 consistently (`views.py`). |
| 6 | Analytics endpoint average response time | Complete | `AverageResponseTimeView` at `/api/analytics/average-response-time/` (`views.py:431`), scoped to user's threads. |
| 7 | Client: conversation list, create form, detail page | Partial | Conversation list + detail exist (`page.tsx`, `parent/page.tsx`, `teacher/page.tsx`). **Create-conversation form is MISSING.** |
| 8 | Chat-style thread view | Complete | `chat-messages`, sent/received bubbles, composer (`page.tsx`, `parent/page.tsx`, `teacher/page.tsx`). |
| 9 | Loading, empty, error, success states | Partial | Loading/error/empty present in places; success confirmations inconsistent; create flow has no UI. |
| 10 | Supabase Auth sign-up + login, parent/teacher roles | Partial | Login page exists (`app/login/page.tsx`). **Sign-up page MISSING.** Teacher provisioning process not documented. |
| 11 | Client sends Supabase token; Django validates identity+role | Complete | `SupabaseAuthentication` calls Supabase `/auth/v1/user` (verifies signature/issuer/expiry via Supabase), resolves `Profile` by `supabase_uid` (`authentication.py`). Role is server-side from `Profile.role`, never trusted from client. |

## 2. Working, incomplete, broken, missing, risky

**Working:**
- Django REST API under `/api/` for threads, messages, analytics, profile.
- Supabase token validation + server-side role resolution.
- Parent/child/class/teacher authorization on thread create and participant access.
- Message create derives `sender_id` from authenticated user (never client-supplied).
- Conversation list, chat detail, realtime subscription (client-side).
- Login + logout; role-based redirect to `/parent` or `/teacher`.
- Pagination (`messaging/pagination.py`).

**Incomplete:**
- No sign-up page (SPEC 9.1).
- No conversation creation form in the UI (SPEC 7.1/9.2/9.5) — backend endpoint exists but is unreachable from the frontend.
- Realtime RLS/realtime authorization not verified/documented (SPEC 8).
- Root `/` page renders the dashboard without an auth check (shows an error instead of redirecting to login).

**Missing (out of scope per SPEC 16 but present):**
- Attendance, academic results, announcements, notifications modules exist in backend and frontend. They are not required by the assignment and distract from the messaging focus. Left in place to avoid risky removal; not part of the acceptance criteria.

**Risky / unverified:**
- `.env` and `.env.local` contain real credentials (DB password, Supabase keys) — must never be committed; `.gitignore` should be confirmed to exclude them.
- Tests in `messaging/tests.py` use `force_authenticate` (bypasses `SupabaseAuthentication`) and rely on a live database; not yet run.
- Sample data >=10 rows not verified against live DB.
- RLS on Supabase tables not present in repo as SQL; not verified live.

## 3. Confirmed framework versions / routes / env names
- Backend: Django 6.1.3, DRF 3.18.3, dj-cors-headers, psycopg v3, python-dotenv, gunicorn, whitenoise. API prefix `/api/`.
- Frontend: Next.js 16.4.6, React 19.3.0, Tailwind 4.3.3, `@supabase/supabase-js`.
- Env names: backend `DB_NAME/USER/PASSWORD/HOST/PORT`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DJANGO_SECRET_KEY`, `CORS_ALLOWED_ORIGINS`; frontend `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## 4. Recommended smallest safe set of changes (Stage 2)
1. Add backend profile registration endpoint so Supabase sign-up produces a Django `Profile` (role defaults to `parent`; `teacher` requires administrator approval — document this).
2. Add frontend `/signup` page (Supabase sign-up → registration → login).
3. Add frontend conversation creation form (parent picks eligible teacher from their child's class, subject, optional initial message; uses existing `POST /api/threads/` + `POST /api/threads/{id}/messages/`).
4. Add redirect-to-login when no session on dashboard pages.
5. Add reproducible RLS SQL for `threads`/`messages` (participant-only policies) and document realtime authorization.
6. Add `.env.example`, README setup/run/migrate/seed/test instructions, acceptance-test report.
