import { useState } from 'react';
import { Alert, Button, Divider, Drawer, Form, Input, Segmented, Select, Space, Switch, Typography, message } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  angkaApi,
  type AngkaNumberContent,
  type AngkaNumberRow,
  type AngkaObjectRow,
  type AngkaTebalkan,
  type AngkaTolerance,
} from '../../api/angka';
import type { Asset } from '../../api/assets';
import { errorCode, validationFields } from '../../api/huruf';
import { useCanPublish } from '../../store/authStore';
import AssetField from '../../components/content/AssetField';
import StrokeEditor from '../huruf/StrokeEditor';
import TracingGuide from '../huruf/TracingGuide';
import { angkaFieldErrorText, digitsNotReady, digitsOf } from './angkaUtils';

const { Text } = Typography;

/** Tracing settings before any guide is drawn (the server's defaults). */
const defaultTebalkan = (): AngkaTebalkan => ({
  enabled: false,
  strokes: [],
  tolerance: 'loose',
  mirror_ok: true,
  enforce_direction: false,
  min_age: 4,
  feedback: {
    title: 'Rapi sekali!',
    wrong_direction: 'Hampir! Yuk mulai dari titik 1 di atas.',
    body: 'Angka {n} sudah kamu tebalkan sendiri. Besok coba angka {next}, ya.',
  },
});

interface Props {
  number: AngkaNumberRow | null;
  /** All numbers, to tell whether a two-digit number's digits are ready. */
  numbers: AngkaNumberRow[];
  objects: AngkaObjectRow[];
  onClose: () => void;
}

/** Edit one Kenal Angka number: its name, audio and the object on its card. */
export default function NumberDrawer({ number, numbers, objects, onClose }: Props) {
  return (
    <Drawer
      title={number ? `Angka ${number.value}` : 'Angka'}
      open={!!number}
      onClose={onClose}
      size={680}
      destroyOnHidden
    >
      {number && (
        <NumberForm
          key={`${number.value}-${number.draft_rev}`}
          initial={number}
          numbers={numbers}
          objects={objects}
          onClose={onClose}
        />
      )}
    </Drawer>
  );
}

function NumberForm({
  initial,
  numbers,
  objects,
  onClose,
}: {
  initial: AngkaNumberRow;
  numbers: AngkaNumberRow[];
  objects: AngkaObjectRow[];
  onClose: () => void;
}) {
  const canPublish = useCanPublish();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AngkaNumberContent>(initial.draft);
  const [assets, setAssets] = useState<Record<string, Asset>>(initial.assets ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [rev, setRev] = useState(initial.draft_rev);

  const edit = (patch: Partial<AngkaNumberContent>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors({});
  };

  const failed = (err: unknown) => {
    const fields = validationFields(err);
    if (fields.length) {
      setErrors(Object.fromEntries(fields.map((f) => [f.path, angkaFieldErrorText(f)])));
      message.error('Angka belum lengkap — periksa kolom yang ditandai');
      return;
    }
    message.error(errorCode(err) === 'DRAFT_CONFLICT' ? 'Angka diubah oleh orang lain' : 'Gagal menyimpan angka');
  };

  const save = useMutation({
    mutationFn: async (thenPublish: boolean) => {
      const res = await angkaApi.numbers.saveDraft(initial.value, draft, rev);
      setRev(res.draft_rev);
      if (thenPublish) await angkaApi.numbers.publish(initial.value);
    },
    onSuccess: (_, thenPublish) => {
      message.success(thenPublish ? `Angka ${initial.value} terbit` : 'Draft angka disimpan');
      queryClient.invalidateQueries({ queryKey: ['angka-numbers'] });
      onClose();
    },
    onError: failed,
  });

  const pickable = objects.filter((o) => o.status !== 'hidden' || o.id === draft.object_id);
  const digit = initial.value <= 9;
  const tb = draft.tebalkan ?? defaultTebalkan();
  const editTb = (patch: Partial<AngkaTebalkan>) => edit({ tebalkan: { ...tb, ...patch } });
  const err = (path: string) => (errors[path] ? ('error' as const) : undefined);
  return (
    <Form layout="vertical">
      <Form.Item label="Nama" validateStatus={errors.name ? 'error' : undefined} help={errors.name}>
        <Input aria-label="Nama angka" value={draft.name} onChange={(e) => edit({ name: e.target.value })} />
      </Form.Item>
      <Form.Item label="Suara">
        <AssetField
          kind="audio"
          label={`Suara "${draft.name || initial.value}"`}
          placeholder={`https://media.haloarunika.com/angka/${initial.value}.mp3`}
          asset={draft.audio_asset_id ? assets[draft.audio_asset_id] : undefined}
          url={draft.audio_url}
          error={errors.audio_asset_id ?? errors.audio_url}
          onUploaded={(a) => {
            setAssets((m) => ({ ...m, [a.id]: a }));
            edit({ audio_asset_id: a.id, audio_url: '' });
          }}
          onUrlChange={(u) => edit({ audio_asset_id: null, audio_url: u })}
        />
      </Form.Item>
      <Form.Item
        label="Benda di kartu"
        validateStatus={errors.object_id ? 'error' : undefined}
        help={
          errors.object_id ??
          (initial.value === 0 ? 'Angka 0 tidak menampilkan benda; boleh dikosongkan.' : `Kartu menampilkan ${initial.value} benda ini.`)
        }
      >
        <Select
          aria-label="Benda di kartu"
          allowClear
          placeholder="Pilih benda"
          value={draft.object_id ?? undefined}
          onChange={(v) => edit({ object_id: v ?? null })}
          options={pickable.map((o) => ({
            value: o.id,
            label:
              o.status === 'published' ? o.name : `${o.name} (${o.status === 'draft' ? 'draft' : 'disembunyikan'})`,
          }))}
        />
      </Form.Item>
      {!digit && (
        <>
          <Divider titlePlacement="start">Tebalkan</Divider>
          <Text>
            Ditebalkan dari angka {digitsOf(initial.value).join(' lalu ')}. Tidak perlu digambar.
          </Text>
          {digitsNotReady(initial.value, numbers).length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ margin: '8px 0 16px' }}
              message={`Terbitkan tebalkan angka ${digitsNotReady(initial.value, numbers).join(' dan ')} dulu.`}
            />
          )}
        </>
      )}
      {digit && (
        <>
          <Divider titlePlacement="start">Tebalkan</Divider>
          <Space align="start" style={{ marginBottom: 12 }}>
            <Switch
              aria-label="Aktifkan tebalkan"
              checked={tb.enabled}
              onChange={(v) => editTb({ enabled: v })}
            />
            <div>
              <Text strong>Aktifkan untuk angka ini</Text>
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Garis panduan pada grid 300 × 300. Urutan garis menentukan nomor titik di aplikasi.
                  {' Angka dua digit memakai garis ini juga.'}
                </Text>
              </div>
              {errors['tebalkan.enabled'] && <Text type="danger">{errors['tebalkan.enabled']}</Text>}
            </div>
          </Space>
          <StrokeEditor
            single
            upper={String(initial.value)}
            lower=""
            value={{ grid: 300, lower_required: false, upper: tb.strokes, lower: [] }}
            onChange={(v) => editTb({ strokes: v.upper })}
            errors={errors}
          />
          <Form.Item
            label="Toleransi garis"
            extra="Seberapa jauh jari boleh keluar jalur sebelum dibimbing ulang."
            validateStatus={err('tebalkan.tolerance')}
            help={errors['tebalkan.tolerance']}
            style={{ marginTop: 16 }}
          >
            <Segmented
              aria-label="Toleransi garis"
              value={tb.tolerance}
              onChange={(v) => editTb({ tolerance: v as AngkaTolerance })}
              options={[
                { label: 'Longgar', value: 'loose' },
                { label: 'Sedang', value: 'medium' },
                { label: 'Ketat', value: 'strict' },
              ]}
            />
          </Form.Item>
          <Space direction="vertical" size={12} style={{ display: 'flex', marginBottom: 16 }}>
            <Space align="start">
              <Switch
                aria-label="Tulisan cermin diterima"
                checked={tb.mirror_ok}
                onChange={(v) => editTb({ mirror_ok: v })}
              />
              <div>
                <Text strong>Tulisan cermin diterima</Text>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Angka terbalik wajar di usia 4–5 tahun. Kalau menyala, anak tidak pernah melihat “salah”.
                  </Text>
                </div>
              </div>
            </Space>
            <Space align="start">
              <Switch
                aria-label="Wajib ikut arah"
                checked={tb.enforce_direction}
                onChange={(v) => editTb({ enforce_direction: v })}
              />
              <div>
                <Text strong>Wajib ikut arah</Text>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Kalau mati, anak boleh mulai dari ujung mana saja dan hanya dibimbing lewat petunjuk.
                  </Text>
                </div>
              </div>
            </Space>
          </Space>
          <Form.Item
            label="Usia minimum"
            extra="Di bawah usia ini tab Tebalkan disembunyikan, kecuali orang tua menyalakannya."
            validateStatus={err('tebalkan.min_age')}
            help={errors['tebalkan.min_age']}
          >
            <Select
              aria-label="Usia minimum"
              value={tb.min_age}
              onChange={(v) => editTb({ min_age: v })}
              options={[3, 4, 5].map((a) => ({ value: a, label: `${a} tahun` }))}
              style={{ width: 140 }}
            />
          </Form.Item>
          <Form.Item
            label="Judul saat selesai"
            validateStatus={err('tebalkan.feedback.title')}
            help={errors['tebalkan.feedback.title']}
          >
            <Input
              aria-label="Judul saat selesai"
              value={tb.feedback.title}
              onChange={(e) => editTb({ feedback: { ...tb.feedback, title: e.target.value } })}
            />
          </Form.Item>
          <Form.Item
            label="Kalimat saat arah terbalik"
            validateStatus={err('tebalkan.feedback.wrong_direction')}
            help={errors['tebalkan.feedback.wrong_direction']}
          >
            <Input
              aria-label="Kalimat saat arah terbalik"
              value={tb.feedback.wrong_direction}
              onChange={(e) => editTb({ feedback: { ...tb.feedback, wrong_direction: e.target.value } })}
            />
          </Form.Item>
          <Form.Item
            label="Kalimat di badan pop-up"
            validateStatus={err('tebalkan.feedback.body')}
            help={errors['tebalkan.feedback.body'] ?? '{n} dan {next} diganti otomatis. Tidak ada bintang untuk tebalkan.'}
          >
            <Input.TextArea
              aria-label="Kalimat di badan pop-up"
              autoSize={{ minRows: 2 }}
              value={tb.feedback.body}
              onChange={(e) => editTb({ feedback: { ...tb.feedback, body: e.target.value } })}
            />
          </Form.Item>
          {tb.strokes.length > 0 && (
            <div style={{ maxWidth: 220, marginBottom: 16 }} aria-label="Pratinjau tebalkan">
              <Text type="secondary" style={{ fontSize: 12 }}>
                Pratinjau di aplikasi
              </Text>
              <TracingGuide strokes={tb.strokes} />
            </div>
          )}
        </>
      )}
      <Space>
        <Button loading={save.isPending && !save.variables} onClick={() => save.mutate(false)}>
          Simpan draft
        </Button>
        <Button
          type="primary"
          disabled={!canPublish}
          title={canPublish ? undefined : 'Butuh peran Publisher'}
          loading={save.isPending && !!save.variables}
          onClick={() => save.mutate(true)}
        >
          Terbitkan
        </Button>
      </Space>
    </Form>
  );
}
