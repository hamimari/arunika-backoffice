import { describe, it, expect, beforeEach, afterEach, afterAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { message } from 'antd';
import api from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import RolesPage from '../../pages/settings/RolesPage';

const mock = new MockAdapter(api);
const admins = [
  { id: 'me', email: 'pub@arunika.id', role: 'publisher', feature_roles: [] },
  { id: 'dia', email: 'tim@arunika.id', role: 'editor', feature_roles: ['pp_content'] },
];

beforeEach(() => {
  mock.reset();
  localStorage.setItem('admin_id', 'me');
  useAuthStore.setState({ role: 'publisher', isAuthenticated: true, featureRoles: [], featureRolesLoaded: true });
});
afterEach(() => message.destroy());
afterAll(() => mock.restore());

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RolesPage />
    </QueryClientProvider>,
  );
const box = (role: string, email: string) => screen.findByRole('checkbox', { name: `${role} untuk ${email}` });

describe('RolesPage', () => {
  it('feature roles', async () => {
    mock.onGet('/admin/admins').reply(200, { data: admins });
    mock.onGet('/admin/me/feature-roles').reply(200, { data: { roles: ['pp_moderator'] } });
    mock.onPut(/feature-roles$/).reply((c) => [200, { data: { id: c.url!.split('/')[3], ...JSON.parse(c.data) } }]);
    show();
    expect(await box('pp_content', 'tim@arunika.id')).toBeChecked();
    expect(await box('pp_moderator', 'tim@arunika.id')).not.toBeChecked();

    // Adding keeps what the admin already has; removing keeps the rest.
    await userEvent.click(await box('pp_moderator', 'tim@arunika.id'));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(mock.history.put[0].url).toBe('/admin/admins/dia/feature-roles');
    expect(JSON.parse(mock.history.put[0].data)).toEqual({ roles: ['pp_content', 'pp_moderator'] });
    await waitFor(async () => expect(await box('pp_content', 'tim@arunika.id')).toBeEnabled());
    await userEvent.click(await box('pp_content', 'tim@arunika.id'));
    await waitFor(() => expect(mock.history.put).toHaveLength(2));
    expect(JSON.parse(mock.history.put[1].data)).toEqual({ roles: [] });

    // Changing my own roles updates my menu.
    await waitFor(async () => expect(await box('pp_moderator', 'pub@arunika.id')).toBeEnabled());
    await userEvent.click(await box('pp_moderator', 'pub@arunika.id'));
    await waitFor(() => expect(useAuthStore.getState().featureRoles).toEqual(['pp_moderator']));
  });

  it('keeps feature roles read-only for editors', async () => {
    useAuthStore.setState({ role: 'editor' });
    mock.onGet('/admin/admins').reply(200, { data: admins });
    show();
    expect(await box('pp_content', 'tim@arunika.id')).toBeDisabled();
    expect(await box('pp_moderator', 'pub@arunika.id')).toBeDisabled();
  });

  it('does not overwrite roles the server did not report', async () => {
    mock.onGet('/admin/admins').reply(200, { data: [{ id: 'x', email: 'x@arunika.id', role: 'editor' }] });
    show();
    expect(await box('pp_content', 'x@arunika.id')).toBeDisabled();
    expect(screen.getByText(/Server belum melaporkan peran/)).toBeInTheDocument();
  });

  it('explains a refused grant', async () => {
    mock.onGet('/admin/admins').reply(200, { data: admins });
    mock.onPut(/feature-roles$/).reply(403, { code: 'ROLE_REQUIRED' });
    show();
    await userEvent.click(await box('pp_moderator', 'tim@arunika.id'));
    expect(await screen.findByText('Hanya Publisher yang bisa mengubah peran')).toBeInTheDocument();
  });
});
