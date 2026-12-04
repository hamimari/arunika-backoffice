import type { ReportTipFeature, ReportTipRule, ReportTipStatus } from '../../api/report';

export const FEATURE_LABELS: Record<ReportTipFeature, string> = { huruf: 'Huruf', angka: 'Angka', umum: 'Umum' };

export const RULE_LABELS: Record<ReportTipRule, string> = {
  huruf_confusion: 'Huruf sering tertukar',
  huruf_next_letter: 'Huruf berikutnya',
  angka_age: 'Kelompok usia Angka',
  umum: 'Umum (cadangan)',
};

export const RULES_BY_FEATURE: Record<ReportTipFeature, ReportTipRule[]> = {
  huruf: ['huruf_confusion', 'huruf_next_letter'],
  angka: ['angka_age'],
  umum: ['umum'],
};

export const STATUS_CHIPS: Record<ReportTipStatus, { label: string; color: string }> = {
  draft: { label: 'Draf', color: 'default' },
  review: { label: 'Perlu tinjauan', color: 'gold' },
  live: { label: 'Aktif', color: 'green' },
};

export function allowedPlaceholders(rule: ReportTipRule): string[] {
  const extra: Record<ReportTipRule, string[]> = {
    huruf_confusion: ['{huruf}', '{huruf_kecil}', '{tertukar}', '{tertukar_kecil}', '{contoh}'],
    huruf_next_letter: ['{huruf}', '{huruf_kecil}', '{contoh}'],
    angka_age: ['{jumlah}', '{maks}'],
    umum: [],
  };
  return ['{nama}', ...extra[rule]];
}

export function findUnknownPlaceholders(text: string, rule: ReportTipRule): string[] {
  const allowed = allowedPlaceholders(rule);
  return (text.match(/\{[^{}]*\}/g) ?? []).filter((p) => !allowed.includes(p));
}

const SAMPLES: Record<string, string> = {
  '{nama}': 'hamiz',
  '{huruf}': 'B',
  '{huruf_kecil}': 'b',
  '{tertukar}': 'D',
  '{tertukar_kecil}': 'd',
  '{contoh}': 'dompet, daun',
  '{jumlah}': '5',
  '{maks}': '10',
};

export function previewTip(text: string): string {
  return text.replace(/\{[^{}]*\}/g, (p) => SAMPLES[p] ?? p);
}

/** Share of attempted summaries that failed. */
export const failedShare = (sent: number, failed: number): number =>
  sent + failed > 0 ? failed / (sent + failed) : 0;

export const FAILED_LIMIT = 0.02;
export const TURNED_OFF_LIMIT = 0.15;
