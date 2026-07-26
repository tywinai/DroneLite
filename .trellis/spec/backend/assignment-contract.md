# Single-Module Assignment Contract

## 1. Scope / Trigger

Use this contract when changing assignment persistence, teacher assignment APIs,
recipient synchronization, assignment time/state projection, or the student
assignment projection. Attempts, checkpoints, scores, and evaluations are not
part of this contract.

## 2. Signatures

### HTTP API

```text
GET/POST  /api/teacher/assignments
GET/PATCH /api/teacher/assignments/:assignmentId
POST      /api/teacher/assignments/:assignmentId/publish
POST      /api/teacher/assignments/:assignmentId/close
POST      /api/teacher/assignments/:assignmentId/reopen
POST      /api/teacher/assignments/:assignmentId/extend
POST      /api/teacher/assignments/:assignmentId/recipients
POST      /api/teacher/assignments/:assignmentId/students/:studentId/override

GET       /api/student/assignments
GET       /api/student/assignments/:assignmentId
```

### Database

```text
assignments(
  id, teacher_id, class_id, title, module_key, mode, status, pass_score,
  max_attempts, opens_at, due_at, course_version, scoring_version,
  course_snapshot, published_at, closed_at, created_at, updated_at
)

assignment_recipients(
  assignment_id, student_id, class_id_snapshot, due_at_override,
  extra_attempts, created_at, updated_at
)
```

### Domain

```typescript
type TrainingModuleKey = 'structure' | 'circuit' | 'assembly' | 'fault' | 'flight';
type AssignmentStatus = 'draft' | 'published' | 'closed';
type Availability = 'draft' | 'scheduled' | 'open' | 'overdue' | 'closed';
```

## 3. Contracts

- One assignment references exactly one training module and one teacher-owned
  class. Identity always comes from the verified JWT; no request accepts
  `teacherId` as an authorization source.
- Practice assignments store `max_attempts = NULL`. Exam assignments store a
  positive integer. `due_at` is strictly later than `opens_at`.
- Publish locks and re-reads the owned row with `SELECT ... FOR UPDATE`. It
  deep-clones `moduleSnapshots[moduleKey].content`, requires a non-empty top-level
  `version`, stores the full JSONB snapshot plus the reserved scoring version,
  and inserts the class's current active students.
- Repeated publish of an already-published row returns the same assignment and
  creates no recipients or audit event. A closed assignment uses reopen, never
  publish.
- Persistent state is `draft -> published <-> closed`. Availability is derived
  by the service. For published assignments, `now < opensAt` is scheduled,
  `now >= effectiveDueAt` is overdue, and the interval between is open.
- Recipient history is keyed by `(assignment_id, student_id)`. Moving or
  deactivating a student does not delete the recipient. New students require an
  explicit, idempotent sync action.
- Whole-class extension only moves `due_at` later. Recipient overrides may set
  or clear a future deadline; only exams may accumulate positive extra attempts.
- Ordinary assignment SELECT projections do not read `course_snapshot`.
  Student responses contain only their recipient projection and never include
  snapshot content, answers, another recipient, teacher ownership, or audit data.
- Audit payloads use explicit summaries. Snapshot JSON, credentials, JWTs, and
  arbitrary request bodies are forbidden in `audit_events`.

## 4. Validation & Error Matrix

| Condition | Status / Error |
|---|---|
| Missing/invalid JWT | `401 UNAUTHORIZED` |
| Student calls teacher API or teacher calls student API | `403 FORBIDDEN` |
| Assignment/class/recipient is outside teacher scope | `404 NOT_FOUND` |
| Student is not an assignment recipient | `404 NOT_FOUND` |
| Invalid module, mode, UUID, score, attempts, reason, or time input | `400 BAD_REQUEST` |
| Archived class create/publish/sync | `400 BAD_REQUEST` |
| Edit after publish or illegal state transition | `409 CONFLICT` |
| Extend without a later deadline | `400 BAD_REQUEST` |
| Reopen an overdue task without a future deadline | `400 BAD_REQUEST` |
| Add attempts to practice assignment | `400 BAD_REQUEST` |
| `now === effectiveDueAt` | availability `overdue` |

## 5. Good / Base / Bad Cases

- Good: publish a draft once, freeze versioned content, snapshot the active
  class roster, explicitly sync a later student, and preserve both recipients
  if either student later changes class.
- Base: publish a class with zero active students; the task is valid and a later
  explicit sync can add eligible students.
- Bad: join student assignments only through `users.class_id`, read browser time
  as authoritative, return `course_snapshot`, silently auto-add new students, or
  append arbitrary request JSON to the audit table.

## 6. Tests Required

- Migration checks cover empty and 001-003 upgrade databases, repeated migrate,
  constraint rejection, and repeated seed.
- Availability tests assert open-time equality is open and due-time equality is
  overdue.
- Service tests assert row-lock publish, duplicate publish idempotency, archived
  class rejection, state transitions, later-only extension, overdue reopen,
  sync idempotency, deadline override, and cumulative exam attempts.
- API tests assert authentication/role boundaries, cross-teacher 404 behavior,
  invalid draft input, and student response leakage protection.
- Full backend lint, source/script type-check, build, and Vitest must pass.

## 7. Wrong vs Correct

### Wrong

```typescript
const assignment = await repository.findTeacher(id, teacherId);
if (assignment.status === 'draft') await repository.publish(id, snapshot);
```

The status can change between the read and write, duplicating audit/recipient
work under concurrent requests.

### Correct

```typescript
await withTransaction(async (client) => {
  const assignment = await repository.findTeacherForUpdate(client, id, teacherId);
  if (assignment?.status === 'published') return;
  // Recheck class state, store the immutable snapshot, insert recipients, audit.
});
```
