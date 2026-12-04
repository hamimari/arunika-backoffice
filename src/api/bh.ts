import api from './client';

export type BhStatus = 'draft' | 'review' | 'live';

export interface BhMedia {
  asset_id?: string | null;
  url?: string;
}

export interface BhAudio {
  word: BhMedia;
  syllables: BhMedia;
  en: BhMedia;
}

export interface BhWordInput {
  letter: string;
  word: string;
  syllables: string[];
  english: string;
  synonyms: string[];
  model_labels: string[];
  min_age: number;
  rare_letter: boolean;
  unsafe: boolean;
  status: BhStatus;
  audio: BhAudio;
  image_url: string;
  image_asset_id: string | null;
}

export interface BhWord extends Omit<BhWordInput, 'english' | 'image_url'> {
  id: number;
  english: string | null;
  image_url: string | null;
  audio_urls: { word?: string; syllables?: string; en?: string };
  image_src: string;
  needs_audio: boolean;
}

export interface BhWordList {
  words: BhWord[];
  total: number;
  letters: number;
}

export interface BhImportResult {
  created: number;
  updated: number;
  rejected: { line: number; word: string; reason: string }[];
}

export interface BhConfusion {
  actual_word_id: number;
  actual: string;
  recognised_word_id: number;
  recognised: string;
  reports: number;
}

export interface BhQuality {
  days: number;
  checks: number;
  device_share: number;
  report_rate: number;
  server_checks: number;
  confusions: BhConfusion[];
  missing: { label: string; children: number }[];
  missing_total: number;
}

export const bhApi = {
  words: (letter?: string): Promise<BhWordList> =>
    api.get('/admin/bh/words', { params: letter ? { letter } : {} }).then((r) => r.data.data),
  create: (word: BhWordInput): Promise<BhWord> =>
    api.post('/admin/bh/words', word).then((r) => r.data.data),
  update: (id: number, word: BhWordInput): Promise<BhWord> =>
    api.put(`/admin/bh/words/${id}`, word).then((r) => r.data.data),
  importCsv: (file: File): Promise<BhImportResult> => {
    const form = new FormData();
    form.append('file', file);
    return api
      .post('/admin/bh/words/import', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data);
  },
  quality: (days: number): Promise<BhQuality> =>
    api.get('/admin/bh/quality', { params: { days } }).then((r) => r.data.data),
};
