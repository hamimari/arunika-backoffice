import type {
  MomenDevice,
  MomenState,
  MomenContentStatus,
  MomenContentType,
  MomenSource,
  MomenStickerSet,
  MomenTag,
  MomenTier,
  MomenTrigger,
} from '../../api/momen';

export const TYPE_LABELS: Record<MomenContentType, string> = {
  idea: 'Ide momen per usia',
  event: 'Acara dan tradisi',
  reminder: 'Pengingat',
  theme: 'Tema kartu',
  map_theme: 'Tema peta',
};

export const ADD_LABELS: Record<MomenContentType, string> = {
  idea: 'ide momen',
  event: 'acara',
  reminder: 'pengingat',
  theme: 'tema kartu',
  map_theme: 'tema peta',
};

export const TAGS: MomenTag[] = ['milestone', 'bebas', 'mpasi', 'tradisi', 'bulanan', 'ukur'];
export const TRIGGERS: MomenTrigger[] = ['monthly', 'birthday', 'letter_open', 'inactive'];
export const STICKER_SETS: MomenStickerSet[] = ['angka', 'bulan_bintang', 'daun', 'acara', 'kue', 'polos'];

/** "0–1 bln", "6 bln", "12–18 bln", "2–8 th" (whole years from 24 months). */
export function monthsLabel(min: number, max: number): string {
  if (min >= 24) {
    const a = Math.floor(min / 12);
    const b = Math.floor(max / 12);
    return a === b ? `${a} th` : `${a}–${b} th`;
  }
  return min === max ? `${min} bln` : `${min}–${max} bln`;
}

const TAG_LABELS: Record<MomenTag, string> = {
  milestone: 'Milestone',
  bebas: 'Momen',
  mpasi: 'MPASI pertama',
  tradisi: 'Tradisi',
  bulanan: 'Foto bulanan',
  ukur: 'Pengukuran',
};
export const tagLabel = (tag: MomenTag): string => TAG_LABELS[tag] ?? tag;

const TRIGGER_LABELS: Record<MomenTrigger, string> = {
  monthly: 'Hari bulan-an',
  birthday: 'Ulang tahun',
  letter_open: 'Surat siap dibuka',
  inactive: 'Lama tak ada momen',
};
export const triggerLabel = (t: MomenTrigger): string => TRIGGER_LABELS[t] ?? t;

export function capLabel(trigger: MomenTrigger, capDays: number): string {
  switch (trigger) {
    case 'monthly':
      return '1× per bulan';
    case 'birthday':
      return '1× per tahun';
    case 'letter_open':
      return 'sekali';
    default:
      return `maks 1× / ${Math.max(1, Math.round(capDays / 7))} minggu`;
  }
}

export const tierLabel = (t: MomenTier): string => (t === 'premium' ? 'Premium' : 'Gratis');

export const STATUS_LABELS: Record<MomenContentStatus, string> = {
  draft: 'Draf',
  live: 'Aktif',
  inactive: 'Nonaktif',
};
export const statusLabel = (s: MomenContentStatus): string => STATUS_LABELS[s] ?? s;
export const statusColor = (s: MomenContentStatus): string | undefined => (s === 'live' ? 'green' : undefined);

export const SOURCE_LABELS: Record<MomenSource, string> = {
  manual: 'Tambah manual',
  gallery: 'Dari galeri',
  reminder: 'Pengingat bulanan',
  measurement: 'Pengukuran',
  milestone: 'Centang milestone',
  mpasi: 'MPASI pertama',
  event: 'Acara dan tradisi',
};

export const MAP_COLORS = [
  ['sky', 'Warna langit'],
  ['path', 'Warna jalan'],
  ['path_edge', 'Warna tepi jalan'],
  ['path_done', 'Warna jalan yang sudah dilewati'],
  ['ink', 'Warna teks label'],
  ['chip', 'Warna latar label'],
] as const;

export const MAP_IMAGES = [
  ['scenery_url', 'Gambar pemandangan', 'Pemandangan'],
  ['cloud_url', 'Lapisan bergeser (awan, ombak)', 'Awan'],
  ['butterfly_url', 'Lapisan mengepak (kupu-kupu, burung)', 'Kupu-kupu'],
  ['balloons_url', 'Lapisan mengambang (balon, perahu)', 'Balon'],
  ['landmark_url', 'Gambar tujuan', 'Tujuan'],
] as const;

/** The sample child in every preview. */
export const PREVIEW_NAME = 'Nara';

export const previewN = (trigger: MomenTrigger): number => (trigger === 'birthday' ? 1 : 5);

export function renderReminderPreview(text: string, n: number): string {
  return text.replaceAll('{nama}', PREVIEW_NAME).replaceAll('{n}', String(n));
}

/** Messages for placeholders the backend would refuse (only {nama} and {n}). */
export function placeholderErrors(text: string, trigger: MomenTrigger): string[] {
  const errors: string[] = [];
  const unknown = [...new Set((text.match(/\{[^}]*\}/g) ?? []).filter((p) => p !== '{nama}' && p !== '{n}'))];
  if (unknown.length) errors.push(`Penanda tidak dikenal: ${unknown.join(', ')}`);
  if (text.includes('{n}') && (trigger === 'letter_open' || trigger === 'inactive')) {
    errors.push('{n} tidak bisa dipakai untuk pemicu ini');
  }
  return errors;
}

export const HEX = /^#[0-9A-F]{6}$/;

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "HP Ayah" / "Tablet Bunda". */
export function deviceName(d: Pick<MomenDevice, 'device_kind' | 'author_label'>): string {
  return `${d.device_kind === 'tablet' ? 'Tablet' : 'HP'} ${cap(d.author_label)}`;
}

export function deviceStatusText(d: MomenDevice): string {
  if (d.status === 'revoked') return 'Dicabut';
  if (d.status === 'pending') return 'Menunggu izin';
  if (d.sync_failures > 0) return `Sinkron catatan gagal ${d.sync_failures}×`;
  if (d.pending_uploads > 0) return `${d.pending_uploads} foto menunggu`;
  return 'Tersinkron';
}

export function driveText(d: MomenState['drive']): string {
  if (d.status === 'connected') return `Tersambung${d.owner_label ? ` · ${cap(d.owner_label)}` : ''}`;
  if (d.status === 'none') return 'Belum disambung';
  return 'Perlu disambung ulang';
}

const WIB = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** "07 Des 2026 14.30 WIB". */
export const formatWib = (iso: string | null): string => (iso ? `${WIB.format(new Date(iso))} WIB` : 'Belum pernah');
