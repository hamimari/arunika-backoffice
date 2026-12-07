import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { renderHook, waitFor } from '@testing-library/react';
import api from '../../api/client';
import { useAuthStore, useHasFeatureRole } from '../../store/authStore';

const mock = new MockAdapter(api);
const bare = new MockAdapter(axios);

beforeEach(() => {
  mock.reset();
  bare.reset();
  localStorage.clear();
  useAuthStore.setState({ accessToken: null, isAuthenticated: false, featureRoles: [], featureRolesLoaded: false });
});
afterAll(() => {
  mock.restore();
  bare.restore();
});

const roles = (list: string[]) => mock.onGet('/admin/me/feature-roles').reply(200, { data: { roles: list } });
const login = () => {
  mock.onPost('/admin/auth/login').reply(200, { access_token: 'a', refresh_token: 'r', admin_id: 'adm', role: 'editor' });
  return useAuthStore.getState().login('e@x.test', 'pw');
};
const has = (role: 'pp_content' | 'pp_moderator') => renderHook(() => useHasFeatureRole(role)).result.current;

describe('feature roles in the auth store', () => {
  it('loads them after login and forgets them on logout, without storing them', async () => {
    roles(['pp_moderator']);
    mock.onPost('/admin/auth/logout').reply(200, {});
    await login();
    expect(useAuthStore.getState().featureRoles).toEqual(['pp_moderator']);
    expect(has('pp_moderator')).toBe(true);
    expect(has('pp_content')).toBe(false);
    expect(Object.values({ ...localStorage }).join()).not.toContain('pp_moderator');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().featureRoles).toEqual([]);
    expect(useAuthStore.getState().featureRolesLoaded).toBe(false);
  });

  it('fails closed when they cannot be read', async () => {
    mock.onGet('/admin/me/feature-roles').reply(500);
    await login();
    expect(useAuthStore.getState().featureRoles).toEqual([]);
    expect(useAuthStore.getState().featureRolesLoaded).toBe(true);
  });

  it('loads them when a stored session is restored', async () => {
    localStorage.setItem('admin_access_token', 't');
    roles(['pp_content']);
    useAuthStore.getState().initFromStorage();
    await waitFor(() => expect(useAuthStore.getState().featureRoles).toEqual(['pp_content']));
  });

  it('reads them again after a token refresh', async () => {
    localStorage.setItem('admin_access_token', 'old');
    localStorage.setItem('admin_refresh_token', 'r');
    localStorage.setItem('admin_id', 'adm');
    useAuthStore.setState({ isAuthenticated: true, featureRoles: ['pp_content', 'pp_moderator'], featureRolesLoaded: true });
    roles(['pp_content']);
    mock.onGet('/admin/pp/stats').replyOnce(401).onGet('/admin/pp/stats').reply(200, { data: {} });
    bare.onPost(/\/admin\/auth\/refresh$/).reply(200, { access_token: 'new', role: 'editor' });
    await api.get('/admin/pp/stats');
    await waitFor(() => expect(useAuthStore.getState().featureRoles).toEqual(['pp_content']));
  });

  it('drops an answer that arrives after logout', async () => {
    useAuthStore.setState({ isAuthenticated: true });
    roles(['pp_content']);
    const pending = useAuthStore.getState().loadFeatureRoles();
    useAuthStore.setState({ isAuthenticated: false });
    await pending;
    expect(useAuthStore.getState().featureRoles).toEqual([]);
  });
});
