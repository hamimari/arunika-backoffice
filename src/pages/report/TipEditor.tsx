import { useState } from 'react';
import { Button, Drawer, Form, Input, InputNumber, Modal, Select, Space, Typography, message } from 'antd';
import { reportApi, type ReportTip, type ReportTipFeature, type ReportTipInput, type ReportTipRule } from '../../api/report';
import {
  FEATURE_LABELS,
  RULE_LABELS,
  RULES_BY_FEATURE,
  STATUS_CHIPS,
  allowedPlaceholders,
  findUnknownPlaceholders,
  previewTip,
} from './reportUtils';

const { Text } = Typography;

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const letterOptions = LETTERS.map((l) => ({ value: l, label: l }));

const emptyTip: ReportTipInput = {
  feature: 'huruf',
  rule: 'huruf_confusion',
  letters: [],
  age: null,
  text: '',
  min_age: null,
  max_age: null,
  status: 'draft',
};

interface ApiError {
  response?: { status?: number; data?: { field?: string } };
}

export default function TipEditor({
  tip,
  onClose,
  onSaved,
}: {
  tip: ReportTip | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState<ReportTipInput>(() =>
    tip
      ? {
          feature: tip.feature,
          rule: tip.rule,
          letters: tip.letters,
          age: tip.age,
          text: tip.text,
          min_age: tip.min_age,
          max_age: tip.max_age,
          status: tip.status,
        }
      : emptyTip,
  );
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<ReportTipInput>) => {
    setFieldError(null);
    setValue((v) => ({ ...v, ...patch }));
  };

  const unknown = findUnknownPlaceholders(value.text, value.rule);
  const textOk = value.text.trim().length >= 10 && unknown.length === 0;

  const setFeature = (feature: ReportTipFeature) =>
    set({ feature, rule: RULES_BY_FEATURE[feature][0], letters: [], age: null });
  const setRule = (rule: ReportTipRule) => set({ rule, letters: [], age: null });
  const setPair = (index: 0 | 1, letter: string | undefined) => {
    const pair = [value.letters[0] ?? '', value.letters[1] ?? ''];
    pair[index] = letter ?? '';
    set({ letters: pair.filter(Boolean) });
  };

  const persist = async () => {
    setSaving(true);
    try {
      if (tip) await reportApi.updateTip(tip.id, value);
      else await reportApi.createTip(value);
      message.success('Saran disimpan');
      onSaved();
    } catch (e) {
      const res = (e as ApiError).response;
      if (res?.status === 403) message.error('Hanya publisher yang bisa mengaktifkan saran.');
      else if (res?.status === 422 && res.data?.field) setFieldError(res.data.field);
      else message.error('Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (value.status !== 'live') return void persist();
    Modal.confirm({
      title: 'Aktifkan saran ini?',
      content: 'Pastikan saran ini sudah ditinjau guru PAUD.',
      okText: 'Aktifkan',
      cancelText: 'Batal',
      onOk: persist,
    });
  };

  const errorFor = (field: string) =>
    fieldError === field ? { validateStatus: 'error' as const, help: 'Periksa isian ini.' } : {};

  return (
    <Drawer
      title={tip ? 'Edit saran' : 'Saran baru'}
      size={480}
      open
      onClose={onClose}
      footer={
        <Space>
          <Button type="primary" onClick={save} disabled={!textOk} loading={saving}>
            Simpan
          </Button>
          <Button onClick={onClose}>Batal</Button>
        </Space>
      }
    >
      <Form layout="vertical">
        <Form.Item label="Fitur" htmlFor="tip-feature" {...errorFor('feature')}>
          <Select<ReportTipFeature>
            id="tip-feature"
            value={value.feature}
            onChange={setFeature}
            options={Object.entries(FEATURE_LABELS).map(([v, label]) => ({ value: v as ReportTipFeature, label }))}
          />
        </Form.Item>
        <Form.Item label="Pemicu" htmlFor="tip-rule" {...errorFor('rule')}>
          <Select<ReportTipRule>
            id="tip-rule"
            value={value.rule}
            onChange={setRule}
            options={RULES_BY_FEATURE[value.feature].map((v) => ({ value: v, label: RULE_LABELS[v] }))}
          />
        </Form.Item>
        {value.rule === 'huruf_confusion' && (
          <Form.Item label="Pasangan huruf" {...errorFor('letters')}>
            <Space>
              {([0, 1] as const).map((i) => (
                <Select
                  key={i}
                  aria-label={`Huruf ${i + 1}`}
                  allowClear
                  style={{ width: 90 }}
                  value={value.letters[i]}
                  onChange={(l?: string) => setPair(i, l)}
                  options={letterOptions}
                />
              ))}
            </Space>
          </Form.Item>
        )}
        {value.rule === 'huruf_next_letter' && (
          <Form.Item label="Huruf" htmlFor="tip-letter" {...errorFor('letters')}>
            <Select
              id="tip-letter"
              allowClear
              style={{ width: 90 }}
              value={value.letters[0]}
              onChange={(l?: string) => set({ letters: l ? [l] : [] })}
              options={letterOptions}
            />
          </Form.Item>
        )}
        {value.rule === 'angka_age' && (
          <Form.Item label="Kelompok usia" htmlFor="tip-age" {...errorFor('age')}>
            <Select
              id="tip-age"
              value={value.age ?? 0}
              onChange={(a: number) => set({ age: a || null })}
              options={[
                { value: 0, label: 'Semua' },
                { value: 3, label: '3' },
                { value: 4, label: '4' },
                { value: 5, label: '5' },
                { value: 6, label: '6+' },
              ]}
            />
          </Form.Item>
        )}
        <Form.Item
          label="Teks saran"
          htmlFor="tip-text"
          extra={`Bisa memakai: ${allowedPlaceholders(value.rule).join(' ')}`}
          {...errorFor('text')}
          {...(unknown.length
            ? { validateStatus: 'error' as const, help: `Penanda tidak dikenal: ${unknown.join(', ')}` }
            : {})}
        >
          <Input.TextArea id="tip-text" rows={4} maxLength={280} showCount value={value.text} onChange={(e) => set({ text: e.target.value })} />
        </Form.Item>
        <Form.Item label="Pratinjau">
          <div data-testid="tip-preview" style={{ background: '#FBF6F0', borderRadius: 12, padding: 12 }}>
            <Text>{previewTip(value.text)}</Text>
          </div>
        </Form.Item>
        <Form.Item label="Usia anak (opsional)" {...errorFor('min_age')} {...errorFor('max_age')}>
          <Space>
            <InputNumber aria-label="Usia minimum" min={2} max={8} value={value.min_age} onChange={(v) => set({ min_age: v })} />
            <Text>sampai</Text>
            <InputNumber aria-label="Usia maksimum" min={2} max={8} value={value.max_age} onChange={(v) => set({ max_age: v })} />
          </Space>
        </Form.Item>
        <Form.Item label="Status" htmlFor="tip-status" {...errorFor('status')}>
          <Select
            id="tip-status"
            value={value.status}
            onChange={(status) => set({ status })}
            options={Object.entries(STATUS_CHIPS).map(([v, c]) => ({ value: v as ReportTipInput['status'], label: c.label }))}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
