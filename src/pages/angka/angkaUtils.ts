import type { FieldError } from '../../api/huruf';
import type { AngkaAnswerMode, AngkaLayout, AngkaLevelChange, AngkaLevelRow } from '../../api/angka';

export const ANGKA_BLUE = '#255C9E';
export const RUST = '#C4581E';

/** Swatch colours for object chips and cards, cycling like the design. */
export const SWATCHES = ['#F8D9CF', '#D6E4F7', '#D3EDE8', '#F8E5BE', '#F6E6B4', '#E5DDF5'];

export const swatch = (i: number) => SWATCHES[i % SWATCHES.length];

/** Indonesian text for an Angka publish validation error. */
export function angkaFieldErrorText(e: FieldError): string {
  switch (e.code) {
    case 'REQUIRED':
      return 'Wajib diisi sebelum terbit';
    case 'TOO_LONG':
      return e.path.startsWith('question_audio') ? 'Suara maksimal 5 detik' : 'Terlalu panjang';
    case 'TOO_LARGE':
      return 'Gambar maksimal 300 KB';
    case 'NOT_TRANSPARENT':
      return 'Gambar harus berlatar transparan';
    case 'NOT_FOUND':
      return 'File tidak ditemukan, unggah ulang';
    case 'WRONG_KIND':
      return 'Jenis file salah';
    case 'INVALID_URL':
      return 'URL harus lengkap dan diawali https://';
    case 'NOT_A_FILE':
      return 'Ini halaman GitHub, bukan file. Pakai tautan "Raw"';
    case 'NOT_PUBLISHED':
      return 'Benda harus sudah terbit';
    case 'LAYOUT_RANGE':
      return 'Susunan ini tidak muat untuk jumlah benda sebanyak itu — lihat batas di kartu susunan';
    case 'LAYOUT_ONLY_MIXED':
      return 'Benda pengecoh hanya untuk susunan Campur';
    case 'SAME_AS_OBJECT':
      return 'Benda pengecoh tidak boleh sama dengan benda yang dihitung';
    case 'TOO_MANY_PICTURES':
      return 'Jumlah benda + pengecoh maksimal 25';
    case 'PICK3_MAX':
      return 'Pilih dari 3 butuh jawaban + 1, jadi maksimal 19';
    case 'DIGITS_ONLY':
      return 'Tebalkan hanya untuk angka 0–9';
    case 'TOO_MANY':
      return 'Maksimal 6 garis';
    case 'ORDER_INVALID':
      return 'Urutan garis harus 1, 2, 3, …';
    case 'INVALID_PATH':
      return 'Garis tidak valid — gambar ulang atau periksa path';
    case 'NO_EARLIER_RANGE':
      return 'Belum ada tahap sebelumnya untuk soal ulangan';
    case 'OUT_OF_RANGE':
      return outOfRange(e.path);
    case 'LESS_THAN_MIN':
      return 'Harus sama atau lebih dari jumlah paling sedikit';
    case 'GREATER_THAN_THREE':
      return '★★ tidak boleh lebih dari ★★★';
    case 'LESS_THAN_TWO':
      return '★★★ tidak boleh kurang dari ★★';
    case 'GREATER_THAN_QUESTIONS':
      return 'Tidak boleh lebih dari jumlah soal';
    case 'INVALID':
      return e.path === 'answer_mode'
        ? 'Pilih cara menjawab'
        : e.path === 'tebalkan.tolerance'
          ? 'Pilih toleransi'
          : 'Pilih salah satu susunan';
    case 'NUMBER_AUDIO_MISSING':
      return e.path.startsWith('numbers.')
        ? `Angka ${e.path.slice('numbers.'.length)} belum punya suara yang terbit`
        : 'Suara angka 1 sampai jumlah ini harus terbit dulu — lihat peringatan di atas';
    default:
      return e.code;
  }
}

function outOfRange(path: string): string {
  switch (path) {
    case 'range.min':
    case 'range.max':
      return 'Antara 1 dan 20';
    case 'question_count':
      return 'Antara 5 dan 20 soal';
    case 'review.count':
      return 'Terlalu banyak soal ulangan untuk jumlah soal ini';
    case 'max_wrong_tries':
      return 'Antara 1 dan 5 kali';
    case 'distractors.min':
    case 'distractors.max':
      return 'Antara 1 dan 5 per soal';
    case 'age':
      return 'Pilih usia 3–6 tahun';
    case 'tebalkan.min_age':
      return 'Antara 2 dan 7 tahun';
    default:
      return 'Di luar batas';
  }
}

/** The backend's 409 refusals, in Indonesian. */
export function conflictText(code: string | undefined): string | null {
  switch (code) {
    case 'OBJECT_IN_USE':
      return 'Benda ini dipakai di level, jadi tidak bisa dihapus. Sembunyikan saja agar tidak dipakai di soal baru.';
    case 'OBJECT_LAST_IN_LEVEL':
      return 'Benda ini satu-satunya benda tampil di level yang terbit. Tambahkan benda lain ke level itu dulu.';
    case 'LEVEL_IN_USE':
      return 'Level ini sudah pernah terbit, jadi tidak bisa dihapus. Sembunyikan saja.';
    default:
      return null;
  }
}

/** A fresh 32-bit seed for "Acak ulang". */
export const randomSeed = () => Math.floor(Math.random() * 0xffffffff);

/** The seven picture layouts, with the largest count each shows legibly
 *  (the backend's publish limit). */
export const LAYOUTS: { value: AngkaLayout; name: string; desc: string; max: number }[] = [
  { value: 'row', name: 'Baris', desc: 'Paling mudah', max: 10 },
  { value: 'dice', name: 'Dadu', desc: 'Pola 1–6', max: 6 },
  { value: 'two_rows', name: 'Dua baris', desc: '5 di atas, sisanya di bawah', max: 20 },
  { value: 'scatter', name: 'Tersebar', desc: 'Acak, tidak menumpuk', max: 15 },
  { value: 'circle', name: 'Melingkar', desc: 'Harus ingat titik awal', max: 10 },
  { value: 'ten_frame', name: 'Kotak sepuluh', desc: 'Untuk 11–20', max: 20 },
  { value: 'mixed', name: 'Campur', desc: 'Dengan benda pengecoh', max: 20 },
];

export const layoutName = (l: string) => LAYOUTS.find((x) => x.value === l)?.name ?? l;

export const MODES: { value: AngkaAnswerMode; name: string; desc: string }[] = [
  {
    value: 'pick3',
    name: 'Pilih dari 3 angka',
    desc: 'Untuk usia 3–4: tidak perlu mengenali tombol angka. Pilihan = jawaban ± 1.',
  },
  { value: 'pad', name: 'Papan angka', desc: 'Anak mengetik jawabannya (0–9, maks. 2 digit), lalu Periksa.' },
];

/** Default stars per answer method: a guess on Pilih dari 3 is right one
 *  time in three, so it needs more. */
export const defaultStars = (mode: AngkaAnswerMode) => (mode === 'pick3' ? { three: 10, two: 8 } : { three: 9, two: 7 });

/** The first-try accuracy band that feels right for each answer method. */
export const accuracyBand = (mode: AngkaAnswerMode) => (mode === 'pick3' ? { lo: 70, hi: 90 } : { lo: 60, hi: 85 });

/** "mudah" above the band, "sulit" below it, "" inside or without data. */
export function accuracyTag(mode: AngkaAnswerMode, accuracy: number | null): '' | 'mudah' | 'sulit' {
  if (accuracy == null) return '';
  const { lo, hi } = accuracyBand(mode);
  return accuracy > hi ? 'mudah' : accuracy < lo ? 'sulit' : '';
}

/** Most review questions a level of n questions may have (backend MaxReview). */
export const maxReview = (n: number) => (n <= 3 ? 0 : Math.min(5, Math.floor((n - 3) / 2)));

/** The layout glyph: dots as the design draws them, in a 40 × 30 box. */
export const LAYOUT_DOTS: Record<AngkaLayout, [number, number][]> = {
  row: [[6, 15], [15, 15], [24, 15], [33, 15]],
  dice: [[8, 5], [32, 5], [20, 15], [8, 25], [32, 25]],
  two_rows: [[4, 9], [12, 9], [20, 9], [28, 9], [36, 9], [4, 21], [12, 21]],
  scatter: [[6, 6], [20, 4], [33, 12], [12, 18], [26, 24], [5, 26]],
  circle: [[20, 3], [31, 9], [31, 21], [20, 27], [9, 21], [9, 9]],
  ten_frame: [[4, 7], [11, 7], [18, 7], [25, 7], [32, 7], [4, 14], [11, 14], [18, 22], [25, 22]],
  mixed: [[6, 6], [22, 5], [14, 15], [31, 18], [7, 24]],
};

/** "Usia 4 tahun", or "Usia 6 tahun ke atas". */
export const ageLabel = (age: number) => (age >= 6 ? 'Usia 6 tahun ke atas' : `Usia ${age} tahun`);

const modeName = (m: AngkaAnswerMode) => (m === 'pick3' ? 'Pilih dari 3' : 'Papan angka');

/** One change from the previous level, e.g. "Susunan: Berjajar → Pola dadu". */
export function changeText(c: AngkaLevelChange): string {
  switch (c.field) {
    case 'range':
      return `Rentang: ${c.from.min}–${c.from.max} → ${c.to.min}–${c.to.max}`;
    case 'layout':
      return `Susunan: ${layoutName(c.from)} → ${layoutName(c.to)}`;
    case 'answer_mode':
      return `Cara menjawab: ${modeName(c.from)} → ${modeName(c.to)}`;
    case 'distractors':
      return c.to ? 'Pengecoh: mulai ada' : 'Pengecoh: tidak ada lagi';
  }
}

/** Why a level's step from the previous one looks off (none for the first). */
export function changeWarnings(l: AngkaLevelRow, prev?: AngkaLevelRow): string[] {
  if (!prev) return [];
  const out: string[] = [];
  if (l.changes.length > 1) out.push('Lebih dari satu perubahan');
  if (l.range.max < prev.range.max) out.push('Rentang mundur');
  if (l.changes.length === 0) out.push('Sama dengan level sebelumnya');
  return out;
}

export const ANGKA_MAX_NUMBER = 99;

/** The digits a two-digit number is traced from, tens first. */
export const digitsOf = (value: number) => [Math.floor(value / 10), value % 10];

/** Which of those digits the app can't trace yet: unpublished or tracing off. */
export const digitsNotReady = (
  value: number,
  numbers: { value: number; status: string; tracing_enabled: boolean }[],
) =>
  [...new Set(digitsOf(value))].filter(
    (d) => !numbers.some((n) => n.value === d && n.status === 'published' && n.tracing_enabled),
  );
