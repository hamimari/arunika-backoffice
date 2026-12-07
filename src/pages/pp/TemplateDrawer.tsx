import { useState } from 'react';
import { Alert, Button, Checkbox, Drawer, Input, InputNumber, Select, Space, Switch, message } from 'antd';
import { ppApi, type PpMapLayer, type PpStatus, type PpTemplate, type PpTemplateFields } from '../../api/pp';
import { LAYER_LABELS, STATUS_OPTIONS, errorBody, errorText } from './ppUtils';

interface Props {
  /** Null creates a new template. */
  template: PpTemplate | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function TemplateDrawer({ template, onClose, onSaved }: Props) {
  const [id, setId] = useState(template?.id ?? '');
  const [form, setForm] = useState<Omit<PpTemplateFields, 'doc'>>(() => ({
    name: template?.name ?? '',
    description: template?.description ?? '',
    layers: template?.layers ?? ['dalam'],
    premium: template?.premium ?? false,
    age_min: template?.age_min ?? null,
    age_max: template?.age_max ?? null,
    status: template?.status ?? 'draft',
    sort: template?.sort ?? 0,
  }));
  const [doc, setDoc] = useState(() => (template ? JSON.stringify(template.doc, null, 2) : ''));
  const [problems, setProblems] = useState<{ path: string; code: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setError(null);
    setProblems([]);
    let parsed: unknown;
    try {
      parsed = JSON.parse(doc);
    } catch {
      setError('Dokumen peta bukan JSON yang sah.');
      return;
    }
    setSaving(true);
    try {
      const body: PpTemplateFields = { ...form, doc: parsed };
      if (template) await ppApi.updateTemplate(template.id, body);
      else await ppApi.createTemplate({ id: id.trim(), ...body });
      message.success('Template disimpan');
      onSaved();
    } catch (err) {
      const { code, problems: found } = errorBody(err);
      if (code === 'DOC_INVALID') {
        setProblems(found ?? []);
        setError('Dokumen peta ditolak.');
      } else {
        setError(errorText(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      size={640}
      title={template ? 'Ubah template peta' : 'Template peta baru'}
      onClose={onClose}
      extra={
        <Button type="primary" loading={saving} disabled={!id.trim() || !form.name.trim()} onClick={() => void save()}>
          Simpan
        </Button>
      }
    >
      <Space orientation="vertical" style={{ width: '100%' }}>
        <label>
          ID
          <Input value={id} maxLength={32} disabled={!!template} onChange={(e) => setId(e.target.value)} />
        </label>
        <label>
          Nama
          <Input value={form.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label>
          Keterangan isi
          <Input.TextArea value={form.description} maxLength={200} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <Checkbox.Group<PpMapLayer>
          value={form.layers}
          options={[
            { value: 'dalam', label: LAYER_LABELS.dalam },
            { value: 'luar', label: LAYER_LABELS.luar },
          ]}
          onChange={(layers) => set({ layers })}
        />
        <Space>
          <Switch aria-label="Premium" checked={form.premium} onChange={(premium) => set({ premium })} />
          Premium
        </Space>
        <Space wrap>
          <span>Usia (opsional)</span>
          <InputNumber aria-label="Usia dari" min={2} max={12} value={form.age_min} onChange={(age_min) => set({ age_min })} />
          <span>sampai</span>
          <InputNumber aria-label="Usia sampai" min={2} max={12} value={form.age_max} onChange={(age_max) => set({ age_max })} />
          <span>Urutan</span>
          <InputNumber aria-label="Urutan" min={0} max={32767} value={form.sort} onChange={(v) => set({ sort: v ?? 0 })} />
        </Space>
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
        <label>
          Dokumen peta (JSON)
          <Input.TextArea
            rows={16}
            spellCheck={false}
            style={{ fontFamily: 'monospace', fontSize: 12 }}
            value={doc}
            onChange={(e) => setDoc(e.target.value)}
          />
        </label>
        {error && (
          <Alert
            type="error"
            role="alert"
            title={error}
            description={
              problems.length > 0 && (
                <ul data-testid="pp-doc-problems">
                  {problems.map((p) => (
                    <li key={`${p.path}-${p.code}`}>
                      <code>{p.path}</code>: {p.code}
                    </li>
                  ))}
                </ul>
              )
            }
          />
        )}
        <Alert type="info" title="Template sampai ke aplikasi bersama paket komponen berikutnya." />
      </Space>
    </Drawer>
  );
}
