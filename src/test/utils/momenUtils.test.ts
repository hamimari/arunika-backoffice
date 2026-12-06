import { describe, expect, it } from 'vitest';
import {
  capLabel,
  deviceName,
  deviceStatusText,
  driveText,
  monthsLabel,
  placeholderErrors,
  renderReminderPreview,
  statusLabel,
  tagLabel,
  tierLabel,
  triggerLabel,
} from '../../pages/momen/momenUtils';
import type { MomenDevice } from '../../api/momen';

const dev = (o: Partial<MomenDevice> = {}): MomenDevice => ({
  id: 'd1', author_label: 'ayah', device_kind: 'phone', status: 'trusted', last_sync_at: null,
  sync_failures: 0, last_error: null, pending_uploads: 0, resync_requested: false, ...o,
});

describe('momenUtils', () => {
  it('labels month ranges', () => {
    expect(monthsLabel(0, 1)).toBe('0–1 bln');
    expect(monthsLabel(6, 6)).toBe('6 bln');
    expect(monthsLabel(12, 18)).toBe('12–18 bln');
    expect(monthsLabel(24, 96)).toBe('2–8 th');
    expect(monthsLabel(24, 24)).toBe('2 th');
  });

  it('labels tags, triggers, caps, tiers and statuses', () => {
    expect(tagLabel('mpasi')).toBe('MPASI pertama');
    expect(tagLabel('bulanan')).toBe('Foto bulanan');
    expect(triggerLabel('letter_open')).toBe('Surat siap dibuka');
    expect(capLabel('monthly', 28)).toBe('1× per bulan');
    expect(capLabel('birthday', 360)).toBe('1× per tahun');
    expect(capLabel('letter_open', 0)).toBe('sekali');
    expect(capLabel('inactive', 21)).toBe('maks 1× / 3 minggu');
    expect(tierLabel('free')).toBe('Gratis');
    expect(tierLabel('premium')).toBe('Premium');
    expect(statusLabel('draft')).toBe('Draf');
    expect(statusLabel('live')).toBe('Aktif');
    expect(statusLabel('inactive')).toBe('Nonaktif');
  });

  it('renders the reminder preview', () => {
    expect(renderReminderPreview('{nama} genap {n} bulan hari ini!', 5)).toBe('Nara genap 5 bulan hari ini!');
  });

  it('flags placeholders the backend would refuse', () => {
    expect(placeholderErrors('{nama} genap {n}', 'monthly')).toEqual([]);
    expect(placeholderErrors('Halo {alamat}', 'monthly')).toEqual(['Penanda tidak dikenal: {alamat}']);
    expect(placeholderErrors('Sudah {n}', 'inactive')).toHaveLength(1);
  });

  it('describes devices and Drive', () => {
    expect(deviceName(dev())).toBe('HP Ayah');
    expect(deviceName(dev({ device_kind: 'tablet', author_label: 'bunda' }))).toBe('Tablet Bunda');
    expect(deviceStatusText(dev())).toBe('Tersinkron');
    expect(deviceStatusText(dev({ sync_failures: 3 }))).toBe('Sinkron catatan gagal 3×');
    expect(deviceStatusText(dev({ pending_uploads: 4 }))).toBe('4 foto menunggu');
    expect(deviceStatusText(dev({ status: 'pending' }))).toBe('Menunggu izin');
    expect(deviceStatusText(dev({ status: 'revoked' }))).toBe('Dicabut');
    expect(driveText({ status: 'connected', owner_label: 'bunda', last_backup_at: null })).toBe('Tersambung · Bunda');
    expect(driveText({ status: 'none', owner_label: null, last_backup_at: null })).toBe('Belum disambung');
    expect(driveText({ status: 'revoked', owner_label: null, last_backup_at: null })).toBe('Perlu disambung ulang');
  });
});
