import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  SESSION_TOKEN_KEY,
  apiRequest,
  setAccessToken,
  setUnauthorizedHandler,
} from './api';

describe('apiRequest', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    setUnauthorizedHandler(undefined);
    vi.unstubAllGlobals();
  });

  it('adds the session bearer token to authenticated requests', async () => {
    setAccessToken('session-token');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest<{ ok: boolean }>('/api/example')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/example',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer session-token' }),
      })
    );
  });

  it('clears the session and notifies the store on any 401', async () => {
    const unauthorized = vi.fn();
    setAccessToken('expired-token');
    setUnauthorizedHandler(unauthorized);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ success: false, error: 'UNAUTHORIZED', message: '账号已失效。' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )
        )
    );

    await expect(apiRequest('/api/users/me')).rejects.toThrow('账号已失效。');
    expect(sessionStorage.getItem(SESSION_TOKEN_KEY)).toBeNull();
    expect(unauthorized).toHaveBeenCalledOnce();
  });

  it('preserves status, code and allowlisted error details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: 'CHECKPOINT_CONFLICT',
            message: '训练状态已更新。',
            details: { currentVersion: 4 },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const error = await apiRequest('/api/student/attempts/attempt-id').catch(
      (reason: unknown) => reason
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'CHECKPOINT_CONFLICT',
      details: { currentVersion: 4 },
    });
  });
});
