# Training Session Controller

## 1. Scope / Trigger

Use this contract when changing the browser-side training client: the training
and evaluation API DTOs (`src/services/trainingApi.ts`), the framework-agnostic
`TrainingSessionController` (`src/features/training/`), or the `ApiError`
contract in `src/services/api.ts`. The server is the sole source of truth for
attempts, checkpoints, scores, and evaluations; this layer only manages the
in-flight interaction and never claims a network failure as saved.

## 2. Signatures

### API client (`src/services/trainingApi.ts`)

```typescript
trainingApi.startAssignment(assignmentId, idempotencyKey): Promise<TrainingAttempt>
trainingApi.startPractice(moduleKey, idempotencyKey): Promise<TrainingAttempt>
trainingApi.getAttempt(attemptId): Promise<TrainingAttempt>
trainingApi.saveCheckpoint(attemptId, input): Promise<SaveCheckpointResult>
trainingApi.submitAttempt(attemptId, idempotencyKey, checkpointVersion): Promise<TrainingResult>
trainingApi.getResult(attemptId): Promise<TrainingResult>

saveEvaluationDraft(assignmentId, studentId, input): Promise<TeacherEvaluation>
publishEvaluation(assignmentId, studentId): Promise<TeacherEvaluation>
listEvaluations(assignmentId, studentId): Promise<TeacherEvaluation[]>
```

Start and submit carry the idempotency key in an `Idempotency-Key` header.
Checkpoint carries `clientRequestId` in the body.

### Error type (`src/services/api.ts`)

```typescript
class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string | number | boolean | null>;
}
```

### Controller (`src/features/training/TrainingSessionController.ts`)

```typescript
type TrainingSessionStatus =
  | 'idle' | 'saving' | 'saved' | 'error'
  | 'conflict' | 'locked' | 'submitting' | 'submitted';

new TrainingSessionController(api?, createUuid?)
controller.subscribe(listener): () => void
controller.getSnapshot(): TrainingSessionSnapshot
controller.startAssignment(assignmentId) / startPractice(moduleKey) / attach(attempt)
controller.queueCheckpoint(checkpoint, elapsedSeconds, events?)
controller.retrySave() / flush() / reload() / submit()
```

## 3. Contracts

- `apiRequest` throws `ApiError` carrying the HTTP status, the server `error`
  code, and the allowlisted `details` object. A 401 still clears the token and
  fires the unauthorized handler before throwing. A non-JSON body degrades to a
  failed envelope instead of crashing the parser.
- The controller is framework-agnostic: a plain subscribe/getSnapshot store with
  no React import. A React screen adapts it through `useSyncExternalStore`; the
  controller itself never imports React, Zustand, or browser persistence.
- Server responses are the only source of a `saved` state. A queued or failed
  save keeps `hasPendingChanges = true` and never masquerades as saved. A
  network failure lives in memory only and is never persisted or labeled saved.
- `startAssignment`/`startPractice` reuse one idempotency key per target for the
  lifetime of the attempt, so a retried start resumes rather than double-counts.
  Concurrent calls for the same target share the in-flight promise.
- `queueCheckpoint` coalesces into a single pending save: it keeps one
  `clientRequestId`, takes the max `elapsedSeconds`, and merges events by
  `clientEventId`. The drain loop sends saves sequentially against the current
  `checkpointVersion`; it never issues overlapping checkpoint requests.
- A stale save surfaces `CHECKPOINT_CONFLICT` as `status: 'conflict'` with the
  server `currentVersion`; the caller must `reload()` before queueing again.
  `ATTEMPT_LOCKED`, `ASSIGNMENT_NOT_OPEN`, and `ATTEMPT_LIMIT_REACHED` surface as
  `status: 'locked'`. Neither state accepts new checkpoints.
- `retrySave` reuses the failed operation's original `clientRequestId` so the
  server dedupes it; it does not mint a new request id.
- `submit` flushes all pending saves first, reuses one submit key, returns the
  cached result on repeat, and refuses to submit while a conflict/locked state
  is unresolved.

## 4. Validation & Error Matrix

| Condition | Controller result |
|---|---|
| `queueCheckpoint` with no attempt | throws `请先开始或恢复训练。` |
| `queueCheckpoint` on submitted/abandoned attempt | throws `训练记录已锁定。` |
| `queueCheckpoint` while conflict/locked | throws `请先重新加载训练记录。` |
| Save returns `CHECKPOINT_CONFLICT` | `status: 'conflict'`, `conflictCurrentVersion` set |
| Save returns `ATTEMPT_LOCKED` / `ASSIGNMENT_NOT_OPEN` / `ATTEMPT_LIMIT_REACHED` | `status: 'locked'` |
| Save returns other error | `status: 'error'`, `retrySave` available |
| `retrySave` with no failed save or non-error state | throws `当前没有可重试的保存请求。` |
| `flush` with a failed/conflict/locked state | rejects with the pending error |

## 5. Good / Base / Bad Cases

- Good: start an attempt, queue several checkpoints during interaction (they
  coalesce), let the sequential drain persist each version, then `submit` after
  a clean flush and render the returned server result.
- Base: a transient network error moves the session to `error`; `retrySave`
  reuses the original request id and resumes the queue without duplicate saves.
- Bad: mint a new `clientRequestId` on retry, run overlapping checkpoint
  requests, show `saved` after a network failure, copy the attempt/checkpoint
  into Zustand or local storage, or trust a client-submitted score.

## 6. Tests Required

- `api.test.ts`: 401 clears the token and fires the handler; `ApiError`
  preserves status, code, and allowlisted details.
- `trainingApi.test.ts`: each operation targets the correct path/method and
  carries the idempotency header or body id.
- `TrainingSessionController.test.ts`: saving/saved/error/conflict/locked/
  submitting/submitted transitions, retry key reuse, queue coalescing/ordering,
  submit-after-flush, and no fake saved state.
- Frontend lint, type-check, build, and full Vitest.

## 7. Wrong vs Correct

### Wrong

```typescript
// New id on retry — the server cannot dedupe, risking a double save.
async retrySave() {
  await this.api.saveCheckpoint(id, { clientRequestId: crypto.randomUUID(), ... });
}
// Optimistic saved state before the server confirms.
this.setSnapshot({ status: 'saved' });
await this.api.saveCheckpoint(...);
```

### Correct

```typescript
// Reuse the failed operation, including its original clientRequestId.
const operation = this.failedSave;
this.failedSave = null;
await this.executeSave(operation);
// 'saved' is set only after the server returns the new checkpoint version.
```

The idempotency key is stable across retries, and `saved` reflects a confirmed
server write — never an in-memory hope.
