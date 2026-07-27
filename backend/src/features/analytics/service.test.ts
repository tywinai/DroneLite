import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../types/errors.js';
import type { AttemptLearningInput } from '../training/types.js';
import { createAnalyticsService } from './service.js';
import type {
  AnalyticsRepository,
  PublishedEvaluationRow,
  RecipientIdentity,
} from './repository.js';

const teacherId = '859769d2-b97e-48e4-a0e4-ceb8dd2de61c';
const assignmentId = '09bca8d7-35a1-49d4-b84d-42eebc7157c3';
const submittedAt = new Date('2026-07-26T10:00:00.000Z');

function recipient(overrides: Partial<RecipientIdentity> & { studentId: string }): RecipientIdentity {
  return {
    name: `学生-${overrides.studentId}`,
    email: `${overrides.studentId}@example.com`,
    studentNumber: null,
    classIdSnapshot: null,
    status: 'active',
    ...overrides,
  };
}

function attempt(overrides: Partial<AttemptLearningInput> & { studentId: string }): AttemptLearningInput {
  return {
    id: `attempt-${overrides.studentId}`,
    assignmentId,
    moduleKey: 'structure',
    attemptNumber: 1,
    status: 'submitted',
    automaticScore: 80,
    elapsedSeconds: 120,
    submittedAt,
    ...overrides,
  };
}

function repositoryMock(overrides: Partial<AnalyticsRepository> = {}): AnalyticsRepository {
  return {
    findOwnedAssignment: vi.fn().mockResolvedValue({ assignmentId, passScore: 60 }),
    listRecipientIdentities: vi.fn().mockResolvedValue([]),
    listAssignmentAttempts: vi.fn().mockResolvedValue([]),
    listAssignmentPublishedEvaluations: vi.fn().mockResolvedValue([]),
    teacherOverview: vi.fn().mockResolvedValue({
      classCount: 0,
      studentCount: 0,
      publishedAssignments: 0,
      closedAssignments: 0,
    }),
    ...overrides,
  };
}

describe('analyticsService.assignmentResults', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes state distribution, average final score and pass rate per submitted student', async () => {
    // pass (80), fail (40), in-progress (no submission), not-started (no attempt).
    const recipients = [
      recipient({ studentId: 'pass' }),
      recipient({ studentId: 'fail' }),
      recipient({ studentId: 'inprog' }),
      recipient({ studentId: 'none' }),
    ];
    const attempts: AttemptLearningInput[] = [
      attempt({ studentId: 'pass', automaticScore: 80, elapsedSeconds: 100 }),
      attempt({ studentId: 'fail', automaticScore: 40, elapsedSeconds: 200 }),
      attempt({ studentId: 'inprog', status: 'in_progress', automaticScore: null, submittedAt: null }),
    ];
    const service = createAnalyticsService(
      repositoryMock({
        listRecipientIdentities: vi.fn().mockResolvedValue(recipients),
        listAssignmentAttempts: vi.fn().mockResolvedValue(attempts),
      })
    );

    const result = await service.assignmentResults(teacherId, assignmentId);

    expect(result.recipientCount).toBe(4);
    expect(result.notStarted).toBe(1);
    expect(result.inProgress).toBe(1);
    expect(result.submitted).toBe(2);
    expect(result.passed).toBe(1);
    expect(result.failed).toBe(1);
    // averageFinalScore only over submitted students: (80 + 40) / 2.
    expect(result.averageFinalScore).toBe(60);
    // passRate over submitted students only: 1 of 2.
    expect(result.passRate).toBe(50);
  });

  it('keeps per-student rows consistent with the projection and counts published evaluations', async () => {
    const recipients = [recipient({ studentId: 'pass' })];
    const attempts = [attempt({ studentId: 'pass', automaticScore: 72, elapsedSeconds: 150 })];
    const evaluations: PublishedEvaluationRow[] = [
      {
        assignmentId,
        studentId: 'pass',
        version: 1,
        automaticScoreSnapshot: 72,
        finalScore: 88,
        reason: '过程分调整',
        comment: '不错',
        publishedAt: new Date('2026-07-26T12:00:00.000Z'),
      },
    ];
    const service = createAnalyticsService(
      repositoryMock({
        listRecipientIdentities: vi.fn().mockResolvedValue(recipients),
        listAssignmentAttempts: vi.fn().mockResolvedValue(attempts),
        listAssignmentPublishedEvaluations: vi.fn().mockResolvedValue(evaluations),
      })
    );

    const result = await service.assignmentResults(teacherId, assignmentId);
    const row = result.students[0];

    expect(row.bestAutomaticScore).toBe(72);
    // final score follows the published evaluation, not the automatic score.
    expect(row.finalScore).toBe(88);
    expect(row.passed).toBe(true);
    expect(row.durationSeconds).toBe(150);
    expect(row.hasPublishedEvaluation).toBe(true);
    expect(result.evaluated).toBe(1);
    expect(result.averageFinalScore).toBe(88);
  });

  it('returns null averages when no student has submitted', async () => {
    const service = createAnalyticsService(
      repositoryMock({
        listRecipientIdentities: vi.fn().mockResolvedValue([recipient({ studentId: 'none' })]),
      })
    );

    const result = await service.assignmentResults(teacherId, assignmentId);

    expect(result.submitted).toBe(0);
    expect(result.averageFinalScore).toBeNull();
    expect(result.passRate).toBeNull();
  });

  it('throws NotFound for an assignment the teacher does not own, before loading any results', async () => {
    const listRecipientIdentities = vi.fn();
    const service = createAnalyticsService(
      repositoryMock({
        findOwnedAssignment: vi.fn().mockResolvedValue(null),
        listRecipientIdentities,
      })
    );

    await expect(service.assignmentResults(teacherId, assignmentId)).rejects.toBeInstanceOf(
      NotFoundError
    );
    // ownership is checked first; no recipient/attempt data is fetched for a foreign task.
    expect(listRecipientIdentities).not.toHaveBeenCalled();
  });
});
