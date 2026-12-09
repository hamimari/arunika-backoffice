/** Mirrors the backend's limits and icon keys for AR card facts. */
export const MAX_FACTS = 5;

export const FACT_ICONS = [
  { value: 'star', label: 'Star' },
  { value: 'fur', label: 'Fur / skin' },
  { value: 'friends', label: 'Friends' },
  { value: 'water', label: 'Water drop' },
  { value: 'food', label: 'Food' },
  { value: 'home', label: 'Home' },
];

export interface ArCardFact {
  text: string;
  icon: string;
  audio_url: string;
}

/** The facts as the API expects them. */
export function toFacts(facts?: Partial<ArCardFact>[]): ArCardFact[] {
  return (facts ?? []).map((f) => ({
    text: f.text ?? '',
    icon: f.icon || 'star',
    audio_url: f.audio_url?.trim() ?? '',
  }));
}
