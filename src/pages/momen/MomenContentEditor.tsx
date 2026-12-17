import { useState } from 'react';
import { Button, ColorPicker, Drawer, Form, Input, InputNumber, Select, Space, Tooltip, Typography, message } from 'antd';
import {
  momenApi,
  type EventPayload,
  type IdeaPayload,
  type MapThemePayload,
  type MomenContentItem,
  type MomenContentType,
  type MomenPayload,
  type MomenPayloads,
  type ReminderPayload,
  type ThemePayload,
} from '../../api/momen';
import { useAuthStore } from '../../store/authStore';
import {
  ADD_LABELS,
  HEX,
  MAP_COLORS,
  MAP_IMAGES,
  PREVIEW_NAME,
  STICKER_SETS,
  TAGS,
  TRIGGERS,
  placeholderErrors,
  previewN,
  renderReminderPreview,
  tagLabel,
  triggerLabel,
} from './momenUtils';

const { Text } = Typography;

const NOTES: Record<MomenContentType, string> = {
  idea: 'Milestone diisi sebagai teks sampai daftar milestone Tumbuh tersedia.',
  event: 'Acara hanya disarankan, tidak pernah dipaksakan. Orang tua bisa menyembunyikan acara yang tidak sesuai keluarganya.',
  reminder: 'Setelah usia 24 bulan, pengingat bulanan berganti ke ulang tahun saja.',
  map_theme: 'Satu tema aktif per tahun usia. Tata letak jalan sama untuk semua tema; yang berubah hanya warna dan gambar.',
  theme: 'Kartu digambar di HP pengguna dari tema ini. Tidak ada foto yang dikirim ke server untuk membuat kartu.',
};

const EMPTY: MomenPayloads = {
  idea: { min_months: 0, max_months: 1, text: '', milestone_label: null, tag: 'bebas' },
  event: { key: '', name: '', when_label: '', note: '', illustration_asset_id: null },
  reminder: { trigger: 'monthly', text: '', min_months: 1, max_months: 24, cap_days: 28, send_hour: 9 },
  map_theme: {
    year: 1, name: '', landmark_label: '', sky: '#CFEAF7', path: '#F6E6C8', path_edge: '#E9D3AE', path_done: '#F3C99A',
    scenery_url: '', cloud_url: '', butterfly_url: '', balloons_url: '', landmark_url: '',
  },
  theme: { key: '', name: '', bg: '#FFF8F1', ink: '#231F1C', accent: '#C8581A', sticker_set: 'angka', tier: 'free' },
};

interface ApiError {
  response?: { status?: number; data?: { code?: string; field?: string; message?: string } };
}

const itemName = (type: MomenContentType, p: MomenPayload): string =>
  type === 'event' || type === 'theme' || type === 'map_theme' ? (p as EventPayload | ThemePayload | MapThemePayload).name : (p as IdeaPayload | ReminderPayload).text;

function Phone({ children, bg = '#fff' }: { children: React.ReactNode; bg?: string }) {
  return (
    <div
      data-testid="momen-preview"
      style={{ width: 280, borderRadius: 24, border: '1px solid #ECE5DD', background: bg, padding: 16, minHeight: 160 }}
    >
      {children}
    </div>
  );
}

const TAG_TINT: Record<string, string> = {
  milestone: '#E6F2D8',
  bebas: '#FDE7D6',
  mpasi: '#FFF3D1',
  tradisi: '#F3E7FA',
  bulanan: '#E3EEFA',
  ukur: '#F3EFE9',
};

function Preview({ type, payload }: { type: MomenContentType; payload: MomenPayload }) {
  if (type === 'idea') {
    const p = payload as IdeaPayload;
    return (
      <Phone>
        <span style={{ background: TAG_TINT[p.tag], borderRadius: 8, padding: '2px 8px', fontSize: 12 }}>{tagLabel(p.tag)}</span>
        <div style={{ marginTop: 12, fontWeight: 600 }}>{p.text || 'Teks ide momen'}</div>
        {p.milestone_label && <Text type="secondary">{p.milestone_label}</Text>}
        <div style={{ marginTop: 12 }}>
          <Text type="secondary">Hore, {PREVIEW_NAME} sudah {(p.text || 'momen baru').toLowerCase()}!</Text>
        </div>
      </Phone>
    );
  }
  if (type === 'event') {
    const p = payload as EventPayload;
    return (
      <Phone bg="#FFF3D1">
        <div style={{ height: 80, borderRadius: 12, background: '#FDE7D6', marginBottom: 12 }} />
        <div style={{ fontWeight: 600 }}>{p.name || 'Nama acara'}</div>
        <Text type="secondary">{p.when_label}</Text>
        <div><Text type="secondary">{p.note}</Text></div>
      </Phone>
    );
  }
  if (type === 'reminder') {
    const p = payload as ReminderPayload;
    return (
      <Phone bg="#F6F3EF">
        <div style={{ background: '#fff', borderRadius: 16, padding: 12 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>arunika · 09.00</Text>
          <div data-testid="reminder-preview" style={{ fontWeight: 600 }}>
            {renderReminderPreview(p.text, previewN(p.trigger))}
          </div>
        </div>
      </Phone>
    );
  }
  if (type === 'map_theme') {
    const p = payload as MapThemePayload;
    return (
      <Phone bg={p.sky}>
        <div style={{ position: 'relative', height: 360, overflow: 'hidden', margin: -16, borderRadius: 24 }}>
          {p.scenery_url && <img alt="Pemandangan" src={p.scenery_url} style={{ width: '100%', display: 'block' }} />}
          {p.landmark_url && <img alt="Tujuan" src={p.landmark_url} style={{ position: 'absolute', top: 70, left: 110, width: 60 }} />}
          <div style={{ position: 'absolute', top: 130, left: 0, right: 0, textAlign: 'center', fontWeight: 700 }}>{p.landmark_label}</div>
          <div style={{ position: 'absolute', top: 150, left: 115, width: 50, bottom: 0, background: p.path, border: `4px solid ${p.path_edge}`, borderRadius: 25 }} />
          <div style={{ position: 'absolute', top: 270, left: 119, width: 42, bottom: 0, background: p.path_done, borderRadius: 25 }} />
          <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 8 }}>
            {MAP_IMAGES.slice(2).map(([k, , alt]) => (p[k] ? <img key={k} alt={alt} src={p[k]} style={{ height: 24 }} /> : null))}
          </div>
        </div>
      </Phone>
    );
  }
  const p = payload as ThemePayload;
  return (
    <Phone bg={p.bg}>
      <div style={{ color: p.ink, fontWeight: 700 }}>{PREVIEW_NAME} · 5 bulan</div>
      <div style={{ color: p.accent, marginTop: 8 }}>{p.name || 'Tema'}</div>
      <div style={{ height: 80, borderRadius: 12, border: `2px solid ${p.accent}`, marginTop: 12 }} />
    </Phone>
  );
}

export default function MomenContentEditor({
  type,
  item,
  onClose,
  onSaved,
}: {
  type: MomenContentType;
  item: MomenContentItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const role = useAuthStore((s) => s.role);
  const canPublish = role !== 'editor';
  const [payload, setPayload] = useState<MomenPayload>(() => (item ? { ...item.payload } : { ...EMPTY[type] }));
  const [sort, setSort] = useState(item?.sort ?? 0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<MomenPayload>) => {
    setFieldErrors({});
    setPayload((p) => ({ ...p, ...patch }) as MomenPayload);
  };
  const err = (field: string) => (fieldErrors[field] ? { validateStatus: 'error' as const, help: fieldErrors[field] } : {});

  const reminder = type === 'reminder' ? (payload as ReminderPayload) : null;
  const phErrors = reminder ? placeholderErrors(reminder.text, reminder.trigger) : [];
  const textErr = phErrors.length ? { validateStatus: 'error' as const, help: phErrors.join('. ') } : err('text');

  const run = async (publish: boolean) => {
    setSaving(true);
    try {
      let saved = item;
      if (item) saved = await momenApi.updateContent(item.id, { payload, sort });
      else saved = await momenApi.createContent({ type, payload, sort });
      if (publish) await momenApi.publishContent(saved.id);
      message.success(publish ? 'Konten diterbitkan' : 'Draf disimpan');
      onSaved();
    } catch (e) {
      const res = (e as ApiError).response;
      if (res?.status === 403) message.error('Hanya publisher yang bisa menerbitkan');
      else if (res?.status === 422 && res.data?.field) {
        setFieldErrors({ [res.data.field.replace(/^payload\./, '')]: res.data.message ?? 'Periksa isian ini.' });
      } else message.error('Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await momenApi.deactivateContent(item.id);
      message.success('Konten dinonaktifkan');
      onSaved();
    } catch (e) {
      message.error((e as ApiError).response?.status === 403 ? 'Hanya publisher yang bisa menerbitkan' : 'Gagal menonaktifkan');
    } finally {
      setSaving(false);
    }
  };

  const hint = canPublish ? undefined : 'Hanya publisher yang bisa menerbitkan';
  const guarded = (btn: React.ReactNode) => (hint ? <Tooltip title={hint}><span>{btn}</span></Tooltip> : btn);

  const idea = payload as IdeaPayload;
  const event = payload as EventPayload;
  const theme = payload as ThemePayload;
  const map = payload as MapThemePayload;

  const range = (a: 'min_months', b: 'max_months', p: IdeaPayload | ReminderPayload, max: number) => (
    <Form.Item label="Rentang usia (bulan)" {...err(a)} {...err(b)}>
      <Space>
        <InputNumber aria-label="Usia minimum" min={0} max={max} value={p.min_months} onChange={(v) => set({ [a]: v ?? 0 })} />
        <Text>sampai</Text>
        <InputNumber aria-label="Usia maksimum" min={0} max={max} value={p.max_months} onChange={(v) => set({ [b]: v ?? 0 })} />
      </Space>
    </Form.Item>
  );

  return (
    <Drawer
      title={item ? `Ubah: ${itemName(type, item.payload)}` : `Tambah ${ADD_LABELS[type]}`}
      size={880}
      open
      onClose={onClose}
      footer={
        <Space>
          <Button onClick={() => void run(false)} loading={saving}>
            Simpan draf
          </Button>
          {guarded(
            <Button type="primary" disabled={!canPublish || phErrors.length > 0} loading={saving} onClick={() => void run(true)}>
              Simpan dan terbitkan
            </Button>,
          )}
          {item?.status === 'live' &&
            guarded(
              <Button danger disabled={!canPublish} onClick={() => void deactivate()}>
                Nonaktifkan
              </Button>,
            )}
        </Space>
      }
    >
      <div style={{ display: 'flex', gap: 24 }}>
        <Form layout="vertical" style={{ flex: 1, minWidth: 0 }}>
          {type === 'idea' && (
            <>
              <Form.Item label="Teks di aplikasi" htmlFor="m-text" {...err('text')}>
                <Input id="m-text" maxLength={80} value={idea.text} onChange={(e) => set({ text: e.target.value })} />
              </Form.Item>
              {range('min_months', 'max_months', idea, 96)}
              <Form.Item label="Milestone terkait" htmlFor="m-milestone" {...err('milestone_label')}>
                <Input
                  id="m-milestone"
                  maxLength={80}
                  value={idea.milestone_label ?? ''}
                  onChange={(e) => set({ milestone_label: e.target.value.trim() ? e.target.value : null })}
                />
              </Form.Item>
              <Form.Item label="Jenis" htmlFor="m-tag" {...err('tag')}>
                <Select id="m-tag" value={idea.tag} onChange={(tag) => set({ tag })} options={TAGS.map((t) => ({ value: t, label: tagLabel(t) }))} />
              </Form.Item>
            </>
          )}
          {type === 'event' && (
            <>
              <Form.Item label="Nama acara" htmlFor="m-name" {...err('name')}>
                <Input id="m-name" maxLength={60} value={event.name} onChange={(e) => set({ name: e.target.value })} />
              </Form.Item>
              <Form.Item label="Kode acara" htmlFor="m-key" extra="Huruf kecil, angka dan _" {...err('key')}>
                <Input id="m-key" disabled={!!item} maxLength={40} value={event.key} onChange={(e) => set({ key: e.target.value })} />
              </Form.Item>
              <Form.Item label="Disarankan pada" htmlFor="m-when" {...err('when_label')}>
                <Input id="m-when" maxLength={40} value={event.when_label} onChange={(e) => set({ when_label: e.target.value })} />
              </Form.Item>
              <Form.Item label="Keterangan" htmlFor="m-note" {...err('note')}>
                <Input id="m-note" maxLength={120} value={event.note} onChange={(e) => set({ note: e.target.value })} />
              </Form.Item>
              <Form.Item label="Bulan di peta" htmlFor="m-month" extra="Usia dalam bulan untuk bendera di Peta. Kosongkan jika tidak ditampilkan." {...err('month')}>
                <InputNumber id="m-month" min={0} max={96} value={event.month ?? null} onChange={(v) => set({ month: v })} />
              </Form.Item>
              <Form.Item
                label="Ilustrasi kartu"
                htmlFor="m-asset"
                extra="ID aset gambar persegi yang sudah diunggah (PNG atau WebP). Kosongkan jika belum ada."
                {...err('illustration_asset_id')}
              >
                <Input
                  id="m-asset"
                  value={event.illustration_asset_id ?? ''}
                  onChange={(e) => set({ illustration_asset_id: e.target.value.trim() || null })}
                />
              </Form.Item>
            </>
          )}
          {reminder && (
            <>
              <Form.Item label="Pemicu" htmlFor="m-trigger" {...err('trigger')}>
                <Select
                  id="m-trigger"
                  disabled={!!item}
                  value={reminder.trigger}
                  onChange={(trigger) => set({ trigger })}
                  options={TRIGGERS.map((t) => ({ value: t, label: triggerLabel(t) }))}
                />
              </Form.Item>
              <Form.Item label="Teks notifikasi" htmlFor="m-rtext" extra="Bisa memakai: {nama} {n}" {...textErr}>
                <Input.TextArea id="m-rtext" rows={3} maxLength={120} showCount value={reminder.text} onChange={(e) => set({ text: e.target.value })} />
              </Form.Item>
              {range('min_months', 'max_months', reminder, 240)}
              <Form.Item label="Batas (hari)" htmlFor="m-cap" {...err('cap_days')}>
                <InputNumber id="m-cap" min={0} max={365} value={reminder.cap_days} onChange={(v) => set({ cap_days: v ?? 0 })} />
              </Form.Item>
              <Form.Item label="Jam kirim">
                <Input disabled value="09.00 waktu setempat" aria-label="Jam kirim" />
              </Form.Item>
              <Form.Item label="Bisa dimatikan">
                <Input disabled value="Ya, per anak" aria-label="Bisa dimatikan" />
              </Form.Item>
            </>
          )}
          {type === 'theme' && (
            <>
              <Form.Item label="Nama" htmlFor="m-tname" {...err('name')}>
                <Input id="m-tname" maxLength={30} value={theme.name} onChange={(e) => set({ name: e.target.value })} />
              </Form.Item>
              <Form.Item label="Kode tema" htmlFor="m-tkey" extra="Huruf kecil, angka dan _" {...err('key')}>
                <Input id="m-tkey" disabled={!!item} maxLength={40} value={theme.key} onChange={(e) => set({ key: e.target.value })} />
              </Form.Item>
              {(
                [
                  ['bg', 'Warna latar'],
                  ['ink', 'Warna teks'],
                  ['accent', 'Warna aksen'],
                ] as const
              ).map(([k, label]) => (
                <Form.Item key={k} label={label} {...err(k)}>
                  <Space>
                    <ColorPicker
                      value={theme[k]}
                      onChange={(c) => set({ [k]: c.toHexString().toUpperCase() })}
                    />
                    <Text code aria-label={`${label} hex`} type={HEX.test(theme[k]) ? undefined : 'danger'}>
                      {theme[k]}
                    </Text>
                  </Space>
                </Form.Item>
              ))}
              <Form.Item label="Stiker" htmlFor="m-sticker" {...err('sticker_set')}>
                <Select id="m-sticker" value={theme.sticker_set} onChange={(sticker_set) => set({ sticker_set })} options={STICKER_SETS.map((s) => ({ value: s, label: s }))} />
              </Form.Item>
              <Form.Item label="Paket" htmlFor="m-tier" {...err('tier')}>
                <Select
                  id="m-tier"
                  value={theme.tier}
                  onChange={(tier) => set({ tier })}
                  options={[
                    { value: 'free', label: 'Gratis' },
                    { value: 'premium', label: 'Akses Premium' },
                  ]}
                />
              </Form.Item>
            </>
          )}
          {type === 'map_theme' && (
            <>
              <Form.Item label="Tahun usia" htmlFor="m-year" {...err('year')}>
                <InputNumber id="m-year" min={1} max={8} value={map.year} onChange={(v) => set({ year: v ?? 1 })} />
              </Form.Item>
              <Form.Item label="Nama" htmlFor="m-mname" {...err('name')}>
                <Input id="m-mname" maxLength={30} value={map.name} onChange={(e) => set({ name: e.target.value })} />
              </Form.Item>
              <Form.Item label="Teks tujuan" htmlFor="m-mlabel" {...err('landmark_label')}>
                <Input id="m-mlabel" maxLength={40} value={map.landmark_label} onChange={(e) => set({ landmark_label: e.target.value })} />
              </Form.Item>
              {MAP_COLORS.map(([k, label]) => (
                <Form.Item key={k} label={label} {...err(k)}>
                  <Space>
                    <ColorPicker value={map[k]} onChange={(c) => set({ [k]: c.toHexString().toUpperCase() })} />
                    <Text code type={HEX.test(map[k]) ? undefined : 'danger'}>{map[k]}</Text>
                  </Space>
                </Form.Item>
              ))}
              {MAP_IMAGES.map(([k, label]) => (
                <Form.Item key={k} label={label} htmlFor={`m-${k}`} {...err(k)}>
                  <Input id={`m-${k}`} maxLength={500} placeholder="https://media.haloarunika.com/…" value={map[k]} onChange={(e) => set({ [k]: e.target.value.trim() })} />
                </Form.Item>
              ))}
            </>
          )}
          <Form.Item label="Urutan" htmlFor="m-sort">
            <InputNumber id="m-sort" min={0} value={sort} onChange={(v) => setSort(v ?? 0)} />
          </Form.Item>
          <Text type="secondary">{NOTES[type]}</Text>
        </Form>
        <div>
          <Text strong style={{ display: 'block', marginBottom: 8 }}>Pratinjau di aplikasi</Text>
          <Preview type={type} payload={payload} />
        </div>
      </div>
    </Drawer>
  );
}
