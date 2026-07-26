# 单模块教学任务实施计划

## 1. Migration and backend domain

- [x] Search module key/version owners, class ownership policies, audit helpers, teacher primitives and Home guest-action tests before edits.
- [ ] Add migration 004 with assignments/recipients checks, FKs and indexes; smoke empty/upgraded/idempotent paths.
- [x] Add central module taxonomy/course snapshot registry and deterministic availability projection tests.
- [x] Implement row mappers, list/detail/recipient/eligible queries and explicit transaction helper usage.
- [x] Implement teacher ownership policies without accepting teacherId input.

## 2. Assignment services and APIs

- [x] Implement draft create/edit and stable conflict/error mapping.
- [x] Implement concurrent/idempotent publish with immutable snapshot, active-student recipients and one audit.
- [x] Implement close/reopen and strict server-time availability boundaries.
- [x] Implement whole-class extension, explicit recipient sync and individual deadline/attempt override.
- [x] Implement student list/detail projection with recipient visibility and no snapshot leakage.
- [x] Mount teacher and student routers under the shared authenticated router.

## 3. Teacher and student UI

- [x] Add assignment DTO/API client and stable React Query keys/invalidation.
- [x] Add teacher navigation, `/teacher/tasks` list/filter/create/edit and explicit state branches.
- [x] Add `/teacher/tasks/:id` publish/close/reopen/extend/sync/override interactions and confirmations.
- [x] Add student `/assignments/:id` detail with server availability and honest `trainingAvailable=false` state.
- [x] Add authenticated Home task panel without changing the guest single-login-action contract.
- [x] Reuse teacher primitives/tokens; mobile single-column, 44px controls, focus trap and reduced motion.

## 4. Tests and verification

- [ ] Migration tests on 001–003 upgrade and full empty database; seed remains idempotent.
- [x] Service/API tests: IDOR/role, invalid draft, inactive/archived class, publish concurrency/idempotency, recipient snapshot/sync, time boundaries, state transitions, extension and overrides.
- [x] Leakage tests assert student JSON never contains course snapshot, answers, other recipients or teacher-only audit data.
- [x] Frontend tests: create/edit/publish confirmation, filters, loading/error/empty/success, role route, student visibility and guest homepage action count.
- [x] Browser 1440×1000 and 390×844: teacher create→publish→extend→sync/override and student visible task; no overflow, keyboard/reduced-motion/console checks.
- [x] Run backend/frontend lint, type-check, build and full Vitest.
- [x] Update assignment/database/runtime-auth and teacher/student component/state specs plus README.
- [x] Run Trellis check, review diff, then commit only this child with a Chinese message.

> Environment note: migration 004 and its constraints were statically reviewed,
> but the local machine had no Docker executable. PostgreSQL startup inside the
> sandbox was blocked by SysV shared-memory permissions, and the escalated local
> server command did not complete. The live empty/upgrade/repeat smoke remains a
> deployment-environment check; no existing database was modified.

## Risk and rollback points

- `moduleSnapshots` contains answer-bearing internal data; only publish storage may receive it, never student/list API responses.
- Publish must lock and re-read status; checking only before the transaction can duplicate audit/recipients under concurrency.
- `now === dueAt` is overdue; do not use browser time for authority.
- Student recipients are historical scope, not current-class joins; current `class_id` must not hide a moved student's existing assignment.
- Do not add a task-start button until training attempts exist; direct module links remain self-practice legacy paths.
- Rollback hides routers/pages and stops new writes while preserving assignments, recipients and audits.
