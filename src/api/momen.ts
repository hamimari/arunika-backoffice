import api from './client';

export type MomenContentType = 'idea' | 'event' | 'reminder' | 'theme' | 'map_theme';
export type MomenContentStatus = 'draft' | 'live' | 'inactive';
export type MomenTag = 'milestone' | 'bebas' | 'mpasi' | 'tradisi' | 'bulanan' | 'ukur';
export type MomenTrigger = 'monthly' | 'birthday' | 'letter_open' | 'inactive';
export type MomenStickerSet = 'angka' | 'bulan_bintang' | 'daun' | 'acara' | 'kue' | 'polos';
export type MomenTier = 'free' | 'premium';

export interface IdeaPayload {
  min_months: number;
  max_months: number;
  text: string;
  milestone_label: string | null;
  tag: MomenTag;
}
export interface EventPayload {
  key: string;
  name: string;
  when_label: string;
  note: string;
  illustration_asset_id: string | null;
  /** Month of age where the Peta map puts the flag. */
  month?: number | null;
}
export interface ReminderPayload {
  trigger: MomenTrigger;
  text: string;
  min_months: number;
  max_months: number;
  cap_days: number;
  send_hour: number;
}
export interface ThemePayload {
  key: string;
  name: string;
  bg: string;
  ink: string;
  accent: string;
  sticker_set: MomenStickerSet;
  tier: MomenTier;
}

export interface MapThemePayload {
  year: number;
  name: string;
  landmark_label: string;
  sky: string;
  path: string;
  path_edge: string;
  path_done: string;
  /** Text of the year badge and the landmark label. */
  ink: string;
  /** Background of the badge and the label. */
  chip: string;
  /** Where the landmark label sits on the 390 x 1640 grid (100 to 400). */
  label_y: number;
  scenery_url: string;
  cloud_url: string;
  butterfly_url: string;
  balloons_url: string;
  landmark_url: string;
}

export interface MomenPayloads {
  idea: IdeaPayload;
  event: EventPayload;
  reminder: ReminderPayload;
  theme: ThemePayload;
  map_theme: MapThemePayload;
}
export type MomenPayload = MomenPayloads[MomenContentType];

export interface MomenContentItem<T extends MomenContentType = MomenContentType> {
  id: string;
  type: T;
  payload: MomenPayloads[T];
  status: MomenContentStatus;
  sort: number;
  updated_at: string;
  published_at: string | null;
  updated_by_name: string | null;
}

export type MomenCounts = Record<MomenContentType, number>;

export interface MomenContentList {
  items: MomenContentItem[];
  counts: MomenCounts;
}

export interface MomenContentBody {
  type?: MomenContentType;
  payload: MomenPayload;
  sort?: number;
}

export type MomenSource =
  | 'manual'
  | 'gallery'
  | 'reminder'
  | 'measurement'
  | 'milestone'
  | 'mpasi'
  | 'event';

export interface MomenUsage {
  days: 7 | 30;
  from: string;
  to: string;
  active_accounts: number;
  moments_per_account_month: number;
  monthly_on_time_pct: number | null;
  drive_connected: number;
  cards_shared: number;
  sources: { source: MomenSource; count: number; pct: number }[];
  kabari_saya: number;
}

export type MomenDriveStatus = 'connected' | 'revoked' | 'error' | 'none';
export type MomenDeviceKind = 'phone' | 'tablet';

export interface MomenDevice {
  id: string;
  author_label: 'bunda' | 'ayah' | string;
  device_kind: MomenDeviceKind;
  status: 'trusted' | 'pending' | 'revoked' | string;
  last_sync_at: string | null;
  sync_failures: number;
  last_error: string | null;
  pending_uploads: number;
  resync_requested: boolean;
}

export interface MomenState {
  uses_momen: boolean;
  children: { index: number; moments: number }[];
  letters_sealed: number;
  drive: { status: MomenDriveStatus; owner_label: string | null; last_backup_at: string | null };
  devices: MomenDevice[];
  last_sync_at: string | null;
}

export const momenApi = {
  listContent: (
    params: { type?: MomenContentType; status?: MomenContentStatus; q?: string } = {},
  ): Promise<MomenContentList> =>
    api.get('/admin/momen/content', { params }).then((r) => r.data.data),
  createContent: (body: MomenContentBody & { type: MomenContentType }): Promise<MomenContentItem> =>
    api.post('/admin/momen/content', body).then((r) => r.data.data),
  updateContent: (id: string, body: MomenContentBody): Promise<MomenContentItem> =>
    api.put(`/admin/momen/content/${id}`, body).then((r) => r.data.data),
  publishContent: (id: string): Promise<MomenContentItem> =>
    api.post(`/admin/momen/content/${id}/publish`).then((r) => r.data.data),
  deactivateContent: (id: string): Promise<MomenContentItem> =>
    api.post(`/admin/momen/content/${id}/deactivate`).then((r) => r.data.data),
  usage: (days: 7 | 30): Promise<MomenUsage> =>
    api.get('/admin/momen/usage', { params: { days } }).then((r) => r.data.data),
  state: (userId: string): Promise<MomenState> =>
    api.get(`/admin/users/${userId}/momen-state`).then((r) => r.data.data),
  requestResync: (userId: string, deviceId: string): Promise<void> =>
    api.post(`/admin/users/${userId}/momen/resync`, { device_id: deviceId }).then(() => undefined),
  sendDriveGuide: (userId: string): Promise<void> =>
    api.post(`/admin/users/${userId}/momen/drive-guide`).then(() => undefined),
};
