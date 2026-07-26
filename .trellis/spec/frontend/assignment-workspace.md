# Assignment Workspace Contract

## 1. Scope / Trigger

Use this contract when changing teacher task routes, assignment API DTOs,
assignment dialogs, the authenticated training-center task panel, or the
student task detail page.

## 2. Signatures

```text
/teacher/tasks
/teacher/tasks/:id
/assignments/:assignmentId
```

```typescript
listTeacherAssignments(filters): Promise<TeacherAssignment[]>;
getTeacherAssignment(id): Promise<TeacherAssignmentDetail>;
createAssignmentDraft(input): Promise<TeacherAssignmentDetail>;
listStudentAssignments(): Promise<StudentAssignment[]>;
getStudentAssignment(id): Promise<StudentAssignment>;
```

React Query keys are rooted at `teacher-assignments`, `teacher-assignment`,
`student-assignments`, and `student-assignment`.

## 3. Contracts

- Teacher pages use `TeacherShell`, asymmetric `BentoGrid`, `MetricTile`,
  `ManagementPanel`, `DataRow`, and `FormDialog`; page code must not recreate
  Double-Bezel surfaces or overlay focus handling.
- The list renders service-derived availability, filters, class/module/mode,
  deadline, and recipient count. Draft create/edit converts `datetime-local`
  exactly once to ISO before the API call.
- Detail actions are explicit dialogs. Publish explains immutable fields;
  close/reopen/extend/sync/override require real API mutations and display
  mutation errors in the active dialog.
- Assignment server data stays in React Query. Mutations invalidate the list
  and update/invalidate the detail; assignments are never copied into Zustand.
- The authenticated student home queries assignments only for a student role.
  The guest home performs no protected assignment request and retains exactly
  one contextual `登录并开始` action.
- Student task detail displays authoritative availability, effective deadline,
  attempt policy, and version metadata. While `trainingAvailable=false`, it
  must say `训练记录接入中` and expose no formal start, save, submit, or score
  action. Existing module launchers remain visibly separate self-practice paths.
- All date display uses `Asia/Shanghai`. Desktop and 390px layouts have no page
  horizontal overflow; controls are at least 44px and reduced motion applies to
  teacher entry/dialog animation.

## 4. Validation & Error Matrix

| UI condition | Required state |
|---|---|
| Query pending | Shape-matched loading state |
| Query failure | Contextual error plus retry |
| Empty task list | Honest empty state; no static fallback tasks |
| Mutation failure | Error remains inside the active dialog |
| No active class | Create task action disabled |
| Sync without selection | Submit disabled and explanatory message |
| Guest home | No assignment query and one login action |
| `trainingAvailable=false` | Informational state, no formal training CTA |

## 5. Good / Base / Bad Cases

- Good: create an exam draft, confirm publish, extend the class deadline, sync a
  selected student, add a personal override, close/reopen, then verify the
  recipient's student projection.
- Base: a published task has no recipients or the student has no tasks; render
  a useful empty state without inventing data.
- Bad: reuse a direct module link as “start assignment”, calculate overdue from
  the browser clock, store task DTOs in Zustand, show a toast-only mutation
  error, or add a second guest login button.

## 6. Tests Required

- List page tests cover persisted rows, service-derived status, filters, and
  practice draft creation with `maxAttempts=null`.
- Detail tests cover explicit publish confirmation and keyboard-operable dialog
  close/focus behavior; action integrations cover extend, sync, override,
  close, and reopen.
- Student page tests assert `训练记录接入中` and the absence of formal start,
  save, or submission buttons.
- Home tests cover assignment success/empty/error and the guest single-login
  contract.
- Browser checks cover `1440x1000` and `390x844`, zero horizontal overflow,
  reduced motion, zero console errors, and teacher-to-student visibility.
- Full frontend lint, type-check, build, and Vitest must pass.

## 7. Wrong vs Correct

### Wrong

```tsx
<Button onClick={() => navigate(`/${assignment.moduleKey}`)}>开始任务</Button>
```

This implies the legacy session-only module is a persisted formal assignment.

### Correct

```tsx
{assignment.trainingAvailable ? (
  <FormalAttemptAction />
) : (
  <HonestState>训练记录接入中</HonestState>
)}
```
