import type { BhWord, BhWordInput } from '../../api/bh';

export const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

export const emptyWord = (letter = 'A'): BhWordInput => ({
  letter,
  word: '',
  syllables: [],
  english: '',
  synonyms: [],
  model_labels: [],
  min_age: 3,
  rare_letter: false,
  unsafe: false,
  status: 'draft',
  audio: { word: {}, syllables: {}, en: {} },
  image_url: '',
  image_asset_id: null,
});

export const toInput = (w: BhWord): BhWordInput => ({
  letter: w.letter,
  word: w.word,
  syllables: w.syllables,
  english: w.english ?? '',
  synonyms: w.synonyms,
  model_labels: w.model_labels,
  min_age: w.min_age,
  rare_letter: w.rare_letter,
  unsafe: w.unsafe,
  status: w.status,
  audio: { word: w.audio.word ?? {}, syllables: w.audio.syllables ?? {}, en: w.audio.en ?? {} },
  image_url: w.image_url ?? '',
  image_asset_id: w.image_asset_id,
});

export const splitList = (s: string): string[] =>
  s
    .split(/[,;|]/)
    .map((v) => v.trim())
    .filter(Boolean);

export const splitSyllables = (s: string): string[] =>
  s
    .split(/[-,;|]/)
    .map((v) => v.trim())
    .filter(Boolean);

/** The status chip of the Bank kata table. */
export function wordStatus(w: Pick<BhWord, 'unsafe' | 'needs_audio' | 'status'>) {
  if (w.unsafe) return { label: 'Tidak aman', color: 'red' };
  if (w.needs_audio) return { label: 'Perlu suara', color: 'gold' };
  if (w.status === 'live') return { label: 'Aktif', color: 'green' };
  if (w.status === 'review') return { label: 'Ditinjau', color: 'blue' };
  return { label: 'Draft', color: 'default' };
}

const fieldLabels: Record<string, string> = {
  word: 'Kata',
  letter: 'Huruf',
  syllables: 'Suku kata',
  model_labels: 'Label model',
  min_age: 'Usia minimal',
  'audio.word': 'Suara kata',
  'audio.syllables': 'Suara suku kata',
  'audio.en': 'Suara English',
  image_url: 'Gambar',
};

const codeText: Record<string, string> = {
  REQUIRED: 'wajib diisi',
  INVALID: 'tidak valid',
  MISMATCH: 'tidak cocok dengan kata',
  INVALID_URL: 'harus tautan https',
  INVALID_ASSET: 'file tidak valid',
};

/** One line per field of a 422 VALIDATION_FAILED answer, or the error code. */
export function saveErrorText(err: unknown): string {
  const data = (
    err as {
      response?: { data?: { code?: string; fields?: { path: string; code: string }[] } };
    }
  )?.response?.data;
  if (data?.fields?.length) {
    return data.fields
      .map((f) => `${fieldLabels[f.path] ?? f.path} ${codeText[f.code] ?? f.code}`)
      .join('; ');
  }
  if (data?.code === 'DUPLICATE_WORD') return 'Kata ini sudah ada di bank';
  if (data?.code === 'ROLE_REQUIRED') return 'Mengaktifkan kata butuh peran Publisher';
  if (data?.code === 'BAD_CSV') return 'File CSV tidak bisa dibaca (butuh kolom "word")';
  return 'Gagal menyimpan';
}
