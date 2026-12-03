import {
  GROUP_FLOORS,
  GROUP_LABELS,
  SAFETY_ORDER,
  type Clip,
  type GroupCode,
  type SafetyLevel,
} from '../../api/nature';

export function groupLabel(code: string): string {
  return GROUP_LABELS[code as GroupCode] ?? code;
}

/** The safety levels a group may be given: a never-safe group cannot go below
 *  the floor the backend enforces. */
export function allowedLevels(group: GroupCode): SafetyLevel[] {
  const floor = GROUP_FLOORS[group];
  if (!floor) return SAFETY_ORDER;
  return SAFETY_ORDER.slice(SAFETY_ORDER.indexOf(floor));
}

/** What is wrong with a recording, in words a writer can act on. */
export function clipWarning(clip?: Clip | null): string {
  if (!clip) return '';
  if (clip.stale) return 'Teks berubah setelah direkam. Rekam ulang sebelum diajukan.';
  if (clip.missing) return 'Ada teks tapi belum ada rekaman.';
  if (clip.url && !clip.url.startsWith('https://')) return 'URL rekaman harus https.';
  return '';
}

/** Whether a version is complete enough to submit, matching the backend's own
 *  check so the editor can say so before the request. */
export function missingForSubmit(content: {
  child_name: string;
  safety_message: string;
  facts_young: { text: string }[];
  facts_older: { text: string }[];
}): string[] {
  const missing: string[] = [];
  if (!content.child_name.trim()) missing.push('nama anak');
  if (!content.safety_message.trim()) missing.push('pesan keamanan');
  if (content.facts_young.filter((f) => f.text.trim()).length < 3)
    missing.push('3 fakta usia kecil');
  if (content.facts_older.filter((f) => f.text.trim()).length < 3)
    missing.push('3 fakta usia besar');
  return missing;
}

/** Provider costs are quoted in euro per call, not rupiah. */
export function eur(value: number): string {
  return `€${value.toFixed(4)}`;
}

export function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
