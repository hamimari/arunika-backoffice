import { useState } from 'react';
import { Alert, Button, Card, Input, InputNumber, Select, Space, Switch, Typography, message } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { bhApi, type BhAudio, type BhWord, type BhWordInput } from '../../api/bh';
import AssetField from '../../components/content/AssetField';
import { saveErrorText, splitList, splitSyllables } from './bhUtils';

const { Text, Title } = Typography;

interface Props {
  /** The stored word, or undefined for "+ Kata baru". */
  word?: BhWord;
  initial: BhWordInput;
  canPublish: boolean;
  onSaved: (word: BhWord) => void;
}

const clips: { key: keyof BhAudio; label: string }[] = [
  { key: 'word', label: 'Suara kata' },
  { key: 'syllables', label: 'Suara suku kata' },
  { key: 'en', label: 'Suara English' },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 12 }}>
      <Text strong style={{ fontSize: 12 }}>
        {label}
      </Text>
      {children}
    </label>
  );
}

/** The side panel of Bank kata: one word's spelling, labels and sounds. */
export default function WordEditor({ word, initial, canPublish, onSaved }: Props) {
  const [form, setForm] = useState(initial);
  // Lists are edited as free text and split on save.
  const [syllables, setSyllables] = useState(initial.syllables.join('-'));
  const [synonyms, setSynonyms] = useState(initial.synonyms.join(', '));
  const [labels, setLabels] = useState(initial.model_labels.join(', '));
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<BhWordInput>) => setForm((f) => ({ ...f, ...patch }));
  // Editors may not change a live word at all.
  const locked = !canPublish && word?.status === 'live';

  const save = useMutation({
    mutationFn: () => {
      const input: BhWordInput = {
        ...form,
        syllables: splitSyllables(syllables),
        synonyms: splitList(synonyms),
        model_labels: splitList(labels),
      };
      return word ? bhApi.update(word.id, input) : bhApi.create(input);
    },
    onSuccess: (saved) => {
      setError(null);
      message.success(`Kata "${saved.word}" disimpan`);
      onSaved(saved);
    },
    onError: (err) => setError(saveErrorText(err)),
  });

  return (
    <Card size="small">
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Title level={4} style={{ margin: 0 }}>
          {word ? word.word : 'Kata baru'}
        </Title>
        <Text type="secondary">huruf {form.letter}</Text>
      </Space>
      <div style={{ marginTop: 12 }}>
        <Field label="Kata">
          <Input
            aria-label="Kata"
            value={form.word}
            onChange={(e) => {
              const next = e.target.value;
              set({ word: next, letter: form.rare_letter || !next ? form.letter : next[0].toUpperCase() });
            }}
          />
        </Field>
        <Field label="Suku kata (dipakai saat mengeja)">
          <Input aria-label="Suku kata" placeholder="bo-la" value={syllables} onChange={(e) => setSyllables(e.target.value)} />
        </Field>
        <Field label="Bahasa Inggris">
          <Input aria-label="Bahasa Inggris" value={form.english} onChange={(e) => set({ english: e.target.value })} />
        </Field>
        <Field label="Sinonim diterima">
          <Input aria-label="Sinonim diterima" value={synonyms} onChange={(e) => setSynonyms(e.target.value)} />
        </Field>
        <Field label="Label model (on-device + server)">
          <Input aria-label="Label model" value={labels} onChange={(e) => setLabels(e.target.value)} />
        </Field>

        <Text strong style={{ fontSize: 12 }}>
          Suara dan gambar
        </Text>
        <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
          {clips.map((c) => (
            <AssetField
              key={c.key}
              kind="audio"
              label={c.label}
              url={form.audio[c.key].url ?? ''}
              onUploaded={(a) => set({ audio: { ...form.audio, [c.key]: { asset_id: a.id } } })}
              onUrlChange={(url) => set({ audio: { ...form.audio, [c.key]: { url } } })}
              placeholder="https://media.haloarunika.com/bh/bola.mp3"
            />
          ))}
          <AssetField
            kind="image"
            label="Gambar benda"
            url={form.image_url}
            onUploaded={(a) => set({ image_asset_id: a.id, image_url: '' })}
            onUrlChange={(url) => set({ image_url: url, image_asset_id: null })}
            placeholder="https://media.haloarunika.com/bh/bola.png"
          />
        </Space>

        <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text>Usia minimal</Text>
          <InputNumber
            aria-label="Usia minimal"
            min={1}
            max={12}
            value={form.min_age}
            onChange={(v) => set({ min_age: v ?? 3 })}
          />
        </Space>
        <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text>Huruf langka (posisi tengah boleh)</Text>
          <Switch aria-label="Huruf langka" checked={form.rare_letter} onChange={(v) => set({ rare_letter: v })} />
        </Space>
        {form.rare_letter && (
          <Field label="Huruf">
            <Input
              aria-label="Huruf"
              maxLength={1}
              value={form.letter}
              onChange={(e) => set({ letter: e.target.value.toUpperCase() })}
            />
          </Field>
        )}
        <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text>Benda tidak aman (tidak ditawarkan)</Text>
          <Switch aria-label="Benda tidak aman" checked={form.unsafe} onChange={(v) => set({ unsafe: v })} />
        </Space>
        <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text>Status</Text>
          <Select
            aria-label="Status"
            style={{ width: 140 }}
            value={form.status}
            onChange={(status) => set({ status })}
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'review', label: 'Ditinjau' },
              { value: 'live', label: 'Aktif', disabled: !canPublish },
            ]}
          />
        </Space>
        <Alert
          type="warning"
          style={{ marginBottom: 12, fontSize: 12 }}
          message='Kata baru wajib ditinjau guru PAUD dan memiliki suara sebelum aktif. Benda tidak aman tetap dikenali, tetapi anak diberi pesan "minta Ayah atau Ibu" dan tidak mendapat bintang.'
        />
        {error && <Alert type="error" style={{ marginBottom: 12 }} message={error} />}
        <Button type="primary" block loading={save.isPending} disabled={locked} onClick={() => save.mutate()}>
          Simpan
        </Button>
        {locked && <Text type="secondary">Kata aktif hanya bisa diubah oleh Publisher.</Text>}
      </div>
    </Card>
  );
}
