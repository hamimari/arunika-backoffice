import api from './client';

/** Safety levels, least to most severe. The order matters for the badges and
 *  the editor's warnings; the backend is the one that enforces it. */
export type SafetyLevel = 'ok' | 'care' | 'no_touch' | 'poison_eat';
export type SpeciesStatus = 'draft' | 'in_review' | 'live';

export const SAFETY_LABELS: Record<SafetyLevel, string> = {
  ok: 'Boleh dilihat',
  care: 'Hati-hati',
  no_touch: 'Jangan dipegang',
  poison_eat: 'Jangan dimakan',
};

export const SAFETY_ORDER: SafetyLevel[] = [
  'ok',
  'care',
  'no_touch',
  'poison_eat',
];

/** Groups a species can belong to, as the backend's CHECK constraint allows. */
export const GROUPS = [
  'flower',
  'tree',
  'plant',
  'insect',
  'bird',
  'mammal',
  'reptile',
  'amphibian',
  'fish',
  'spider',
  'mushroom',
  'pet',
  'farm',
  'other',
] as const;
export type GroupCode = (typeof GROUPS)[number];

export const GROUP_LABELS: Record<GroupCode, string> = {
  flower: 'Bunga',
  tree: 'Pohon',
  plant: 'Tanaman',
  insect: 'Serangga',
  bird: 'Burung',
  mammal: 'Mamalia',
  reptile: 'Reptil',
  amphibian: 'Amfibi',
  fish: 'Ikan',
  spider: 'Laba-laba',
  mushroom: 'Jamur',
  pet: 'Hewan peliharaan',
  farm: 'Hewan ternak',
  other: 'Lainnya',
};

/** Groups whose safety level can never be lowered below a floor set in the
 *  backend's code. The editor shows why the choice is limited. */
export const GROUP_FLOORS: Partial<Record<GroupCode, SafetyLevel>> = {
  mushroom: 'poison_eat',
  reptile: 'no_touch',
  spider: 'no_touch',
};

/** The longest a fact may be, so it still fits a child's screen. */
export const MAX_FACT_CHARS = 90;

/** One line a child hears, with the recording that reads it. */
export interface Clip {
  text: string;
  url: string;
  /** The text changed after the recording was attached, so it is not played. */
  stale?: boolean;
  /** There is text but no recording. */
  missing?: boolean;
}

export interface ClipInput {
  text: string;
  url: string;
}

export interface SpeciesContent {
  version?: number;
  child_name: string;
  other_names: string[];
  name_clip: Clip;
  safety_message: string;
  safety_clip: Clip;
  first_aid_note: string;
  talk_prompt: string;
  facts_young: Clip[];
  facts_older: Clip[];
}

export interface SpeciesVersionRow {
  id: string;
  version: number;
  child_name: string;
  created_by: string;
  created_at: string;
  current: boolean;
  submitted: boolean;
}

export interface LookalikeRow {
  id: string;
  scientific_name: string;
  child_name: string;
  safety_level: SafetyLevel;
}

export interface TemplatePreview {
  child_name: string;
  safety_level: SafetyLevel;
  safety_message: string;
  facts: string[];
}

export interface SpeciesDetail {
  id: string;
  scientific_name: string;
  rank: 'species' | 'genus' | 'family';
  group_code: GroupCode;
  gbif_key: number | null;
  safety_level: SafetyLevel;
  never_safe: boolean;
  ar_card_id: string | null;
  ar_card_title?: string;
  status: SpeciesStatus;
  current_version_id: string | null;
  submitted_version_id: string | null;
  pending_review: boolean;
  reviewed_at: string | null;
  updated_at: string;
  content: SpeciesContent;
  versions: SpeciesVersionRow[];
  lookalikes: LookalikeRow[];
  template_preview?: TemplatePreview;
}

export interface SpeciesRow {
  id: string;
  scientific_name: string;
  rank: string;
  child_name: string;
  group_code: GroupCode;
  safety_level: SafetyLevel;
  never_safe: boolean;
  ar_card_id: string | null;
  ar_card_title: string;
  status: SpeciesStatus;
  pending_review: boolean;
  photos_7d: number;
  updated_at: string;
}

export interface SpeciesSave {
  scientific_name: string;
  rank: string;
  group_code: GroupCode;
  gbif_key: number | null;
  safety_level: SafetyLevel;
  never_safe: boolean;
  ar_card_id: string | null;
  base_version: number;
  content: {
    child_name: string;
    other_names: string[];
    name_clip: ClipInput;
    safety_message: string;
    safety_clip: ClipInput;
    first_aid_note: string;
    talk_prompt: string;
    facts_young: ClipInput[];
    facts_older: ClipInput[];
  };
}

export interface TemplateView {
  group_code: GroupCode;
  child_name: string;
  safety_level: SafetyLevel;
  never_safe: boolean;
  safety_message: string;
  safety_clip: Clip;
  facts: Clip[];
  updated_at: string;
}

export interface QueueRow {
  provider: string;
  taxon_key: string;
  taxon_name: string;
  group_code: GroupCode;
  never_safe: boolean;
  count: number;
  last_seen_at: string;
}

export interface ProviderStat {
  provider: string;
  photos: number;
  fallback_used: number;
  errors: number;
  wrong_flags: number;
  p50_latency_ms: number;
  p90_latency_ms: number;
  cost_eur: number;
}

export interface QualityReport {
  days: number;
  photos: number;
  children: number;
  bands: Record<string, number>;
  sources: Record<string, number>;
  safety: Record<string, number>;
  wrong_flags: number;
  picked_none: number;
  refused: number;
  errors: number;
  cost_eur: number;
  providers: ProviderStat[];
  groups: {
    route_group: string;
    photos: number;
    high_band: number;
    template_use: number;
    wrong_rate: number;
  }[];
  daily: { day: string; photos: number; cost_eur: number }[];
  top_wrong: {
    species_id: string | null;
    scientific_name: string;
    child_name: string;
    wrong_flags: number;
    photos: number;
  }[];
  stale_clips: number;
  library_live: number;
}

export interface StaleClipRow {
  species_id: string;
  scientific_name: string;
  child_name: string;
  status: SpeciesStatus;
  live: boolean;
  field: string;
  problem: 'stale' | 'missing';
  text: string;
}

export interface Thresholds {
  t_high: number;
  t_low: number;
  lead: number;
  safety_candidate: number;
}

export interface NatureSettings {
  enabled: boolean;
  routes: Record<string, { primary?: string; fallback?: string }>;
  thresholds: Record<string, Thresholds>;
  daily_limit: number;
  device_cap: number;
  plantnet_plan: 'free' | 'pro';
  plantnet_guard: number;
  level_thresholds: number[];
  require_server_face_check: boolean;
  prices: Record<string, number>;
  cost_alert_eur: number;
  updated_at: Record<string, string>;
}

export interface MissionRow {
  id: string;
  code: string;
  title: string;
  rule: Record<string, unknown>;
  sticker_code: string;
  active: boolean;
  active_children: number;
  completed: number;
}

export interface BadgeRow {
  id: string;
  code: string;
  feature: string;
  title: string;
  description: string;
  image_url: string;
  rule: Record<string, unknown>;
  sort: number;
  active: boolean;
  earned: number;
  updated_at: string;
}

export interface BadgeInput {
  code?: string;
  title: string;
  description: string;
  image_url: string;
  rule: Record<string, unknown>;
  sort: number;
}

export interface EvalMetrics {
  provider: string;
  items: number;
  answered: number;
  errors: number;
  species_correct: number;
  species_accuracy: number;
  name_correct: number;
  name_accuracy: number;
  bands: Record<string, number>;
  sources: Record<string, number>;
  calibration_error: number;
  dangerous_missed: number;
  dangerous_items: number;
  p50_latency_ms: number;
  p90_latency_ms: number;
  curve: { raw: number; calibrated: number }[];
}

export interface EvaluationRow {
  id: string;
  name: string;
  providers: string[];
  status: 'running' | 'done' | 'failed';
  total: number;
  done: number;
  error?: string;
  created_at: string;
  finished_at: string | null;
}

export interface EvaluationReport extends EvaluationRow {
  metrics: EvalMetrics[];
  previous_metrics?: EvalMetrics[];
  deltas?: {
    provider: string;
    species_accuracy_delta: number;
    dangerous_missed_delta: number;
    calibration_error_delta: number;
  }[];
  failures?: {
    provider: string;
    index: number;
    top_name: string;
    band: string;
    safety: string;
    dangerous_missed: boolean;
    error?: string;
  }[];
}

export interface SpeciesListParams {
  status?: string;
  group?: string;
  q?: string;
  pending?: boolean;
  page?: number;
  per_page?: number;
}

const base = '/admin/nature';

export const natureApi = {
  listSpecies: (
    params: SpeciesListParams,
  ): Promise<{ rows: SpeciesRow[]; total: number }> =>
    api
      .get(`${base}/species`, { params })
      .then((r) => ({ rows: r.data.data ?? [], total: r.data.total ?? 0 })),
  getSpecies: (id: string): Promise<SpeciesDetail> =>
    api.get(`${base}/species/${id}`).then((r) => r.data.data),
  createSpecies: (body: Partial<SpeciesSave>): Promise<SpeciesDetail> =>
    api.post(`${base}/species`, body).then((r) => r.data.data),
  saveSpecies: (id: string, body: SpeciesSave): Promise<SpeciesDetail> =>
    api.put(`${base}/species/${id}`, body).then((r) => r.data.data),
  submitSpecies: (id: string): Promise<SpeciesDetail> =>
    api.post(`${base}/species/${id}/submit`).then((r) => r.data.data),
  approveSpecies: (id: string): Promise<SpeciesDetail> =>
    api.post(`${base}/species/${id}/approve`).then((r) => r.data.data),
  returnSpecies: (id: string, reason: string): Promise<SpeciesDetail> =>
    api
      .post(`${base}/species/${id}/return`, { reason })
      .then((r) => r.data.data),
  setLookalikes: (id: string, ids: string[]): Promise<SpeciesDetail> =>
    api
      .put(`${base}/species/${id}/lookalikes`, { ids })
      .then((r) => r.data.data),

  templates: (): Promise<TemplateView[]> =>
    api.get(`${base}/templates`).then((r) => r.data.data ?? []),
  saveTemplate: (
    group: string,
    body: {
      child_name: string;
      safety_level: SafetyLevel;
      safety_message: string;
      safety_clip: ClipInput;
      facts: ClipInput[];
    },
  ): Promise<TemplateView> =>
    api.put(`${base}/templates/${group}`, body).then((r) => r.data.data),

  queue: (limit = 100): Promise<QueueRow[]> =>
    api
      .get(`${base}/queue`, { params: { limit } })
      .then((r) => r.data.data ?? []),
  curate: (provider: string, taxon_key: string): Promise<SpeciesDetail> =>
    api
      .post(`${base}/queue/curate`, { provider, taxon_key })
      .then((r) => r.data.data),

  quality: (days = 7): Promise<QualityReport> =>
    api.get(`${base}/quality`, { params: { days } }).then((r) => r.data.data),
  staleClips: (limit = 200): Promise<StaleClipRow[]> =>
    api
      .get(`${base}/stale-clips`, { params: { limit } })
      .then((r) => r.data.data ?? []),

  settings: (): Promise<NatureSettings> =>
    api.get(`${base}/settings`).then((r) => r.data.data),
  saveSettings: (body: Record<string, unknown>): Promise<NatureSettings> =>
    api.put(`${base}/settings`, body).then((r) => r.data.data),

  missions: (): Promise<MissionRow[]> =>
    api.get(`${base}/missions`).then((r) => r.data.data ?? []),
  setMissionActive: (id: string, active: boolean) =>
    api.patch(`${base}/missions/${id}`, { active }),

  badges: (): Promise<BadgeRow[]> =>
    api.get(`${base}/badges`).then((r) => r.data.data ?? []),
  createBadge: (body: BadgeInput): Promise<BadgeRow> =>
    api.post(`${base}/badges`, body).then((r) => r.data.data),
  saveBadge: (id: string, body: BadgeInput): Promise<BadgeRow> =>
    api.put(`${base}/badges/${id}`, body).then((r) => r.data.data),
  setBadgeActive: (id: string, active: boolean): Promise<BadgeRow> =>
    api.patch(`${base}/badges/${id}`, { active }).then((r) => r.data.data),

  evaluations: (limit = 20): Promise<EvaluationRow[]> =>
    api
      .get(`${base}/evaluations`, { params: { limit } })
      .then((r) => r.data.data ?? []),
  evaluation: (id: string): Promise<EvaluationReport> =>
    api.get(`${base}/evaluations/${id}`).then((r) => r.data.data),
  startEvaluation: (body: {
    name: string;
    csv: string;
    providers?: string[];
  }): Promise<EvaluationRow> =>
    api.post(`${base}/evaluations`, body).then((r) => r.data.data),
  applyCalibration: (id: string, provider: string) =>
    api.post(`${base}/evaluations/${id}/calibration`, { provider }),
};

/** The backend's error code (APPROVER_REQUIRED, CLIPS_INVALID, ...), if any. */
export function natureErrorCode(err: unknown): string | undefined {
  return (err as { response?: { data?: { code?: string } } })?.response?.data
    ?.code;
}

/** The fields the backend named in a 422, if any. */
export function natureErrorFields(err: unknown): string[] {
  return (
    (err as { response?: { data?: { fields?: string[] } } })?.response?.data
      ?.fields ?? []
  );
}

/** What to tell the editor about a refused save, submit or approval. */
export function natureErrorText(err: unknown): string {
  const code = natureErrorCode(err);
  const fields = natureErrorFields(err);
  const list = fields.length ? ` (${fields.join(', ')})` : '';
  switch (code) {
    case 'APPROVER_REQUIRED':
      return 'Perubahan ini menurunkan tingkat keamanan spesies yang sudah tayang, jadi perlu approver.';
    case 'SPECIES_CONFLICT':
      return 'Spesies ini sudah diubah orang lain. Muat ulang halaman dulu ya.';
    case 'SPECIES_EXISTS':
      return 'Nama ilmiah ini sudah ada di pustaka.';
    case 'SAFETY_TOO_LOW':
      return 'Grup ini tidak boleh lebih rendah dari batas keamanannya.';
    case 'INCOMPLETE':
      return `Belum lengkap: nama anak, pesan keamanan, dan 3 fakta tiap usia${list}.`;
    case 'CLIPS_INVALID':
      return `Ada rekaman yang belum cocok dengan teksnya atau belum diunggah${list}.`;
    case 'AUDIO_UNREACHABLE':
      return `Rekaman tidak bisa dibuka${list}. Pakai URL https yang bisa diakses publik.`;
    case 'NOTHING_TO_SUBMIT':
      return 'Tidak ada perubahan baru untuk diajukan.';
    case 'NOT_SUBMITTED':
      return 'Tidak ada versi yang sedang diajukan.';
    case 'BADGE_ACTIVE':
      return 'Lencana ini sudah aktif, jadi aturannya tidak bisa diubah. Matikan dulu atau buat lencana baru.';
    case 'BADGE_EXISTS':
      return 'Kode lencana ini sudah dipakai.';
    case 'DANGEROUS_MISSED':
      return 'Run ini masih meloloskan hal berbahaya, jadi kurvanya tidak boleh dipakai.';
    case 'EVAL_NOT_DONE':
      return 'Run belum selesai.';
    case 'NO_CURVE':
      return 'Run ini belum menghasilkan kurva.';
    case 'NO_PROVIDER':
      return `Provider tidak tersedia${list}.`;
    case 'INVALID_CSV':
      return `CSV belum benar${list}. Kolomnya: image_url,label,never_safe.`;
    case 'INVALID_FIELDS':
      return `Ada isian yang belum benar${list}.`;
    default:
      return 'Gagal menyimpan. Coba lagi ya.';
  }
}

/** Whether a clip can be played: it has a recording and the text has not
 *  changed since it was made. The app follows the same rule. */
export function clipPlayable(clip?: Clip | null): boolean {
  return !!clip && !!clip.url && !clip.stale;
}
