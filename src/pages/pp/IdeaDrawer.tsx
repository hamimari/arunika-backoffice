import { useState } from 'react';
import { Alert, Button, Drawer, Input, InputNumber, Select, Space, Switch, Typography, message } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  ppApi,
  type PpComponent,
  type PpIdea,
  type PpIdeaFields,
  type PpIdeaStep,
  type PpMapLayer,
  type PpStatus,
} from '../../api/pp';
import { LAYER_LABELS, STATUS_OPTIONS, errorText } from './ppUtils';

const { Text } = Typography;

const MIN_STEPS = 3;
const MAX_STEPS = 11;
const EMPTY_STEP: PpIdeaStep = { component_id: '', layer: 'dalam' };

interface Props {
  /** Null creates a new idea. */
  idea: PpIdea | null;
  components: PpComponent[];
  onClose: () => void;
  onSaved: () => void;
}

export default function IdeaDrawer({ idea, components, onClose, onSaved }: Props) {
  const [form, setForm] = useState<PpIdeaFields>(() => ({
    name: idea?.name ?? '',
    steps: idea?.steps ?? [EMPTY_STEP, EMPTY_STEP, EMPTY_STEP],
    age_min: idea?.age_min ?? 3,
    age_max: idea?.age_max ?? 8,
    premium: idea?.premium ?? false,
    status: idea?.status ?? 'draft',
  }));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<PpIdeaFields>) => {
    setError(null);
    setForm((f) => ({ ...f, ...patch }));
  };
  const setStep = (i: number, step: PpIdeaStep) =>
    set({ steps: form.steps.map((s, at) => (at === i ? step : s)) });
  const move = (i: number, by: number) => {
    const steps = [...form.steps];
    const [step] = steps.splice(i, 1);
    steps.splice(i + by, 0, step);
    set({ steps });
  };
  /** A component that lives on one layer fixes the step's layer. */
  const pick = (i: number, component_id: string) => {
    const layer = components.find((c) => c.id === component_id)?.layer;
    setStep(i, { component_id, layer: !layer || layer === 'keduanya' ? form.steps[i].layer : layer });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (idea) await ppApi.updateIdea(idea.id, form);
      else await ppApi.createIdea(form);
      message.success('Ide perburuan disimpan');
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      size={600}
      title={idea ? 'Ubah ide perburuan' : 'Ide perburuan baru'}
      onClose={onClose}
      extra={
        <Button
          type="primary"
          loading={saving}
          disabled={!form.name.trim() || form.steps.some((s) => !s.component_id)}
          onClick={() => void save()}
        >
          Simpan
        </Button>
      }
    >
      <Space orientation="vertical" style={{ width: '100%' }}>
        <label>
          Nama
          <Input value={form.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <Text strong>Langkah berurutan ({MIN_STEPS}–{MAX_STEPS}; langkah terakhir tempat harta)</Text>
        {/* Their own container, so adding a step does not remount the fields below. */}
        <Space orientation="vertical">
          {form.steps.map((step, i) => {
            const n = i + 1;
            const own = components.find((c) => c.id === step.component_id)?.layer;
            return (
              // Steps have no id of their own; the selects are fully controlled.
              <Space key={i} data-testid={`pp-step-${n}`}>
                <span style={{ display: 'inline-block', width: 48 }}>
                  {n === form.steps.length ? 'Harta' : `${n}.`}
                </span>
                <Select
                  aria-label={`Benda langkah ${n}`}
                  showSearch={{ optionFilterProp: 'label' }}
                  style={{ width: 200 }}
                  value={step.component_id || undefined}
                  options={components.map((c) => ({ value: c.id, label: c.name }))}
                  onChange={(id) => pick(i, id)}
                />
                <Select<PpMapLayer>
                  aria-label={`Lapisan langkah ${n}`}
                  style={{ width: 100 }}
                  value={step.layer}
                  disabled={!!own && own !== 'keduanya'}
                  options={[
                    { value: 'dalam', label: LAYER_LABELS.dalam },
                    { value: 'luar', label: LAYER_LABELS.luar },
                  ]}
                  onChange={(layer) => setStep(i, { ...step, layer })}
                />
                <Button aria-label={`Naikkan langkah ${n}`} icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => move(i, -1)} />
                <Button
                  aria-label={`Turunkan langkah ${n}`}
                  icon={<ArrowDownOutlined />}
                  disabled={n === form.steps.length}
                  onClick={() => move(i, 1)}
                />
                <Button
                  aria-label={`Hapus langkah ${n}`}
                  danger
                  icon={<DeleteOutlined />}
                  disabled={form.steps.length <= MIN_STEPS}
                  onClick={() => set({ steps: form.steps.filter((_, at) => at !== i) })}
                />
              </Space>
            );
          })}
        </Space>
        <Button disabled={form.steps.length >= MAX_STEPS} onClick={() => set({ steps: [...form.steps, EMPTY_STEP] })}>
          + Tambah langkah
        </Button>
        <Space>
          <span>Usia</span>
          <InputNumber aria-label="Usia dari" min={2} max={12} value={form.age_min} onChange={(v) => set({ age_min: v ?? 2 })} />
          <span>sampai</span>
          <InputNumber aria-label="Usia sampai" min={2} max={12} value={form.age_max} onChange={(v) => set({ age_max: v ?? 12 })} />
        </Space>
        <Space>
          <Switch aria-label="Premium" checked={form.premium} onChange={(premium) => set({ premium })} />
          Premium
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
        {error && <Alert type="error" role="alert" title={error} />}
      </Space>
    </Drawer>
  );
}
