# State Management

## State Categories

- Component interaction state stays local with React hooks.
- Session identity and UI preferences use the Zustand store.
- Read-only API data uses React Query at page level.

## Session Rules

The access token is stored only in `sessionStorage`. On startup,
`initializeSession` validates it through `/api/users/me`; a 401 clears both
the token and in-memory session state. Zustand persistence may contain only
non-sensitive preferences such as theme and sidebar state.

The complete API, environment, error, and test contract is documented in
[`../backend/runtime-auth-contract.md`](../backend/runtime-auth-contract.md).
After a protected-route redirect, a successful login returns to the route in
`location.state.from`. Without an original route, teachers enter `/teacher`
and students enter `/structure`. A user with `passwordResetRequired=true`
must pass through `/change-password` before a role workspace renders.

Teacher class and roster responses remain React Query data. Mutations
invalidate `teacher-classes`, `teacher-class`, and `teacher-class-students`
keys as needed; do not copy these collections into Zustand.

Assignment responses also remain React Query data. Use `teacher-assignments`,
`teacher-assignment`, `student-assignments`, and `student-assignment` key roots.
Publish/time/recipient mutations invalidate the teacher list and update or
invalidate the current detail. Do not copy assignment or recipient collections
into Zustand.

## When to Use Global State

Use global state only for information needed across routes, such as the
authenticated user or application preferences. Do not duplicate React Query
responses in Zustand.

## Common Mistakes

Do not persist tokens or user objects in local storage, and do not redirect
from a protected route before `authInitialized` is true.
