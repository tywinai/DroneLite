# Teacher Analytics Contract

## 1. Scope / Trigger

Use this contract when changing the teacher-facing analytics feature: the
dashboard overview counts, the per-assignment result distribution, or the
per-student learning profile. This feature is **read-only aggregation** — it
never writes attempts, checkpoints, scores, or evaluations. It consumes the
pure `projectAssignmentLearning` / `projectSelfPracticeLearning` from
[`training-persistence-contract.md`](./training-persistence-contract.md) so
every figure it reports is identical to the figure the student sees; it must
never recompute scores independently.

## 2. Signatures

### HTTP API

```text
GET /api/teacher/overview
GET /api/teacher/assignments/:assignmentId/results
GET /api/teacher/students/:studentId/profile
```

All three mount under `/api/teacher` behind `authenticate` +
`resolveAuthenticatedUser` + `authorize('teacher')`.

### Service

```text
analyticsService.teacherOverview(teacherId): Promise<TeacherOverview>
analyticsService.assignmentResults(teacherId, assignmentId): Promise<AssignmentResultDistribution>
analyticsService.studentProfile(teacherId, studentId): Promise<StudentProfile>
```

`createAnalyticsService(repository?)` injects the repository for testing; the
default binds `analyticsRepository`.

## 3. Ownership & Isolation

Every query is teacher-scoped in the repository via a `JOIN ... WHERE
teacher_id = $n` (assignments) or `JOIN classes c ... WHERE c.teacher_id = $n`
(students). Ownership is verified **first**, before any history is loaded:

- `assignmentResults` calls `findOwnedAssignment`; a foreign or non-existent
  assignment throws `NotFoundError` (404) — the existence of another teacher's
  task is never revealed.
- `studentProfile` calls `findOwnedStudent`; a student outside the teacher's
  classes throws `NotFoundError` (404) before any attempt/evaluation query runs.

A student (or any non-teacher) receives 403 from `authorize('teacher')`; an
unauthenticated request receives 401.

## 4. Projection Consistency

The result distribution and student profile group raw attempts / published
evaluations per (assignment, student) and feed them through
`projectAssignmentLearning`, so `attemptCount`, `submittedCount`,
`bestAutomaticScore`, `finalScore`, `passed`, and `durationSeconds` match the
student-side and assignment-detail views exactly. `finalScore` follows the
latest published evaluation when present, otherwise the best automatic score.
Self-practice aggregates come from `projectSelfPracticeLearning`.

Distribution aggregates are derived from the per-student rows, not queried
separately, so they can never drift from the rows they summarise:

- `notStarted` = attemptCount 0; `inProgress` = attempts but no submission;
  `submitted` = submittedCount > 0.
- `averageFinalScore` and `passRate` are computed over **submitted** students
  only; both are `null` when no student has submitted.

## 5. Confidentiality Boundary

Responses expose only projected figures. They must never include
`course_snapshot` / `courseSnapshot`, stored checkpoints, or internal scorer
`feedback` / `detail` — the same withholding boundary as
[`training-persistence-contract.md`](./training-persistence-contract.md). The
`app.test.ts` suite asserts the assignment-results and student-profile
responses do not match `/checkpoint|courseSnapshot|course_snapshot|feedback|detail/`.

## 6. Response Shapes

```text
TeacherOverview = { classCount, studentCount, publishedAssignments, closedAssignments }

AssignmentResultDistribution = {
  assignmentId, recipientCount, notStarted, inProgress, submitted,
  passed, failed, evaluated, averageFinalScore, passRate,
  students: StudentResultRow[]
}
StudentResultRow = {
  studentId, name, email, studentNumber, status,
  attemptCount, submittedCount, bestAutomaticScore, finalScore,
  passed, durationSeconds, hasPublishedEvaluation
}

StudentProfile = {
  student: { studentId, name, email, studentNumber, status, className },
  formalHistory: StudentAssignmentResultRow[],
  selfPractice: StudentSelfPracticeRow[],
  evaluations: StudentEvaluationVersion[]
}
```

## 7. Consumers

- `/api/teacher/assignments/:id/results` → `AssignmentResultsPanel` on the
  teacher assignment detail page (distribution grid + per-student rows, each
  linking to the student detail page and opening the evaluation dialog).
- `/api/teacher/students/:studentId/profile` → `TeacherStudentDetailPage`.
- `/api/teacher/overview` is available but the teacher dashboard currently
  derives its metrics from class/assignment queries directly; wiring it in is
  optional and carries no user-visible change.
