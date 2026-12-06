import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import type { User } from '@/types';

const getMe = vi.fn();
vi.mock('@/api/auth', () => ({ getMe: () => getMe() }));

const { useAuthStore } = await import('./authStore');

const user = { id: 7, email: 'a@example.com' } as unknown as User;
const meResponse = { user, isAdmin: false, pendingLinkRequests: 2, barcodeEnabled: true };

function reset() {
  window.localStorage.clear();
  useAuthStore.setState({ user: null, isAdmin: false, pendingLinkRequests: 0, barcodeEnabled: false, isLoading: true, isInitialized: false });
}

describe('authStore offline start', () => {
  beforeEach(() => {
    getMe.mockReset();
    reset();
  });

  it('opens the app for a returning user when the network is down', async () => {
    getMe.mockResolvedValueOnce(meResponse);
    await useAuthStore.getState().fetchUser();

    useAuthStore.setState({ user: null, isInitialized: false });
    getMe.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await useAuthStore.getState().fetchUser();

    const state = useAuthStore.getState();
    expect(state.user).toEqual(user);
    expect(state.pendingLinkRequests).toBe(2);
    expect(state.isInitialized).toBe(true);
  });

  it('treats a 5xx as unreachable, not as a logout', async () => {
    getMe.mockResolvedValueOnce(meResponse);
    await useAuthStore.getState().fetchUser();

    useAuthStore.setState({ user: null, isInitialized: false });
    getMe.mockRejectedValueOnce(new ApiError(502, 'Bad gateway'));
    await useAuthStore.getState().fetchUser();

    expect(useAuthStore.getState().user).toEqual(user);
  });

  it('does not restore the snapshot when the server says the session is gone', async () => {
    getMe.mockResolvedValueOnce(meResponse);
    await useAuthStore.getState().fetchUser();

    useAuthStore.setState({ user: null, isInitialized: false });
    getMe.mockRejectedValueOnce(new ApiError(401, 'Unauthorized'));
    await useAuthStore.getState().fetchUser();

    expect(useAuthStore.getState().user).toBeNull();
    expect(window.localStorage.getItem('schautrack.session')).toBeNull();
  });

  it('stays logged out offline when there is no snapshot', async () => {
    getMe.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await useAuthStore.getState().fetchUser();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isInitialized).toBe(true);
  });

  it('clearUser removes the snapshot and the persisted query cache', async () => {
    getMe.mockResolvedValueOnce(meResponse);
    await useAuthStore.getState().fetchUser();
    window.localStorage.setItem('schautrack.queryCache', '{"x":1}');

    useAuthStore.getState().clearUser();

    expect(window.localStorage.getItem('schautrack.session')).toBeNull();
    expect(window.localStorage.getItem('schautrack.queryCache')).toBeNull();
  });

  it('drops the previous account\'s cached data when a different user signs in', async () => {
    getMe.mockResolvedValueOnce(meResponse);
    await useAuthStore.getState().fetchUser();
    window.localStorage.setItem('schautrack.queryCache', '{"x":1}');

    getMe.mockResolvedValueOnce({ ...meResponse, user: { ...user, id: 8 } });
    await useAuthStore.getState().fetchUser();

    expect(window.localStorage.getItem('schautrack.queryCache')).toBeNull();
  });
});
