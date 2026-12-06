import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { message } from 'antd';
import api from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import MomenKontenPage from '../../pages/momen/MomenKontenPage';
import type { MomenContentItem } from '../../api/momen';

const mock = new MockAdapter(api);

beforeEach(() => {
  mock.reset();
  useAuthStore.setState({ role: 'publisher' });
});
afterEach(() => message.destroy());

const base = { status: 'live', sort: 10, updated_at: '2026-12-01T00:00:00Z', published_at: null, updated_by_name: null } as const;
const idea: MomenContentItem = {
  ...base, id: 'i1', type: 'idea',
  payload: { min_months: 4, max_months: 6, text: 'Tengkurap pertama', milestone_label: 'Tengkurap sendiri', tag: 'milestone' },
};
const reminder: MomenContentItem = {
  ...base, id: 'r1', type: 'reminder',
  payload: { trigger: 'monthly', text: '{nama} genap {n} bulan hari ini!', min_months: 1, max_months: 24, cap_days: 28, send_hour: 9 },
};
const counts = { idea: 8, event: 8, reminder: 4, theme: 6 };

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MomenKontenPage /></QueryClientProvider>);
}

function serve() {
  mock.onGet('/admin/momen/content').reply((c) => [
    200,
    { data: { items: c.params.type === 'reminder' ? [reminder] : [idea], counts } },
  ]);
}

describe('MomenKontenPage', () => {
  it('shows tabs with counts and the idea table', async () => {
    serve();
    show();
    expect(await screen.findByText('Tengkurap pertama')).toBeInTheDocument();
    expect(screen.getByText('4–6 bln')).toBeInTheDocument();
    expect(screen.getByText('Milestone')).toBeInTheDocument();
    expect(screen.getByText('Ide momen per usia (8)')).toBeInTheDocument();
    expect(screen.getByText('Acara dan tradisi (8)')).toBeInTheDocument();
    expect(screen.getByText('Pengingat (4)')).toBeInTheDocument();
    expect(screen.getByText('Tema kartu (6)')).toBeInTheDocument();
    expect(screen.getByText(/Backoffice tidak punya akses ke foto/)).toBeInTheDocument();
  });

  it('previews the monthly reminder', async () => {
    serve();
    show();
    await userEvent.click(await screen.findByText('Pengingat (4)'));
    await userEvent.click(await screen.findByText('{nama} genap {n} bulan hari ini!'));
    expect(await screen.findByTestId('reminder-preview')).toHaveTextContent('Nara genap 5 bulan hari ini!');
    expect(screen.getByText('1× per bulan', { selector: 'td' })).toBeInTheDocument();
  });

  it('disables publishing for editors', async () => {
    useAuthStore.setState({ role: 'editor' });
    serve();
    show();
    await userEvent.click(await screen.findByText('Tengkurap pertama'));
    expect(await screen.findByRole('button', { name: 'Simpan dan terbitkan' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Nonaktifkan' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Simpan draf' })).toBeEnabled();
  });

  it('saves and publishes, and shows a 422 on the field', async () => {
    serve();
    mock.onPut('/admin/momen/content/i1').replyOnce(422, { code: 'VALIDATION_FAILED', field: 'payload.text', message: 'Teks terlalu pendek' });
    mock.onPut('/admin/momen/content/i1').reply(200, { data: idea });
    mock.onPost('/admin/momen/content/i1/publish').reply(200, { data: idea });
    show();
    await userEvent.click(await screen.findByText('Tengkurap pertama'));
    await userEvent.click(await screen.findByRole('button', { name: 'Simpan dan terbitkan' }));
    expect(await screen.findByText('Teks terlalu pendek')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Simpan dan terbitkan'));
    await waitFor(() => expect(mock.history.post.map((r) => r.url)).toContain('/admin/momen/content/i1/publish'));
  });

  it('deactivates a live item', async () => {
    serve();
    mock.onPost('/admin/momen/content/i1/deactivate').reply(200, { data: idea });
    show();
    await userEvent.click(await screen.findByText('Tengkurap pertama'));
    await userEvent.click(await screen.findByRole('button', { name: 'Nonaktifkan' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
  });

  it('blocks an unknown placeholder in a reminder', async () => {
    serve();
    show();
    await userEvent.click(await screen.findByText('Pengingat (4)'));
    await userEvent.click(await screen.findByText('{nama} genap {n} bulan hari ini!'));
    const text = await screen.findByLabelText('Teks notifikasi');
    await userEvent.type(text, ' {{alamat}');
    expect(await screen.findByText(/Penanda tidak dikenal: \{alamat\}/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simpan dan terbitkan' })).toBeDisabled();
  });
});
