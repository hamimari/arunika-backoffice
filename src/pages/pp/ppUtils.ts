import type { PpAppTab, PpGroup, PpLayer, PpStatus } from '../../api/pp';
import { useAuthStore } from '../../store/authStore';

export const GROUP_LABELS: Record<PpGroup, string> = {
  hiasan: 'Stiker & hewan',
  alam: 'Alam',
  bangunan: 'Bangunan',
  bermain: 'Taman bermain',
  jalur: 'Jalur',
  perabot: 'Perabot',
  mainan: 'Mainan',
  ruang: 'Ruang khusus',
  penanda: 'Penanda',
};

export const APP_TAB_LABELS: Record<PpAppTab, string> = {
  stiker: 'Stiker',
  gambar: 'Gambar',
  jalur: 'Jalur',
  penanda: 'Penanda',
  perabot: 'Perabot',
  mainan: 'Mainan',
  ruangan: 'Ruangan',
};

/** The app tab a group lands in unless the admin picks another one. */
export const DEFAULT_APP_TAB: Record<PpGroup, PpAppTab> = {
  hiasan: 'stiker',
  alam: 'gambar',
  bangunan: 'gambar',
  bermain: 'gambar',
  jalur: 'jalur',
  perabot: 'perabot',
  mainan: 'mainan',
  ruang: 'ruangan',
  penanda: 'penanda',
};

export const LAYER_LABELS: Record<PpLayer, string> = {
  dalam: 'Dalam',
  luar: 'Luar',
  keduanya: 'Dalam dan luar',
};

export const STATUS_OPTIONS: { value: PpStatus; label: string }[] = [
  { value: 'draft', label: 'Draf' },
  { value: 'live', label: 'Tayang' },
  { value: 'hidden', label: 'Disembunyikan' },
];

/** Table tag. A riddle that is not hidden and has no voice cannot go live yet. */
export function statusTag(status: PpStatus, hasVoice = true): { label: string; color: string } {
  if (status === 'hidden') return { label: 'Disembunyikan', color: 'default' };
  if (!hasVoice) return { label: 'Perlu suara', color: 'gold' };
  return status === 'live' ? { label: 'Aman', color: 'green' } : { label: 'Draf', color: 'blue' };
}

export const FILTER_REASONS: Record<string, string> = {
  PHONE: 'Nomor HP terdeteksi',
  ADDRESS: 'Alamat terdeteksi',
  UNSAFE_PLACE: 'Tempat tidak aman',
  RUDE: 'Kata kasar',
  VOICE_UNREVIEWED: 'Rekaman suara belum diperiksa',
};
export const reasonLabel = (code: string) => FILTER_REASONS[code] ?? code;

export const number = (n: number) => n.toLocaleString('id-ID');
export const kilobytes = (bytes: number) =>
  `${(bytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`;

export const COMPONENT_SVG_MAX = 40_960;
export const BASE_SVG_MAX = 81_920;

/** Checked before sending; the server's allow-list is the real check. */
export function svgFileError(file: File, maxBytes: number): string | null {
  if (!file.name.toLowerCase().endsWith('.svg')) return 'File harus berformat .svg';
  if (file.size > maxBytes) return `Ukuran file SVG maksimal ${maxBytes / 1024} KB`;
  return null;
}

const SVG_REASONS: Record<string, string> = {
  doctype: 'File berisi DOCTYPE',
  entity: 'File berisi deklarasi ENTITY',
  processing_instruction: 'File berisi instruksi pemrosesan',
  malformed: 'File SVG rusak atau tidak bisa dibaca',
  cdata: 'File berisi blok CDATA',
  href: 'Tautan hanya boleh menunjuk bagian di dalam file (#id)',
  url: 'url() hanya boleh menunjuk bagian di dalam file (#id)',
  style: 'Atribut style berisi nilai yang tidak diizinkan',
  too_large: 'Ukuran file terlalu besar',
  no_viewbox: 'viewBox tidak ada atau tidak sah',
  not_svg: 'File bukan SVG yang sah',
  too_deep: 'Elemen bersarang terlalu dalam',
  too_many_elements: 'Elemen terlalu banyak',
};

/** Indonesian text for an `SVG_INVALID` reason, e.g. "element:script". */
export function svgReasonText(reason: string): string {
  const [kind, name] = reason.split(/:(.*)/s);
  if (kind === 'element' && name) return `Elemen <${name}> tidak diizinkan`;
  if (kind === 'attr' && name) return `Atribut "${name}" tidak diizinkan`;
  return SVG_REASONS[kind] ?? `Ditolak server (${reason})`;
}

const PACK_REASONS: Record<string, string> = {
  missing_svg: 'belum punya ilustrasi SVG',
  unreadable_store: 'penyimpanan file tidak bisa dibaca server',
  unreadable: 'file ilustrasi tidak bisa dibaca, unggah lagi',
  hash_mismatch: 'file ilustrasi berubah di penyimpanan, unggah lagi',
  pack_too_large: 'Ukuran paket melebihi 3 MB',
  too_many_entries: 'Isi paket melebihi 200 file',
};

const DOC_CODES: Record<string, string> = {
  DOC_TOO_LARGE: 'dokumen terlalu besar',
  DOC_TOO_DEEP: 'JSON bersarang terlalu dalam',
  DOC_BAD_JSON: 'JSON tidak sah',
  DOC_UNKNOWN_FIELD: 'ada isian yang tidak dikenal',
  DOC_MISSING_FIELD: 'ada isian wajib yang kosong',
  DOC_BAD_VALUE: 'ada nilai yang tidak sah',
  DOC_LIMIT: 'melewati batas jumlah',
  DOC_DUPLICATE_ID: 'ada id yang sama',
  DOC_UNKNOWN_COMPONENT: 'ada komponen yang tidak dikenal',
  DOC_LAYER_MISMATCH: 'komponen berada di lapisan yang salah',
  DOC_OUT_OF_BOUNDS: 'ada yang di luar grid',
  DOC_BAD_REF: 'ada rujukan yang tidak ditemukan',
};

/** Text for one reason of a refused pack: artwork, template or whole pack. */
export function packReasonText(reason: string): string {
  const [kind, code] = reason.split(':');
  if (kind === 'template' && code) return `dokumen template: ${DOC_CODES[code] ?? code}`;
  return PACK_REASONS[reason] ?? svgReasonText(reason);
}

export interface PpErrorBody {
  code?: string;
  reason?: string;
  field?: string;
  reasons?: string[];
  errors?: { component_id: string; reason: string }[];
  problems?: { path: string; code: string }[];
}

export const errorBody = (err: unknown): PpErrorBody =>
  (err as { response?: { data?: PpErrorBody } })?.response?.data ?? {};

const ERROR_TEXT: Record<string, string> = {
  ROLE_REQUIRED: 'Kamu tidak punya peran untuk tindakan ini.',
  COMPONENT_EXISTS: 'ID komponen sudah dipakai.',
  PACK_UNCHANGED: 'Tidak ada perubahan sejak paket terakhir.',
  PACK_INVALID: 'Paket belum bisa diterbitkan.',
  HOLD_DECIDED: 'Petunjuk ini sudah ditinjau.',
  HOLD_NOT_FOUND: 'Petunjuk ini tidak perlu ditinjau lagi.',
  ID_CONFLICT: 'ID sudah dipakai.',
  DOC_TOO_LARGE: 'Dokumen peta terlalu besar.',
  RATE_LIMITED: 'Terlalu sering. Coba lagi nanti.',
};

/**
 * Indonesian message for a failed call. When the server says the role is gone,
 * the roles are asked again so the menu and page guard follow.
 */
export function errorText(err: unknown, fallback = 'Gagal menyimpan, coba lagi'): string {
  const { code, field, reason } = errorBody(err);
  if (code === 'ROLE_REQUIRED') void useAuthStore.getState().loadFeatureRoles();
  if (code === 'VALIDATION_FAILED' && field) return `Isian "${field}" ditolak (${reason ?? 'tidak sah'})`;
  return (code && ERROR_TEXT[code]) || fallback;
}
