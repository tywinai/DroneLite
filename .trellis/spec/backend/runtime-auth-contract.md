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
```

Only `/api/auth/login` is public. Every other `/api` signature above requires
`Authorization: Bearer <accessToken>`.

### Database

```text
users(id, name, email, password_hash, role, class_id, created_at, updated_at)
classes(id, name, teacher_id, created_at, updated_at)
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
      "classId": "uuid-or-null"
    }
  }
}
```

JWTs use `HS256`, contain `userId` and `role`, and use `JWT_EXPIRES_IN` for
expiration. Verification must restrict accepted algorithms to `HS256`.

### Error response

```json
{ "success": false, "error": "ERROR_CODE", "message": "Human-readable message" }
```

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

## 4. Validation & Error Matrix

| Condition | Status | Error |
|-----------|:------:|-------|
| Invalid email shape or empty password | 400 | `BAD_REQUEST` |
| Malformed JSON body | 400 | `BAD_REQUEST` |
| Unknown email or wrong password | 401 | `UNAUTHORIZED` |
| Missing, malformed, expired, or wrong-algorithm JWT | 401 | `UNAUTHORIZED` |
| JWT user no longer exists | 401 | `UNAUTHORIZED` |
| Authenticated user lacks a required role | 403 | `FORBIDDEN` |
| Module key does not exist | 404 | `NOT_FOUND` |
| Unexpected failure | 500 | `INTERNAL_ERROR` without internal details |

## 5. Good / Base / Bad Cases

- Good: migrate and seed an empty PostgreSQL database, log in with a seeded
  account, refresh the browser, and restore the session through `/api/users/me`.
- Base: visit a protected page without a token and redirect to `/login`, then
  return to the original page after successful login.
- Bad: accept a mock token, derive `userId` from request input, persist the user
  in local storage, accept arbitrary JWT algorithms, or return 404 for a token
  whose user was deleted.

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

## 7. Wrong vs Correct

### Wrong

```typescript
const userId = req.body.userId;
const payload = jwt.verify(token, secret);
localStorage.setItem('user', JSON.stringify(user));
```

### Correct

```typescript
const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
const userId = payload.userId;
sessionStorage.setItem('drone-lite-access-token', accessToken);
```

Identity comes from the verified JWT. The frontend keeps only the session token
in browser storage and resolves the current user from the backend.
