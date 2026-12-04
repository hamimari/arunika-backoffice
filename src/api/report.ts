import api from './client';

export type ReportTipFeature = 'huruf' | 'angka' | 'umum';
export type ReportTipRule = 'huruf_confusion' | 'huruf_next_letter' | 'angka_age' | 'umum';
export type ReportTipStatus = 'draft' | 'review' | 'live';

export interface ReportTipInput {
  feature: ReportTipFeature;
  rule: ReportTipRule;
  letters: string[];
  age: number | null;
  text: string;
  min_age: number | null;
  max_age: number | null;
  status: ReportTipStatus;
}

export interface ReportTip extends ReportTipInput {
  id: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  updated_at: string;
}

export interface ReportHealth {
  days: number;
  events: { day: string; received: number; late: number; rejected: number }[];
  summaries: {
    week_start: string;
    sent: number;
    skipped_off: number;
    skipped_empty: number;
    failed: number;
    opened: number;
  }[];
  summary_off_users: number;
  summary_turned_off: number;
}

export interface ChildReportNumbers {
  index: number;
  age_years: number | null;
  last_activity_at: string | null;
  minutes: number;
  active_days: number;
  found: number;
  angka_answers: number;
}

export interface UserReportState {
  week: string;
  children: ChildReportNumbers[];
}

export const reportApi = {
  tips: (params: { feature?: ReportTipFeature; status?: ReportTipStatus } = {}): Promise<{ tips: ReportTip[]; total: number }> =>
    api.get('/admin/report/tips', { params }).then((r) => r.data.data),
  createTip: (tip: ReportTipInput): Promise<ReportTip> =>
    api.post('/admin/report/tips', tip).then((r) => r.data.data),
  updateTip: (id: number, tip: ReportTipInput): Promise<ReportTip> =>
    api.put(`/admin/report/tips/${id}`, tip).then((r) => r.data.data),
  health: (days: 7 | 30): Promise<ReportHealth> =>
    api.get('/admin/report/health', { params: { days } }).then((r) => r.data.data),
  userState: (userId: string): Promise<UserReportState> =>
    api.get(`/admin/users/${userId}/report-state`).then((r) => r.data.data),
};
