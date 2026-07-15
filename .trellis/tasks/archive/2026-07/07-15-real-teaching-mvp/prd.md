# 真实教学 MVP

## Goal

Replace the current in-memory demonstration runtime with a locally deliverable
teaching MVP. Students must authenticate, complete persisted module attempts,
see their learning summary, and teachers must read their class performance.

## Requirements

- Use PostgreSQL through Docker Compose for local development and acceptance.
- Provide one supported backend runtime path and remove mock authentication and
  mock user-progress responses from that path.
- Persist user accounts, a single class membership per student, and module
  attempts.
- Require JWT authentication for teaching data and enforce student and teacher
  authorization server-side.
- Restore a student's latest in-progress module state after a browser refresh.
- Calculate submitted scores server-side and display persisted learning data.
- Provide a read-only teacher class overview.
- Keep course content version controlled and out of the database for this MVP.
- Exclude Redis, Socket.IO, uploads, public registration, task editing, and
  multi-class enrollment from this MVP.

## Acceptance Criteria

- [ ] Docker Compose starts PostgreSQL and migrations plus seed data prepare a
  working local environment.
- [ ] A seeded student and teacher can log in with database-backed credentials.
- [ ] Unauthenticated browser routes redirect to login and protected APIs return
  an authorization error.
- [ ] Student module progress and submitted results survive reloads and are
  isolated per user.
- [ ] Learning summary uses persisted attempts rather than static mock values.
- [ ] A teacher can view only students in the teacher's class.
- [ ] Frontend and backend lint, type-check, build, and tests pass.

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
