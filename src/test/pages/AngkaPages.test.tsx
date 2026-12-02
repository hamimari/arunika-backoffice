import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Modal } from 'antd';
import api from '../../api/client';
import type { AngkaLevelDraft, AngkaLevelRow, AngkaNumberRow, AngkaObjectDraft, AngkaObjectRow } from '../../api/angka';
import { useAuthStore } from '../../store/authStore';
import AngkaPage from '../../pages/angka/AngkaPage';
import AngkaLevelEditorPage from '../../pages/angka/AngkaLevelEditorPage';
import { AUTOSAVE_MS, statusGroup } from '../../components/content/contentUtils';
import { angkaFieldErrorText, conflictText } from '../../pages/angka/angkaUtils';

const mock = new MockAdapter(api);

beforeEach(() => {
  mock.reset();
  useAuthStore.setState({ role: 'approver' });
});
afterEach(() => {
  mock.reset();
  vi.useRealTimers();
  Modal.destroyAll();
});

function Where() {
  const loc = useLocation();
  return <div data-testid="location">{loc.pathname + loc.search}</div>;
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/angka" element={<AngkaPage />} />
          <Route path="/angka/levels/:id" element={<AngkaLevelEditorPage />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const status = { updated_by: 'tim@arunika.id', updated_at: '2026-09-30T04:05:00Z' };

const names = ['Hitung 1 sampai 5', 'Hitung 1 sampai 10', 'Hitung 11 sampai 20'];

const level = (n: number, over: Partial<AngkaLevelRow> = {}): AngkaLevelRow => ({
  id: `l${n}`,
  number: n,
  name: names[n - 1],
  age: [4, 5, 6][n - 1],
  is_free: n === 1,
  sort_order: n,
  status: 'published',
  has_unpublished_changes: false,
  version: 1,
  range: [
    { min: 1, max: 5 },
    { min: 1, max: 10 },
    { min: 11, max: 20 },
  ][n - 1],
  question_count: 10,
  answer_mode: n === 1 ? 'pick3' : 'pad',
  layout: (['row', 'mixed', 'ten_frame'] as const)[n - 1],
  distractors: { enabled: n === 2, min: 3, max: 4, object_ids: [] },
  review_count: n === 3 ? 2 : 0,
  object_names: ['Apel', 'Bola'],
  stars: { three: 9, two: 7 },
  changes:
    n === 1
      ? []
      : n === 2
        ? [
            { field: 'range', from: { min: 1, max: 5 }, to: { min: 1, max: 10 } },
            { field: 'layout', from: 'row', to: 'mixed' },
            { field: 'answer_mode', from: 'pick3', to: 'pad' },
            { field: 'distractors', from: false, to: true },
          ]
        : [{ field: 'range', from: { min: 1, max: 10 }, to: { min: 11, max: 20 } }],
  after_number: n > 1 ? n - 1 : null,
  after_name: n > 1 ? names[n - 2] : '',
  accuracy: [94, 52, null][n - 1],
  answers: [40, 30, 0][n - 1],
  ...status,
  ...over,
});

const levels = [
  level(1, { version: 2 }),
  level(2),
  level(3, { status: 'draft', version: null, has_unpublished_changes: true }),
];

const object = (id: string, over: Partial<AngkaObjectRow> = {}): AngkaObjectRow => ({
  id,
  name: id,
  question_text: `Ada berapa ${id}?`,
  image_url: '',
  question_audio_url: '',
  used_in: 2,
  status: 'published',
  has_unpublished_changes: false,
  ...status,
  ...over,
});

const objects = [
  object('Apel'),
  object('Bola'),
  object('Ikan'),
  object('Bebek', { used_in: 1 }),
  object('Mobil', { status: 'draft', used_in: 0 }),
];

const number = (value: number, over: Partial<AngkaNumberRow> = {}): AngkaNumberRow => ({
  value,
  name: ['satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh'][value - 1] ?? `n${value}`,
  audio_url: value <= 3 ? `https://media.test/${value}.mp3` : '',
  object_id: value <= 3 ? 'Apel' : null,
  object_name: value <= 3 ? 'Apel' : '',
  object_image_url: '',
  is_free: value >= 1 && value <= 5,
  tracing_enabled: value === 3,
  stroke_count: value === 3 ? 1 : 0,
  status: value <= 3 ? 'published' : 'draft',
  has_unpublished_changes: value > 3,
  draft: {
    name: 'x',
    audio_asset_id: null,
    object_id: null,
    ...(value <= 9
      ? {
          tebalkan: {
            enabled: value === 3,
            strokes: value === 3 ? [{ order: 1, label: 'Garis 1', path: 'M60 60 L240 60' }] : [],
            tolerance: 'loose' as const,
            mirror_ok: true,
            enforce_direction: false,
            min_age: 4,
            feedback: { title: 'Rapi sekali!', wrong_direction: 'Hampir!', body: 'Angka {n} rapi.' },
          },
        }
      : {}),
  },
  draft_rev: 1,
  assets: {},
  ...status,
  ...over,
});

const numbers = Array.from({ length: 7 }, (_, i) => number(i + 1));

function mockLists() {
  mock.onGet('/admin/angka/levels').reply(200, { data: levels });
  mock.onGet('/admin/angka/objects').reply(200, { data: objects });
  mock.onGet('/admin/angka/numbers').reply(200, { data: numbers });
}

const levelDraft = (over: Partial<AngkaLevelDraft> = {}): AngkaLevelDraft => ({
  ...level(2, { has_unpublished_changes: true }),
  draft_rev: 5,
  draft: {
    name: 'Hitung 1 sampai 10',
    age: 5,
    range: { min: 1, max: 10 },
    question_count: 10,
    answer_mode: 'pad',
    object_ids: ['Apel', 'Bola'],
    layout: 'scatter',
    distractors: { enabled: false, min: 2, max: 3, object_ids: [] },
    review: { count: 0, min: 0, max: 0 },
    easy_first: true,
    weak_weighting: true,
    max_wrong_tries: 2,
    stars: { three: 9, two: 7 },
    feedback: {
      success: 'Hebat! Benar!',
      retry: 'Hampir benar!',
      hint: 'Sentuh {benda} satu per satu sambil menyebut 1, 2, 3…',
    },
  },
  ...over,
});

const preview = {
  seed: 7,
  area_width: 320,
  area_height: 240,
  count_audio: {},
  questions: [
    {
      count: 3,
      size: 52,
      layout: 'row',
      points: [
        { x: 96, y: 90 },
        { x: 160, y: 90 },
        { x: 224, y: 90 },
      ],
      distractor: null,
      distractor_points: [],
      cells: [],
      review: false,
      options: null,
      object: {
        id: 'Apel',
        name: 'apel',
        question_text: 'Ada berapa apel?',
        image_url: '',
        question_audio_url: '',
        hidden: false,
      },
    },
    {
      count: 5,
      size: 52,
      layout: 'row',
      points: [],
      distractor: null,
      distractor_points: [],
      cells: [],
      review: false,
      options: null,
      object: {
        id: 'Bola',
        name: 'bola',
        question_text: 'Ada berapa bola?',
        image_url: '',
        question_audio_url: '',
        hidden: false,
      },
    },
  ],
};

function mockEditor(over: Partial<AngkaLevelDraft> = {}) {
  mockLists();
  mock.onGet('/admin/angka/levels/l2/draft').reply(200, { data: levelDraft(over) });
  mock.onPost('/admin/angka/levels/l2/preview').reply(200, { data: preview });
}

describe('helpers', () => {
  it('groups statuses for objects, numbers and levels', () => {
    expect(statusGroup(level(3, { status: 'draft', version: null }))).toBe('draft');
    expect(statusGroup(object('Apel', { status: 'draft' }))).toBe('draft');
    expect(statusGroup(object('Apel', { status: 'hidden' }))).toBe('hidden');
    expect(statusGroup(number(1))).toBe('published');
  });

  it('words publish errors and refusals in Indonesian', () => {
    expect(angkaFieldErrorText({ path: 'image_asset_id', code: 'NOT_TRANSPARENT' })).toBe(
      'Gambar harus berlatar transparan',
    );
    expect(angkaFieldErrorText({ path: 'question_audio_id', code: 'TOO_LONG' })).toBe('Suara maksimal 5 detik');
    expect(angkaFieldErrorText({ path: 'range.max', code: 'OUT_OF_RANGE' })).toBe('Antara 1 dan 20');
    expect(angkaFieldErrorText({ path: 'range.max', code: 'NUMBER_AUDIO_MISSING' })).toMatch(/Suara angka 1/);
    expect(angkaFieldErrorText({ path: 'numbers.12', code: 'NUMBER_AUDIO_MISSING' })).toBe(
      'Angka 12 belum punya suara yang terbit',
    );
    expect(conflictText('OBJECT_IN_USE')).toMatch(/Sembunyikan saja/);
    expect(conflictText('X')).toBeNull();
  });
});

describe('AngkaPage', () => {
  it('groups levels by age with layout, answer method, changes and accuracy flags', async () => {
    mockLists();
    renderAt('/angka');
    expect(await screen.findByText('Hitung 1 sampai 10')).toBeInTheDocument();
    expect(screen.getByText(/Level · 2 \/ 3/)).toBeInTheDocument();
    expect(screen.getByText('1 level gratis')).toBeInTheDocument();
    expect(screen.getByText('Pustaka benda · 5')).toBeInTheDocument();
    expect(screen.getByText('Kenal Angka · 3')).toBeInTheDocument();
    expect(screen.getByText('Usia 6 tahun ke atas')).toBeInTheDocument();
    expect(screen.getByText('rentang 11–20 · 1 level · 0 gratis')).toBeInTheDocument();
    expect(screen.queryByText(/Tahap/)).not.toBeInTheDocument();
    expect(screen.getByText('Level pertama')).toBeInTheDocument();
    expect(screen.getByText('Susunan: Baris → Campur')).toBeInTheDocument();
    expect(screen.getByText('Lebih dari satu perubahan')).toBeInTheDocument();
    expect(screen.getByText('Rentang: 1–10 → 11–20')).toBeInTheDocument();
    expect(screen.getByText('Pilih dari 3')).toBeInTheDocument();
    expect(screen.getAllByText('Papan angka')).toHaveLength(2);
    expect(screen.getByText('Kotak sepuluh')).toBeInTheDocument();
    expect(screen.getByText('3–4')).toBeInTheDocument();
    expect(screen.getByText('2 soal')).toBeInTheDocument();
    // 94% on Pilih dari 3 is above 70–90; 52% on the pad is below 60–85.
    expect(screen.getByText('mudah')).toBeInTheDocument();
    expect(screen.getByText('sulit')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Gratis Hitung 1 sampai 5' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Gratis Hitung 1 sampai 10' })).not.toBeChecked();
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0);
    expect(screen.getByText(/Atur Gratis atau Berbayar per level/)).toBeInTheDocument();
    expect(screen.getAllByText('Dipakai di 2 level').length).toBeGreaterThan(0);
  });

  it('switches a level between Gratis and Berbayar', async () => {
    mockLists();
    mock.onPost('/admin/angka/levels/l2/set-free').reply(204);
    const user = userEvent.setup();
    renderAt('/angka');
    await screen.findByText('Hitung 1 sampai 10');
    expect(screen.queryByRole('button', { name: 'Atur tahap' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Gratis Hitung 1 sampai 10' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.post[0].url).toBe('/admin/angka/levels/l2/set-free');
  });

  it('keeps the tab in the URL', async () => {
    mockLists();
    const user = userEvent.setup();
    renderAt('/angka');
    await screen.findByText('Hitung 1 sampai 10');
    await user.click(screen.getByRole('button', { name: 'Kelola pustaka' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/angka?tab=objects');
    expect(await screen.findByRole('button', { name: 'Edit Bebek' })).toBeInTheDocument();
  });

  it('adds a level and opens its editor', async () => {
    mockLists();
    mock.onPost('/admin/angka/levels').reply(201, { data: levelDraft({ id: 'l4' }) });
    const user = userEvent.setup();
    renderAt('/angka');
    await screen.findByText('Hitung 1 sampai 10');
    await user.click(screen.getByRole('button', { name: /Tambah level/ }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/angka/levels/l4'));
  });

  it('explains why a level in use cannot be deleted', async () => {
    mockLists();
    mock.onDelete('/admin/angka/levels/l3').reply(409, { code: 'LEVEL_IN_USE' });
    const user = userEvent.setup();
    renderAt('/angka');
    await screen.findByText('Hitung 11 sampai 20');
    // Label query: *ByRole on the whole table takes seconds.
    await user.click(screen.getByLabelText('Aksi lain Hitung 11 sampai 20'));
    await user.click(await screen.findByText('Hapus'));
    await screen.findAllByText('Hapus Hitung 11 sampai 20?');
    await user.click(screen.getAllByRole('button', { name: 'Hapus' }).at(-1)!);
    expect(await screen.findByText(/sudah pernah terbit, jadi tidak bisa dihapus/)).toBeInTheDocument();
  });

  it('disables publisher-only level actions for editors', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    mockLists();
    renderAt('/angka');
    await screen.findByText('Hitung 1 sampai 10');
    // Label/text queries: *ByRole computes styles for every element and takes
    // seconds per call on this table, enough to time out on CI.
    for (const b of screen.getAllByLabelText(/Aksi lain/)) expect(b).toBeDisabled();
    expect(screen.getByText('Tambah level').closest('button')).toBeEnabled();
  });

  it('shows numbers with audio, object, free and visibility switches', async () => {
    mockLists();
    mock.onPost('/admin/angka/numbers/2/hide').reply(204);
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    expect(await screen.findByText('tujuh')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Putar angka 1' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Putar angka 4' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Tambah suara/ })).toHaveLength(4);
    expect(screen.getByRole('switch', { name: 'Gratis angka 5' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Gratis angka 6' })).not.toBeChecked();

    // Showing a number without audio opens its drawer instead of failing.
    await user.click(screen.getByRole('switch', { name: 'Tampilkan angka 4' }));
    expect(await screen.findByText('Isi suara angka 4 dulu, lalu klik Terbitkan')).toBeInTheDocument();
    expect(await screen.findByText('Angka 4', { selector: '.ant-drawer-title' })).toBeInTheDocument();
    expect(mock.history.post.map((r) => r.url)).not.toContain('/admin/angka/numbers/4/publish');
    await user.click(screen.getByRole('switch', { name: 'Tampilkan angka 2' }));
    await waitFor(() => expect(mock.history.post.map((r) => r.url)).toContain('/admin/angka/numbers/2/hide'));
  });

  it('edits a number in its drawer and publishes it', async () => {
    mockLists();
    mock
      .onPut('/admin/angka/numbers/4/draft')
      .reply((cfg) => [200, { data: { ...number(4), draft_rev: 2, draft: JSON.parse(cfg.data).draft } }]);
    mock.onPost('/admin/angka/numbers/4/publish').reply(204);
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    await screen.findByText('tujuh');
    const row = screen.getByText('empat').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const name = await screen.findByLabelText('Nama angka');
    fireEvent.change(name, { target: { value: 'empat!' } });
    fireEvent.change(screen.getByLabelText(/^URL Suara/), {
      target: { value: 'https://media.haloarunika.com/angka/4.mp3' },
    });
    await user.click(screen.getByRole('button', { name: 'Terbitkan' }));
    await waitFor(() => expect(mock.history.post.map((r) => r.url)).toContain('/admin/angka/numbers/4/publish'));
    const body = JSON.parse(mock.history.put[0].data as string);
    expect(body.draft).toMatchObject({
      name: 'empat!',
      audio_asset_id: null,
      audio_url: 'https://media.haloarunika.com/angka/4.mp3',
    });
  });
});

describe('Tebalkan angka', () => {
  it('shows tracing per digit in the list', async () => {
    mockLists();
    renderAt('/angka?tab=numbers');
    expect(await screen.findByText('1 garis')).toBeInTheDocument();
    expect(screen.getAllByText('Mati').length).toBeGreaterThan(0);
  });

  it('edits a digit\'s tracing and saves it with the number', async () => {
    mockLists();
    mock
      .onPut('/admin/angka/numbers/4/draft')
      .reply((cfg) => [200, { data: { ...number(4), draft_rev: 2, draft: JSON.parse(cfg.data).draft } }]);
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    await screen.findByText('tujuh');
    const row = screen.getByText('empat').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const on = await screen.findByRole('switch', { name: 'Aktifkan tebalkan' });
    expect(screen.queryByText(/Huruf besar/)).not.toBeInTheDocument();
    expect(screen.queryByText('Huruf kecil wajib')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Tulisan cermin diterima' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Wajib ikut arah' })).not.toBeChecked();
    await user.click(on);
    await user.click(screen.getByRole('button', { name: /Tambah garis/ }));
    await user.click(screen.getByRole('switch', { name: 'Wajib ikut arah' }));
    fireEvent.change(screen.getByLabelText('Judul saat selesai'), { target: { value: 'Hebat!' } });
    await user.click(screen.getByRole('button', { name: 'Simpan draft' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    const tb = JSON.parse(mock.history.put[0].data as string).draft.tebalkan;
    expect(tb).toMatchObject({ enabled: true, enforce_direction: true, mirror_ok: true, tolerance: 'loose' });
    expect(tb.strokes).toHaveLength(1);
    expect(tb.feedback.title).toBe('Hebat!');
  });

  it('offers no drawing tool for numbers above 9', async () => {
    mockLists();
    mock.onGet('/admin/angka/numbers').reply(200, { data: [number(12)] });
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    const row = (await screen.findByText('n12')).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    await screen.findByLabelText('Nama angka');
    expect(screen.queryByRole('switch', { name: 'Aktifkan tebalkan' })).not.toBeInTheDocument();
  });

  it('says which digits a two-digit number is traced from', async () => {
    mockLists();
    const ready = { tracing_enabled: true, status: 'published' as const };
    mock.onGet('/admin/angka/numbers').reply(200, {
      data: [number(2, ready), number(3, { tracing_enabled: false }), number(22), number(23)],
    });
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    const twentyTwo = (await screen.findByText('n22')).closest('tr')!;
    expect(within(twentyTwo).getByText('Dari 2 + 2')).toBeInTheDocument();
    const row = screen.getByText('n23').closest('tr')!;
    expect(within(row).getByText('Angka 3 belum siap')).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    expect(await screen.findByText('Ditebalkan dari angka 2 lalu 3. Tidak perlu digambar.')).toBeInTheDocument();
    expect(screen.getByText(/Terbitkan tebalkan angka 3 dulu/)).toBeInTheDocument();
  });

  it('adds the next number and opens it to fill in', async () => {
    mockLists();
    mock.onPost('/admin/angka/numbers').reply(() => {
      mock.onGet('/admin/angka/numbers').reply(200, { data: [...numbers, number(8)] });
      return [201, { data: number(8) }];
    });
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    await screen.findByText('tujuh');
    await user.click(screen.getByRole('button', { name: /Tambah angka/ }));
    expect(await screen.findByRole('spinbutton', { name: 'Angka baru' })).toHaveValue('8');
    await user.click(screen.getByRole('button', { name: 'Tambah' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data as string)).toEqual({ value: 8 });
    expect(await screen.findByLabelText('Nama angka')).toBeInTheDocument();
  });

  it('says why a number could not be added', async () => {
    mockLists();
    mock.onPost('/admin/angka/numbers').reply(409, { code: 'NUMBER_EXISTS', error: 'exists' });
    const user = userEvent.setup();
    renderAt('/angka?tab=numbers');
    await screen.findByText('tujuh');
    await user.click(screen.getByRole('button', { name: /Tambah angka/ }));
    const input = await screen.findByRole('spinbutton', { name: 'Angka baru' });
    fireEvent.change(input, { target: { value: '7' } });
    await user.click(screen.getByRole('button', { name: 'Tambah' }));
    expect(await screen.findByText('Angka 7 sudah ada')).toBeInTheDocument();
  });

  it('words tracing errors', () => {
    expect(angkaFieldErrorText({ path: 'tebalkan.enabled', code: 'DIGITS_ONLY' })).toBe(
      'Tebalkan hanya untuk angka 0–9',
    );
    expect(angkaFieldErrorText({ path: 'tebalkan.strokes[0].path', code: 'INVALID_PATH' })).toMatch(/Garis tidak valid/);
  });
});

describe('Object library', () => {
  const objectDraft = (over: Partial<AngkaObjectDraft> = {}): AngkaObjectDraft => ({
    ...object('Bebek', { used_in: 1 }),
    draft_rev: 3,
    draft: { name: 'bebek', question_text: 'Ada berapa bebek?', image_asset_id: null, question_audio_id: null },
    assets: {},
    ...over,
  });

  it('prefills the question from a new name', async () => {
    mockLists();
    mock.onPost('/admin/angka/objects').reply(201, {
      data: objectDraft({
        id: 'new',
        name: '',
        draft: { name: '', question_text: '', image_asset_id: null, question_audio_id: null },
      }),
    });
    mock.onGet('/admin/angka/objects/new/draft').reply(200, {
      data: objectDraft({
        id: 'new',
        name: '',
        status: 'draft',
        draft: { name: '', question_text: '', image_asset_id: null, question_audio_id: null },
      }),
    });
    mock
      .onPut('/admin/angka/objects/new/draft')
      .reply((cfg) => [200, { data: objectDraft({ id: 'new', draft: JSON.parse(cfg.data).draft }) }]);
    const user = userEvent.setup();
    renderAt('/angka?tab=objects');
    await user.click(await screen.findByRole('button', { name: /Tambah benda/ }));
    const name = await screen.findByLabelText('Nama benda');
    fireEvent.change(name, { target: { value: 'kucing' } });
    expect(screen.getByLabelText('Teks pertanyaan')).toHaveValue('Ada berapa kucing?');
    expect(screen.getByText('Tempel URL gambar PNG atau WebP (https://…)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Simpan draft' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data as string).draft.question_text).toBe('Ada berapa kucing?');
  });

  it('suggests hiding an object a level uses instead of deleting it', async () => {
    mockLists();
    mock.onGet('/admin/angka/objects/Bebek/draft').reply(200, { data: objectDraft({ id: 'Bebek' }) });
    mock.onDelete('/admin/angka/objects/Bebek').reply(409, { code: 'OBJECT_IN_USE' });
    const user = userEvent.setup();
    renderAt('/angka?tab=objects');
    await user.click(await screen.findByRole('button', { name: 'Edit Bebek' }));
    await screen.findByLabelText('Nama benda');
    await user.click(screen.getByRole('button', { name: 'Hapus' }));
    await screen.findAllByText('Hapus bebek?');
    await user.click(screen.getAllByRole('button', { name: 'Hapus' }).at(-1)!);
    expect(await screen.findByText(/Sembunyikan saja/)).toBeInTheDocument();
  });

  it('marks fields a refused publish names', async () => {
    mockLists();
    mock.onGet('/admin/angka/objects/Bebek/draft').reply(200, { data: objectDraft({ id: 'Bebek' }) });
    mock.onPost('/admin/angka/objects/Bebek/publish').reply(422, {
      code: 'VALIDATION_FAILED',
      fields: [{ path: 'image_asset_id', code: 'NOT_TRANSPARENT' }],
    });
    const user = userEvent.setup();
    renderAt('/angka?tab=objects');
    await user.click(await screen.findByRole('button', { name: 'Edit Bebek' }));
    await screen.findByLabelText('Nama benda');
    await user.click(screen.getByRole('button', { name: 'Terbitkan' }));
    expect(await screen.findByText('Gambar harus berlatar transparan')).toBeInTheDocument();
  });
});

describe('AngkaLevelEditorPage', () => {
  it('shows the draft, its sections and the question preview', async () => {
    mockEditor();
    renderAt('/angka/levels/l2');
    expect(await screen.findByLabelText('Nama level')).toHaveValue('Hitung 1 sampai 10');
    expect(screen.getByText('Ada perubahan belum terbit')).toBeInTheDocument();
    expect(screen.getByText(/Versi terbit: v1/)).toBeInTheDocument();
    expect(screen.getByText(/diatur di kolom Akses/)).toBeInTheDocument();
    expect(screen.getByLabelText('Usia disarankan')).toBeInTheDocument();
    expect(screen.getByLabelText('Terbuka setelah')).toHaveTextContent('Level 1 · Hitung 1 sampai 5');
    expect(screen.getByRole('radio', { name: /Papan angka/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'Mudah dulu' })).toBeChecked();
    expect(screen.getByLabelText('Percobaan sebelum jawaban ditunjukkan')).toHaveValue('2');
    expect(screen.getByText(/Satu benda per soal, dipilih acak. 2 benda dipilih./)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Apel/, pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ikan/, pressed: false })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tersebar' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByRole('radio', { name: /^(Baris|Dadu|Dua baris|Tersebar|Melingkar|Kotak sepuluh|Campur)$/ })).toHaveLength(7);
    expect(screen.getAllByText('dari 10 soal')).toHaveLength(2);
    expect(screen.getByText('{benda} diganti otomatis dengan nama benda di soal.')).toBeInTheDocument();

    expect(await screen.findByText('Contoh soal 1 dari 2 · draft')).toBeInTheDocument();
    expect(screen.getByText('Ada berapa apel?')).toBeInTheDocument();
    expect(screen.getByText(/pratinjau ini sesuai dengan yang dilihat anak/)).toBeInTheDocument();
  });

  it('checks an answer in the preview with the draft feedback', async () => {
    mockEditor();
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByText('Ada berapa apel?');
    const periksa = screen.getByRole('button', { name: 'Periksa' });
    expect(periksa).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(periksa);
    expect(screen.getByRole('status')).toHaveTextContent('Hampir benar!');
    expect(screen.getByRole('status')).toHaveTextContent('Sentuh apel satu per satu');
    await user.click(screen.getByRole('button', { name: 'Hapus' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(periksa);
    expect(screen.getByRole('status')).toHaveTextContent('Hebat! Benar!');

    await user.click(screen.getByRole('button', { name: 'Soal berikutnya' }));
    expect(screen.getByText('Ada berapa bola?')).toBeInTheDocument();
  });

  it('asks for new questions with Acak ulang', async () => {
    mockEditor();
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByText('Ada berapa apel?');
    const first = JSON.parse(mock.history.post[0].data as string).seed;
    await user.click(screen.getByRole('button', { name: /Acak ulang/ }));
    await waitFor(() => expect(mock.history.post.length).toBeGreaterThan(1));
    expect(JSON.parse(mock.history.post.at(-1)!.data as string).seed).not.toBe(first);
  });

  it('autosaves two seconds after the last edit', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockEditor();
    mock
      .onPut('/admin/angka/levels/l2/draft')
      .reply((cfg) => [200, { data: { ...levelDraft({ draft_rev: 6 }), draft: JSON.parse(cfg.data).draft } }]);
    renderAt('/angka/levels/l2');
    const name = await screen.findByLabelText('Nama level');
    fireEvent.change(name, { target: { value: 'Hitung sampai 10' } });
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_MS - 500));
    expect(mock.history.put).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Ikan/ }));
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_MS + 100));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    const body = JSON.parse(mock.history.put[0].data as string);
    expect(body.draft_rev).toBe(5);
    expect(body.draft.name).toBe('Hitung sampai 10');
    expect(body.draft.object_ids).toEqual(['Apel', 'Bola', 'Ikan']);
  });

  it('asks to reload when someone else saved first', async () => {
    mockEditor();
    mock.onPut('/admin/angka/levels/l2/draft').reply(409, { code: 'DRAFT_CONFLICT' });
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    const name = await screen.findByLabelText('Nama level');
    fireEvent.change(name, { target: { value: 'x' } });
    await user.click(screen.getByRole('button', { name: /Simpan draft/ }));
    expect((await screen.findAllByText('Draft diubah oleh orang lain')).length).toBeGreaterThan(0);
  });

  it('highlights the fields a refused publish names', async () => {
    mockEditor();
    mock.onPost('/admin/angka/levels/l2/publish').reply(422, {
      code: 'VALIDATION_FAILED',
      fields: [
        { path: 'stars.two', code: 'GREATER_THAN_THREE' },
        { path: 'stars.three', code: 'LESS_THAN_TWO' },
      ],
    });
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    await user.click(screen.getByRole('button', { name: /Terbitkan/ }));
    await screen.findAllByText('Terbitkan Hitung 1 sampai 10?');
    await user.click(screen.getAllByRole('button', { name: 'Terbitkan' }).at(-1)!);
    expect(await screen.findByText('★★ tidak boleh lebih dari ★★★')).toBeInTheDocument();
    expect(screen.getByText('★★★ tidak boleh kurang dari ★★')).toBeInTheDocument();
  });

  it('names the numbers without audio and links to Kenal Angka', async () => {
    mockEditor();
    mock.onPost('/admin/angka/levels/l2/publish').reply(422, {
      code: 'VALIDATION_FAILED',
      fields: [
        { path: 'numbers.8', code: 'NUMBER_AUDIO_MISSING' },
        { path: 'numbers.10', code: 'NUMBER_AUDIO_MISSING' },
        { path: 'range.max', code: 'NUMBER_AUDIO_MISSING' },
      ],
    });
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    const header = screen.getAllByRole('button', { name: /Terbitkan/ }).find((b) => b.closest('.ant-modal') === null);
    await user.click(header!);
    await screen.findAllByText('Terbitkan Hitung 1 sampai 10?');
    await user.click(screen.getAllByRole('button', { name: 'Terbitkan' }).at(-1)!);
    expect(await screen.findByText('Angka 8, 10 belum punya suara yang terbit')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'tab Kenal Angka' }));
    expect(await screen.findByTestId('location')).toHaveTextContent('/angka?tab=numbers');
  });

  it('publishes a never-published level from Tampil di aplikasi', async () => {
    mockEditor({ status: 'draft', version: null });
    mock.onPost('/admin/angka/levels/l2/publish').reply(200, { data: { version: 1 } });
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    const shown = await screen.findByRole('switch', { name: 'Tampil di aplikasi' });
    expect(shown).toBeEnabled();
    expect(shown).not.toBeChecked();
    await user.click(shown);
    await waitFor(() => expect(mock.history.post.map((r) => r.url)).toContain('/admin/angka/levels/l2/publish'));
  });

  it('switching to Pilih dari 3 moves the stars to its defaults and the preview to three buttons', async () => {
    mockEditor();
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByText('Ada berapa apel?');
    await user.click(screen.getByRole('radio', { name: /Pilih dari 3 angka/ }));
    expect(screen.getByLabelText('Tiga bintang jika benar minimal')).toHaveValue('10');
    expect(screen.getByLabelText('Dua bintang jika benar minimal')).toHaveValue('8');
    expect(screen.getByText(/Rentang pas: 70–90% benar pertama/)).toBeInTheDocument();
  });

  it('Campur turns distractors on and offers objects that are not counted', async () => {
    mockEditor();
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    expect(screen.getByRole('switch', { name: 'Benda pengecoh' })).not.toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Campur' }));
    expect(screen.getByRole('switch', { name: 'Benda pengecoh' })).toBeChecked();
    expect(screen.getByRole('button', { name: /Pengecoh Ikan/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pengecoh Apel/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Pengecoh Ikan/ }));
    expect(screen.getByRole('button', { name: /Pengecoh Ikan/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('warns when the layout cannot show the range', async () => {
    mockEditor();
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    await user.click(screen.getByRole('radio', { name: 'Dadu' }));
    expect(screen.getByText('Susunan ini maksimal 6 benda; jumlah paling banyak sekarang 10.')).toBeInTheDocument();
  });

  it('offers review questions when the range starts above 1', async () => {
    mockEditor({ draft: { ...levelDraft().draft, range: { min: 6, max: 10 } } });
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    expect(await screen.findByText(/diambil dari angka 1–5/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah ulangan' }));
    expect(screen.getByLabelText('Soal ulangan')).toHaveValue('1');
  });

  it('previews Pilih dari 3, ten-frame cells and distractors', async () => {
    mockLists();
    mock.onGet('/admin/angka/levels/l2/draft').reply(200, { data: levelDraft() });
    mock.onPost('/admin/angka/levels/l2/preview').reply(200, {
      data: {
        ...preview,
        questions: [
          {
            ...preview.questions[0],
            layout: 'ten_frame',
            cells: Array.from({ length: 20 }, (_, i) => ({ x: i * 10, y: 50 })),
            distractor: { ...preview.questions[0].object, id: 'p', name: 'pisang' },
            distractor_points: [{ x: 40, y: 40 }],
            options: [2, 3, 4],
          },
        ],
      },
    });
    const user = userEvent.setup();
    renderAt('/angka/levels/l2');
    await screen.findByText('Ada berapa apel?');
    expect(screen.getAllByTestId('preview-cell')).toHaveLength(20);
    expect(screen.queryByRole('button', { name: 'Periksa' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Angka 2' }));
    expect(screen.getByRole('status')).toHaveTextContent('Hampir benar!');
    expect(screen.getByRole('button', { name: 'Angka 2, sudah dicoba' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Angka 3' }));
    expect(screen.getByRole('status')).toHaveTextContent('Hebat! Benar!');
  });

  it('disables publisher-only controls for editors', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    mockEditor();
    renderAt('/angka/levels/l2');
    await screen.findByLabelText('Nama level');
    const header = screen.getAllByRole('button', { name: /Terbitkan/ }).find((b) => b.closest('.ant-modal') === null);
    expect(header).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Tampil di aplikasi' })).toBeDisabled();
    expect(screen.getByLabelText('Nama level')).toBeEnabled();
  });
});
