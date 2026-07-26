# Training Persistence Contract

## 1. Scope / Trigger

Use this contract when changing training attempts, checkpoints, events,
idempotency handling, server-side scoring, the learning projection, or teacher
evaluations. Assignment publication, recipient scope, and time/state projection
belong to [`assignment-contract.md`](./assignment-contract.md); this contract
consumes those results but does not redefine them.

## 2. Signatures

### HTTP API

```text
POST /api/student/assignments/:assignmentId/attempts   (Idempotency-Key header)
POST /api/student/practice/:moduleKey/attempts         (Idempotency-Key header)
GET  /api/student/attempts/:attemptId
PUT  /api/student/attempts/:attemptId/checkpoint
POST /api/student/attempts/:attemptId/submit           (Idempotency-Key header)
GET  /api/student/attempts/:attemptId/result

GET  /api/teacher/assignments/:assignmentId/students/:studentId/evaluations
PUT  /api/teacher/assignments/:assignmentId/students/:studentId/evaluation-draft
POST /api/teacher/assignments/:assignmentId/students/:studentId/evaluation-publish
```

Student training routes require role `student`; evaluation routes require role
`teacher`. Both mount under the existing `authenticate` +
`resolveAuthenticatedUser` + `authorize(role)` chain.

### Database

```text
training_attempts(
  id, assignment_id, student_id, class_id_snapshot, module_key, mode,
  attempt_number, status, course_version, scoring_version, course_snapshot,
  checkpoint_version, checkpoint, elapsed_seconds, started_at, last_saved_at,
  submitted_at, automatic_score, passed, score_breakdown, metrics, feedback,
  created_at, updated_at
)
training_events(attempt_id, sequence, client_event_id, kind, payload,
                occurred_at, received_at)
training_idempotency_keys(student_id, operation, idempotency_key, request_hash,
                          attempt_id, result_version, created_at)
teacher_evaluations(id, assignment_id, student_id, version, status,
                    automatic_score_snapshot, previous_final_score, final_score,
                    reason, comment, created_by, supersedes_id, published_at,
                    created_at, updated_at)
```

### Domain

```typescript
type TrainingAttemptStatus = 'in_progress' | 'submitted' | 'abandoned';
type TrainingSource = 'assignment' | 'self_practice';
type IdempotentOperation = 'start' | 'checkpoint' | 'submit';

interface TrainingModuleAdapter {
  moduleKey: TrainingModuleKey;
  scoringVersion: string;
  parseCheckpoint(raw: unknown): unknown;
  projectCourse(snapshot, context): unknown;
  validateTransition(previous, next, context): void; // throws on illegal move
  score(attempt, events, context): TrainingScoreResult;  // gate + 0-100
  projectFeedback(result, context): unknown;             // secrecy applied here
}
```

## 3. Contracts

### Attempt scope and identity

- The server is the authoritative source of learning state. Client local state
  is transient interaction state only; a save is real only after a successful
  server round trip.
- A formal attempt sets `assignment_id`, `class_id_snapshot`, and
  `course_snapshot = NULL` (it resolves the immutable snapshot from the
  assignment). A self-practice attempt sets `assignment_id = NULL`, `mode =
  'practice'`, and stores its own `course_snapshot`. The
  `training_attempts_scope_check` constraint enforces exactly one shape.
- Formal attempt numbering is unique per `(assignment_id, student_id)`;
  self-practice numbering is unique per `(student_id, module_key)`. Numbers are
  allocated under a row lock plus a partial unique index — application-only
  counts are insufficient under concurrency.
- At most one `in_progress` attempt may exist per formal recipient and per
  practice `(student, module)`, enforced by partial unique indexes.

### Start / resume

- Start locks the recipient row (`FOR UPDATE`), gates on server time reusing
  assignment semantics (`now < opensAt` scheduled, `now >= effectiveDueAt`
  locked), and reuses an existing `in_progress` attempt instead of creating a
  duplicate.
- Exam start consumes one attempt number. When
  `attemptNumber > maxAttempts + extraAttempts` and no in-progress attempt is
  resumable, start fails with `ATTEMPT_LIMIT_REACHED`.
- Every start/checkpoint/submit uses a durable `training_idempotency_keys` row
  keyed by `(student_id, operation, idempotency_key)` with a SHA-256
  `request_hash`. A repeat with the same key and hash replays the stored result;
  a same-key/different-hash request is a `409` conflict. Retry durability must
  not depend on a `lastRequestId` column on the attempt row.

### Checkpoint

- Checkpoint runs in a transaction: lock the attempt, dedupe the request by
  idempotency, require `expectedVersion === checkpoint_version` or return
  `CHECKPOINT_CONFLICT` with allowlisted `details.currentVersion`, run
  `adapter.validateTransition`, dedupe events by `client_event_id`, allocate a
  contiguous `sequence`, then atomically bump `checkpoint_version`.
- Saving into a `submitted`, `abandoned`, or time-locked attempt is rejected
  while read access is preserved.
- `checkpoint` and `events` payloads are each bounded to 256 KB; a request
  carries at most 64 events.

### Submit and scoring

- Submit flushes to a known version, then in one transaction runs the adapter
  gate + score, writes immutable result fields (`automatic_score`, `passed`,
  `score_breakdown`, `metrics`, `feedback`, `submitted_at`), and appends a
  `submitted` event. The `training_attempts_result_state_check` constraint keeps
  result columns all-set-or-all-null, and a trigger makes submitted attempts
  immutable.
- Automatic score is computed server-side from controlled checkpoint/events.
  A client-submitted score is never authoritative.
- A repeat submit with the same idempotency key returns the identical stored
  result. Circuit/assembly must pass their completion/safety gate to yield a
  valid result; failed gates still record error events in the breakdown.

### Feedback secrecy

- Practice feedback is fully returned on submit. Exam detail (answers, exact
  error locations, per-item deduction reasons) is withheld while the task is
  open and the student has remaining attempts, and is only revealed once the
  task is closed or attempts are exhausted. Secrecy is enforced in
  `adapter.projectFeedback` using `assignmentStatus` and `remainingAttempts`
  from the feedback context, never in the frontend alone.

### Learning projection

- `learningProjectionService` derives the formal record: best attempt by highest
  `automatic_score`, tie-broken by earliest `submitted_at`; the final score is
  the latest published evaluation's `final_score` or the best automatic score;
  pass state and duration follow the same record. Self-practice history is
  isolated and never affects formal completion, score, or class statistics.

### Adapter registry

- Adapters are keyed by `(moduleKey, scoringVersion)`. The five production
  adapters live in `features/training/adapters/` (structure, circuit, assembly,
  fault, flight) and are registered into `productionTrainingAdapterRegistry` by
  `registerProductionTrainingAdapters()` — an idempotent, guarded call invoked
  from both the training service and the assignments service at module load.
- `require(moduleKey, scoringVersion)` looks up by BOTH keys. A module whose
  registered current version differs from an attempt's stored `scoringVersion`
  (course-version drift) still returns `MODULE_NOT_READY` and performs no
  training writes, so historical attempts never silently re-score under a new
  rule set. Never register a fake adapter to make UI actions appear available;
  a deterministic fake adapter exists only in `*.test-support.ts` for tests.
- Each adapter scores only from the server-stored checkpoint (the minimal
  structured evidence), never from a client-submitted score. `score()` is a pure
  function: same checkpoint + passScore + snapshot ⇒ identical result. Exam
  feedback secrecy is applied inside `projectFeedback` (see above), not the UI.
- `canSubmit` enforces the hard gates: circuit requires every connection plus
  every safety/final checklist item; assembly requires every station of every
  step; structure requires all stages + all answers; fault requires a submitted
  cause and a verified fix; flight requires a completed run. A failed gate is a
  `409 SUBMIT_GATE_FAILED` and yields no result.
- `trainingAvailable` in the student assignment projection is derived from
  `productionTrainingAdapterRegistry.has(moduleKey, scoringVersion)` — never
  hardcoded. It is `true` only when a matching adapter is registered.

### Evaluation persistence

- Evaluations are ownership-scoped through the teacher's assignment. At most one
  `draft` exists per `(assignment_id, student_id)`; published versions are
  immutable (trigger-enforced) and increment `version` with `supersedes_id`
  linkage. `automatic_score_snapshot` is copied from the learning projection and
  never edited. A final score differing from the automatic snapshot requires a
  non-empty `reason`. Students see only the latest published version; drafts are
  invisible to students.
- Publish appends an allowlisted audit summary; it never stores the full
  comment, checkpoint, feedback, or snapshot payload.

## 4. Validation & Error Matrix

| Condition | Status / Error |
|---|---|
| Missing/invalid JWT | `401 UNAUTHORIZED` |
| Student calls teacher API or teacher calls student API | `403 FORBIDDEN` |
| Attempt/assignment/student outside caller scope | `404 NOT_FOUND` |
| Missing or non-UUID `Idempotency-Key` / `clientRequestId` | `400 BAD_REQUEST` |
| Checkpoint or events payload over 256 KB / over 64 events | `400 BAD_REQUEST` |
| Same idempotency key, different request hash | `409 CONFLICT` |
| `expectedVersion` != current | `409 CHECKPOINT_CONFLICT` (+ `currentVersion`) |
| Save/submit into submitted/abandoned/locked attempt | `409` (`ATTEMPT_LOCKED` when time-gated) |
| Start before open / after due / on closed task | `409 ASSIGNMENT_NOT_OPEN` |
| New exam attempt past max + extra | `409 ATTEMPT_LIMIT_REACHED` |
| Module has no registered production adapter | `409 MODULE_NOT_READY` (no writes) |
| Result read before submit | `409 ATTEMPT_NOT_SUBMITTED` |
| Adjust final score without a reason | `400 BAD_REQUEST` |

Only allowlisted scalar `details` (e.g. `currentVersion`) reach the client
envelope; internal state is never serialized into an error.

## 5. Good / Base / Bad Cases

- Good: start an exam once, save several versioned checkpoints, drop the
  connection, resume the same attempt on another device without consuming a new
  number, submit once, and receive a deterministic server score.
- Base: submit a practice attempt repeatedly, each time getting full feedback;
  the formal automatic score stays equal to the highest historical automatic
  score.
- Bad: overwrite a newer checkpoint with a stale version, trust a
  client-submitted score, expose `course_snapshot`/stored checkpoint/internal
  feedback in a projection, register a fake production adapter, or reveal exam
  answers while retries remain.

## 6. Tests Required

- Migration text checks assert additive tables, partial unique indexes,
  result-state check, and the two immutability triggers; no `DROP TABLE/COLUMN`.
- Service tests: formal/self start concurrency, duplicate keys, limit
  exhaustion, in-progress resume, scheduled/overdue/closed gates, cross-student
  404.
- Checkpoint tests: legal save, stale 409 with `currentVersion`, duplicate
  request, duplicate event, contiguous sequence, invalid adapter payload,
  deadline lock.
- Submit tests: gate failure, client-score rejection, deterministic result,
  immutable repeat, exam feedback secrecy, scoring-version mismatch.
- Projection/evaluation tests: best-score tie-break, final score, reason rule,
  draft secrecy, publish history, formal/self isolation.
- API tests: auth/role matrix, error `details` allowlist, malformed idempotency
  key, body limits, and no snapshot/checkpoint/feedback leakage.
- Backend lint, source/script type-check, build, and full Vitest.

## 7. Wrong vs Correct

### Wrong

```typescript
// Retry state on the attempt row — not durable across more than one request.
if (attempt.lastRequestId === clientRequestId) return attempt;
await repository.saveCheckpoint(attemptId, { checkpoint, version: attempt.version + 1 });
```

A second distinct save between retries loses the dedupe, and a blind version
bump silently overwrites a newer checkpoint.

### Correct

```typescript
await withTransaction(async (client) => {
  const attempt = await repository.lockOwnedAttempt(client, studentId, attemptId);
  const replay = await idempotency.find(client, studentId, 'checkpoint', key, hash);
  if (replay) return replay.result;
  if (input.expectedVersion !== attempt.checkpointVersion) {
    throw new ConflictError('训练状态已更新。', 'CHECKPOINT_CONFLICT', {
      currentVersion: attempt.checkpointVersion,
    });
  }
  adapter.validateTransition(attempt.checkpoint, input.checkpoint, context);
  // dedupe events by client_event_id, allocate contiguous sequence,
  // bump checkpoint_version atomically, record the idempotency row.
});
```

Identity and freshness come from the locked server row; retries replay the
durable idempotency record; a stale version is an explicit conflict.
