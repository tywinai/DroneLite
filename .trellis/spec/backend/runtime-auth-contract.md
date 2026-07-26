# Runtime Authentication Contract

## 1. Scope / Trigger

Use this contract when changing local runtime startup, database initialization,
user authentication, protected APIs, or frontend session restoration. The
runtime depends on PostgreSQL and does not initialize Redis or Socket.IO.

## 2. Signatures

### Commands

```bash
docker compose up -d db
cd backend
npm run migrate
npm run seed
npm run dev
```

### HTTP API

```text
POST /api/auth/login
GET  /api/users/me
GET  /api/dashboard
GET  /api/experiments
GET  /api/modules/:key
GET  /api/learning/summary
GET  /api/grading/summary
GET/POST  /api/teacher/classes
GET/PATCH /api/teacher/classes/:classId
GET/POST  /api/teacher/classes/:classId/students
POST      /api/teacher/classes/:classId/students/import
PATCH     /api/teacher/students/:studentId
POST      /api/teacher/students/:studentId/password-reset
POST      /api/account/password
GET/POST  /api/teacher/assignments
GET/PATCH /api/teacher/assignments/:assignmentId
POST      /api/teacher/assignments/:assignmentId/{publish,close,reopen,extend,recipients}
POST      /api/teacher/assignments/:assignmentId/students/:studentId/override
GET       /api/student/assignments
GET       /api/student/assignments/:assignmentId
POST      /api/student/assignments/:assignmentId/attempts
POST      /api/student/practice/:moduleKey/attempts
GET/PUT   /api/student/attempts/:attemptId[/checkpoint]
POST      /api/student/attempts/:attemptId/submit
GET       /api/student/attempts/:attemptId/result
GET/PUT   /api/teacher/assignments/:assignmentId/students/:studentId/evaluation[s|-draft]
POST      /api/teacher/assignments/:assignmentId/students/:studentId/evaluation-publish
```

Training attempts, checkpoints, scoring, and evaluations follow
[`training-persistence-contract.md`](./training-persistence-contract.md).

Only `/api/auth/login` is public. Every other `/api` signature above requires
`Authorization: Bearer <accessToken>`.

### Database

```text
users(id, name, email, password_hash, role, class_id, student_number, status,
      password_reset_required, deactivated_at, created_at, updated_at)
classes(id, name, teacher_id, status, created_at, updated_at)
audit_events(id, actor_id, action, entity_type, entity_id, reason,
             before_state, after_state, created_at)
assignments(id, teacher_id, class_id, title, module_key, mode, status,
            pass_score, max_attempts, opens_at, due_at, course_version,
            scoring_version, course_snapshot, published_at, closed_at,
            created_at, updated_at)
assignment_recipients(assignment_id, student_id, class_id_snapshot,
                      due_at_override, extra_attempts, created_at, updated_at)
training_attempts(...), training_events(...), training_idempotency_keys(...),
teacher_evaluations(...)  -- see training-persistence-contract.md
schema_migrations(filename, applied_at)
```

## 3. Contracts

### Login request

```json
{ "email": "student@example.com", "password": "password" }
```

- `email` is trimmed, validated as an email address, and normalized to lower
  case.
- `password` must be a non-empty string.
- Passwords are compared with bcrypt hashes from PostgreSQL. Plaintext
  passwords must not exist in runtime application data.

### Login response

```json
{
  "success": true,
  "data": {
    "accessToken": "jwt",
    "user": {
      "id": "uuid",
      "name": "string",
      "email": "string",
      "role": "student",
      "classId": "uuid-or-null",
      "studentNumber": "string-or-null",
      "status": "active",
      "passwordResetRequired": false
    }
  }
}
```

JWTs use `HS256`, contain `userId` and `role`, and use `JWT_EXPIRES_IN` for
expiration. Verification must restrict accepted algorithms to `HS256`.

Every protected request resolves the JWT `userId` back to PostgreSQL before
business routing. A missing/inactive user or JWT/database role mismatch returns
401. Teacher ownership always comes from that identity; `teacherId` in request
input is never accepted as an authorization source.

### Teacher roster contracts

- Class and student writes use typed Zod inputs and explicit transactions.
- Same-teacher active class names, user emails, and non-null student numbers
  conflict with 409; another teacher may use the same class name.
- Resources outside the current teacher scope return 404.
- CSV uses exactly `name,email,studentNumber,temporaryPassword`, UTF-8 size at
  most 256 KB, at most 1000 data rows, and returns per-row created/failed
  results. Each legal row commits independently.
- Reset stores a bcrypt cost-12 hash and sets `passwordResetRequired=true`.
  `POST /api/account/password` verifies the current password and clears it.
- Audit state is allowlisted and never includes credentials, JWT, or CSV text.
- Assignment teacher ownership is derived from the JWT. Student assignment
  visibility is derived from `assignment_recipients.student_id`; student JSON
  never includes the course snapshot, another recipient, or teacher audit data.
- Training attempts, checkpoints, events, server scoring, and teacher
  evaluations follow [`training-persistence-contract.md`](./training-persistence-contract.md).
  It defines the durable idempotency, checkpoint-conflict, attempt-limit, and
  `MODULE_NOT_READY` behavior behind the training and evaluation routes above.

### Error response

```json
{ "success": false, "error": "ERROR_CODE", "message": "Human-readable message" }
```

The envelope may also carry an allowlisted scalar `details` object (for example
`{ "currentVersion": 4 }` on `CHECKPOINT_CONFLICT`); internal state is never
serialized into an error.

### Environment

| Key | Required | Meaning |
|-----|:--------:|---------|
| `PORT` | No | Backend port, default `3001` |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `DATABASE_SSL` | No | Enables PostgreSQL TLS when `true` |
| `JWT_SECRET` | Yes | JWT signing and verification secret |
| `JWT_EXPIRES_IN` | No | JWT lifetime, default `8h` |
| `CORS_ORIGIN` | No | Browser origin, default `http://localhost:5173` |
| `RATE_LIMIT_WINDOW_MS` | No | API rate-limit window |
| `RATE_LIMIT_MAX_REQUESTS` | No | API requests allowed per window |

### Frontend session boundary

- Store the access token only in `sessionStorage` under
  `drone-lite-access-token`.
- Do not persist the authenticated user or token through Zustand persistence.
- On startup, validate an existing token through `GET /api/users/me` before a
  protected route renders.
- Any 401 response clears the token and in-memory authenticated state.
- Login preserves `location.state.from`; otherwise teachers enter `/teacher`
  and students enter `/structure`.
- `passwordResetRequired=true` redirects every workspace route to
  `/change-password` until the server confirms the password change.

## 4. Validation & Error Matrix

| Condition | Status | Error |
|-----------|:------:|-------|
| Invalid email shape or empty password | 400 | `BAD_REQUEST` |
| Malformed JSON body | 400 | `BAD_REQUEST` |
| Unknown email or wrong password | 401 | `UNAUTHORIZED` |
| Missing, malformed, expired, or wrong-algorithm JWT | 401 | `UNAUTHORIZED` |
| JWT user no longer exists | 401 | `UNAUTHORIZED` |
| JWT user is inactive or JWT role differs from database | 401 | `UNAUTHORIZED` |
| Authenticated user lacks a required role | 403 | `FORBIDDEN` |
| Teacher requests another teacher's class/student | 404 | `NOT_FOUND` |
| Duplicate class/email/student number | 409 | `CONFLICT` |
| Archived class receives a new/activated student | 400 | `BAD_REQUEST` |
| Module key does not exist | 404 | `NOT_FOUND` |
| Unexpected failure | 500 | `INTERNAL_ERROR` without internal details |

## 5. Good / Base / Bad Cases

- Good: migrate and seed an empty PostgreSQL database, log in with a seeded
  teacher, create a class/student, refresh the browser, and restore both the
  session and roster from PostgreSQL.
- Base: visit a protected page without a token and redirect to `/login`, then
  return to the original page after successful login.
- Bad: accept a mock token, derive ownership from request input, log a temporary
  password/CSV body, persist the user in local storage, or let one invalid CSV
  row roll back every valid row.

## 6. Tests Required

- Backend lint, source and script type-check, build, and Vitest suite.
- Migration and seed commands against the Compose PostgreSQL service.
- Login success asserts that the returned JWT verifies with `HS256` and has
  the expected `userId` and `role`.
- Authentication tests cover missing, malformed, expired, wrong-secret, and
  wrong-algorithm tokens.
- Every protected API must return 401 without a token.
- `/api/users/me` must query by the JWT `userId`, ignore request-body identity,
  and return 401 when the user no longer exists.
- Frontend tests cover initialization loading, unauthenticated redirect,
  authenticated rendering, 401 session clearing, and post-login return path.
- Teacher tests cover wrong-role 403, cross-teacher 404, uniqueness 409,
  inactive-session 401, CSV parse/partial success, password reset/change, and
  credential-free audit payloads.
- Browser checks cover teacher login and real CRUD at `1440x1000` and
  `390x844`, mobile drawer/keyboard dialog, zero page overflow, reduced motion,
  and zero console errors.

## 7. Wrong vs Correct

### Wrong

```typescript
const teacherId = req.body.teacherId;
const payload = jwt.verify(token, secret);
localStorage.setItem('user', JSON.stringify(user));
```

### Correct

```typescript
const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
const currentUser = await userRepository.findById(payload.userId);
const ownedClass = await classRepository.findOwned(classId, currentUser.id);
sessionStorage.setItem('drone-lite-access-token', accessToken);
```

Identity comes from the verified JWT. The frontend keeps only the session token
in browser storage and resolves the current user from the backend.
