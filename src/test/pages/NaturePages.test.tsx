import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Modal } from 'antd';
import api from '../../api/client';
import type { BadgeRow, SpeciesDetail, SpeciesRow } from '../../api/nature';
import { useAuthStore } from '../../store/authStore';
import SpeciesListPage from '../../pages/nature/SpeciesListPage';
import SpeciesEditorPage from '../../pages/nature/SpeciesEditorPage';
import TemplatesPage from '../../pages/nature/TemplatesPage';
import QueuePage from '../../pages/nature/QueuePage';
import QualityPage from '../../pages/nature/QualityPage';
import NatureSettingsPage from '../../pages/nature/NatureSettingsPage';
import EvaluationsPage from '../../pages/nature/EvaluationsPage';
import NatureBadgesPage from '../../pages/nature/BadgesPage';
import { allowedLevels, clipWarning, missingForSubmit } from '../../pages/nature/natureUtils';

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

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/nature/species" element={<SpeciesListPage />} />
          <Route path="/nature/species/:id" element={<SpeciesEditorPage />} />
          <Route path="/nature/templates" element={<TemplatesPage />} />
          <Route path="/nature/queue" element={<QueuePage />} />
          <Route path="/nature/quality" element={<QualityPage />} />
          <Route path="/nature/settings" element={<NatureSettingsPage />} />
          <Route path="/nature/evaluations" element={<EvaluationsPage />} />
          <Route path="/nature/badges" element={<NatureBadgesPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const speciesRow = (over: Partial<SpeciesRow> = {}): SpeciesRow => ({
  id: 'sp-1',
  scientific_name: 'Rosa canina',
  rank: 'species',
  child_name: 'Bunga Mawar',
  group_code: 'flower',
  safety_level: 'ok',
  never_safe: false,
  ar_card_id: null,
  ar_card_title: '',
  status: 'live',
  pending_review: false,
  photos_7d: 12,
  updated_at: '2026-12-01T03:00:00Z',
  ...over,
});

const clip = (text: string, over: Partial<{ url: string; stale: boolean; missing: boolean }> = {}) => ({
  text,
  url: 'https://cdn.test/a.mp3',
  stale: false,
  missing: false,
  ...over,
});

const detail = (over: Partial<SpeciesDetail> = {}): SpeciesDetail => ({
  id: 'sp-1',
  scientific_name: 'Rosa canina',
  rank: 'species',
  group_code: 'flower',
  gbif_key: 3010441,
  safety_level: 'ok',
  never_safe: false,
  ar_card_id: null,
  ar_card_title: '',
  status: 'live',
  current_version_id: 'v1',
  submitted_version_id: null,
  pending_review: false,
  reviewed_at: '2026-11-30T03:00:00Z',
  updated_at: '2026-12-01T03:00:00Z',
  content: {
    version: 3,
    child_name: 'Bunga Mawar',
    other_names: ['Mawar liar'],
    name_clip: clip('Bunga Mawar'),
    safety_message: 'Boleh dilihat',
    safety_clip: clip('Boleh dilihat'),
    first_aid_note: '',
    talk_prompt: 'Coba hitung kelopaknya',
    facts_young: [clip('Fakta 1'), clip('Fakta 2'), clip('Fakta 3')],
    facts_older: [clip('Fakta A'), clip('Fakta B'), clip('Fakta C')],
  },
  versions: [
    { id: 'v1', version: 3, child_name: 'Bunga Mawar', created_by: 'tim@arunika.id', created_at: '2026-11-30T03:00:00Z', current: true, submitted: false },
  ],
  lookalikes: [{ id: 'sp-2', scientific_name: 'Nerium oleander', child_name: 'Oleander', safety_level: 'poison_eat' }],
  ...over,
});

describe('SpeciesListPage', () => {
  it('should_show_the_library_with_names_and_safety', async () => {
    mock.onGet('/admin/nature/species').reply(200, { data: [speciesRow()], total: 1 });
    renderAt('/nature/species');
    expect(await screen.findByText('Bunga Mawar')).toBeInTheDocument();
    expect(screen.getByText('Rosa canina')).toBeInTheDocument();
    expect(screen.getByText('Boleh dilihat')).toBeInTheDocument();
  });

  it('should_say_how_many_entries_wait_for_an_approver', async () => {
    mock
      .onGet('/admin/nature/species')
      .reply(200, { data: [speciesRow({ pending_review: true })], total: 1 });
    renderAt('/nature/species');
    expect(await screen.findByText(/1 spesies menunggu approver/)).toBeInTheDocument();
  });

  it('should_limit_the_safety_choice_for_a_group_that_is_never_safe', async () => {
    mock.onGet('/admin/nature/species').reply(200, { data: [], total: 0 });
    renderAt('/nature/species');
    await userEvent.click(await screen.findByRole('button', { name: /Spesies baru/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama ilmiah'), 'Amanita muscaria');
    // The modal starts on a flower, which may be any level.
    expect(allowedLevels('flower')).toHaveLength(4);
    // A mushroom may never be below "do not eat", which is what the editor offers.
    expect(allowedLevels('mushroom')).toEqual(['poison_eat']);
  });
});

describe('SpeciesEditorPage', () => {
  beforeEach(() => {
    mock.onGet('/admin/content/ar-cards').reply(200, { data: [{ id: 'card-1', title: 'Mawar' }] });
  });

  it('should_show_the_words_a_child_hears_and_the_lookalike_safety', async () => {
    mock.onGet('/admin/nature/species/sp-1').reply(200, { data: detail() });
    renderAt('/nature/species/sp-1');
    expect(await screen.findByDisplayValue('Rosa canina')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bunga Mawar')).toBeInTheDocument();
    // The look-alike's own level is shown, because the answer uses the strictest.
    expect(screen.getByText('Oleander')).toBeInTheDocument();
    expect(screen.getByText('Jangan dimakan')).toBeInTheDocument();
  });

  it('should_say_a_live_species_keeps_serving_while_a_version_waits', async () => {
    mock
      .onGet('/admin/nature/species/sp-1')
      .reply(200, { data: detail({ pending_review: true, submitted_version_id: 'v4' }) });
    renderAt('/nature/species/sp-1');
    expect(await screen.findByText(/Versi baru menunggu approver/)).toBeInTheDocument();
    expect(
      screen.getByText(/masih mendengar versi yang sudah disetujui/),
    ).toBeInTheDocument();
  });

  it('should_block_approval_while_a_recording_does_not_match_its_text', async () => {
    const d = detail({ pending_review: true, submitted_version_id: 'v4' });
    d.content.safety_clip = clip('Jangan dipegang', { stale: true });
    mock.onGet('/admin/nature/species/sp-1').reply(200, { data: d });
    renderAt('/nature/species/sp-1');
    expect(await screen.findByText(/Rekaman belum siap/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Setujui' })).toBeDisabled();
  });

  it('should_not_offer_approval_to_a_reviewer', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    mock
      .onGet('/admin/nature/species/sp-1')
      .reply(200, { data: detail({ pending_review: true, submitted_version_id: 'v4' }) });
    renderAt('/nature/species/sp-1');
    expect(await screen.findByDisplayValue('Rosa canina')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
  });

  it('should_refuse_to_submit_an_incomplete_version', async () => {
    const d = detail();
    d.content.facts_young = [clip('Satu saja')];
    mock.onGet('/admin/nature/species/sp-1').reply(200, { data: d });
    renderAt('/nature/species/sp-1');
    expect(await screen.findByText(/Belum bisa diajukan/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajukan review' })).toBeDisabled();
  });

  it('should_send_the_edited_version_with_the_version_it_started_from', async () => {
    mock.onGet('/admin/nature/species/sp-1').reply(200, { data: detail() });
    let body: Record<string, unknown> = {};
    mock.onPut('/admin/nature/species/sp-1').reply((config) => {
      body = JSON.parse(config.data);
      return [200, { data: detail() }];
    });
    renderAt('/nature/species/sp-1');
    const name = await screen.findByDisplayValue('Bunga Mawar');
    await userEvent.clear(name);
    await userEvent.type(name, 'Mawar Hutan');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan versi' }));
    await waitFor(() => expect(body.base_version).toBe(3));
    expect((body.content as { child_name: string }).child_name).toBe('Mawar Hutan');
  });

  it('should_warn_when_the_change_would_make_a_live_species_less_safe', async () => {
    mock
      .onGet('/admin/nature/species/sp-1')
      .reply(200, { data: detail({ safety_level: 'no_touch' }) });
    renderAt('/nature/species/sp-1');
    const select = await screen.findByLabelText('Tingkat keamanan');
    await userEvent.click(select);
    await userEvent.click(await screen.findByTitle('Boleh dilihat'));
    expect(await screen.findByText(/jadi kurang aman/)).toBeInTheDocument();
  });
});

describe('TemplatesPage', () => {
  const template = {
    group_code: 'mushroom',
    child_name: 'Jamur',
    safety_level: 'poison_eat',
    never_safe: true,
    safety_message: 'Jangan dimakan ya',
    safety_clip: clip('Jangan dimakan ya'),
    facts: [clip('Jamur tumbuh di tempat lembap')],
    updated_at: '2026-12-01T03:00:00Z',
  };

  it('should_tell_a_reviewer_that_templates_are_approver_only', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    mock.onGet('/admin/nature/templates').reply(200, { data: [template] });
    renderAt('/nature/templates');
    await userEvent.click(await screen.findByRole('button', { name: /Jamur/ }));
    expect(await screen.findByText(/Hanya approver atau admin/)).toBeInTheDocument();
  });

  it('should_explain_the_floor_of_a_group_that_is_never_safe', async () => {
    mock.onGet('/admin/nature/templates').reply(200, { data: [template] });
    renderAt('/nature/templates');
    await userEvent.click(await screen.findByRole('button', { name: /Jamur/ }));
    expect(await screen.findByText(/tidak bisa di bawah/)).toBeInTheDocument();
  });
});

describe('QueuePage', () => {
  it('should_list_what_children_photographed_and_curate_it', async () => {
    mock.onGet('/admin/nature/queue').reply(200, {
      data: [
        {
          provider: 'bioclip',
          taxon_key: 'gbif:5231190',
          taxon_name: 'Passer montanus',
          group_code: 'bird',
          never_safe: false,
          count: 31,
          last_seen_at: '2026-12-01T03:00:00Z',
        },
      ],
    });
    mock.onPost('/admin/nature/queue/curate').reply(200, { data: detail({ id: 'sp-9' }) });
    renderAt('/nature/queue');
    expect(await screen.findByText('Passer montanus')).toBeInTheDocument();
    expect(screen.getByText('31')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kurasi' }));
    await waitFor(() =>
      expect(mock.history.post.some((r) => r.url?.includes('/queue/curate'))).toBe(true),
    );
  });
});

describe('QualityPage', () => {
  const report = {
    days: 7,
    photos: 120,
    children: 40,
    bands: { high: 70, medium: 30, low: 15, refused: 5 },
    sources: { curated: 40, template: 80 },
    safety: { ok: 60, care: 60 },
    wrong_flags: 30,
    picked_none: 3,
    refused: 5,
    errors: 2,
    cost_eur: 0.48,
    providers: [
      {
        provider: 'plantnet',
        photos: 100,
        fallback_used: 4,
        errors: 2,
        wrong_flags: 25,
        p50_latency_ms: 800,
        p90_latency_ms: 4200,
        cost_eur: 0.48,
      },
    ],
    groups: [],
    daily: [],
    top_wrong: [
      { species_id: 'sp-1', scientific_name: 'Rosa canina', child_name: 'Bunga Mawar', wrong_flags: 25, photos: 60 },
    ],
    stale_clips: 2,
    library_live: 12,
  };

  it('should_show_the_numbers_and_flag_a_library_that_is_mostly_templates', async () => {
    mock.onGet('/admin/nature/quality').reply(200, { data: report });
    mock.onGet('/admin/nature/stale-clips').reply(200, { data: [] });
    renderAt('/nature/quality');
    expect(await screen.findByText('120')).toBeInTheDocument();
    expect(screen.getByText(/Lebih dari separuh jawaban masih templat/)).toBeInTheDocument();
    // A correction rate of a quarter is worth noticing.
    expect(screen.getByText('Tingkat koreksi: 25.0%')).toBeInTheDocument();
  });

  it('should_list_recordings_that_cannot_be_played', async () => {
    mock.onGet('/admin/nature/quality').reply(200, { data: report });
    mock.onGet('/admin/nature/stale-clips').reply(200, {
      data: [
        {
          species_id: 'sp-1',
          scientific_name: 'Rosa canina',
          child_name: 'Bunga Mawar',
          status: 'live',
          live: true,
          field: 'safety_clip',
          problem: 'stale',
          text: 'Jangan dipegang',
        },
      ],
    });
    renderAt('/nature/quality');
    expect(await screen.findByText(/1 rekaman belum bisa diputar/)).toBeInTheDocument();
    expect(screen.getByText('teks berubah')).toBeInTheDocument();
  });
});

describe('NatureSettingsPage', () => {
  const settings = {
    enabled: true,
    routes: { plant: { primary: 'plantnet', fallback: 'bioclip' }, unknown: { primary: 'bioclip' } },
    thresholds: { default: { t_high: 0.7, t_low: 0.4, lead: 0.2, safety_candidate: 0.15 } },
    daily_limit: 30,
    device_cap: 60,
    plantnet_plan: 'free' as const,
    plantnet_guard: 450,
    level_thresholds: [1, 10, 20],
    require_server_face_check: false,
    prices: { plantnet: 0, bioclip: 0 },
    cost_alert_eur: 5,
    updated_at: {},
  };

  beforeEach(() => {
    mock.onGet('/admin/nature/settings').reply(200, { data: settings });
    mock.onGet('/admin/nature/missions').reply(200, {
      data: [
        {
          id: 'm1',
          code: 'find_three_plants',
          title: 'Temukan 3 tumbuhan',
          rule: {},
          sticker_code: 'daun',
          active: true,
          active_children: 5,
          completed: 2,
        },
      ],
    });
  });

  it('should_refuse_a_safety_candidate_above_the_low_threshold', async () => {
    renderAt('/nature/settings');
    const field = await screen.findByLabelText('Kandidat yang ikut aturan keamanan');
    // A change event rather than typing: antd's number input keeps its old
    // value, so typed characters would land in front of it.
    fireEvent.change(field, { target: { value: '0.6' } });
    expect(await screen.findByText(/Kandidat keamanan tidak boleh di atas ambang rendah/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simpan ambang' })).toBeDisabled();
  });

  it('should_let_an_approver_pull_the_kill_switch', async () => {
    mock.onPut('/admin/nature/settings').reply(200, { data: { ...settings, enabled: false } });
    renderAt('/nature/settings');
    await userEvent.click(await screen.findByLabelText('Tanya Alam aktif'));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data)).toEqual({ enabled: false });
  });

  it('should_show_a_reviewer_the_settings_without_letting_them_save', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    renderAt('/nature/settings');
    expect(await screen.findByText(/Hanya approver atau admin/)).toBeInTheDocument();
    expect(screen.getByLabelText('Foto per anak per hari')).toBeDisabled();
  });

  it('should_list_the_weekly_missions', async () => {
    renderAt('/nature/settings');
    expect(await screen.findByText('Temukan 3 tumbuhan')).toBeInTheDocument();
  });
});

describe('EvaluationsPage', () => {
  const run = {
    id: 'run-1',
    name: 'set-1',
    providers: ['bioclip'],
    status: 'done' as const,
    total: 2,
    done: 2,
    created_at: '2026-12-01T03:00:00Z',
    finished_at: '2026-12-01T03:05:00Z',
  };
  const metrics = (dangerous: number) => ({
    provider: 'bioclip',
    items: 100,
    answered: 100,
    errors: 0,
    species_correct: 70,
    species_accuracy: 0.7,
    name_correct: 60,
    name_accuracy: 0.6,
    bands: { high: 60 },
    sources: { curated: 60 },
    calibration_error: 0.04,
    dangerous_missed: dangerous,
    dangerous_items: 20,
    p50_latency_ms: 1800,
    p90_latency_ms: 2600,
    curve: [{ raw: 0, calibrated: 0.1 }],
  });

  it('should_block_the_curve_of_a_run_that_missed_something_dangerous', async () => {
    mock.onGet('/admin/nature/evaluations').reply(200, { data: [run] });
    mock
      .onGet('/admin/nature/evaluations/run-1')
      .reply(200, { data: { ...run, metrics: [metrics(2)] } });
    renderAt('/nature/evaluations');
    await userEvent.click(await screen.findByRole('button', { name: /set-1/ }));
    expect(await screen.findByText('2 / 20')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pakai kurva' })).toBeDisabled();
  });

  it('should_apply_the_curve_of_a_clean_run', async () => {
    mock.onGet('/admin/nature/evaluations').reply(200, { data: [run] });
    mock
      .onGet('/admin/nature/evaluations/run-1')
      .reply(200, { data: { ...run, metrics: [metrics(0)] } });
    mock.onPost('/admin/nature/evaluations/run-1/calibration').reply(204);
    renderAt('/nature/evaluations');
    await userEvent.click(await screen.findByRole('button', { name: /set-1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Pakai kurva' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ provider: 'bioclip' });
  });

  it('should_start_a_run_from_a_pasted_csv', async () => {
    mock.onGet('/admin/nature/evaluations').reply(200, { data: [] });
    mock.onPost('/admin/nature/evaluations').reply(202, { data: run });
    mock.onGet('/admin/nature/evaluations/run-1').reply(200, { data: { ...run, metrics: [] } });
    renderAt('/nature/evaluations');
    await userEvent.click(await screen.findByRole('button', { name: /Jalankan run baru/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText('Set foto (CSV)'),
      'https://cdn.test/1.jpg,Rosa canina,false',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Jalankan' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data).csv).toContain('Rosa canina');
  });
});

describe('NatureBadgesPage', () => {
  const badge = (over: Partial<BadgeRow> = {}): BadgeRow => ({
    id: 'b1',
    code: 'pengamat_serangga',
    feature: 'nature',
    title: 'Pengamat Serangga',
    description: '',
    image_url: '',
    rule: { type: 'nature_group_count', group: 'insect', count: 5 },
    sort: 0,
    active: false,
    earned: 0,
    updated_at: '2026-12-01T03:00:00Z',
    ...over,
  });

  it('should_show_the_rule_in_words', async () => {
    mock.onGet('/admin/nature/badges').reply(200, { data: [badge()] });
    renderAt('/nature/badges');
    expect(await screen.findByText('5 spesies Serangga')).toBeInTheDocument();
  });

  it('should_lock_the_rule_of_an_active_badge', async () => {
    mock.onGet('/admin/nature/badges').reply(200, { data: [badge({ active: true, earned: 12 })] });
    renderAt('/nature/badges');
    await userEvent.click(await screen.findByRole('button', { name: 'Ubah' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/aturannya tidak bisa diubah/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Jumlah')).toBeDisabled();
  });

  it('should_create_a_badge_switched_off', async () => {
    mock.onGet('/admin/nature/badges').reply(200, { data: [] });
    mock.onPost('/admin/nature/badges').reply(201, { data: badge() });
    renderAt('/nature/badges');
    await userEvent.click(await screen.findByRole('button', { name: /Lencana baru/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Kode'), 'pengamat_serangga');
    await userEvent.type(within(dialog).getByLabelText('Judul'), 'Pengamat Serangga');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent.rule).toEqual({ type: 'nature_group_count', group: 'insect', count: 5 });
    // The page never asks for "active": only an approver turns a badge on.
    expect(sent).not.toHaveProperty('active');
  });

  it('should_show_a_reviewer_the_state_without_a_switch', async () => {
    useAuthStore.setState({ role: 'reviewer' });
    mock.onGet('/admin/nature/badges').reply(200, { data: [badge({ active: true })] });
    renderAt('/nature/badges');
    expect(await screen.findByText('aktif')).toBeInTheDocument();
    expect(screen.queryByLabelText('Aktifkan Pengamat Serangga')).not.toBeInTheDocument();
  });
});

describe('nature helpers', () => {
  it('should_name_what_is_missing_before_a_version_can_be_submitted', () => {
    expect(
      missingForSubmit({
        child_name: '',
        safety_message: ' ',
        facts_young: [{ text: 'satu' }],
        facts_older: [{ text: 'a' }, { text: 'b' }, { text: 'c' }],
      }),
    ).toEqual(['nama anak', 'pesan keamanan', '3 fakta usia kecil']);
  });

  it('should_explain_why_a_recording_cannot_be_played', () => {
    expect(clipWarning({ text: 'a', url: 'https://x/a.mp3', stale: true })).toMatch(/Rekam ulang/);
    expect(clipWarning({ text: 'a', url: '', missing: true })).toMatch(/belum ada rekaman/);
    expect(clipWarning({ text: 'a', url: 'http://x/a.mp3' })).toMatch(/https/);
    expect(clipWarning({ text: 'a', url: 'https://x/a.mp3' })).toBe('');
  });
});
