import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Modal, message } from 'antd';
import type { ReactNode } from 'react';
import api from '../../api/client';
import type { ReportTip } from '../../api/report';
import SaranMingguanPage from '../../pages/report/SaranMingguanPage';
import KesehatanLaporanPage from '../../pages/report/KesehatanLaporanPage';
import ChildReportState from '../../pages/users/ChildReportState';
import { allowedPlaceholders, failedShare, findUnknownPlaceholders, previewTip } from '../../pages/report/reportUtils';

const mock = new MockAdapter(api);

beforeEach(() => mock.reset());
afterEach(() => {
  Modal.destroyAll();
  message.destroy();
});

function show(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const tip = (over: Partial<ReportTip> = {}): ReportTip => ({
  id: 1, feature: 'angka', rule: 'angka_age', letters: [], age: null,
  text: 'Ajak {nama} menghitung {jumlah} sendok.', min_age: null, max_age: null, status: 'live',
  reviewed_by: null, reviewed_at: null, updated_at: '2026-12-01T00:00:00Z', ...over,
});

describe('reportUtils', () => {
  it('knows the placeholders per rule', () => {
    expect(allowedPlaceholders('umum')).toEqual(['{nama}']);
    expect(findUnknownPlaceholders('{nama} {tertukar}', 'huruf_next_letter')).toEqual(['{tertukar}']);
    expect(previewTip('{nama} {huruf}{huruf_kecil} {jumlah}')).toBe('hamiz Bb 5');
    expect(failedShare(0, 0)).toBe(0);
    expect(failedShare(979, 21)).toBeGreaterThan(0.02);
  });
});

describe('SaranMingguanPage', () => {
  it('filters by feature', async () => {
    mock.onGet('/admin/report/tips').reply(200, { data: { tips: [tip()], total: 1 } });
    show(<SaranMingguanPage />);
    await screen.findByText('Kelompok usia Angka');
    await userEvent.click(screen.getByText('Huruf', { selector: '.ant-segmented-item-label' }));
    await waitFor(() => expect(mock.history.get.at(-1)?.params).toEqual({ feature: 'huruf' }));
  });

  it('hides letter fields for Angka, blocks unknown placeholders and explains a 403', async () => {
    mock.onGet('/admin/report/tips').reply(200, { data: { tips: [tip()], total: 1 } });
    mock.onPut('/admin/report/tips/1').reply(403, { code: 'PUBLISHER_REQUIRED' });
    show(<SaranMingguanPage />);
    await userEvent.click(await screen.findByText('Kelompok usia Angka'));

    const text = await screen.findByLabelText('Teks saran');
    expect(screen.queryByText('Pasangan huruf')).not.toBeInTheDocument();
    expect(screen.getByTestId('tip-preview')).toHaveTextContent('Ajak hamiz menghitung 5 sendok.');

    await userEvent.type(text, ' {{huruf}');
    expect(await screen.findByText('Penanda tidak dikenal: {huruf}')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Simpan/ })).toBeDisabled();

    await userEvent.clear(text);
    await userEvent.type(text, 'Hitung sendok bersama.');
    await userEvent.click(screen.getByRole('button', { name: /Simpan/ }));
    expect(await screen.findByText('Pastikan saran ini sudah ditinjau guru PAUD.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText('Hanya publisher yang bisa mengaktifkan saran.')).toBeInTheDocument();
  });
});

describe('KesehatanLaporanPage', () => {
  it('warns on failed sends and opt-outs', async () => {
    mock.onGet('/admin/report/health').reply(200, {
      data: {
        days: 7,
        events: [{ day: '2026-12-01', received: 1203, late: 14, rejected: 2 }],
        summaries: [{ week_start: '2026-11-23', sent: 979, skipped_off: 20, skipped_empty: 0, failed: 21, opened: 310 }],
        summary_off_users: 200,
        summary_turned_off: 157,
      },
    });
    show(<KesehatanLaporanPage />);
    await waitFor(() => expect(screen.getByTestId('value-Ringkasan terkirim')).toHaveTextContent('979'));
    expect(screen.getByTestId('value-Ringkasan terkirim')).toHaveStyle({ color: 'rgb(179, 38, 30)' });
    expect(screen.getByTestId('value-Dimatikan')).toHaveStyle({ color: 'rgb(138, 90, 0)' });
    expect(screen.getByText('200 total mati')).toBeInTheDocument();
  });
});

describe('ChildReportState', () => {
  it('numbers children instead of naming them', async () => {
    mock.onGet('/admin/users/u1/report-state').reply(200, {
      data: {
        week: '2026-W49',
        children: [{ index: 1, age_years: 4, last_activity_at: null, minutes: 42, active_days: 5, found: 9, angka_answers: 31 }],
      },
    });
    show(<ChildReportState userId="u1" />);
    expect(await screen.findByText('Anak 1 · 4 th')).toBeInTheDocument();
    expect(screen.getByText('Belum ada')).toBeInTheDocument();
  });
});
