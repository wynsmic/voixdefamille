import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('axios', () => ({ default: { create: () => ({ post }) } }));

const {
  clearSession,
  getAccessToken,
  hasSignedIn,
  onSignedOutElsewhere,
  refreshSession,
  verifyMagicLink,
} = await import('./session');

describe('session', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    post.mockReset();
  });

  it('does not call the API when this browser never signed in', async () => {
    expect(await getAccessToken()).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('keeps the access token in memory only and never a refresh token', async () => {
    post.mockResolvedValue({ data: { accessToken: 'a1', expiresIn: 3600, redirectPath: null } });
    await verifyMagicLink('t'.repeat(43));
    expect(await getAccessToken()).toBe('a1');
    expect(JSON.stringify(window.localStorage)).not.toContain('a1');
    expect(hasSignedIn()).toBe(true);
  });

  it('refreshes once for concurrent callers through the cookie', async () => {
    window.localStorage.setItem('vdf:signed-in', '1');
    post.mockResolvedValue({ data: { accessToken: 'a2', expiresIn: 3600 } });
    const tokens = await Promise.all([getAccessToken(), getAccessToken(), getAccessToken()]);
    expect(tokens).toEqual(['a2', 'a2', 'a2']);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/auth/refresh');
  });

  it('forgets the token when another tab signs out', async () => {
    post.mockResolvedValue({ data: { accessToken: 'a3', expiresIn: 3600, redirectPath: null } });
    await verifyMagicLink('t'.repeat(43));
    let notified = false;
    const stop = onSignedOutElsewhere(() => (notified = true));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vdf:signed-in', newValue: null }));
    stop();
    expect(notified).toBe(true);
    window.localStorage.removeItem('vdf:signed-in');
    expect(await getAccessToken()).toBeNull();
  });

  it('forgets the session when the refresh is refused, keeps it on network errors', async () => {
    window.localStorage.setItem('vdf:signed-in', '1');
    post.mockRejectedValueOnce(new Error('Network Error'));
    await expect(refreshSession()).rejects.toThrow('Network Error');
    expect(hasSignedIn()).toBe(true);
    post.mockRejectedValueOnce({ response: { status: 401 } });
    expect(await refreshSession()).toBeNull();
    expect(hasSignedIn()).toBe(false);
  });
});
