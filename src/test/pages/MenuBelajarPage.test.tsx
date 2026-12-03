import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../../api/client';
import CategoriesPage from '../../pages/content/CategoriesPage';

// Menu Belajar: the four fixed Belajar hub cards. Only name, subtitle and
// image are edited; on/off lives in feature flags.

const mock = new MockAdapter(api);
const endpoint = '/admin/content/categories';
const rows = [
  { id: 'r1', key: 'kartu_ar', name: 'Kartu AR', description: 'Lihat hewan', image_url: '', hidden: false },
  { id: 'r2', key: 'huruf', name: 'Huruf', description: 'Kenal huruf', image_url: 'https://media.test/huruf.png', hidden: false },
  { id: 'legacy', key: null, name: 'Numbers', description: '', image_url: '', hidden: false },
];

beforeEach(() => mock.reset());
afterEach(() => mock.reset());

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <CategoriesPage />
    </QueryClientProvider>,
  );
}

describe('Menu Belajar page', () => {
  it('lists the keyed cards with their flags, and offers no add, delete or visibility', async () => {
    mock.onGet(endpoint).reply(200, { data: rows, total: rows.length });

    renderPage();

    expect(await screen.findByText('Kartu AR')).toBeInTheDocument();
    expect(screen.getByText('belajar_huruf')).toBeInTheDocument();
    expect(screen.getByText('Kenal huruf')).toBeInTheDocument();
    expect(screen.queryByText('Numbers')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByRole('switch')).not.toBeInTheDocument();
  });

  it('saves only the name, subtitle and image URL', async () => {
    mock.onGet(endpoint).reply(200, { data: rows, total: rows.length });
    mock.onPut(`${endpoint}/r1`).reply(200, { data: {} });
    const user = userEvent.setup();

    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Edit Kartu AR' }));
    const subtitle = await screen.findByLabelText('Subtitle');
    await user.clear(subtitle);
    await user.type(subtitle, 'Hewan jadi nyata');
    const image = screen.getByLabelText('Image URL');
    await user.type(image, 'https://media.test/ar.png');
    await user.click(screen.getByRole('button', { name: 'OK' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data)).toEqual({
      name: 'Kartu AR',
      description: 'Hewan jadi nyata',
      image_url: 'https://media.test/ar.png',
    });
  });

  it('warns about an image URL the backend will refuse', async () => {
    mock.onGet(endpoint).reply(200, { data: rows, total: rows.length });
    const user = userEvent.setup();

    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Edit Kartu AR' }));
    await user.type(await screen.findByLabelText('Image URL'), 'http://media.test/ar.png');

    expect(await screen.findByText('URL harus diawali https://')).toBeInTheDocument();
  });
});
