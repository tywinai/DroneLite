import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api';
import type {
  SaveCheckpointResult,
  TrainingApiOperations,
  TrainingAttempt,
  TrainingEventInput,
  TrainingResult,
} from '../../services/trainingApi';
import { TrainingSessionController } from './TrainingSessionController';

const attempt: TrainingAttempt = {
  id: 'ad06db87-b0b8-4e90-8b0d-1a2ad32858a9',
  assignmentId: '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
  source: 'assignment',
  moduleKey: 'structure',
  mode: 'exam',
  attemptNumber: 1,
  status: 'in_progress',
  courseVersion: 'fake-course-v1',
  scoringVersion: 'fake-structure-v1',
  checkpointVersion: 0,
  checkpoint: { progress: 0 },
  elapsedSeconds: 0,
  startedAt: '2026-07-26T09:00:00.000Z',
  lastSavedAt: '2026-07-26T09:00:00.000Z',
  submittedAt: null,
  course: { title: '测试课程' },
};

const result: TrainingResult = {
  attemptId: attempt.id,
  assignmentId: attempt.assignmentId,
  source: 'assignment',
  moduleKey: 'structure',
  mode: 'exam',
  attemptNumber: 1,
  checkpointVersion: 1,
  elapsedSeconds: 60,
  submittedAt: '2026-07-26T09:02:00.000Z',
  automaticScore: 90,
  finalScore: 90,
  passed: true,
  scoreBreakdown: { completion: 90 },
  metrics: { progress: 90 },
  feedback: { summary: '已通过' },
  publishedEvaluation: null,
};

function event(id: string, stage: string): TrainingEventInput {
  return {
    clientEventId: id,
    kind: 'stage_completed',
    payload: { stage },
    occurredAt: '2026-07-26T09:01:00.000Z',
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function apiMocks(): TrainingApiOperations {
  return {
    startAssignment: vi.fn(),
    startPractice: vi.fn(),
    getAttempt: vi.fn(),
    saveCheckpoint: vi.fn(),
    submitAttempt: vi.fn(),
    getResult: vi.fn(),
  };
}

describe('TrainingSessionController', () => {
  let api: TrainingApiOperations;
  let uuidIndex: number;
  let controller: TrainingSessionController;

  beforeEach(() => {
    api = apiMocks();
    uuidIndex = 0;
    controller = new TrainingSessionController(api, () => `request-${++uuidIndex}`);
    controller.attach(attempt);
  });

  it('serializes saves and replaces only the unsent checkpoint while merging events', async () => {
    const first = deferred<SaveCheckpointResult>();
    vi.mocked(api.saveCheckpoint).mockReturnValueOnce(first.promise).mockResolvedValueOnce({
      attemptId: attempt.id,
      checkpointVersion: 2,
      lastSavedAt: '2026-07-26T09:02:00.000Z',
    });

    controller.queueCheckpoint({ progress: 20 }, 20, [event('event-1', 'one')]);
    await vi.waitFor(() => expect(api.saveCheckpoint).toHaveBeenCalledTimes(1));
    controller.queueCheckpoint({ progress: 40 }, 40, [event('event-2', 'two')]);
    controller.queueCheckpoint({ progress: 60 }, 60, [event('event-3', 'three')]);
    first.resolve({
      attemptId: attempt.id,
      checkpointVersion: 1,
      lastSavedAt: '2026-07-26T09:01:00.000Z',
    });

    await controller.flush();

    expect(api.saveCheckpoint).toHaveBeenCalledTimes(2);
    expect(vi.mocked(api.saveCheckpoint).mock.calls[1][1]).toMatchObject({
      expectedVersion: 1,
      checkpoint: { progress: 60 },
      elapsedSeconds: 60,
      events: [
        expect.objectContaining({ clientEventId: 'event-2' }),
        expect.objectContaining({ clientEventId: 'event-3' }),
      ],
    });
    expect(controller.getSnapshot()).toMatchObject({
      status: 'saved',
      hasPendingChanges: false,
      attempt: { checkpointVersion: 2, checkpoint: { progress: 60 } },
    });
  });

  it('keeps the exact failed save payload for an explicit retry', async () => {
    vi.mocked(api.saveCheckpoint)
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({
        attemptId: attempt.id,
        checkpointVersion: 1,
        lastSavedAt: '2026-07-26T09:01:00.000Z',
      });

    controller.queueCheckpoint({ progress: 30 }, 30);
    await vi.waitFor(() => expect(controller.getSnapshot().status).toBe('error'));
    const firstInput = vi.mocked(api.saveCheckpoint).mock.calls[0][1];

    await controller.retrySave();

    expect(vi.mocked(api.saveCheckpoint).mock.calls[1][1]).toEqual(firstInput);
    expect(controller.getSnapshot()).toMatchObject({
      status: 'saved',
      hasPendingChanges: false,
    });
  });

  it('enters conflict without claiming saved and requires a reload', async () => {
    vi.mocked(api.saveCheckpoint).mockRejectedValueOnce(
      new ApiError('训练状态已更新。', 409, 'CHECKPOINT_CONFLICT', {
        currentVersion: 4,
      })
    );
    vi.mocked(api.getAttempt).mockResolvedValue({
      ...attempt,
      checkpointVersion: 4,
      checkpoint: { progress: 80 },
    });

    controller.queueCheckpoint({ progress: 30 }, 30);
    await vi.waitFor(() => expect(controller.getSnapshot().status).toBe('conflict'));

    expect(controller.getSnapshot()).toMatchObject({
      status: 'conflict',
      conflictCurrentVersion: 4,
      hasPendingChanges: true,
    });
    await expect(controller.flush()).rejects.toThrow('训练状态已更新');

    await controller.reload();
    expect(controller.getSnapshot()).toMatchObject({
      status: 'saved',
      conflictCurrentVersion: null,
      hasPendingChanges: false,
      attempt: { checkpointVersion: 4 },
    });
  });

  it('flushes the current checkpoint before submitting', async () => {
    const order: string[] = [];
    vi.mocked(api.saveCheckpoint).mockImplementation(async () => {
      order.push('save');
      return {
        attemptId: attempt.id,
        checkpointVersion: 1,
        lastSavedAt: '2026-07-26T09:01:00.000Z',
      };
    });
    vi.mocked(api.submitAttempt).mockImplementation(async (_id, _key, version) => {
      order.push(`submit:${version}`);
      return result;
    });

    controller.queueCheckpoint({ progress: 90, ready: true }, 60);
    const submitted = await controller.submit();

    expect(order).toEqual(['save', 'submit:1']);
    expect(submitted).toBe(result);
    expect(controller.getSnapshot().status).toBe('submitted');
  });

  it('reuses the same submit idempotency key after a network failure', async () => {
    vi.mocked(api.submitAttempt)
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(result);

    await expect(controller.submit()).rejects.toThrow('network unavailable');
    expect(controller.getSnapshot().status).toBe('error');
    const firstKey = vi.mocked(api.submitAttempt).mock.calls[0][1];

    await controller.submit();

    expect(vi.mocked(api.submitAttempt).mock.calls[1][1]).toBe(firstKey);
    expect(controller.getSnapshot().status).toBe('submitted');
  });

  it('reuses a start key when retrying the same target', async () => {
    vi.mocked(api.startAssignment)
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(attempt);

    await expect(controller.startAssignment(attempt.assignmentId!)).rejects.toThrow(
      'network unavailable'
    );
    const firstKey = vi.mocked(api.startAssignment).mock.calls[0][1];
    await controller.startAssignment(attempt.assignmentId!);

    expect(vi.mocked(api.startAssignment).mock.calls[1][1]).toBe(firstKey);
  });
});
