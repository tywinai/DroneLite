import type { PoolClient } from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../types/errors.js';
import { TrainingAdapterRegistry } from './adapter.js';
import { createFakeTrainingAdapter } from './fakeAdapter.test-support.js';
import type { TrainingRepository } from './repository.js';
import { createTrainingService } from './service.js';
import type { FormalAttemptContext, OwnedAttempt, TrainingAttemptRecord } from './types.js';

const studentId = 'c999ef7c-98ba-43e9-a0ef-3264d9930110';
const assignmentId = '09bca8d7-35a1-49d4-b84d-42eebc7157c3';
const attemptId = 'ad06db87-b0b8-4e90-8b0d-1a2ad32858a9';
const classId = 'f0ac6b08-49cf-48ed-a911-d20fd708bf4d';
const requestId = 'd3f5ebf1-4aca-4fe8-a677-1041543ba54c';

const now = new Date('2026-07-26T09:00:00.000Z');
const courseSnapshot = { version: 'fake-course-v1', title: '测试课程' };

const formalContext: FormalAttemptContext = {
  assignmentId,
  studentId,
  classIdSnapshot: classId,
  studentStatus: 'active',
  moduleKey: 'structure',
  mode: 'exam',
  assignmentStatus: 'published',
  passScore: 80,
  maxAttempts: 2,
  extraAttempts: 0,
  opensAt: new Date('2026-07-26T08:00:00.000Z'),
  dueAt: new Date('2026-07-27T08:00:00.000Z'),
  dueAtOverride: null,
  courseVersion: 'fake-course-v1',
  scoringVersion: 'fake-structure-v1',
  courseSnapshot,
};

const attemptRecord: TrainingAttemptRecord = {
  id: attemptId,
  assignmentId,
  studentId,
  classIdSnapshot: classId,
  moduleKey: 'structure',
  mode: 'exam',
  attemptNumber: 1,
  status: 'in_progress',
  courseVersion: 'fake-course-v1',
  scoringVersion: 'fake-structure-v1',
  courseSnapshot: null,
  checkpointVersion: 0,
  checkpoint: { progress: 0, ready: false },
  elapsedSeconds: 0,
  startedAt: now,
  lastSavedAt: now,
  submittedAt: null,
  automaticScore: null,
  passed: null,
  scoreBreakdown: null,
  metrics: null,
  feedback: null,
  createdAt: now,
  updatedAt: now,
};

function ownedAttempt(overrides: Partial<OwnedAttempt> = {}): OwnedAttempt {
  return {
    ...attemptRecord,
    assignmentStatus: 'published',
    passScore: 80,
    maxAttempts: 2,
    extraAttempts: 0,
    opensAt: formalContext.opensAt,
    dueAt: formalContext.dueAt,
    dueAtOverride: null,
    resolvedCourseSnapshot: courseSnapshot,
    ...overrides,
  };
}

function repositoryMocks() {
  return {
    findFormalContextForUpdate: vi.fn(),
    lockActiveStudentForPractice: vi.fn(),
    findIdempotencyForUpdate: vi.fn(),
    insertIdempotency: vi.fn(),
    findInProgressFormal: vi.fn(),
    findInProgressPractice: vi.fn(),
    nextFormalAttemptNumber: vi.fn(),
    nextPracticeAttemptNumber: vi.fn(),
    createAttempt: vi.fn(),
    findOwnedWithClient: vi.fn(),
    findOwnedForUpdate: vi.fn(),
    findOwned: vi.fn(),
    listExistingEventIds: vi.fn(),
    nextEventSequence: vi.fn(),
    insertEvents: vi.fn(),
    updateCheckpoint: vi.fn(),
    submitAttempt: vi.fn(),
    listAttemptsForProjectionWithClient: vi.fn(),
    listAttemptsForProjection: vi.fn(),
    listSelfPracticeForProjection: vi.fn(),
  };
}

describe('trainingService', () => {
  const repository = repositoryMocks();
  const projection = {
    getAssignmentProjection: vi.fn(),
    getAssignmentProjectionWithClient: vi.fn(),
  };
  const transaction = async <T>(run: (client: PoolClient) => Promise<T>) => run({} as PoolClient);
  const registry = new TrainingAdapterRegistry([createFakeTrainingAdapter()]);
  const service = createTrainingService({
    repository: repository as unknown as TrainingRepository,
    registry,
    projection,
    transaction,
    now: () => now,
    uuid: () => '9e046e14-903b-4a87-86bb-93d87a54a7aa',
  });

  beforeEach(() => {
    for (const mock of Object.values(repository)) mock.mockReset();
    projection.getAssignmentProjection.mockReset();
    projection.getAssignmentProjectionWithClient.mockReset();
    repository.findFormalContextForUpdate.mockResolvedValue(formalContext);
    repository.findIdempotencyForUpdate.mockResolvedValue(null);
    repository.findInProgressFormal.mockResolvedValue(null);
    repository.nextFormalAttemptNumber.mockResolvedValue(1);
    repository.createAttempt.mockResolvedValue(attemptRecord);
    repository.insertIdempotency.mockResolvedValue(undefined);
    projection.getAssignmentProjection.mockResolvedValue({
      finalScore: 92,
      passed: true,
      latestPublishedEvaluation: null,
    });
    projection.getAssignmentProjectionWithClient.mockResolvedValue({
      finalScore: 92,
      passed: true,
      latestPublishedEvaluation: null,
    });
  });

  it('creates one formal attempt and persists the completed start key', async () => {
    const result = await service.startFormal(studentId, assignmentId, requestId);

    expect(result).toMatchObject({
      id: attemptId,
      source: 'assignment',
      checkpointVersion: 0,
      checkpoint: { progress: 0, ready: false },
    });
    expect(repository.createAttempt).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ attemptNumber: 1, courseSnapshot: null })
    );
    expect(repository.insertIdempotency).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        operation: 'start',
        idempotencyKey: requestId,
        attemptId,
      })
    );
  });

  it('resumes an in-progress attempt without consuming another exam attempt', async () => {
    repository.findInProgressFormal.mockResolvedValue(attemptRecord);

    const result = await service.startFormal(studentId, assignmentId, requestId);

    expect(result.id).toBe(attemptId);
    expect(repository.nextFormalAttemptNumber).not.toHaveBeenCalled();
    expect(repository.createAttempt).not.toHaveBeenCalled();
  });

  it('rejects an exhausted exam before creating a record', async () => {
    repository.nextFormalAttemptNumber.mockResolvedValue(3);

    const error = await service
      .startFormal(studentId, assignmentId, requestId)
      .catch((reason: unknown) => reason);

    expect(error).toMatchObject({ code: 'ATTEMPT_LIMIT_REACHED' });
    expect(repository.createAttempt).not.toHaveBeenCalled();
  });

  it.each([
    ['scheduled', { opensAt: new Date('2026-07-26T10:00:00.000Z') }],
    ['overdue', { dueAt: now }],
    ['closed', { assignmentStatus: 'closed' as const }],
  ])('rejects a %s formal assignment using server time', async (_label, overrides) => {
    repository.findFormalContextForUpdate.mockResolvedValue({
      ...formalContext,
      ...overrides,
    });

    await expect(service.startFormal(studentId, assignmentId, requestId)).rejects.toMatchObject({
      code: 'ASSIGNMENT_NOT_OPEN',
    });
    expect(repository.createAttempt).not.toHaveBeenCalled();
  });

  it('does not write when the production registry has no module adapter', async () => {
    const unavailable = createTrainingService({
      repository: repository as unknown as TrainingRepository,
      registry: new TrainingAdapterRegistry(),
      projection,
      transaction,
      now: () => now,
    });

    const error = await unavailable
      .startFormal(studentId, assignmentId, requestId)
      .catch((reason: unknown) => reason);

    expect(error).toMatchObject({ code: 'MODULE_NOT_READY' });
    expect(repository.findIdempotencyForUpdate).not.toHaveBeenCalled();
    expect(repository.createAttempt).not.toHaveBeenCalled();
  });

  it('creates self-practice with an immutable full course snapshot', async () => {
    const practiceAttempt: TrainingAttemptRecord = {
      ...attemptRecord,
      assignmentId: null,
      classIdSnapshot: classId,
      mode: 'practice',
      courseSnapshot,
    };
    repository.lockActiveStudentForPractice.mockResolvedValue({ classId });
    repository.findInProgressPractice.mockResolvedValue(null);
    repository.nextPracticeAttemptNumber.mockResolvedValue(1);
    repository.createAttempt.mockResolvedValue(practiceAttempt);

    const result = await service.startPractice(studentId, 'structure', requestId);

    expect(result).toMatchObject({ source: 'self_practice', attemptNumber: 1 });
    expect(repository.createAttempt).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        assignmentId: null,
        mode: 'practice',
        courseSnapshot,
      })
    );
  });

  it('returns an allowlisted current version on checkpoint conflict', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt({ checkpointVersion: 4 }));

    const error = await service
      .saveCheckpoint(studentId, attemptId, {
        expectedVersion: 3,
        clientRequestId: requestId,
        elapsedSeconds: 20,
        checkpoint: { progress: 40, ready: false },
        events: [],
      })
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      code: 'CHECKPOINT_CONFLICT',
      details: { currentVersion: 4 },
    });
    expect(repository.updateCheckpoint).not.toHaveBeenCalled();
  });

  it('deduplicates event ids and atomically advances a checkpoint version', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt());
    repository.listExistingEventIds.mockResolvedValue(
      new Set(['6d005201-bd89-4421-b61c-6e36ded0bd24'])
    );
    repository.nextEventSequence.mockResolvedValue(7);
    repository.updateCheckpoint.mockResolvedValue({
      checkpointVersion: 1,
      lastSavedAt: new Date('2026-07-26T09:01:00.000Z'),
    });

    const result = await service.saveCheckpoint(studentId, attemptId, {
      expectedVersion: 0,
      clientRequestId: requestId,
      elapsedSeconds: 60,
      checkpoint: { progress: 60, ready: false },
      events: [
        {
          clientEventId: '6d005201-bd89-4421-b61c-6e36ded0bd24',
          kind: 'action',
          payload: { action: 'existing' },
          occurredAt: now.toISOString(),
        },
        {
          clientEventId: '19a7b650-9840-49df-a8c5-1ca1d7785cb3',
          kind: 'stage_completed',
          payload: { stage: 'one' },
          occurredAt: now.toISOString(),
        },
      ],
    });

    expect(result.checkpointVersion).toBe(1);
    expect(repository.insertEvents).toHaveBeenCalledWith(expect.anything(), attemptId, 7, [
      expect.objectContaining({ clientEventId: '19a7b650-9840-49df-a8c5-1ca1d7785cb3' }),
    ]);
    expect(repository.updateCheckpoint).toHaveBeenCalledWith(
      expect.anything(),
      attemptId,
      { progress: 60, ready: false },
      60
    );
  });

  it('rejects invalid adapter checkpoint data before any update', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt());

    await expect(
      service.saveCheckpoint(studentId, attemptId, {
        expectedVersion: 0,
        clientRequestId: requestId,
        elapsedSeconds: 10,
        checkpoint: { progress: 'invalid', ready: false },
        events: [],
      })
    ).rejects.toBeTruthy();
    expect(repository.updateCheckpoint).not.toHaveBeenCalled();
    expect(repository.insertIdempotency).not.toHaveBeenCalled();
  });

  it('locks checkpoint writes at the effective due time', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt({ dueAt: now }));

    await expect(
      service.saveCheckpoint(studentId, attemptId, {
        expectedVersion: 0,
        clientRequestId: requestId,
        elapsedSeconds: 10,
        checkpoint: { progress: 10, ready: false },
        events: [],
      })
    ).rejects.toMatchObject({ code: 'ATTEMPT_LOCKED' });
    expect(repository.updateCheckpoint).not.toHaveBeenCalled();
  });

  it('returns a completed checkpoint request without incrementing again', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt({ checkpointVersion: 2 }));
    const input = {
      expectedVersion: 0,
      clientRequestId: requestId,
      elapsedSeconds: 60,
      checkpoint: { progress: 60, ready: false },
      events: [],
    };
    const firstService = createTrainingService({
      repository: repository as unknown as TrainingRepository,
      registry,
      projection,
      transaction,
      now: () => now,
    });
    const { requestHash } = await import('./hash.js');
    repository.findIdempotencyForUpdate.mockResolvedValue({
      studentId,
      operation: 'checkpoint',
      idempotencyKey: requestId,
      requestHash: requestHash({ attemptId, ...input }),
      attemptId,
      resultVersion: 1,
      createdAt: now,
    });

    const result = await firstService.saveCheckpoint(studentId, attemptId, input);

    expect(result.checkpointVersion).toBe(1);
    expect(repository.updateCheckpoint).not.toHaveBeenCalled();
  });

  it('scores on the server, appends one submitted event and hides exam answers', async () => {
    const submitted = ownedAttempt({
      status: 'submitted',
      checkpointVersion: 1,
      checkpoint: { progress: 92, ready: true },
      elapsedSeconds: 120,
      submittedAt: now,
      automaticScore: 92,
      passed: true,
      scoreBreakdown: { completion: 92 },
      metrics: { progress: 92 },
      feedback: { summary: '已通过', answers: ['仅在允许时公开'] },
    });
    repository.findOwnedForUpdate.mockResolvedValue(
      ownedAttempt({
        checkpointVersion: 1,
        checkpoint: { progress: 92, ready: true },
        elapsedSeconds: 120,
      })
    );
    repository.nextEventSequence.mockResolvedValue(3);
    repository.findOwnedWithClient.mockResolvedValue(submitted);

    const result = await service.submit(studentId, attemptId, requestId, {
      checkpointVersion: 1,
    });

    expect(repository.submitAttempt).toHaveBeenCalledWith(
      expect.anything(),
      attemptId,
      expect.objectContaining({ automaticScore: 92, passed: true })
    );
    expect(repository.insertEvents).toHaveBeenCalledWith(expect.anything(), attemptId, 3, [
      expect.objectContaining({ kind: 'submitted' }),
    ]);
    expect(result.feedback).toEqual({ summary: '已通过' });
  });

  it('rejects submission until the adapter gate is satisfied', async () => {
    repository.findOwnedForUpdate.mockResolvedValue(ownedAttempt());

    await expect(
      service.submit(studentId, attemptId, requestId, { checkpointVersion: 0 })
    ).rejects.toMatchObject({ code: 'SUBMIT_GATE_FAILED' });
    expect(repository.submitAttempt).not.toHaveBeenCalled();
    expect(repository.insertEvents).not.toHaveBeenCalled();
  });

  it('returns the same immutable submitted result for a different submit key', async () => {
    const submitted = ownedAttempt({
      status: 'submitted',
      checkpoint: { progress: 92, ready: true },
      submittedAt: now,
      automaticScore: 92,
      passed: true,
      scoreBreakdown: { completion: 92 },
      metrics: { progress: 92 },
      feedback: { summary: '已通过', answers: ['仅在允许时公开'] },
    });
    repository.findOwnedForUpdate.mockResolvedValue(submitted);

    const replay = await service.submit(studentId, attemptId, requestId, {
      checkpointVersion: 999,
    });

    expect(replay.automaticScore).toBe(92);
    expect(repository.submitAttempt).not.toHaveBeenCalled();
    expect(repository.insertEvents).not.toHaveBeenCalled();
    expect(repository.insertIdempotency).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ operation: 'submit', attemptId })
    );
  });

  it('hides another student attempt behind not found', async () => {
    repository.findOwned.mockResolvedValue(null);

    await expect(service.getAttempt(studentId, attemptId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
