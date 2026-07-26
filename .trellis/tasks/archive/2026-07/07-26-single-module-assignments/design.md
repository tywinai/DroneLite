# 单模块教学任务技术设计

## Boundaries

- 新增 `backend/src/features/assignments/`：`types.ts`、`schemas.ts`、`courseRegistry.ts`、`repository.ts`、`service.ts`、`router.ts`；`app.ts` 只挂载 teacher/student routers。
- Repository 只做 SQL/row mapping；service 统一 ownership、状态机、时间派生、事务和审计；router 只做 Zod/HTTP envelope。
- 复用 `resolveAuthenticatedUser`、`authorize`、`classRepository` 的教师范围，不允许路由接收 teacherId。
- 前端新增 `assignmentApi.ts`、教师任务列表/详情和学生任务详情；服务端数据仍由 React Query 管理。

## Database

### assignments

```text
id UUID PK
teacher_id UUID FK users
class_id UUID FK classes
title TEXT
module_key TEXT CHECK five modules
mode TEXT CHECK practice/exam
status TEXT CHECK draft/published/closed
pass_score SMALLINT CHECK 0..100
max_attempts INTEGER NULL
opens_at TIMESTAMPTZ
due_at TIMESTAMPTZ
course_version TEXT NULL
scoring_version TEXT NULL
course_snapshot JSONB NULL
published_at TIMESTAMPTZ NULL
closed_at TIMESTAMPTZ NULL
created_at / updated_at
```

Checks enforce `due_at > opens_at`, practice/null attempts, exam/positive attempts, and snapshot/version/published timestamp presence for non-drafts. Index teacher/status/update, class/status/due, and published due queries.

### assignment_recipients

```text
assignment_id UUID FK assignments
student_id UUID FK users
class_id_snapshot UUID FK classes
due_at_override TIMESTAMPTZ NULL
extra_attempts INTEGER NOT NULL DEFAULT 0 CHECK >= 0
created_at / updated_at
PRIMARY KEY (assignment_id, student_id)
```

No physical-delete workflow is exposed. Historical recipients survive move/deactivation. Eligible sync queries current active students in the assignment class not already in recipients.

## Course registry

`courseRegistry.ts` owns the five-module taxonomy, display labels, assignment scoring-version reservations, and current snapshot loading. It reads `moduleSnapshots[moduleKey].content`, parses a top-level non-empty `version`, deep-clones the JSON-compatible payload, and returns:

```typescript
interface AssignmentCourseSnapshot {
  moduleKey: TrainingModuleKey;
  courseVersion: string;
  scoringVersion: string;
  snapshot: Record<string, unknown>;
}
```

This child never sends `snapshot` to students. Later module adapters must implement the recorded `scoringVersion`; old published tasks remain bound to that value.

## State and time projection

```typescript
type AssignmentStatus = 'draft' | 'published' | 'closed';
type Availability = 'draft' | 'scheduled' | 'open' | 'overdue' | 'closed';

deriveAvailability(status, opensAt, dueAt, now): Availability
```

Order is stored-status first (`draft`, `closed`), then `now < opensAt` scheduled, `now >= effectiveDueAt` overdue, otherwise open. Recipient projection repeats the same function with `dueAtOverride ?? dueAt` through one shared helper.

## Transactions and concurrency

- All writes use a checked-out client.
- Publish loads course content before the transaction, locks the owned assignment row `FOR UPDATE`, and:
  1. returns unchanged for already-published duplicate requests;
  2. rejects closed/non-draft states;
  3. rechecks active owned class;
  4. writes snapshot/version/published state;
  5. inserts current active class students with `ON CONFLICT DO NOTHING`;
  6. appends one allowlisted audit before commit.
- Close/reopen/extend/sync/override lock the owned assignment (and recipient where relevant). Unique recipient PK plus row locks protect concurrent repeats.
- Sync accepts explicit `studentIds`; it validates every requested student is active/currently in the assignment class and inserts only missing rows. Existing IDs return no duplicate and no misleading added count.

## API

### Teacher

```text
GET/POST  /api/teacher/assignments
GET/PATCH /api/teacher/assignments/:assignmentId
POST      /api/teacher/assignments/:assignmentId/publish
POST      /api/teacher/assignments/:assignmentId/close
POST      /api/teacher/assignments/:assignmentId/reopen
POST      /api/teacher/assignments/:assignmentId/extend
POST      /api/teacher/assignments/:assignmentId/recipients
POST      /api/teacher/assignments/:assignmentId/students/:studentId/override
```

List query supports optional `status`, `moduleKey`, `classId`. Detail includes recipient rows and eligible students, but omits full `courseSnapshot`; it exposes only course/scoring version metadata.

### Student

```text
GET /api/student/assignments
GET /api/student/assignments/:assignmentId
```

Projection includes assignment metadata, `availability`, effective deadline, own `extraAttempts` and a `trainingAvailable=false` capability. It contains neither other recipients nor internal snapshot.

### Input highlights

- Draft input: title 2–120, UUID class, module enum, mode enum, pass score integer 0–100, `maxAttempts` null/positive, ISO opens/due.
- Close/extend/reopen/override/sync reasons: 2–240.
- Extend requires later due. Reopen with expired due requires new future due. Override may set/clear due and add a positive integer number of attempts; at least one change required.
- Wrong input 400, unauthenticated 401, wrong role 403, owned resource not found 404, state/concurrency conflict 409.

## Frontend

- Add teacher nav `任务管理` and route metadata.
- `/teacher/tasks`: premium page intro, state/module/class filters, task rows, create dialog, explicit loading/error/empty/success.
- `/teacher/tasks/:id`: immutable context, version/time/status tiles, recipient list, eligible sync, publish/close/reopen/extend/override dialogs.
- `/assignments/:assignmentId`: student-only task detail and availability. It explains that formal attempt persistence is not available in this child; no direct module link is presented as a formal start.
- Authenticated Home adds a real assignment panel. Guests do not query protected assignment APIs and retain exactly one contextual login action.
- All datetime display uses `Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai'... })`; inputs convert browser local datetime to ISO once in the API form layer.

## Compatibility and rollback

- Existing direct module routes and static dashboard API remain untouched until later children.
- Hiding assignment routes disables new use without deleting published snapshots/recipients.
- Migration is additive; rollback never truncates assignments or audit history.
- Feature has no attempt creation, so later training core can attach with foreign keys without migrating fake results.
