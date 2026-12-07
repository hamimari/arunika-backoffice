/** Admin API of Peta Petualangan (openspec add-peta-petualangan, api-contract.md). */
import api from './client';

export type PpFeatureRole = 'pp_content' | 'pp_moderator';

export type PpGroup =
  | 'hiasan' | 'alam' | 'bangunan' | 'bermain' | 'jalur' | 'perabot' | 'mainan' | 'ruang' | 'penanda';
export type PpAppTab = 'stiker' | 'gambar' | 'jalur' | 'penanda' | 'perabot' | 'mainan' | 'ruangan';
export type PpLayer = 'dalam' | 'luar' | 'keduanya';
export type PpMapLayer = 'dalam' | 'luar';
export type PpStatus = 'draft' | 'live' | 'hidden';

export interface PpComponentFields {
  name: string;
  grp: PpGroup;
  app_tab: PpAppTab;
  layer: PpLayer;
  w: number;
  h: number;
  is_path: boolean;
  unsafe: boolean;
  blocking: boolean;
  rotatable: boolean;
  connects: boolean;
  links_layer: boolean;
  visible: boolean;
  sort: number;
}

export interface PpComponent extends PpComponentFields {
  id: string;
  svg_url: string | null;
  svg_bytes: number | null;
  used_in_maps: number;
  in_pack: number | null;
  changed_since_pack: boolean;
}

export interface PpBaseFields {
  id: string;
  name: string;
  kind: 'inside' | 'outside';
}

export interface PpBase extends PpBaseFields {
  svg_url: string | null;
  svg_bytes: number | null;
}

export interface PpSvgUpload {
  svg_url: string;
  svg_bytes: number;
  svg_sha256: string;
}

export interface PpPack {
  version: number;
  size_bytes: number;
  sha256: string;
  published_at: string;
  published_by_email: string | null;
}

export interface PpPackError {
  component_id: string;
  reason: string;
}

export interface PpPackCheck {
  ok: boolean;
  errors: PpPackError[];
  size_bytes: number;
  unsafe_turned_on: { component_id: string; hunts: number }[];
}

export interface PpPublished {
  version: number;
  url: string;
  sha256: string;
  size_bytes: number;
  hunts_marked_needs_review: number;
}

export interface PpRiddleFields {
  component_id: string;
  text: string;
  age_min: number;
  age_max: number;
  voice_asset_id: string | null;
  status: PpStatus;
}

export interface PpRiddle extends PpRiddleFields {
  id: string;
  component_name: string;
  voice_url: string | null;
  used_in_hunts: number;
}

export interface PpTemplateFields {
  name: string;
  description: string;
  layers: PpMapLayer[];
  doc: unknown;
  premium: boolean;
  age_min: number | null;
  age_max: number | null;
  status: PpStatus;
  sort: number;
}

export interface PpTemplate extends PpTemplateFields {
  id: string;
}

export interface PpIdeaStep {
  component_id: string;
  layer: PpMapLayer;
}

export interface PpIdeaFields {
  name: string;
  steps: PpIdeaStep[];
  age_min: number;
  age_max: number;
  premium: boolean;
  status: PpStatus;
}

export interface PpIdea extends PpIdeaFields {
  id: string;
}

export interface PpStats {
  codes_created: number;
  families_joined: number;
  requests_declined_pct: number | null;
  holds_auto: number;
  holds_open: number;
  maps_started: number;
  maps_with_hunt: number;
  hunts_ready: number;
  hunts_both_layers_pct: number | null;
  plays_started: number;
  plays_finished: number;
  median_play_minutes: number | null;
  playdate_codes_played_pct: number | null;
}

export type PpHoldStatus = 'open' | 'allowed' | 'hidden';
export type PpHoldField = 'text' | 'voice' | 'title';
export type PpDecision = 'allow' | 'hide';

export interface PpHold {
  id: string;
  share_id: string;
  hunt_title: string;
  field: PpHoldField;
  reasons: string[];
  created_at: string;
  status: PpHoldStatus;
}

export interface PpHoldDetail {
  id: string;
  field: PpHoldField;
  reasons: string[];
  text: string | null;
  voice_url: string | null;
  context: { position: number | null; layer: PpMapLayer | null; room_name: string | null };
}

export interface PpPage<T> {
  data: T[];
  total: number;
}

export interface PpPageParams {
  page?: number;
  page_size?: number;
}

/** Largest page the server serves; used where a screen needs the whole list. */
export const PP_MAX_PAGE_SIZE = 200;

/** Reads every page of a list. */
async function all<T>(get: (p: PpPageParams) => Promise<PpPage<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page += 1) {
    const res = await get({ page, page_size: PP_MAX_PAGE_SIZE });
    rows.push(...res.data);
    if (res.data.length === 0 || rows.length >= res.total) return rows;
  }
}

function fileForm(file: File): FormData {
  const form = new FormData();
  form.append('file', file);
  return form;
}
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

const MEDIA_PREFIX = '/admin/pp/media/';

/**
 * The API path of a held voice. The request carries the admin token, so only
 * the media path is kept and it is always sent to our own API, whatever host
 * the URL names.
 */
export function holdMediaPath(url: string): string {
  const { pathname } = new URL(url, 'http://api.invalid');
  const at = pathname.indexOf(MEDIA_PREFIX);
  const token = pathname.slice(at + MEDIA_PREFIX.length);
  if (at < 0 || token === '' || token.includes('/')) throw new Error('Not an admin media URL');
  return pathname.slice(at);
}

export const ppApi = {
  // Feature roles
  myFeatureRoles: (): Promise<PpFeatureRole[]> =>
    api.get('/admin/me/feature-roles').then((r) => r.data.data.roles),
  setFeatureRoles: (adminId: string, roles: PpFeatureRole[]): Promise<{ id: string; roles: PpFeatureRole[] }> =>
    api.put(`/admin/admins/${adminId}/feature-roles`, { roles }).then((r) => r.data.data),

  // Components and bases
  listComponents: (params: PpPageParams & { grp?: PpGroup } = {}): Promise<PpPage<PpComponent>> =>
    api.get('/admin/pp/components', { params }).then((r) => r.data),
  allComponents: (): Promise<PpComponent[]> => all((p) => ppApi.listComponents(p)),
  getComponent: (id: string): Promise<PpComponent> =>
    api.get(`/admin/pp/components/${id}`).then((r) => r.data.data),
  createComponent: (body: PpComponentFields & { id: string }): Promise<PpComponent> =>
    api.post('/admin/pp/components', body).then((r) => r.data.data),
  updateComponent: (id: string, body: PpComponentFields): Promise<PpComponent> =>
    api.put(`/admin/pp/components/${id}`, body).then((r) => r.data.data),
  uploadComponentSvg: (id: string, file: File): Promise<PpSvgUpload> =>
    api.post(`/admin/pp/components/${id}/svg`, fileForm(file), multipart).then((r) => r.data.data),
  unsafeImpact: (id: string): Promise<{ hunts: number; maps: number }> =>
    api.get(`/admin/pp/components/${id}/unsafe-impact`).then((r) => r.data.data),
  listBases: (params: PpPageParams = {}): Promise<PpPage<PpBase>> =>
    api.get('/admin/pp/bases', { params }).then((r) => r.data),
  allBases: (): Promise<PpBase[]> => all((p) => ppApi.listBases(p)),
  createBase: (body: PpBaseFields): Promise<PpBase> =>
    api.post('/admin/pp/bases', body).then((r) => r.data.data),
  uploadBaseSvg: (id: string, file: File): Promise<PpSvgUpload> =>
    api.post(`/admin/pp/bases/${id}/svg`, fileForm(file), multipart).then((r) => r.data.data),

  // Packs
  listPacks: (params: PpPageParams = {}): Promise<PpPage<PpPack>> =>
    api.get('/admin/pp/packs', { params }).then((r) => r.data),
  allPacks: (): Promise<PpPack[]> => all((p) => ppApi.listPacks(p)),
  validatePack: (): Promise<PpPackCheck> =>
    api.post('/admin/pp/packs/validate', {}).then((r) => r.data.data),
  publishPack: (confirmUnsafe: boolean): Promise<PpPublished> =>
    api.post('/admin/pp/packs', { confirm_unsafe_changes: confirmUnsafe }).then((r) => r.data.data),

  // Riddles, templates, hunt ideas
  listRiddles: (
    params: PpPageParams & { component_id?: string; status?: PpStatus; age?: number } = {},
  ): Promise<PpPage<PpRiddle>> => api.get('/admin/pp/riddles', { params }).then((r) => r.data),
  createRiddle: (body: PpRiddleFields): Promise<PpRiddle> =>
    api.post('/admin/pp/riddles', body).then((r) => r.data.data),
  updateRiddle: (id: string, body: PpRiddleFields): Promise<PpRiddle> =>
    api.put(`/admin/pp/riddles/${id}`, body).then((r) => r.data.data),
  listTemplates: (params: PpPageParams = {}): Promise<PpPage<PpTemplate>> =>
    api.get('/admin/pp/templates', { params }).then((r) => r.data),
  createTemplate: (body: PpTemplate): Promise<PpTemplate> =>
    api.post('/admin/pp/templates', body).then((r) => r.data.data),
  updateTemplate: (id: string, body: PpTemplateFields): Promise<PpTemplate> =>
    api.put(`/admin/pp/templates/${id}`, body).then((r) => r.data.data),
  listIdeas: (params: PpPageParams = {}): Promise<PpPage<PpIdea>> =>
    api.get('/admin/pp/ideas', { params }).then((r) => r.data),
  createIdea: (body: PpIdeaFields): Promise<PpIdea> =>
    api.post('/admin/pp/ideas', body).then((r) => r.data.data),
  updateIdea: (id: string, body: PpIdeaFields): Promise<PpIdea> =>
    api.put(`/admin/pp/ideas/${id}`, body).then((r) => r.data.data),

  // Sharing: counts and moderation
  stats: (days: number): Promise<PpStats> =>
    api.get('/admin/pp/stats', { params: { days } }).then((r) => r.data.data),
  listHolds: (params: PpPageParams & { status?: PpHoldStatus } = {}): Promise<PpPage<PpHold>> =>
    api.get('/admin/pp/holds', { params }).then((r) => r.data),
  /** An audited read on the server: call only when a moderator opens the hold. */
  getHold: (id: string): Promise<PpHoldDetail> =>
    api.get(`/admin/pp/holds/${id}`).then((r) => r.data.data),
  holdMedia: (voiceUrl: string): Promise<Blob> =>
    Promise.resolve(voiceUrl)
      .then(holdMediaPath)
      .then((path) => api.get<Blob>(path, { responseType: 'blob' }))
      .then((r) => r.data),
  decideHold: (
    id: string,
    decision: PpDecision,
  ): Promise<{ id: string; status: PpHoldStatus; share_status: string }> =>
    api.post(`/admin/pp/holds/${id}/decide`, { decision }).then((r) => r.data.data),
};
