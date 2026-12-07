import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../../api/client';
import ProductsPage from '../../pages/products/ProductsPage';

const mock = new MockAdapter(api);
beforeEach(() => mock.reset());

const product = {
  id: 'prod-1',
  feature_id: 'feat-1',
  feature_code: 'AR_CARD',
  display_name: 'Harimau',
  content_id: 'card-1',
  price_idr: 15000,
  play_product_id: 'card_harimau',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function renderWith(data: object[]) {
  mock.onGet('/admin/products').reply(200, { data });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ProductsPage />
    </QueryClientProvider>,
  );
}

describe('Google Play price sync', () => {
  it.each([
    ['SYNCED', 'Synced'],
    ['PENDING', 'Pending'],
    ['MISMATCH', 'Mismatch'],
    ['FAILED', 'Failed'],
  ])('shows the %s badge', async (status, label) => {
    renderWith([{ ...product, play_sync_status: status }]);
    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it('retries a failed sync', async () => {
    mock.onPost('/admin/products/prod-1/play-sync').reply(200, { data: { play_sync_status: 'SYNCED' } });
    renderWith([{ ...product, play_sync_status: 'FAILED', play_sync_error: 'denied' }]);

    await userEvent.click(await screen.findByRole('button', { name: 'Sync ulang' }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
  });

  const mismatch = (gross: number) => ({
    ...product,
    play_sync_status: 'MISMATCH',
    play_price_net_idr: 12600,
    play_price_gross_idr: gross,
  });

  it('explains a total Rp 1 below the price', async () => {
    renderWith([
      {
        ...product,
        price_idr: 5000,
        play_sync_status: 'SYNCED',
        play_price_net_idr: 4504,
        play_price_gross_idr: 4999,
      },
    ]);

    await userEvent.click(await screen.findByRole('button', { name: /Edit/ }));
    expect(
      await screen.findByText('Harga ke Google Play: Rp 4.504 + PPN Rp 495 = Rp 4.999'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Pembulatan Google membuat pembeli membayar Rp 1 lebih murah.'),
    ).toBeInTheDocument();
  });

  it("saves Google's price from the mismatch warning", async () => {
    mock.onPut('/admin/products/prod-1').reply(200, { data: {} });
    renderWith([mismatch(14000)]);

    await userEvent.click(await screen.findByRole('button', { name: /Edit/ }));
    expect(await screen.findByText('Google Play akan menagih Rp 14.000')).toBeInTheDocument();
    expect(screen.getByText('Harga dibayar pengguna (termasuk PPN)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pakai harga Rp 14.000' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data).price_idr).toBe(14000);
  });

  it('offers no button for an amount off the Rp 1.000 step', async () => {
    renderWith([mismatch(14985)]);

    await userEvent.click(await screen.findByRole('button', { name: /Edit/ }));

    expect(await screen.findByText(/bukan kelipatan Rp 1.000/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pakai harga/ })).not.toBeInTheDocument();
  });
});
