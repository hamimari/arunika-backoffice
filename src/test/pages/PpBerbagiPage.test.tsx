import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { message } from 'antd';
import api from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import BerbagiPage from '../../pages/pp/BerbagiPage';

const mock = new MockAdapter(api);

const stats = {
  codes_created: 1318, families_joined: 2044, requests_declined_pct: 3, holds_auto: 41, holds_open: 2,
  maps_started: 90, maps_with_hunt: 60, hunts_ready: 55, hunts_both_layers_pct: 40, plays_started: 70,
  plays_finished: 66, median_play_minutes: 0, playdate_codes_played_pct: 51,
};
const hold = (id: string, over: object = {}) => ({
  id, share_id: 's1', hunt_title: `Perburuan ${id}`, field: 'text', reasons: ['ADDRESS'],
  created_at: '2026-12-07T09:40:00Z', status: 'open', ...over,
});
const detail = (id: string, over: object = {}) => ({
  id, field: 'text', reasons: ['ADDRESS'], text: 'Jl. Melati no. 12 <img src=x onerror=alert(1)>',
  voice_url: null, context: { position: 2, layer: 'dalam', room_name: 'Kamar' }, ...over,
});

function serve(holds = [hold('lama'), hold('baru', { reasons: ['PHONE', 'RUDE'] })]) {
  mock.onGet('/admin/pp/stats').reply(200, { data: stats });
  mock.onGet('/admin/pp/holds').reply(200, { data: holds, total: holds.length });
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BerbagiPage />
    </QueryClientProvider>,
  );
const card = async (id: string) => within(await screen.findByTestId(`pp-hold-${id}`));
const detailReads = () => mock.history.get.filter((r) => /holds\/[^/]+$/.test(r.url ?? ''));

const create = vi.fn(() => 'blob:held-voice');
const revoke = vi.fn();

beforeEach(() => {
  mock.reset();
  create.mockClear();
  revoke.mockClear();
  URL.createObjectURL = create;
  URL.revokeObjectURL = revoke;
  useAuthStore.setState({ featureRoles: ['pp_moderator'], featureRolesLoaded: true });
});
afterEach(() => message.destroy());
afterAll(() => mock.restore());

describe('PpBerbagiPage', () => {
  it('queue', async () => {
    serve();
    show();
    await screen.findByTestId('pp-hold-lama');
    // Server order is oldest first and is kept.
    expect(screen.getAllByTestId(/^pp-hold-/).map((e) => e.dataset.testid)).toEqual(['pp-hold-lama', 'pp-hold-baru']);
    const baru = await card('baru');
    expect(baru.getByText('Nomor HP terdeteksi')).toBeInTheDocument();
    expect(baru.getByText('Kata kasar')).toBeInTheDocument();
    expect(baru.getByText(/07 Dec 2026/)).toBeInTheDocument();
    expect(mock.history.get.find((r) => r.url === '/admin/pp/holds')!.params).toMatchObject({ status: 'open' });
    // Reading a hold is audited: nothing is read until the moderator asks.
    expect(detailReads()).toHaveLength(0);
    expect(screen.getByText(/ditahan sampai didengarkan moderator/)).toBeInTheDocument();
  });

  it('KPIs and decisions', async () => {
    serve();
    mock.onGet('/admin/pp/holds/lama').reply(200, { data: detail('lama') });
    mock.onGet('/admin/pp/holds/baru').reply(200, { data: detail('baru') });
    mock.onPost('/admin/pp/holds/lama/decide').reply(200, { data: { id: 'lama', status: 'hidden' } });
    mock.onPost('/admin/pp/holds/baru/decide').reply(200, { data: { id: 'baru', status: 'allowed' } });
    show();
    await waitFor(() => expect(screen.getByTestId('pp-kpi-codes_created')).toHaveTextContent('1.318'));
    expect(screen.getByTestId('pp-kpi-requests_declined_pct')).toHaveTextContent('3%');
    expect(screen.getByTestId('pp-kpi-median_play_minutes')).toHaveTextContent('0 menit');
    expect(screen.getAllByTestId(/^pp-kpi-/)).toHaveLength(Object.keys(stats).length);
    expect(mock.history.get.find((r) => r.url === '/admin/pp/stats')!.params).toEqual({ days: 7 });
    await userEvent.click(screen.getByText('30 hari'));
    await userEvent.click(screen.getByText('90 hari'));
    await waitFor(() =>
      expect(mock.history.get.filter((r) => r.url === '/admin/pp/stats').map((r) => r.params.days)).toEqual([7, 30, 90]),
    );

    const lama = await card('lama');
    await userEvent.click(lama.getByRole('button', { name: 'Lihat teks' }));
    expect(await lama.findByText(/Jl. Melati no. 12/)).toBeInTheDocument();
    expect(lama.getByText('Petunjuk 2 · Dalam · Kamar')).toBeInTheDocument();
    // Family text is shown as text, never parsed.
    expect(document.querySelector('img[src="x"]')).toBeNull();
    await userEvent.click(lama.getByRole('button', { name: 'Sembunyikan teks' }));
    expect(await lama.findByText('✓ Teks disembunyikan')).toBeInTheDocument();
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ decision: 'hide' });

    const baru = await card('baru');
    await userEvent.click(baru.getByRole('button', { name: 'Lihat teks' }));
    await userEvent.click(await baru.findByRole('button', { name: 'Izinkan' }));
    expect(await baru.findByText('✓ Diizinkan')).toBeInTheDocument();
    expect(JSON.parse(mock.history.post[1].data)).toEqual({ decision: 'allow' });
  });

  it('plays a held voice from a blob fetched through the admin media URL', async () => {
    serve([hold('suara', { field: 'voice', reasons: ['VOICE_UNREVIEWED'] })]);
    mock.onGet('/admin/pp/holds/suara').reply(200, {
      data: detail('suara', { field: 'voice', text: null, voice_url: 'https://api.test/admin/pp/media/tkn' }),
    });
    mock.onGet('/admin/pp/media/tkn').reply(200, new Blob(['aac'], { type: 'audio/aac' }));
    const view = show();
    const suara = await card('suara');
    expect(suara.getByText('Rekaman suara belum diperiksa')).toBeInTheDocument();
    await userEvent.click(suara.getByRole('button', { name: 'Dengarkan' }));
    expect(await suara.findByLabelText('Rekaman yang ditahan')).toHaveAttribute('src', 'blob:held-voice');
    // Closing frees the recording; opening again asks for a fresh URL.
    await userEvent.click(suara.getByRole('button', { name: 'Tutup' }));
    expect(revoke).toHaveBeenCalledWith('blob:held-voice');
    await userEvent.click(suara.getByRole('button', { name: 'Dengarkan' }));
    expect(await suara.findByLabelText('Rekaman yang ditahan')).toBeInTheDocument();
    expect(detailReads()).toHaveLength(2);
    view.unmount();
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it('says when a held voice cannot be loaded', async () => {
    serve([hold('suara', { field: 'voice' })]);
    mock.onGet('/admin/pp/holds/suara').reply(200, {
      data: detail('suara', { text: null, voice_url: '/admin/pp/media/gone', context: { position: null, layer: null, room_name: null } }),
    });
    mock.onGet('/admin/pp/media/gone').reply(404);
    show();
    await userEvent.click((await card('suara')).getByRole('button', { name: 'Dengarkan' }));
    expect(await screen.findByText(/Rekaman tidak bisa dimuat/)).toBeInTheDocument();
  });

  it('explains a hold another moderator decided, and a failed read', async () => {
    serve();
    mock.onGet('/admin/pp/holds/lama').reply(200, { data: detail('lama') });
    mock.onGet('/admin/pp/holds/baru').reply(404, { code: 'HOLD_NOT_FOUND' });
    mock.onPost('/admin/pp/holds/lama/decide').reply(409, { code: 'HOLD_DECIDED' });
    show();
    const lama = await card('lama');
    await userEvent.click(lama.getByRole('button', { name: 'Lihat teks' }));
    await userEvent.click(await lama.findByRole('button', { name: 'Izinkan' }));
    expect(await screen.findByText('Petunjuk ini sudah ditinjau.')).toBeInTheDocument();
    expect(lama.queryByText('✓ Diizinkan')).not.toBeInTheDocument();
    const baru = await card('baru');
    await userEvent.click(baru.getByRole('button', { name: 'Lihat teks' }));
    expect(await baru.findByText('Petunjuk ini tidak perlu ditinjau lagi.')).toBeInTheDocument();
  });

  it('explains a hold whose share ended meanwhile', async () => {
    serve();
    mock.onGet('/admin/pp/holds/lama').reply(200, { data: detail('lama') });
    mock.onPost('/admin/pp/holds/lama/decide').reply(404, { code: 'HOLD_NOT_FOUND' });
    show();
    const lama = await card('lama');
    await userEvent.click(lama.getByRole('button', { name: 'Lihat teks' }));
    await userEvent.click(await lama.findByRole('button', { name: 'Izinkan' }));
    expect(await screen.findByText('Petunjuk ini tidak perlu ditinjau lagi.')).toBeInTheDocument();
    await waitFor(() => expect(mock.history.get.filter((r) => r.url === '/admin/pp/holds').length).toBeGreaterThan(1));
  });

  it('shows counts but no queue to a content admin', async () => {
    useAuthStore.setState({ featureRoles: ['pp_content'] });
    serve();
    show();
    await waitFor(() => expect(screen.getByTestId('pp-kpi-hunts_ready')).toHaveTextContent('55'));
    expect(screen.getByText('Antrian tinjauan hanya untuk moderator Peta Petualangan.')).toBeInTheDocument();
    expect(mock.history.get.some((r) => r.url?.includes('holds'))).toBe(false);
  });

  it('reports failures and an empty queue', async () => {
    mock.onGet('/admin/pp/stats').reply(500);
    mock.onGet('/admin/pp/holds').reply(200, { data: [], total: 0 });
    show();
    expect(await screen.findByText('Gagal memuat angka')).toBeInTheDocument();
    expect(await screen.findByText('Tidak ada petunjuk yang menunggu')).toBeInTheDocument();
  });
});
