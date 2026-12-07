import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../../api/client';
import PremiumPackagesPage from '../../pages/packages/PremiumPackagesPage';

const mock = new MockAdapter(api);

beforeEach(() => mock.reset());
afterEach(() => mock.reset());

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PremiumPackagesPage />
    </QueryClientProvider>
  );
}

const samplePack = {
  id: 'pkg-1',
  name: 'Paket Hutan',
  subtitle: '8 Hewan Hutan + 2 Dongeng',
  description: 'Paket lengkap 8 hewan hutan beserta 2 dongeng terkait.',
  image_url: 'https://example.com/paket-hutan.jpg',
  play_product_id: 'pack_hutan_bundle',
  price_idr: 29000,
  type: 'content',
  badge_label: '',
  is_best_value: false,
  is_active: true,
  sort_order: 1,
  duration_days: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('PremiumPackagesPage', () => {
  it('renders the package list', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [samplePack] });

    renderPage();

    expect(await screen.findByText('Paket Hutan')).toBeInTheDocument();
    expect(screen.getByText('Rp 29.000')).toBeInTheDocument();
  });

  it('shows an error alert when the list fails to load', async () => {
    mock.onGet('/admin/premium/packs').reply(500);

    renderPage();

    expect(await screen.findByText('Failed to load packages')).toBeInTheDocument();
  });

  it('creates a new package via the Add Package modal', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [] });
    mock.onPost('/admin/premium/packs').reply(201, {
      data: { ...samplePack, id: 'new-pkg', name: 'Paket Baru' },
    });

    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: /add package/i });
    await user.click(screen.getByRole('button', { name: /add package/i }));

    const modal = await screen.findByRole('dialog');
    await user.type(within(modal).getByLabelText('Name'), 'Paket Baru');
    await user.type(within(modal).getByLabelText('Subtitle'), 'Deskripsi baru');
    await user.type(within(modal).getByLabelText('Harga dibayar pengguna (termasuk PPN)'), '15000');

    // Ant Design Select: open the dropdown then pick "Content".
    await user.click(within(modal).getByLabelText('Type'));
    const contentOption = await screen.findByTitle('Content');
    await user.click(contentOption);

    await user.click(within(modal).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(mock.history.post.length).toBe(1));
    const body = JSON.parse(mock.history.post[0].data as string);
    expect(body).toMatchObject({
      name: 'Paket Baru',
      subtitle: 'Deskripsi baru',
      price_idr: 15000,
      type: 'content',
    });
  });

  it('creates a new package with description and image url', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [] });
    mock.onPost('/admin/premium/packs').reply(201, {
      data: { ...samplePack, id: 'new-pkg', name: 'Paket Baru' },
    });

    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: /add package/i });
    await user.click(screen.getByRole('button', { name: /add package/i }));

    const modal = await screen.findByRole('dialog');
    await user.type(within(modal).getByLabelText('Name'), 'Paket Baru');
    await user.type(within(modal).getByLabelText('Subtitle'), 'Deskripsi baru');
    await user.type(within(modal).getByLabelText('Description'), 'Deskripsi panjang untuk landing page');
    await user.type(within(modal).getByLabelText('Image URL'), 'https://example.com/img.jpg');
    await user.type(within(modal).getByLabelText('Harga dibayar pengguna (termasuk PPN)'), '15000');

    await user.click(within(modal).getByLabelText('Type'));
    const contentOption = await screen.findByTitle('Content');
    await user.click(contentOption);

    await user.click(within(modal).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(mock.history.post.length).toBe(1));
    const body = JSON.parse(mock.history.post[0].data as string);
    expect(body).toMatchObject({
      description: 'Deskripsi panjang untuk landing page',
      image_url: 'https://example.com/img.jpg',
    });
  });

  it('pre-fills description and image url when editing', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [samplePack] });

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Paket Hutan');
    await user.click(screen.getByRole('button', { name: /edit/i }));

    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByLabelText('Description')).toHaveValue(samplePack.description);
    expect(within(modal).getByLabelText('Image URL')).toHaveValue(samplePack.image_url);
  });

  it('shows a Mapped/Unmapped Play Billing status in the table', async () => {
    const unmapped = { ...samplePack, id: 'pkg-2', name: 'Paket Laut', play_product_id: null };
    mock.onGet('/admin/premium/packs').reply(200, { data: [samplePack, unmapped] });

    renderPage();

    await screen.findByText('Paket Hutan');
    expect(screen.getByText('Mapped')).toBeInTheDocument();
    expect(screen.getByText('Unmapped')).toBeInTheDocument();
  });

  it('creates a new package with a Play Product ID', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [] });
    mock.onPost('/admin/premium/packs').reply(201, {
      data: { ...samplePack, id: 'new-pkg', name: 'Paket Baru' },
    });

    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: /add package/i });
    await user.click(screen.getByRole('button', { name: /add package/i }));

    const modal = await screen.findByRole('dialog');
    await user.type(within(modal).getByLabelText('Name'), 'Paket Baru');
    await user.type(within(modal).getByLabelText('Subtitle'), 'Deskripsi baru');
    await user.type(within(modal).getByLabelText('Play Product ID'), 'pack_baru_bundle');
    await user.type(within(modal).getByLabelText('Harga dibayar pengguna (termasuk PPN)'), '15000');

    await user.click(within(modal).getByLabelText('Type'));
    const contentOption = await screen.findByTitle('Content');
    await user.click(contentOption);

    await user.click(within(modal).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(mock.history.post.length).toBe(1));
    const body = JSON.parse(mock.history.post[0].data as string);
    expect(body).toMatchObject({ play_product_id: 'pack_baru_bundle' });
  });

  it('pre-fills the Play Product ID when editing', async () => {
    mock.onGet('/admin/premium/packs').reply(200, { data: [samplePack] });

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Paket Hutan');
    await user.click(screen.getByRole('button', { name: /edit/i }));

    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByLabelText('Play Product ID')).toHaveValue(samplePack.play_product_id);
  });

  it('pre-fills a package promo override and sends it on save', async () => {
    const end = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    const promoPack = {
      ...samplePack,
      price_idr: 79000,
      strike_mode: 'PERCENT',
      strike_value: 20,
      strike_ends_at: end,
      strike_price_idr: 99000,
      discount_percent: 20,
      promo_ends_at: end,
    };
    mock.onGet('/admin/premium/packs').reply(200, { data: [promoPack] });
    mock.onPut('/admin/premium/packs/pkg-1').reply(200, { data: promoPack });
    const user = userEvent.setup();

    renderPage();

    expect(await screen.findByText('Own promo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit/i }));
    const modal = await screen.findByRole('dialog');
    await waitFor(() => expect(within(modal).getByTestId('strike-preview')).toHaveTextContent('Rp 99.000'));
    await user.click(within(modal).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mock.history.put.length).toBe(1));
    const body = JSON.parse(mock.history.put[0].data as string);
    expect(body).toMatchObject({
      price_idr: 79000,
      strike_mode: 'PERCENT',
      strike_value: 20,
      strike_starts_at: null,
      strike_ends_at: end,
    });
    expect(body).not.toHaveProperty('strike_period');
    expect(body).not.toHaveProperty('strike_price_idr');
  });
});
