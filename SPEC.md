# Parent--Teacher Messaging Board

## Software Requirements and Implementation Specification

**Document type:** Project specification (`SPEC.md`)\
**Project:** Client--Server Technology\
**System name:** Parent--Teacher Messaging Board\
**Status:** Baseline specification for refactoring the existing
application

------------------------------------------------------------------------

## 1. Purpose

Refactor and complete the existing Parent--Teacher Messaging Board so
that it satisfies the supplied Client--Server Technology assignment
requirements.

The system provides private, class-authorized communication between
parents and teachers. It must be simple, reliable, secure, responsive,
and easy to use.

**This is a messaging application, not a full school-management
system.** Keep the scope focused on parent--teacher conversations. Do
not add unrelated modules such as fees, examinations, school finance,
full attendance management, or comprehensive student records unless the
existing implementation requires a small amount of related data to
enforce messaging permissions.

## 2. Mandatory assignment requirements

The completed application must demonstrate all of the following:

1.  Database tables `threads` and `messages`, with primary keys, foreign
    keys, `NOT NULL` constraints, and at least 10 sample rows.
2.  Realtime updates for new messages.
3.  Django GET and POST endpoints for the main resources, with PATCH
    and/or DELETE where appropriate.
4.  Server-side enforcement that a parent can message only teachers of
    their own child's class.
5.  HTTP `400` for invalid input and `404` for missing records.
6.  An analytics endpoint that returns average response time.
7.  A client with a conversation list page, conversation creation form,
    and conversation detail page.
8.  A chat-style thread view.
9.  Loading, empty, and error states.
10. Supabase Auth sign-up and login with `parent` and `teacher` roles.
11. The client sends the Supabase access token to Django; Django
    validates the token and checks the user's identity and role before
    each protected action.

These are acceptance requirements, not optional enhancements.

## 3. Existing application and refactoring approach

The project already has a deployed application:

-   Existing deployment:
    https://parents-and-teacher-messaging.vercel.app/

Treat this deployment as a visual and behavioural reference only. A
deployed website does not prove that its backend, database,
authentication, authorization, or realtime features are implemented
correctly.

Before changing code:

-   Inspect the existing frontend and backend repositories.
-   Inspect the current database schema and Supabase configuration.
-   Identify working features, broken features, incomplete features, and
    duplicated code.
-   Record the current framework versions, routes, API endpoints,
    environment-variable names, and integration points.
-   Preserve working code and integrations where practical.
-   Do not replace the application or change its technology stack
    without a demonstrated technical reason.
-   Do not claim that a feature works until it has been tested.

Do not expose, print, commit, or request secret values. Use
environment-variable names and sanitized examples in documentation.

## 4. Technology architecture

Use the existing stack unless source-code inspection establishes that a
change is necessary:

  -----------------------------------------------------------------------
  Layer                               Required technology /
                                      responsibility
  ----------------------------------- -----------------------------------
  Frontend                            Existing Next.js application,
                                      React, TypeScript, Tailwind CSS

  Backend                             Python Django and Django REST
                                      Framework

  Database                            Supabase-hosted PostgreSQL

  Authentication                      Supabase Auth

  Realtime                            Supabase Realtime for new-message
                                      notifications/updates

  API                                 Authenticated REST API between
                                      Next.js and Django
  -----------------------------------------------------------------------

### 4.1 Responsibility boundaries

-   **Next.js** renders pages, manages user interaction, calls Django
    APIs, and subscribes to permitted realtime message changes.
-   **Supabase Auth** handles sign-up, sign-in, sessions, and issues
    access tokens.
-   **Django** is the trusted application server. It validates access
    tokens, resolves the user and role, applies business rules,
    validates input, and authorizes every operation.
-   **PostgreSQL** stores the application data and enforces relational
    integrity.
-   **Supabase Realtime** informs authorized clients about new messages.
    Realtime must not bypass Django's authorization rules or database
    access policies.

Do not put service-role keys or other privileged secrets in browser
code.

## 5. Users, roles, and permissions

There are exactly two application roles:

-   `parent`
-   `teacher`

Every protected API request must be authenticated. Django must validate
the Supabase access token (including its signature, issuer, expiry, and
intended project/audience as applicable) using a secure, supported
verification method. Do not merely decode a JWT and trust its contents.

Django must resolve the authenticated Supabase user ID to the
application's user/profile record and obtain the authoritative
application role. A role supplied only by the browser must never be
trusted.

### 5.1 Parent permissions

A parent may:

-   View their own conversations.
-   View teachers eligible for their own child's class.
-   Create a conversation with an eligible teacher.
-   View messages in conversations in which they are the parent
    participant.
-   Send messages in those conversations.

A parent must not:

-   Start a conversation with a teacher who is not assigned to their
    child's class.
-   View another parent's conversations or messages.
-   Send messages as another user.
-   Change their role by modifying a client request.

### 5.2 Teacher permissions

A teacher may:

-   View conversations in which they are the assigned teacher
    participant.
-   View messages in those conversations.
-   Reply to parents in those conversations.

A teacher must not:

-   View conversations belonging to another teacher.
-   Send messages as another user.
-   Change a conversation's parent or teacher participant through an
    ordinary update request.

### 5.3 Authorization rule --- mandatory

When a parent creates a thread, Django must verify on the server that:

1.  The request is authenticated.
2.  The authenticated account has the `parent` role.
3.  The parent has a child linked to the application.
4.  The child belongs to a class.
5.  The selected teacher is assigned to that same class.

Reject the request if any check fails. Apply participant checks again
when retrieving a thread, retrieving its messages, sending a message,
updating a permitted resource, or deleting a resource.

Do not rely on hiding buttons or filtering lists in the frontend.
Authorization must be enforced in Django for every request.

If a parent can have multiple children or a teacher can teach multiple
classes, the relationship checks must correctly handle those cases. If
the existing data model does not contain child/class/teacher assignment
records, add only the minimal supporting relationships required to
enforce this rule.

## 6. Database specification

### 6.1 Required `threads` table

The logical minimum fields are:

  -----------------------------------------------------------------------
  Field                               Requirement
  ----------------------------------- -----------------------------------
  `id`                                Primary key

  `parent_id`                         NOT NULL foreign key to the
                                      parent/application user record

  `teacher_id`                        NOT NULL foreign key to the
                                      teacher/application user record

  `subject`                           NOT NULL; non-empty after
                                      validation

  `created_at`                        Creation timestamp

  `updated_at`                        Last-update timestamp, if
                                      maintained
  -----------------------------------------------------------------------

### 6.2 Required `messages` table

  Field          Requirement
  -------------- -----------------------------------------------------
  `id`           Primary key
  `thread_id`    NOT NULL foreign key to `threads.id`
  `sender_id`    NOT NULL foreign key to the application user record
  `body`         NOT NULL; non-empty after validation
  `created_at`   Creation timestamp

The sender must be one of the two participants in the referenced thread.
Enforce this in Django and, where practical, with database-level
protections.

### 6.3 Supporting records

The authorization rule may require minimal supporting records for:

-   Application user/profile and role.
-   Parent-to-child relationship.
-   Child-to-class relationship.
-   Teacher-to-class assignment.

Use existing tables if they already represent these relationships. Avoid
duplicate identity records and unnecessary school-management entities.

### 6.4 Integrity and sample data

-   Define primary keys and foreign keys explicitly.
-   Apply `NOT NULL` to required columns.
-   Choose suitable `ON DELETE` behaviour and document it.
-   Add indexes for frequently queried foreign keys and
    conversation/message ordering where appropriate.
-   Store timestamps consistently, preferably in UTC.
-   Provide at least 10 sample rows across the required tables (for
    example, several threads and their messages).
-   Sample data must be clearly identified as test/demo data and must
    not contain real personal information.
-   Ensure sample relationships are valid and demonstrate both parent
    and teacher participation.

Document the schema and provide reproducible migrations or SQL scripts.
Do not create conflicting schema definitions in Django and manually
maintained SQL.

## 7. Backend API requirements

Use a consistent API prefix, such as `/api/`. The exact route names may
follow the existing project conventions, but the following operations
must be available.

### 7.1 Threads

  -----------------------------------------------------------------------
  Method                  Example route           Purpose
  ----------------------- ----------------------- -----------------------
  `GET`                   `/api/threads/`         List only conversations
                                                  accessible to the
                                                  authenticated user

  `POST`                  `/api/threads/`         Create a conversation
                                                  after checking
                                                  parent/class/teacher
                                                  authorization

  `GET`                   `/api/threads/{id}/`    Retrieve one
                                                  conversation after
                                                  participant
                                                  authorization

  `PATCH`                 `/api/threads/{id}/`    Update only explicitly
                                                  permitted fields, if
                                                  needed

  `DELETE`                `/api/threads/{id}/`    Delete only if the
                                                  application defines and
                                                  authorizes this
                                                  operation
  -----------------------------------------------------------------------

Do not allow ordinary users to change `parent_id` or `teacher_id`
through PATCH. If deletion is not required or would destroy message
history, it is acceptable to omit the DELETE operation or use a
documented soft-delete/archive approach.

### 7.2 Messages

  -------------------------------------------------------------------------------
  Method                  Example route                   Purpose
  ----------------------- ------------------------------- -----------------------
  `GET`                   `/api/threads/{id}/messages/`   List messages after
                                                          checking thread
                                                          participation

  `POST`                  `/api/threads/{id}/messages/`   Send a message as the
                                                          authenticated
                                                          participant

  `PATCH`                 `/api/messages/{id}/`           Edit only if explicitly
                                                          supported and
                                                          authorized

  `DELETE`                `/api/messages/{id}/`           Delete only if
                                                          explicitly supported
                                                          and authorized
  -------------------------------------------------------------------------------

The server must derive `sender_id` from the authenticated user. Never
accept a client-supplied sender identity as authoritative.

Validate message body and subject for missing, empty, whitespace-only,
malformed, or excessively long input. Set reasonable documented length
limits.

### 7.3 Analytics

Provide an authenticated endpoint, for example:

`GET /api/analytics/average-response-time/`

Define response time as the duration between a message and the **first
subsequent message from the other participant in the same thread**. Do
not count consecutive messages from the same sender as a response.
Exclude messages that have no subsequent reply from the other
participant.

Document:

-   Whether the average is calculated across all eligible threads or
    only the authenticated user's conversations.
-   The unit returned (seconds or minutes).
-   How threads with no reply are handled.
-   The response format.

Prefer limiting results to conversations the authenticated user is
permitted to access. Do not expose another user's conversation
analytics.

### 7.4 HTTP status and error behaviour

Use appropriate status codes consistently:

  -----------------------------------------------------------------------
  Status                              Meaning
  ----------------------------------- -----------------------------------
  `200`                               Successful retrieval or update

  `201`                               Resource created

  `204`                               Successful deletion with no
                                      response body, if used

  `400`                               Invalid input or failed business
                                      validation

  `401`                               Missing, invalid, or expired
                                      authentication

  `403`                               Authenticated user lacks permission

  `404`                               Requested record does not exist, or
                                      is not available to that user
                                      according to the chosen privacy
                                      policy

  `500`                               Unexpected server error
  -----------------------------------------------------------------------

The assignment specifically requires `400` for bad input and `404` for
missing records. Do not return `500` for normal validation or permission
failures. Use a consistent JSON error structure and avoid returning
stack traces or secrets.

## 8. Realtime messaging

Implement realtime updates for newly created messages.

Required behaviour:

1.  A participant opens a conversation.
2.  The client loads the existing message history through the authorized
    Django API.
3.  The client subscribes to updates for that conversation using the
    configured Supabase Realtime approach.
4.  When the other participant sends a message, the open conversation
    updates without a manual page refresh.
5.  The UI avoids displaying duplicate messages if the API response and
    realtime event arrive close together.
6.  The client unsubscribes when leaving the conversation or when the
    session ends.

Security requirements:

-   Only conversation participants may receive that conversation's
    message events.
-   Configure and test Supabase Row Level Security (RLS) and Realtime
    authorization as appropriate for the chosen integration.
-   Do not expose a Supabase service-role key in the browser.
-   Do not assume that an obscure channel name is authorization.
-   If the selected Realtime configuration cannot securely enforce
    participant access, use a secure server-mediated alternative rather
    than exposing private message events.

Realtime is for prompt updates; Django remains responsible for
validating and authorizing message creation.

## 9. Frontend pages and user experience

Build or refine the following pages without adding unrelated modules.

### 9.1 Authentication

-   Sign-up page.
-   Login page.
-   Logout/session handling.
-   Clear validation and error feedback.
-   Role assignment must follow a trusted, controlled process. Do not
    allow a user to self-select `teacher` if that would grant
    unauthorized privileges. Document how teacher accounts are
    provisioned or approved.

### 9.2 Parent experience

-   Parent dashboard with a concise summary and recent conversations.
-   Conversation list.
-   Create-conversation form showing only eligible teachers.
-   Conversation detail/chat page.

### 9.3 Teacher experience

-   Teacher dashboard with a concise summary and recent conversations.
-   Conversation list.
-   Conversation detail/chat page.

### 9.4 Conversation list

Show relevant information such as:

-   Other participant's display name.
-   Conversation subject.
-   Latest message preview, if available.
-   Latest message time, if available.

Only show records returned by the authenticated API.

### 9.5 Create-conversation form

Collect the minimum required information:

-   Eligible teacher.
-   Subject.
-   Initial message, if the chosen workflow creates the thread and first
    message together.

Validate the form before submission and show server-side validation
errors clearly. The backend must independently repeat all security and
validation checks.

### 9.6 Chat detail page

Include:

-   Conversation subject and participant identity.
-   Chronological message history.
-   Visually distinct sender and receiver message bubbles.
-   Readable timestamps.
-   Message input.
-   Send action.
-   Realtime updates.
-   A clear way to return to the conversation list.

Do not display controls that imply unsupported features, such as read
receipts, attachments, typing indicators, or message editing, unless
those features are actually implemented and tested.

## 10. Visual design principles

Use a minimalist, professional, education-appropriate visual language.

-   Clear typography and hierarchy.
-   Consistent spacing and alignment.
-   Restrained colour palette.
-   Accessible text/background contrast.
-   Consistent buttons, inputs, cards, and navigation.
-   Simple icons used consistently.
-   Subtle borders and shadows only where useful.
-   Avoid clutter, excessive dashboard cards, decorative charts, and
    unrelated school modules.
-   Prioritize the conversation list and chat experience.
-   Ensure layouts work on desktop, tablet, and mobile.
-   Provide keyboard focus indicators and accessible form labels.

Preserve the useful visual identity of the existing application where
appropriate, but simplify screens that distract from the messaging
purpose. Do not redesign solely for appearance at the expense of
required behaviour.

## 11. Required UI states

Every data-driven page must provide:

-   **Loading:** a visible indicator or skeleton while data is loading.
-   **Empty:** a helpful message and relevant next action when no data
    exists.
-   **Error:** a clear message and retry option where appropriate.
-   **Success:** confirmation after actions such as creating a
    conversation or sending a message.

Prevent indefinite loading, blank screens, duplicate submissions, and
silent failures. Disable or otherwise protect the send action while a
message submission is in progress.

## 12. Security and privacy

-   Validate authentication and authorization on every protected Django
    endpoint.
-   Enforce participant-level access to threads and messages.
-   Enforce the parent-child-class-teacher rule on the server.
-   Validate all user input on the backend.
-   Use parameterized ORM/database operations.
-   Keep secrets in environment variables.
-   Never commit `.env` files or credentials.
-   Never expose service-role keys to the frontend.
-   Configure CORS and allowed origins for the actual deployment
    environments.
-   Use HTTPS in deployed environments.
-   Apply appropriate Supabase RLS policies.
-   Avoid leaking whether private records belonging to another user
    exist.
-   Log operational errors safely without logging access tokens or
    message contents unnecessarily.

## 13. Testing and acceptance criteria

The project is complete only when the following tests pass.

### Authentication and roles

-   A valid parent can sign in and access parent functions.
-   A valid teacher can sign in and access teacher functions.
-   Missing, invalid, or expired tokens are rejected.
-   A parent cannot perform teacher-only actions.
-   A teacher cannot perform parent-only actions.
-   A browser-supplied role cannot override the server's role.

### Authorization and privacy

-   A parent can create a thread with a teacher assigned to their
    child's class.
-   A parent cannot create a thread with an unrelated teacher.
-   A parent cannot retrieve another parent's thread or messages.
-   A teacher cannot retrieve another teacher's private thread.
-   A non-participant cannot send a message to a thread.
-   A sender cannot impersonate another user by changing request data.

### Database

-   Both required tables exist.
-   Primary keys, foreign keys, and required NOT NULL constraints exist.
-   At least 10 valid sample rows are present.
-   Foreign-key relationships are valid.
-   Deletion behaviour does not unintentionally corrupt conversation
    history.

### API

-   GET and POST operations work for threads and messages.
-   PATCH/DELETE are implemented only where justified and properly
    authorized.
-   Invalid input returns `400`.
-   Missing records return `404`.
-   Unauthenticated requests return `401`.
-   Unauthorized operations return `403` or a privacy-preserving `404`,
    consistently.
-   Average response time is calculated according to the definition in
    this specification.

### Realtime and interface

-   A new message appears for the other authorized participant without
    refreshing.
-   Unauthorized users cannot subscribe to private conversation events.
-   Messages are not duplicated when realtime and API updates overlap.
-   Conversation list, create form, and detail page work.
-   Loading, empty, error, and success states are visible and
    understandable.
-   The interface is usable on desktop and mobile.

Record test steps and results. Do not mark an item as passed without
evidence from an actual test.

## 14. Implementation workflow

Work in controlled stages. Do not attempt a risky full rewrite in one
step.

### Stage 1 --- Audit

-   Inspect the complete existing project structure.
-   Read frontend and backend configuration and source files.
-   Inspect database schema, migrations, RLS, authentication, and
    realtime configuration.
-   Map existing pages and API routes to this specification.
-   Produce an audit report with: working, incomplete, broken, missing,
    and risky items.
-   Do not modify code during the initial audit.

### Stage 2 --- Technical plan

-   Propose the smallest safe set of changes.
-   Confirm the database relationships and authorization model.
-   Define API routes and request/response formats.
-   Identify deployment and environment configuration needs.
-   List any assumptions that cannot be confirmed from the source.

### Stage 3 --- Database and security

-   Implement or correct schema and migrations.
-   Add sample data.
-   Configure RLS/realtime access safely.
-   Implement and test token validation and server-side role resolution.
-   Implement and test class-based authorization.

### Stage 4 --- Backend

-   Implement and test required endpoints.
-   Add validation, status codes, and analytics.
-   Confirm all queries are scoped to the authenticated participant.

### Stage 5 --- Frontend

-   Refine the existing visual system.
-   Implement or correct the list, create, and detail pages.
-   Connect pages to real Django APIs.
-   Implement loading, empty, error, and success states.
-   Add secure realtime subscriptions.

### Stage 6 --- End-to-end verification

-   Run the full acceptance checklist.
-   Fix regressions.
-   Verify deployment configuration.
-   Document how to run, configure, migrate, seed, and test the
    application.

At the end of each stage, report what changed, which files changed, what
was tested, what passed, what failed, and what remains. Do not proceed
past a blocking security or data-integrity failure.

## 15. Deliverables

The completed project should include:

1.  Working frontend source code.
2.  Working Django backend source code.
3.  Database schema and migrations or reproducible SQL.
4.  At least 10 sample rows.
5.  Supabase Auth integration.
6.  Secure role and participant authorization.
7.  Realtime new-message functionality.
8.  Required REST API endpoints.
9.  Average response-time analytics endpoint.
10. Responsive conversation list, creation form, and chat detail pages.
11. A README with setup and run instructions.
12. An environment-variable example file containing names and
    placeholders only.
13. An acceptance-test report showing actual test results.

## 16. Non-goals and scope control

Unless explicitly required by the assignment or necessary for the core
messaging workflow, do not build:

-   Fees or payment management.
-   Examination or grading management.
-   Full attendance management.
-   Timetables.
-   School-wide content management.
-   File attachments.
-   Voice or video calls.
-   Complex notification preferences.
-   Advanced analytics dashboards.
-   Multiple unrelated user roles.

A small notification indicator may be added only if it supports the
messaging experience and does not distract from mandatory requirements.

## 17. Final instruction to the development assistant

Use this document as the source of truth for implementation.

First inspect the existing source code and produce the Stage 1 audit. Do
not start by generating a new application, replacing the database, or
rewriting all files.

Compare every existing feature against the mandatory requirements.
Preserve working functionality, identify gaps, and make the smallest
safe changes needed to deliver a secure and fully working system.

When a requirement cannot be verified from the available source code or
configuration, state that it is unverified and explain what evidence is
needed. Never invent implementation details or claim successful tests
that were not run.

**Success means satisfying the assignment requirements with a simple,
secure, maintainable Parent--Teacher Messaging Board---not maximizing
the number of features.**
