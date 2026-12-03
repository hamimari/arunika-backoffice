import type { PlaySyncStatus } from '../api/admin';

export const PRICE_LABEL = 'Harga dibayar pengguna (termasuk PPN)';

export const PLAY_SYNC_LABELS: Record<PlaySyncStatus, string> = {
  NOT_MAPPED: 'Not mapped',
  PENDING: 'Pending',
  SYNCED: 'Synced',
  MISMATCH: 'Mismatch',
  FAILED: 'Failed',
};
