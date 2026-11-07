import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('axios', () => ({ default: { create: () => ({ post }) } }));

const { SESSION_STORAGE_KEY, getAccessToken, loadSession, refreshSession, saveSession } =
  await import('./session');

describe('session', () => {
  beforeEach(() => {
    window.localStorage.clear();
    post.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('returns the stored access token while it is fresh', async () => {
    saveSession({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 3600 }, 1_000);
    expect(await getAccessToken(2_000)).toBe('a1');
    expect(post).not.toHaveBeenCalled();
  });

  it('refreshes once for concurrent callers when the token is about to expire', async () => {
    saveSession({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 30 }, Date.now());
    post.mockResolvedValue({ data: { accessToken: 'a2', refreshToken: 'r2', expiresIn: 3600 } });
    const tokens = await Promise.all([getAccessToken(), getAccessToken(), getAccessToken()]);
    expect(tokens).toEqual(['a2', 'a2', 'a2']);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/auth/refresh', { refreshToken: 'r1' });
    expect(loadSession()?.refreshToken).toBe('r2');
  });

  it('clears the session when the refresh is refused', async () => {
    saveSession({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 0 });
    post.mockRejectedValue({ response: { status: 401 } });
    expect(await refreshSession()).toBeNull();
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('keeps the session on network errors so a later call can retry', async () => {
    saveSession({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 0 });
    post.mockRejectedValue(new Error('Network Error'));
    await expect(refreshSession()).rejects.toThrow('Network Error');
    expect(loadSession()?.refreshToken).toBe('r1');
  });

  it('skips the call when another tab already refreshed', async () => {
    saveSession({ accessToken: 'a9', refreshToken: 'r9', expiresIn: 3600 });
    expect((await refreshSession())?.accessToken).toBe('a9');
    expect(post).not.toHaveBeenCalled();
  });

  it('ignores corrupted storage', () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, '{not json');
    expect(loadSession()).toBeNull();
  });
});
