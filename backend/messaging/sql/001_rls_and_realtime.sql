-- ============================================================================
-- Parent--Teacher Messaging Board — Supabase RLS + Realtime security
-- ============================================================================
-- Applies Row Level Security to the messaging tables so that ONLY conversation
-- participants can read a thread or its messages, and so Supabase Realtime
-- (postgres_changes) only delivers new-message events to those participants.
--
-- The Django application server is the trusted writer. It connects through its
-- own database role, which MUST be allowed to write (BYPASSRLS or table owner)
-- because the policies below reference auth.uid(), which is null for server-side
-- connections that do not present a Supabase JWT.
--
-- Apply this script in the Supabase SQL Editor, then test:
--   1. An authenticated parent can SELECT only threads where they are parent_id
--      or teacher_id.
--   2. An authenticated teacher can SELECT only threads where they are teacher_id.
--   3. A non-participant receives zero rows (404-equivalent privacy).
--   4. A realtime postgres_changes subscription on messaging_message only emits
--      rows for threads the subscriber participates in.
--
-- Never run this against a production database without a backup and without
-- testing the Django write path first.
-- ============================================================================

-- 1. Enable RLS on the required tables.
ALTER TABLE public.messaging_thread ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_message ENABLE ROW LEVEL SECURITY;

-- 2. Threads: a participant (parent or teacher) may view their own threads.
--    auth.uid() is the Supabase Auth user id (uuid); Profile.supabase_uid is text.
CREATE POLICY messaging_thread_participant_select
ON public.messaging_thread
FOR SELECT
TO authenticated
USING (
    auth.uid()::text IN (
        SELECT supabase_uid
        FROM public.messaging_profile
        WHERE id IN (parent_id, teacher_id)
    )
);

-- 3. Messages: a participant may view messages in threads they participate in.
CREATE POLICY messaging_message_participant_select
ON public.messaging_message
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.messaging_thread t
        JOIN public.messaging_profile p
          ON p.id IN (t.parent_id, t.teacher_id)
        WHERE t.id = messaging_message.thread_id
          AND p.supabase_uid = auth.uid()::text
    )
);

-- ----------------------------------------------------------------------------
-- Realtime behaviour notes:
-- Supabase Realtime applies the same RLS SELECT policy to postgres_changes
-- feeds. With the policies above, a client subscribing to inserts on
-- messaging_message only receives events for threads where
-- auth.uid() is a participant. This satisfies the requirement that only
-- conversation participants receive that conversation's message events,
-- without exposing a service-role key to the browser.
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- Django write access (required, apply once per environment):
--   ALTER ROLE "<DJANGO_DB_USER>" BYPASSRLS;
-- Replace <DJANGO_DB_USER> with the value of DB_USER (e.g.
-- postgres.ybualbxrwhcpgmtfmhnw). Without this, Django's server-side inserts
-- into messaging_thread / messaging_message are blocked because the policies
-- reference auth.uid(), which is null for the server connection.
-- ----------------------------------------------------------------------------
