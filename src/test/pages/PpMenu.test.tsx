import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import api from '../../api/client';
import App from '../../App';
import queryClient from '../../api/queryClient';
import AppLayout from '../../components/AppLayout';
import { useAuthStore } from '../../store/authStore';

const mock = new MockAdapter(api);

beforeEach(() => {
  mock.reset();
  queryClient.clear();
  localStorage.clear();
  window.history.pushState({}, '', '/');
  mock.onGet('/admin/pp/holds').reply(200, { data: [], total: 7 });
});
afterAll(() => mock.restore());

const layout = (roles: string[]) => {
  useAuthStore.setState({ featureRoles: roles, featureRolesLoaded: true });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AppLayout />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const items = () =>
  ['Komponen peta', 'Teka-teki dan template', 'Berbagi dan laporan'].filter((n) => screen.queryByText(n));

describe('PpMenu', () => {
  it('items by role', async () => {
    const none = layout([]);
    expect(screen.queryByText('Peta Petualangan')).not.toBeInTheDocument();
    expect(items()).toEqual([]);
    none.unmount();

    const content = layout(['pp_content']);
    expect(screen.getByText('Peta Petualangan')).toBeInTheDocument();
    expect(items()).toEqual(['Komponen peta', 'Teka-teki dan template', 'Berbagi dan laporan']);
    // No hold queue for content admins, so no badge and no call.
    expect(mock.history.get).toHaveLength(0);
    content.unmount();

    layout(['pp_moderator']);
    expect(items()).toEqual(['Berbagi dan laporan']);
    expect(await screen.findByTitle('Petunjuk menunggu tinjauan')).toHaveTextContent('7');
    expect(mock.history.get[0].params).toMatchObject({ status: 'open', page_size: 1 });
  });

  it('opens a pp page from the menu', async () => {
    layout(['pp_content']);
    await userEvent.click(screen.getByText('Komponen peta'));
    expect(screen.getByText('Komponen peta').closest('li')).toHaveClass('ant-menu-item-selected');
  });

  it.each([
    ['/pp/komponen', ['pp_moderator']],
    ['/pp/konten', ['pp_moderator']],
    ['/pp/berbagi', []],
  ])('guards %s against an admin without the role', async (path, roles) => {
    localStorage.setItem('admin_access_token', 't');
    useAuthStore.setState({ isAuthenticated: true, featureRoles: [], featureRolesLoaded: false });
    mock.onGet('/admin/me/feature-roles').reply(200, { data: { roles } });
    window.history.pushState({}, '', path);
    render(<App />);
    expect(await screen.findByText('Tidak punya akses')).toBeInTheDocument();
    // The page behind the guard never asked for anything of its own.
    expect(mock.history.get.filter((r) => /\/admin\/pp\/(components|riddles|stats)/.test(r.url ?? ''))).toHaveLength(0);
  });

  it.each([
    ['/pp/komponen', 'pp_content', '/admin/pp/components'],
    ['/pp/konten', 'pp_content', '/admin/pp/riddles'],
    ['/pp/berbagi', 'pp_moderator', '/admin/pp/stats'],
  ])('opens %s for %s', async (path, role, call) => {
    localStorage.setItem('admin_access_token', 't');
    useAuthStore.setState({ isAuthenticated: true, featureRoles: [], featureRolesLoaded: false });
    mock.onGet('/admin/me/feature-roles').reply(200, { data: { roles: [role] } });
    mock.onGet(/\/admin\/pp\//).reply(200, { data: [], total: 0 });
    window.history.pushState({}, '', path);
    render(<App />);
    await waitFor(() => expect(mock.history.get.map((r) => r.url)).toContain(call));
    expect(screen.queryByText('Tidak punya akses')).not.toBeInTheDocument();
  });
});
