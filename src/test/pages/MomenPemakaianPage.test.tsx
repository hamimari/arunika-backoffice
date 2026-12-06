import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Modal, message } from 'antd';
import api from '../../api/client';
import MomenPemakaianPage from '../../pages/momen/MomenPemakaianPage';
import MomenStateCard from '../../pages/users/MomenStateCard';

const mock = new MockAdapter(api);

beforeEach(() => mock.reset());
afterEach(() => {
  Modal.destroyAll();
  message.destroy();
});

const usage = {
  days: 30, from: '2026-11-07T00:00:00Z', to: '2026-12-07T00:00:00Z',
  active_accounts: 412, moments_per_account_month: 4.2, monthly_on_time_pct: 61,
  drive_connected: 120, cards_shared: 88,
  sources: [{ source: 'manual', count: 300, pct: 60 }, { source: 'gallery', count: 200, pct: 40 }],
  kabari_saya: 37,
};
const state = {
  uses_momen: true,
  children: [{ index: 1, moments: 186 }, { index: 2, moments: 12 }],
  letters_sealed: 3,
  drive: { status: 'connected', owner_label: 'bunda', last_backup_at: null },
  devices: [
    { id: 'd1', author_label: 'ayah', device_kind: 'phone', status: 'trusted', last_sync_at: '2026-12-06T07:30:00Z', sync_failures: 2, last_error: 'NET', pending_uploads: 0, resync_requested: false },
    { id: 'd2', author_label: 'bunda', device_kind: 'tablet', status: 'pending', last_sync_at: null, sync_failures: 0, last_error: null, pending_uploads: 0, resync_requested: false },
  ],
  last_sync_at: '2026-12-06T07:30:00Z',
};

function show(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe('MomenPemakaianPage', () => {
  it('shows KPIs, sources and switches the period', async () => {
    mock.onGet('/admin/momen/usage').reply(200, { data: usage });
    show(<MomenPemakaianPage />);
    await waitFor(() => expect(screen.getByTestId('value-Keluarga aktif di Momen')).toHaveTextContent('412'));
    expect(screen.getByTestId('value-Momen per keluarga / bulan')).toHaveTextContent('4.2');
    expect(screen.getByTestId('value-Foto bulanan tepat waktu')).toHaveTextContent('61%');
    expect(screen.getByTestId('value-Cadangan tersambung')).toHaveTextContent('120');
    expect(screen.getByTestId('value-Kartu dibagikan')).toHaveTextContent('88');
    expect(screen.getByText('Tambah manual')).toBeInTheDocument();
    expect(screen.getByText('Dari galeri')).toBeInTheDocument();
    expect(screen.getByTestId('kabari')).toHaveTextContent('37 keluarga menekan "Kabari saya"');
    await userEvent.click(screen.getByText('7 hari'));
    await waitFor(() => expect(mock.history.get.at(-1)?.params).toEqual({ days: 7 }));
  });

  it('looks up one account and shows its state card', async () => {
    mock.onGet('/admin/momen/usage').reply(200, { data: usage });
    mock.onGet('/admin/users').reply(200, { data: [{ id: 'u1', email_address: 'bunda@example.test', created_at: '2026-10-01T00:00:00Z' }], total: 1 });
    mock.onGet('/admin/users/u1/momen-state').reply(200, { data: state });
    show(<MomenPemakaianPage />);
    await userEvent.type(screen.getByLabelText('Cari akun'), 'bunda@example.test{Enter}');
    expect(await screen.findByText('Momen Anak 1 / Anak 2')).toBeInTheDocument();
    expect(screen.getByText('186 / 12')).toBeInTheDocument();
    expect(screen.getByText('Tersambung · Bunda')).toBeInTheDocument();
    expect(screen.getByText('Sinkron catatan gagal 2×')).toBeInTheDocument();
    expect(screen.getByText('Menunggu izin')).toBeInTheDocument();
    expect(screen.getByText(/Tim hanya melihat hitungan dan status/)).toBeInTheDocument();
  });

  it('asks which account when several match', async () => {
    mock.onGet('/admin/momen/usage').reply(200, { data: usage });
    mock.onGet('/admin/users').reply(200, { data: [
      { id: 'u1', email_address: 'a@example.test', created_at: '2026-10-01T00:00:00Z' },
      { id: 'u2', email_address: 'b@example.test', created_at: '2026-10-02T00:00:00Z' },
    ], total: 2 });
    mock.onGet('/admin/users/u2/momen-state').reply(200, { data: state });
    show(<MomenPemakaianPage />);
    await userEvent.type(screen.getByLabelText('Cari akun'), 'example{Enter}');
    await userEvent.click(await screen.findByText(/b@example.test/));
    expect(await screen.findByText('Surat tersegel')).toBeInTheDocument();
  });
});

describe('MomenStateCard', () => {
  it('says so when the account does not use Momen', async () => {
    mock.onGet('/admin/users/u1/momen-state').reply(200, { data: { uses_momen: false } });
    show(<MomenStateCard userId="u1" />);
    expect(await screen.findByText('Belum memakai Momen')).toBeInTheDocument();
  });

  it('confirms before asking for a re-sync, only for trusted devices', async () => {
    mock.onGet('/admin/users/u1/momen-state').reply(200, { data: state });
    mock.onPost('/admin/users/u1/momen/resync').reply(204);
    show(<MomenStateCard userId="u1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Minta HP Ayah sinkron ulang' }));
    expect(screen.queryByRole('button', { name: /Tablet Bunda sinkron ulang/ })).not.toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
    await userEvent.click(await screen.findByRole('button', { name: 'Minta sinkron ulang' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ device_id: 'd1' });
  });

  it('explains a 409 on the Drive guide', async () => {
    mock.onGet('/admin/users/u1/momen-state').reply(200, { data: state });
    mock.onPost('/admin/users/u1/momen/drive-guide').reply(409, { code: 'ALREADY_SENT' });
    show(<MomenStateCard userId="u1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kirim panduan sambung Drive' }));
    expect(await screen.findByText('Panduan sudah dikirim dalam 24 jam terakhir')).toBeInTheDocument();
  });
});
