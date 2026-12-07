import { useState } from 'react';
import { Alert, Button, Card, Input, InputNumber, Select, Space, Switch, Typography, message } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ppApi,
  type PpAppTab,
  type PpComponent,
  type PpComponentFields,
  type PpGroup,
  type PpLayer,
} from '../../api/pp';
import ComponentPreview from './ComponentPreview';
import SvgUploadButton from './SvgUploadButton';
import {
  APP_TAB_LABELS,
  COMPONENT_SVG_MAX,
  DEFAULT_APP_TAB,
  GROUP_LABELS,
  LAYER_LABELS,
  errorBody,
  errorText,
  kilobytes,
  number,
} from './ppUtils';

const { Text } = Typography;

type Toggle = 'unsafe' | 'blocking' | 'rotatable' | 'connects' | 'is_path' | 'links_layer' | 'visible';

const TOGGLES: { key: Toggle; label: string; desc: string }[] = [
  { key: 'unsafe', label: 'Area tidak aman', desc: 'Petunjuk tidak bisa ditaruh di atas atau di dekatnya' },
  { key: 'blocking', label: 'Menghalangi (tidak bisa dijangkau)', desc: 'Petunjuk tidak bisa ditaruh di bawahnya' },
  { key: 'rotatable', label: 'Bisa diputar', desc: 'Anak bisa memutar 90°' },
  { key: 'connects', label: 'Menyambung otomatis', desc: 'Untuk jalan dan pagar: ujungnya tersambung sendiri' },
  { key: 'is_path', label: 'Berupa garis', desc: 'Digambar sebagai jalur; ukuran selalu 1×1' },
  { key: 'links_layer', label: 'Pintu ke dalam', desc: 'Diketuk untuk membuka peta dalam (rumah, sekolah)' },
  { key: 'visible', label: 'Tampil di aplikasi', desc: 'Disembunyikan: hilang dari palet, tetap tampil di peta lama' },
];

const EMPTY: PpComponentFields = {
  name: '',
  grp: 'hiasan',
  app_tab: 'stiker',
  layer: 'keduanya',
  w: 1,
  h: 1,
  is_path: false,
  unsafe: false,
  blocking: false,
  rotatable: false,
  connects: false,
  links_layer: false,
  visible: true,
  sort: 0,
};

/** Only the editable fields: the server rejects unknown keys. */
function fieldsOf(c: PpComponent | null): PpComponentFields {
  if (!c) return EMPTY;
  return Object.fromEntries(
    Object.keys(EMPTY).map((k) => [k, c[k as keyof PpComponentFields]]),
  ) as unknown as PpComponentFields;
}

const entries = <K extends string>(labels: Record<K, string>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }));

interface Props {
  /** Null creates a new component. */
  component: PpComponent | null;
  onSaved: (id: string) => void;
}

export default function ComponentDetailPanel({ component, onSaved }: Props) {
  const client = useQueryClient();
  const [id, setId] = useState('');
  const [form, setForm] = useState<PpComponentFields>(() => fieldsOf(component));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<PpComponentFields>) => {
    setError(null);
    setForm((f) => ({ ...f, ...patch }));
  };

  const turningUnsafe = !!component && form.unsafe && !component.unsafe;
  const impact = useQuery({
    queryKey: ['pp-unsafe-impact', component?.id],
    enabled: turningUnsafe,
    queryFn: () => ppApi.unsafeImpact(component!.id),
  });

  const refresh = () => client.invalidateQueries({ queryKey: ['pp-components'] });

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = component
        ? await ppApi.updateComponent(component.id, form)
        : await ppApi.createComponent({ id: id.trim(), ...form });
      message.success('Komponen disimpan');
      await refresh();
      onSaved(saved.id);
    } catch (err) {
      setError(errorBody(err).code === 'COMPONENT_EXISTS' ? 'ID komponen sudah dipakai.' : errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const title = component ? component.name : 'Komponen baru';

  return (
    <Card title={title} data-testid="pp-component-panel">
      <Space orientation="vertical" style={{ width: '100%' }}>
        {component && (
          <>
            <ComponentPreview
              url={component.svg_url}
              name={component.name}
              cells={{ w: component.w, h: component.h }}
              size={160}
            />
            <Text type="secondary">
              ukuran di grid: {component.is_path ? 'garis' : `${component.w}×${component.h}`}
              {component.svg_bytes ? ` · ${kilobytes(component.svg_bytes)}` : ''}
            </Text>
            <Text type="secondary">Dipakai di {number(component.used_in_maps)} peta</Text>
            <SvgUploadButton
              label="Unggah ilustrasi (SVG)"
              maxBytes={COMPONENT_SVG_MAX}
              upload={(file) => ppApi.uploadComponentSvg(component.id, file)}
              onUploaded={() => {
                message.success('Ilustrasi diunggah');
                void refresh();
              }}
            />
          </>
        )}
        {!component && (
          <label>
            ID (huruf kecil, angka, _)
            <Input value={id} maxLength={32} onChange={(e) => setId(e.target.value)} />
          </label>
        )}
        <label>
          Nama di aplikasi
          <Input value={form.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <Space wrap>
          <div>
            <div>Kelompok</div>
            <Select<PpGroup>
              aria-label="Kelompok"
              style={{ width: 170 }}
              value={form.grp}
              options={entries(GROUP_LABELS)}
              onChange={(grp) => set({ grp, app_tab: DEFAULT_APP_TAB[grp] })}
            />
          </div>
          <div>
            <div>Tab di aplikasi</div>
            <Select<PpAppTab>
              aria-label="Tab di aplikasi"
              style={{ width: 130 }}
              value={form.app_tab}
              options={entries(APP_TAB_LABELS)}
              onChange={(app_tab) => set({ app_tab })}
            />
          </div>
          <div>
            <div>Lapisan</div>
            <Select<PpLayer>
              aria-label="Lapisan"
              style={{ width: 150 }}
              value={form.layer}
              options={entries(LAYER_LABELS)}
              onChange={(layer) => set({ layer })}
            />
          </div>
        </Space>
        <Space wrap>
          {(['w', 'h'] as const).map((k) => (
            <div key={k}>
              <div>{k === 'w' ? 'Lebar' : 'Tinggi'}</div>
              <InputNumber
                aria-label={k === 'w' ? 'Lebar' : 'Tinggi'}
                min={1}
                max={4}
                disabled={form.is_path}
                value={form[k]}
                onChange={(v) => set({ [k]: v ?? 1 })}
              />
            </div>
          ))}
          <div>
            <div>Urutan</div>
            <InputNumber aria-label="Urutan" min={0} max={32767} value={form.sort} onChange={(v) => set({ sort: v ?? 0 })} />
          </div>
        </Space>
        {TOGGLES.map((t) => (
          <div key={t.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div>{t.label}</div>
              <Text type="secondary" style={{ fontSize: 12 }}>{t.desc}</Text>
            </div>
            <Switch
              aria-label={t.label}
              checked={form[t.key]}
              onChange={(on) =>
                set(t.key === 'is_path' && on ? { is_path: true, w: 1, h: 1 } : { [t.key]: on })
              }
            />
          </div>
        ))}
        {turningUnsafe && impact.data && (
          <Alert
            type="warning"
            showIcon
            title={`${number(impact.data.hunts)} perburuan punya titik di dekat komponen ini`}
            description={`Di ${number(impact.data.maps)} peta. Berlaku saat paket berikutnya diterbitkan.`}
          />
        )}
        {turningUnsafe && impact.isError && (
          <Alert type="error" title="Dampak pada perburuan tidak bisa dihitung" />
        )}
        {error && <Alert type="error" role="alert" title={error} />}
        <Button type="primary" loading={saving} onClick={() => void save()}>
          Simpan komponen
        </Button>
      </Space>
    </Card>
  );
}
