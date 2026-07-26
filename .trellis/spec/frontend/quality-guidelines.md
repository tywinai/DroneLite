# Quality Guidelines

## Forbidden Patterns

- Do not leave disconnected legacy modules in `src/` when they are no longer
  part of the routed application.
- Do not persist access tokens or authenticated users through Zustand.
- Do not bypass the shared route guard for a protected page.

## Required Patterns

Use the typed API client so authenticated requests include the bearer token
and 401 responses clear the session. Keep the TypeScript project inclusive of
all application source.

React Query pages must render distinct loading, error, empty, and success
states. Never replace a failed response with static progress, scores, or
records. Navigation counts exactly five training modules; Learning is a
separate record/review destination and must be filtered out of training
progress calculations.

## Testing Requirements

Run `npm run lint`, `npm run type-check`, `npm run build`, and
`npm test -- --run`. Authentication work must cover protected-route loading,
unauthenticated redirect behavior, and authenticated rendering.
Interactive training pages must test their non-pointer path and error retry.
Responsive shell tests must cover desktop collapse and mobile drawer behavior.

## Code Review Checklist

Confirm every protected route waits for session initialization, every API
contract matches the backend envelope, and no stale mock token behavior
remains.
Role changes must also test teacher-to-student and student-to-teacher route
redirects, forced password change, and teacher navigation hiding all five
student module links. Teacher management mutations require loading/error/empty/
success coverage and at least one keyboard-operable dialog path.
Confirm the public training center still renders inside the shared app shell,
guest content exposes only one contextual login action,
mobile drawer links are not keyboard-reachable while closed, and every
pointer-first activity has an equivalent select/click or keyboard path.
