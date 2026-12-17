import { useState } from 'react';
import { Alert, Breadcrumb, Button, Input, Row, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  momenApi,
  type EventPayload,
  type IdeaPayload,
  type MapThemePayload,
  type MomenContentItem,
  type MomenContentStatus,
  type MomenContentType,
  type ReminderPayload,
  type ThemePayload,
} from '../../api/momen';
import MomenContentEditor from './MomenContentEditor';
import {
  ADD_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  capLabel,
  monthsLabel,
  statusColor,
  statusLabel,
  tagLabel,
  tierLabel,
  triggerLabel,
} from './momenUtils';

const { Title, Text } = Typography;

const TYPES: MomenContentType[] = ['idea', 'event', 'reminder', 'theme', 'map_theme'];

const AGE_BANDS: Record<string, [number, number]> = {
  '0-6': [0, 6],
  '6-12': [6, 12],
  '12-24': [12, 24],
  '24+': [24, 96],
};

type Item = MomenContentItem;
const idea = (i: Item) => i.payload as IdeaPayload;
const event = (i: Item) => i.payload as EventPayload;
const reminder = (i: Item) => i.payload as ReminderPayload;
const theme = (i: Item) => i.payload as ThemePayload;
const mapTheme = (i: Item) => i.payload as MapThemePayload;

const columns = {
  idea: [
    { title: 'Usia', render: (_: unknown, i: Item) => monthsLabel(idea(i).min_months, idea(i).max_months) },
    { title: 'Ide momen', render: (_: unknown, i: Item) => idea(i).text },
    { title: 'Milestone terkait', render: (_: unknown, i: Item) => idea(i).milestone_label ?? '—' },
    { title: 'Jenis', render: (_: unknown, i: Item) => tagLabel(idea(i).tag) },
  ],
  event: [
    { title: 'Kapan', render: (_: unknown, i: Item) => event(i).when_label },
    { title: 'Acara', render: (_: unknown, i: Item) => event(i).name },
    { title: 'Keterangan', render: (_: unknown, i: Item) => event(i).note },
    { title: 'Ilustrasi', render: (_: unknown, i: Item) => (event(i).illustration_asset_id ? 'Ada' : 'Belum ada') },
  ],
  reminder: [
    { title: 'Pemicu', render: (_: unknown, i: Item) => triggerLabel(reminder(i).trigger) },
    { title: 'Teks notifikasi', render: (_: unknown, i: Item) => reminder(i).text },
    { title: 'Untuk usia', render: (_: unknown, i: Item) => monthsLabel(reminder(i).min_months, reminder(i).max_months) },
    { title: 'Batas', render: (_: unknown, i: Item) => capLabel(reminder(i).trigger, reminder(i).cap_days) },
  ],
  theme: [
    { title: 'Tema', render: (_: unknown, i: Item) => theme(i).name },
    {
      title: 'Warna',
      render: (_: unknown, i: Item) => (
        <Space size={4}>
          {[theme(i).bg, theme(i).accent].map((c) => (
            <span key={c} style={{ width: 16, height: 16, borderRadius: 4, background: c, border: '1px solid #ECE5DD', display: 'inline-block' }} />
          ))}
          <Text type="secondary">{theme(i).bg}</Text>
        </Space>
      ),
    },
    { title: 'Stiker', render: (_: unknown, i: Item) => theme(i).sticker_set },
    { title: 'Paket', render: (_: unknown, i: Item) => tierLabel(theme(i).tier) },
  ],
  map_theme: [
    { title: 'Usia', render: (_: unknown, i: Item) => `Tahun ${mapTheme(i).year}` },
    { title: 'Tema', render: (_: unknown, i: Item) => mapTheme(i).name },
    { title: 'Tujuan', render: (_: unknown, i: Item) => mapTheme(i).landmark_label },
  ],
};

/** "Momen Tumbuh › Konten dan pengingat". */
export default function MomenKontenPage() {
  const client = useQueryClient();
  const [type, setType] = useState<MomenContentType>('idea');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<MomenContentStatus | 'all'>('all');
  const [age, setAge] = useState('all');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['momen-content', type, status, q],
    queryFn: () =>
      momenApi.listContent({
        type,
        ...(status === 'all' ? {} : { status }),
        ...(q.trim() ? { q: q.trim() } : {}),
      }),
  });

  const band = AGE_BANDS[age];
  const items = (data?.items ?? []).filter((i) => {
    if (type !== 'idea' || !band) return true;
    return idea(i).min_months < band[1] && idea(i).max_months >= band[0];
  });
  const count = (t: MomenContentType) => data?.counts?.[t] ?? 0;

  return (
    <>
      <Breadcrumb items={[{ title: 'Momen Tumbuh' }, { title: 'Konten dan pengingat' }]} />
      <Row justify="space-between" align="middle" style={{ margin: '12px 0' }}>
        <Title level={3} style={{ margin: 0 }}>Konten bawaan Momen</Title>
        <Button type="primary" onClick={() => setEditing('new')}>
          + Tambah {ADD_LABELS[type]}
        </Button>
      </Row>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        title="Backoffice tidak punya akses ke foto, catatan, atau surat keluarga. Yang dikelola di sini hanya konten bawaan aplikasi."
      />
      <Tabs
        activeKey={type}
        onChange={(k) => {
          setType(k as MomenContentType);
          setAge('all');
        }}
        items={TYPES.map((t) => ({ key: t, label: `${TYPE_LABELS[t]} (${count(t)})` }))}
      />
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search allowClear placeholder="Cari judul" aria-label="Cari judul" style={{ width: 240 }} onSearch={setQ} />
        {type === 'idea' && (
          <Select
            aria-label="Usia"
            style={{ width: 160 }}
            value={age}
            onChange={setAge}
            options={[
              { value: 'all', label: 'Usia: semua' },
              { value: '0-6', label: '0–6 bln' },
              { value: '6-12', label: '6–12 bln' },
              { value: '12-24', label: '12–24 bln' },
              { value: '24+', label: '24+ bln' },
            ]}
          />
        )}
        <Select<MomenContentStatus | 'all'>
          aria-label="Status"
          style={{ width: 160 }}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'Status: semua' },
            ...Object.entries(STATUS_LABELS).map(([v, label]) => ({ value: v as MomenContentStatus, label })),
          ]}
        />
      </Space>
      <Table<Item>
        rowKey="id"
        loading={isLoading}
        dataSource={items}
        pagination={false}
        onRow={(i) => ({ onClick: () => setEditing(i), style: { cursor: 'pointer' } })}
        columns={[
          ...columns[type],
          { title: 'Status', render: (_: unknown, i: Item) => <Tag color={statusColor(i.status)}>{statusLabel(i.status)}</Tag> },
        ]}
      />
      {editing && (
        <MomenContentEditor
          type={type}
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void client.invalidateQueries({ queryKey: ['momen-content'] });
          }}
        />
      )}
    </>
  );
}
