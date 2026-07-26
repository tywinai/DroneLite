import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TrainingSessionController } from './TrainingSessionController';
import type {
  SaveCheckpointResult,
  TrainingApiOperations,
  TrainingAttempt,
} from '../../services/trainingApi';
import { useTrainingSession } from './useTrainingSession';

function attempt(overrides: Partial<TrainingAttempt> = {}): TrainingAttempt {
  return {
    id: 'attempt-1',
    assignmentId: 'assignment-1',
    source: 'assignment',
    moduleKey: 'structure',
    mode: 'exam',
    attemptNumber: 1,
    status: 'in_progress',
    courseVersion: '2026.07.3',
    scoringVersion: 'structure-assignment-v1',
    checkpointVersion: 0,
    checkpoint: { completedStageIds: [], answers: {} },
    elapsedSeconds: 0,
    startedAt: '2026-07-26T09:00:00.000Z',
    lastSavedAt: '2026-07-26T09:00:00.000Z',
    submittedAt: null,
    course: { version: '2026.07.3' },
    ...overrides,
  };
}

function fakeApi(overrides: Partial<TrainingApiOperations> = {}): TrainingApiOperations {
  return {
    startAssignment: vi.fn().mockResolvedValue(attempt()),
    startPractice: vi.fn().mockResolvedValue(attempt({ assignmentId: null, source: 'self_practice', mode: 'practice' })),
    getAttempt: vi.fn().mockResolvedValue(attempt()),
    saveCheckpoint: vi.fn().mockResolvedValue({
      attemptId: 'attempt-1',
      checkpointVersion: 1,
      lastSavedAt: '2026-07-26T09:05:00.000Z',
    } satisfies SaveCheckpointResult),
    submitAttempt: vi.fn(),
    getResult: vi.fn(),
    ...overrides,
  };
}

describe('useTrainingSession', () => {
  it('starts idle and reflects a started assignment attempt', async () => {
    const controller = new TrainingSessionController(fakeApi(), () => 'uuid-1');
    const { result } = renderHook(() => useTrainingSession(controller));

    expect(result.current.snapshot.status).toBe('idle');
    await act(async () => {
      await result.current.startAssignment('assignment-1');
    });
    expect(result.current.snapshot.status).toBe('saved');
    expect(result.current.snapshot.attempt?.id).toBe('attempt-1');
  });

  it('reflects a queued checkpoint save reaching the saved state', async () => {
    const controller = new TrainingSessionController(fakeApi(), () => 'uuid-1');
    const { result } = renderHook(() => useTrainingSession(controller));

    await act(async () => {
      await result.current.startAssignment('assignment-1');
    });
    await act(async () => {
      result.current.queueCheckpoint({ completedStageIds: ['intro'], answers: {} }, 12);
      await result.current.flush();
    });
    expect(result.current.snapshot.attempt?.checkpointVersion).toBe(1);
    expect(result.current.snapshot.status).toBe('saved');
  });

  it('surfaces a conflict state without overwriting newer server state', async () => {
    const conflict = Object.assign(new Error('冲突'), {
      name: 'ApiError',
      status: 409,
      code: 'CHECKPOINT_CONFLICT',
      details: { currentVersion: 5 },
    });
    const api = fakeApi({ saveCheckpoint: vi.fn().mockRejectedValue(conflict) });
    const controller = new TrainingSessionController(api, () => 'uuid-1');
    const { result } = renderHook(() => useTrainingSession(controller));

    await act(async () => {
      await result.current.startAssignment('assignment-1');
    });
    await act(async () => {
      result.current.queueCheckpoint({ completedStageIds: ['intro'], answers: {} }, 12);
      await result.current.flush().catch(() => undefined);
    });
    await waitFor(() => expect(result.current.snapshot.status).toBe('conflict'));
  });
});
