import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../../api/client';
import AccountAccess from '../../pages/users/AccountAccess';

/** Akun pengguna (PRD B2–B6) on the user detail page. */

const mock = new MockAdapter(api);

beforeEach(() => mock.reset());
afterEach(() => mock.reset());

const passwordMethod = {
  provider: 'password',
  email: 'bunda@example.test',
  linked_via: 'migration',
  created_at: '2026-10-01T00:00:00Z',
  last_used_at: null,
  removable: true,
};
const googleMethod = {
  provider: 'google',
  email: 'bunda@gmail.com',
  subject_masked: '••••1234',
  linked_via: 'auto_link',
  created_at: '2026-11-01T00:00:00Z',
  last_used_at: '2026-11-02T00:00:00Z',
  removable: true,
};

function stub(methods: unknown[]) {
  mock.onGet('/admin/users/u1/login-methods').reply(200, { data: methods });
  mock.onGet('/admin/users/u1/consents').reply(200, {
    data: [
      { id: 'c1', document: 'PARENTAL', version: '2026-10-01', accepted_at: '2026-10-01T00:00:00Z', channel: 'google_signup' },
    ],
  });
  mock.onGet('/admin/users/u1/auth-events').reply(200, {
    data: [
      { id: 'e1', provider: 'password', result: 'wrong_password', device: 'okhttp/4', created_at: '2026-11-03T00:00:00Z' },
    ],
  });
}

function renderAccess() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AccountAccess userId="u1" />
    </QueryClientProvider>,
  );
}

describe('AccountAccess', () => {
  it('should_show_methods_with_the_masked_google_id_consents_and_history', async () => {
    stub([passwordMethod, googleMethod]);
    renderAccess();

    expect(await screen.findByText('ID Google ••••1234')).toBeInTheDocument();
    expect(screen.getByText('Ditautkan otomatis')).toBeInTheDocument();
    expect(await screen.findByText('Persetujuan data anak')).toBeInTheDocument();
    expect(screen.getByText('Daftar dengan Google')).toBeInTheDocument();
    expect(await screen.findByText('Password salah')).toBeInTheDocument();
    expect(screen.getByText('okhttp/4')).toBeInTheDocument();
  });

  it('should_require_a_reason_before_unlinking_google', async () => {
    stub([passwordMethod, googleMethod]);
    mock.onDelete('/admin/users/u1/login-methods/google').reply(204);
    const person = userEvent.setup();
    renderAccess();

    await person.click(await screen.findByRole('button', { name: 'Lepas tautan' }));
    const dialog = await screen.findByRole('dialog');
    await person.click(within(dialog).getByRole('button', { name: 'Lepas tautan' }));
    expect(await within(dialog).findByText('Alasan wajib diisi')).toBeInTheDocument();
    expect(mock.history.delete).toHaveLength(0);

    await person.type(within(dialog).getByRole('textbox'), 'Kehilangan akses ke akun Google');
    await person.click(within(dialog).getByRole('button', { name: 'Lepas tautan' }));

    await waitFor(() => expect(mock.history.delete).toHaveLength(1));
    expect(JSON.parse(mock.history.delete[0].data)).toEqual({ reason: 'Kehilangan akses ke akun Google' });
  });

  it('should_not_allow_unlinking_the_last_method', async () => {
    stub([{ ...googleMethod, removable: false }]);
    renderAccess();

    expect(await screen.findByRole('button', { name: 'Lepas tautan' })).toBeDisabled();
    expect(screen.getByText(/belum punya password/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kirim reset password' })).not.toBeInTheDocument();
  });

  it('should_send_a_password_reset_for_a_password_account', async () => {
    stub([passwordMethod]);
    mock.onPost('/admin/users/u1/password-reset').reply(202);
    const person = userEvent.setup();
    renderAccess();

    await person.click(await screen.findByRole('button', { name: 'Kirim reset password' }));
    const dialog = await screen.findByRole('dialog');
    await person.click(within(dialog).getByRole('button', { name: 'Kirim' }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.post[0].url).toBe('/admin/users/u1/password-reset');
  });
});
