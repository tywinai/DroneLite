import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  saveTrainingCheckpoint,
  startAssignmentAttempt,
  submitTrainingAttempt,
} from './trainingApi';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('trainingApi', () => {
  it('sends stable idempotency keys in the required header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { id: 'attempt-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await startAssignmentAttempt('assignment-1', 'request-1');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/student/assignments/assignment-1/attempts',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Idempotency-Key': 'request-1' }),
      })
    );
  });

  it('submits only the authoritative checkpoint version and never a client score', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { attemptId: 'attempt-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await submitTrainingAttempt('attempt-1', 'submit-1', 4);

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(request.body as string)).toEqual({ checkpointVersion: 4 });
    expect(request.body).not.toContain('score');
  });

  it('sends checkpoint request identity in the body for durable retries', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: { attemptId: 'attempt-1', checkpointVersion: 2 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await saveTrainingCheckpoint('attempt-1', {
      expectedVersion: 1,
      clientRequestId: 'request-2',
      elapsedSeconds: 60,
      checkpoint: { progress: 50 },
      events: [],
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(request.body as string)).toMatchObject({
      expectedVersion: 1,
      clientRequestId: 'request-2',
    });
  });
});
