import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { message } from 'antd';
import api from '../../api/client';
import ArCardsPage from '../../pages/content/ArCardsPage';

// The learning content of the card detail page: English name, info tiles, facts.

const mock = new MockAdapter(api);

beforeEach(() => mock.reset());
afterEach(() => {
  mock.reset();
  message.destroy();
});

const alpaca = {
  id: 'c-1', title: 'Alpaka', type: 'animal', file_url: 'x', short_code: 'ALP',
  is_free: true, access: 'FREE', price_idr: null,
  english_name: 'Alpaca', english_audio_url: 'https://media.haloarunika.com/en/alpaca.mp3',
  habitat: 'Gunung', food: 'Rumput', height: '± 90 cm',
  facts: [
    { text: 'Bulunya lembut.', icon: 'fur', audio_url: 'https://media.haloarunika.com/f/1.mp3' },
    { text: 'Suka berteman.', icon: 'friends', audio_url: '' },
  ],
};
const bare = { ...alpaca, id: 'c-2', title: 'Sapi', english_name: '', english_audio_url: '', habitat: '', food: '', height: '', facts: [] };

function renderPage(items: unknown[] = [alpaca, bare]) {
  mock.onGet('/admin/content/ar-cards').reply(200, { total: items.length, data: items });
  mock.onGet('/admin/content/ar-card-categories').reply(200, { total: 0, data: [] });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ArCardsPage />
    </QueryClientProvider>,
  );
}

type User = ReturnType<typeof userEvent.setup>;

async function edit(user: User, title: string) {
  const row = (await screen.findByText(title)).closest('tr')!;
  await user.click(within(row).getByRole('button', { name: /edit/i }));
  return screen.findByRole('dialog');
}

const save = (user: User) => user.click(screen.getByRole('button', { name: 'OK' }));
const sentPut = async () => {
  await waitFor(() => expect(mock.history.put).toHaveLength(1));
  return JSON.parse(mock.history.put[0].data);
};
const factInputs = () => screen.queryAllByLabelText(/^Fact \d text$/);
const factValues = () => factInputs().map((i) => (i as HTMLTextAreaElement).value);

describe('AR card learning content', () => {
  it('keeps every value when only the title is changed', async () => {
    mock.onPut('/admin/content/ar-cards/c-1').reply(200, {});
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Alpaka');
    expect(factValues()).toEqual(['Bulunya lembut.', 'Suka berteman.']);

    await user.type(screen.getByLabelText('Title'), ' besar');
    await save(user);

    const body = await sentPut();
    expect(body).toMatchObject({
      title: 'Alpaka besar',
      english_name: 'Alpaca',
      english_audio_url: alpaca.english_audio_url,
      habitat: 'Gunung',
      food: 'Rumput',
      height: '± 90 cm',
      facts: alpaca.facts,
    });
  });

  it('adds a fact with the default icon', async () => {
    mock.onPut('/admin/content/ar-cards/c-2').reply(200, {});
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Sapi');

    await user.click(screen.getByRole('button', { name: /add fact/i }));
    await user.type(screen.getByLabelText('Fact 1 text'), 'Menghasilkan susu.');
    await save(user);

    expect((await sentPut()).facts).toEqual([
      { text: 'Menghasilkan susu.', icon: 'star', audio_url: '' },
    ]);
  });

  it('reorders and removes facts', async () => {
    mock.onPut('/admin/content/ar-cards/c-1').reply(200, {});
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Alpaka');

    await user.click(screen.getByRole('button', { name: 'Move fact 2 up' }));
    expect(factValues()).toEqual(['Suka berteman.', 'Bulunya lembut.']);
    await user.click(screen.getByRole('button', { name: 'Remove fact 2' }));
    await save(user);

    expect((await sentPut()).facts).toEqual([alpaca.facts[1]]);
  });

  it('does not carry one card’s content into the next', async () => {
    const user = userEvent.setup();
    renderPage([alpaca, { id: 'c-3', title: 'Lama', type: 'animal', file_url: 'x', is_free: true }]);
    await edit(user, 'Alpaka');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await edit(user, 'Lama');

    expect(factInputs()).toHaveLength(0);
    expect(screen.getByLabelText('English name')).toHaveValue('');
  });

  it('stops at five facts', async () => {
    const user = userEvent.setup();
    renderPage([{ ...alpaca, facts: [1, 2, 3, 4, 5].map((n) => ({ text: `f${n}`, icon: 'star', audio_url: '' })) }]);
    await edit(user, 'Alpaka');

    expect(screen.getByRole('button', { name: /add fact/i })).toBeDisabled();
  });

  it('does not save an empty fact or a link that is not https', async () => {
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Sapi');

    await user.click(screen.getByRole('button', { name: /add fact/i }));
    await user.type(screen.getByLabelText('URL English name audio'), 'http://x.test/a.mp3');
    await save(user);

    expect(await screen.findByText('Write the fact or remove it')).toBeInTheDocument();
    expect(screen.getAllByText('URL harus diawali https://').length).toBeGreaterThan(0);
    expect(mock.history.put).toHaveLength(0);
  });

  it('limits the text lengths the app can show', async () => {
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Alpaka');

    expect(screen.getByLabelText('English name')).toHaveAttribute('maxlength', '60');
    expect(screen.getByLabelText('Home (Rumahnya)')).toHaveAttribute('maxlength', '24');
    expect(screen.getByLabelText('Food (Makanannya)')).toHaveAttribute('maxlength', '24');
    expect(screen.getByLabelText('Height (Tingginya)')).toHaveAttribute('maxlength', '24');
    expect(screen.getByLabelText('Fact 1 text')).toHaveAttribute('maxlength', '160');
  });

  it('keeps the form open and shows why the server refused', async () => {
    mock.onPut('/admin/content/ar-cards/c-1').reply(400, { error: 'invalid card content: at most 5 facts' });
    const user = userEvent.setup();
    renderPage();
    await edit(user, 'Alpaka');

    await save(user);

    expect(await screen.findByText(/at most 5 facts/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(factValues()).toHaveLength(2);
  });
});
