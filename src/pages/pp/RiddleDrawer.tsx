import { useRef, useState } from 'react';
import { Alert, Button, Drawer, Input, InputNumber, Select, Space, Typography, message } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { ppApi, type PpComponent, type PpRiddle, type PpRiddleFields, type PpStatus } from '../../api/pp';
import { assetsApi, uploadErrorText } from '../../api/assets';
import { mediaUrl } from '../../api/client';
import { STATUS_OPTIONS, errorBody, errorText, reasonLabel } from './ppUtils';

const { Text } = Typography;

interface Props {
  /** Null creates a new riddle. */
  riddle: PpRiddle | null;
  components: PpComponent[];
  onClose: () => void;
  onSaved: () => void;
}

export default function RiddleDrawer({ riddle, components, onClose, onSaved }: Props) {
  const [form, setForm] = useState<PpRiddleFields>(() => ({
    component_id: riddle?.component_id ?? '',
    text: riddle?.text ?? '',
    age_min: riddle?.age_min ?? 3,
    age_max: riddle?.age_max ?? 6,
    voice_asset_id: riddle?.voice_asset_id ?? null,
    status: riddle?.status ?? 'draft',
  }));
  const [voiceUrl, setVoiceUrl] = useState(riddle?.voice_url ?? null);
  const [errors, setErrors] = useState<{ text?: string; voice?: string; form?: string }>({});
  const [busy, setBusy] = useState<'upload' | 'save' | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const set = (patch: Partial<PpRiddleFields>) => {
    setErrors({});
    setForm((f) => ({ ...f, ...patch }));
  };

  const upload = async (file: File) => {
    setBusy('upload');
    setErrors({});
    try {
      const asset = await assetsApi.upload(file, 'audio');
      setForm((f) => ({ ...f, voice_asset_id: asset.id }));
      setVoiceUrl(asset.url);
    } catch (err) {
      setErrors({ voice: uploadErrorText(err, 'audio') });
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('save');
    setErrors({});
    try {
      const body = { ...form, text: form.text.trim() };
      if (riddle) await ppApi.updateRiddle(riddle.id, body);
      else await ppApi.createRiddle(body);
      message.success('Teka-teki disimpan');
      onSaved();
    } catch (err) {
      const { code, reasons } = errorBody(err);
      if (code === 'RIDDLE_TEXT_FLAGGED') {
        setErrors({ text: `Teks ditolak: ${(reasons ?? []).map(reasonLabel).join(', ')}` });
      } else if (code === 'VOICE_REQUIRED') {
        setErrors({ voice: 'Teka-teki hanya bisa tayang kalau sudah ada rekaman suara.' });
      } else {
        setErrors({ form: errorText(err) });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <Drawer
      open
      size={520}
      title={riddle ? 'Ubah teka-teki' : 'Teka-teki baru'}
      onClose={onClose}
      extra={
        <Button
          type="primary"
          loading={busy === 'save'}
          disabled={!form.component_id || form.text.trim().length < 5 || busy === 'upload'}
          onClick={() => void save()}
        >
          Simpan
        </Button>
      }
    >
      <Space orientation="vertical" style={{ width: '100%' }}>
        <div>
          <div>Benda</div>
          <Select
            aria-label="Benda"
            showSearch={{ optionFilterProp: 'label' }}
            style={{ width: '100%' }}
            value={form.component_id || undefined}
            options={components.map((c) => ({ value: c.id, label: c.name }))}
            onChange={(component_id) => set({ component_id })}
          />
        </div>
        <label>
          Teka-teki
          <Input.TextArea
            rows={3}
            maxLength={200}
            showCount
            status={errors.text ? 'error' : undefined}
            value={form.text}
            onChange={(e) => set({ text: e.target.value })}
          />
        </label>
        {errors.text && <Text type="danger" role="alert">{errors.text}</Text>}
        <Space>
          <span>Usia</span>
          <InputNumber aria-label="Usia dari" min={2} max={12} value={form.age_min} onChange={(v) => set({ age_min: v ?? 2 })} />
          <span>sampai</span>
          <InputNumber aria-label="Usia sampai" min={2} max={12} value={form.age_max} onChange={(v) => set({ age_max: v ?? 12 })} />
        </Space>
        <div>
          <div>Rekaman suara (MP3 atau AAC, maks 10 detik, maks 300 KB)</div>
          <Space wrap>
            {voiceUrl && <audio controls aria-label="Rekaman teka-teki" src={mediaUrl(voiceUrl)} />}
            <Button icon={<UploadOutlined />} loading={busy === 'upload'} onClick={() => input.current?.click()}>
              {form.voice_asset_id ? 'Ganti suara' : 'Unggah suara'}
            </Button>
            {form.voice_asset_id && (
              <Button
                type="text"
                danger
                onClick={() => {
                  set({ voice_asset_id: null });
                  setVoiceUrl(null);
                }}
              >
                Hapus suara
              </Button>
            )}
          </Space>
          <input
            ref={input}
            type="file"
            aria-label="Unggah suara"
            accept="audio/mpeg,audio/aac,.mp3,.aac"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
              e.target.value = '';
            }}
          />
          {errors.voice && <Text type="danger" role="alert" style={{ display: 'block' }}>{errors.voice}</Text>}
        </div>
        <div>
          <div>Status</div>
          <Select<PpStatus>
            aria-label="Status"
            style={{ width: 200 }}
            value={form.status}
            options={STATUS_OPTIONS}
            onChange={(status) => set({ status })}
          />
        </div>
        {errors.form && <Alert type="error" role="alert" title={errors.form} />}
      </Space>
    </Drawer>
  );
}
