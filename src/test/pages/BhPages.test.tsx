import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Modal } from 'antd';
import api from '../../api/client';
import { bhApi, type BhWord } from '../../api/bh';
import { useAuthStore } from '../../store/authStore';
import BankKataPage from '../../pages/bh/BankKataPage';
import MutuPage from '../../pages/bh/MutuPage';
import { saveErrorText, splitSyllables, wordStatus } from '../../pages/bh/bhUtils';

const mock = new MockAdapter(api);

beforeEach(() => {
  mock.reset();
  useAuthStore.setState({ role: 'publisher' });
});
afterEach(() => {
  mock.reset();
  Modal.destroyAll();
});

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bh/words" element={<BankKataPage />} />
          <Route path="/bh/quality" element={<MutuPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const word = (over: Partial<BhWord> = {}): BhWord => ({
  id: 1,
  letter: 'A',
  word: 'apel',
  syllables: ['a', 'pel'],
  english: 'apple',
  synonyms: [],
  model_labels: ['apple'],
  min_age: 3,
  rare_letter: false,
  unsafe: false,
  status: 'live',
  audio: { word: { url: 'https://cdn/a.mp3' }, syllables: {}, en: {} },
  image_url: null,
  image_asset_id: null,
  audio_urls: {},
  image_src: '',
  needs_audio: false,
  ...over,
});

const list = (words: BhWord[]) => ({ data: { words, total: words.length, letters: 1 } });

describe('bhUtils', () => {
  it('labels statuses and splits syllables', () => {
    expect(wordStatus(word()).label).toBe('Aktif');
    expect(wordStatus(word({ needs_audio: true })).label).toBe('Perlu suara');
    expect(wordStatus(word({ unsafe: true })).label).toBe('Tidak aman');
    expect(wordStatus(word({ status: 'review' })).label).toBe('Ditinjau');
    expect(splitSyllables('bo-ne-ka')).toEqual(['bo', 'ne', 'ka']);
    expect(
      saveErrorText({ response: { data: { fields: [{ path: 'audio.word', code: 'REQUIRED' }] } } }),
    ).toBe('Suara kata wajib diisi');
    expect(saveErrorText({ response: { data: { code: 'DUPLICATE_WORD' } } })).toMatch(/sudah ada/);
    expect(saveErrorText(new Error('x'))).toBe('Gagal menyimpan');
  });
});

describe('BankKataPage', () => {
  it('lists a letter, filters and saves an edited word', async () => {
    mock.onGet('/admin/bh/words').reply((cfg) => [
      200,
      list(cfg.params.letter === 'A' ? [word()] : [word({ id: 2, letter: 'B', word: 'bola' })]),
    ]);
    mock.onPut('/admin/bh/words/1').reply((cfg) => [200, { data: { ...word(), ...JSON.parse(cfg.data) } }]);
    const user = userEvent.setup();
    renderAt('/bh/words');

    await user.click(await screen.findByText('apel'));
    const syl = screen.getByRole('textbox', { name: 'Suku kata' });
    expect(syl).toHaveValue('a-pel');
    fireEvent.change(syl, { target: { value: 'ap-el' } });
    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data).syllables).toEqual(['ap', 'el']);

    await user.click(screen.getByRole('button', { name: 'B' }));
    expect(await screen.findByText('bola')).toBeInTheDocument();
  });

  it('creates a word and shows the validation message', async () => {
    mock.onGet('/admin/bh/words').reply(200, list([]));
    mock.onPost('/admin/bh/words').reply(422, {
      code: 'VALIDATION_FAILED',
      fields: [{ path: 'model_labels', code: 'REQUIRED' }],
    });
    const user = userEvent.setup();
    renderAt('/bh/words');
    await user.click(await screen.findByRole('button', { name: /Kata baru/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Kata' }), { target: { value: 'ember' } });
    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText('Label model wajib diisi')).toBeInTheDocument();
    expect(JSON.parse(mock.history.post[0].data).letter).toBe('E');
  });

  it('imports a CSV and reports rejected rows', async () => {
    mock.onGet('/admin/bh/words').reply(200, list([]));
    mock.onPost('/admin/bh/words/import').reply(200, {
      data: { created: 1, updated: 0, rejected: [{ line: 3, word: 'x', reason: 'syllables REQUIRED' }] },
    });
    renderAt('/bh/words');
    fireEvent.change(screen.getByLabelText('File CSV'), {
      target: { files: [new File(['word\nx'], 'w.csv', { type: 'text/csv' })] },
    });
    expect(await screen.findByText(/syllables REQUIRED/)).toBeInTheDocument();
  });

  it('keeps editors from changing live words', async () => {
    useAuthStore.setState({ role: 'editor' });
    mock.onGet('/admin/bh/words').reply(200, list([word()]));
    const user = userEvent.setup();
    renderAt('/bh/words');
    await user.click(await screen.findByText('apel'));
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });
});

describe('MutuPage', () => {
  it('shows tiles, confusions and adds a missing word to the bank', async () => {
    mock.onGet('/admin/bh/quality').reply(200, {
      data: {
        days: 7,
        checks: 48210,
        device_share: 0.81,
        report_rate: 0.05,
        server_checks: 4821,
        confusions: [{ actual_word_id: 1, actual: 'bantal', recognised_word_id: 2, recognised: 'guling', reports: 38 }],
        missing: [{ label: 'bucket', children: 41 }],
        missing_total: 1,
      },
    });
    mock.onGet('/admin/bh/words').reply(200, list([]));
    const user = userEvent.setup();
    renderAt('/bh/quality');

    expect(await screen.findByText('48.210')).toBeInTheDocument();
    expect(screen.getByText('81%')).toBeInTheDocument();
    expect(screen.getByText('batas 3%')).toHaveClass('ant-typography-danger');
    expect(screen.getByText('guling')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tambah bucket ke bank' }));
    expect(await screen.findByRole('textbox', { name: 'Label model' })).toHaveValue('bucket');
  });
});

describe('bhApi', () => {
  it('calls the admin routes', async () => {
    mock.onGet('/admin/bh/words').reply(200, list([]));
    await bhApi.words();
    expect(mock.history.get[0].params).toEqual({});
  });
});
