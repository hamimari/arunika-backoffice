import { useState } from 'react';
import { Alert, Breadcrumb, Button, InputNumber, Row, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PP_MAX_PAGE_SIZE,
  ppApi,
  type PpIdea,
  type PpRiddle,
  type PpStatus,
  type PpTemplate,
} from '../../api/pp';
import IdeaDrawer from './IdeaDrawer';
import RiddleDrawer from './RiddleDrawer';
import TemplateDrawer from './TemplateDrawer';
import { LAYER_LABELS, STATUS_OPTIONS, number, statusTag } from './ppUtils';

const { Title, Text } = Typography;

type Kind = 'riddle' | 'template' | 'idea';
/** The row being edited; item null means a new one. */
type Editing =
  | { kind: 'riddle'; item: PpRiddle | null }
  | { kind: 'template'; item: PpTemplate | null }
  | { kind: 'idea'; item: PpIdea | null };

const PAGE_SIZE = 50;
const NEW_LABELS: Record<Kind, string> = {
  riddle: '+ Teka-teki baru',
  template: '+ Template peta',
  idea: '+ Ide perburuan',
};

const tag = (status: PpStatus, hasVoice?: boolean) => {
  const t = statusTag(status, hasVoice);
  return <Tag color={t.color}>{t.label}</Tag>;
};
const ages = (min: number | null, max: number | null) =>
  min === null && max === null ? 'semua' : `${min ?? 2}–${max ?? 12}`;

/** "Peta Petualangan › Teka-teki dan template". */
export default function KontenPage() {
  const client = useQueryClient();
  const [kind, setKind] = useState<Kind>('riddle');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [page, setPage] = useState(1);
  const [component, setComponent] = useState<string>();
  const [status, setStatus] = useState<PpStatus>();
  const [age, setAge] = useState<number | null>(null);

  const components = useQuery({ queryKey: ['pp-components'], queryFn: ppApi.allComponents });
  const riddleParams = {
    page,
    page_size: PAGE_SIZE,
    component_id: component,
    status,
    age: age ?? undefined,
  };
  const riddles = useQuery({
    queryKey: ['pp-riddles', riddleParams],
    queryFn: () => ppApi.listRiddles(riddleParams),
  });
  const templates = useQuery({
    queryKey: ['pp-templates'],
    queryFn: () => ppApi.listTemplates({ page_size: PP_MAX_PAGE_SIZE }),
  });
  const ideas = useQuery({
    queryKey: ['pp-ideas'],
    queryFn: () => ppApi.listIdeas({ page_size: PP_MAX_PAGE_SIZE }),
  });

  const nameOf = (id: string) => components.data?.find((c) => c.id === id)?.name ?? id;

  const saved = (key: string) => {
    setEditing(null);
    void client.invalidateQueries({ queryKey: [key] });
  };

  const riddleColumns: ColumnsType<PpRiddle> = [
    { title: 'Benda', dataIndex: 'component_name' },
    { title: 'Teka-teki', dataIndex: 'text' },
    { title: 'Usia', render: (_, r) => ages(r.age_min, r.age_max) },
    { title: 'Status', render: (_, r) => tag(r.status, !!r.voice_asset_id) },
    { title: 'Dipakai', render: (_, r) => number(r.used_in_hunts) },
  ];
  const templateColumns: ColumnsType<PpTemplate> = [
    { title: 'Template peta', dataIndex: 'name' },
    { title: 'Isi', dataIndex: 'description' },
    { title: 'Lapisan', render: (_, t) => t.layers.map((l) => LAYER_LABELS[l]).join(' + ') },
    { title: 'Usia', render: (_, t) => ages(t.age_min, t.age_max) },
    { title: 'Paket', render: (_, t) => (t.premium ? <Tag color="orange">Premium</Tag> : 'Gratis') },
    { title: 'Status', render: (_, t) => tag(t.status) },
  ];
  const ideaColumns: ColumnsType<PpIdea> = [
    { title: 'Ide perburuan', dataIndex: 'name' },
    {
      title: 'Langkah',
      render: (_, i) =>
        i.steps.map((s) => `${nameOf(s.component_id)} (${LAYER_LABELS[s.layer].toLowerCase()})`).join(' → '),
    },
    { title: 'Usia', render: (_, i) => ages(i.age_min, i.age_max) },
    { title: 'Paket', render: (_, i) => (i.premium ? <Tag color="orange">Premium</Tag> : 'Gratis') },
    { title: 'Status', render: (_, i) => tag(i.status) },
  ];

  const edit = (next: Editing) => ({ onClick: () => setEditing(next), style: { cursor: 'pointer' } });
  const failed = riddles.isError || templates.isError || ideas.isError || components.isError;

  return (
    <>
      <Breadcrumb items={[{ title: 'Peta Petualangan' }, { title: 'Konten' }]} />
      <Row justify="space-between" align="middle">
        <Title level={3} style={{ margin: '12px 0' }}>Teka-teki dan template</Title>
        <Button type="primary" onClick={() => setEditing({ kind, item: null })}>
          {NEW_LABELS[kind]}
        </Button>
      </Row>
      {failed && <Alert type="error" title="Gagal memuat konten" style={{ marginBottom: 12 }} />}
      <Tabs
        activeKey={kind}
        onChange={(k) => setKind(k as Kind)}
        items={[
          { key: 'riddle', label: 'Teka-teki' },
          { key: 'template', label: 'Template peta' },
          { key: 'idea', label: 'Ide perburuan' },
        ]}
      />
      {kind === 'riddle' && (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            <Select
              aria-label="Saring benda"
              placeholder="Semua benda"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              style={{ width: 200 }}
              value={component}
              options={components.data?.map((c) => ({ value: c.id, label: c.name }))}
              onChange={(v) => {
                setComponent(v);
                setPage(1);
              }}
            />
            <Select<PpStatus>
              aria-label="Saring status"
              placeholder="Semua status"
              allowClear
              style={{ width: 180 }}
              value={status}
              options={STATUS_OPTIONS}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
            <InputNumber
              aria-label="Saring usia"
              placeholder="Usia"
              min={2}
              max={12}
              value={age}
              onChange={(v) => {
                setAge(v);
                setPage(1);
              }}
            />
          </Space>
          <Table<PpRiddle>
            rowKey="id"
            loading={riddles.isLoading}
            columns={riddleColumns}
            dataSource={riddles.data?.data ?? []}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: riddles.data?.total ?? 0,
              onChange: setPage,
              showSizeChanger: false,
              hideOnSinglePage: true,
            }}
            onRow={(item) => edit({ kind: 'riddle', item })}
          />
        </>
      )}
      {kind === 'template' && (
        <Table<PpTemplate>
          rowKey="id"
          loading={templates.isLoading}
          columns={templateColumns}
          dataSource={templates.data?.data ?? []}
          pagination={false}
          onRow={(item) => edit({ kind: 'template', item })}
        />
      )}
      {kind === 'idea' && (
        <Table<PpIdea>
          rowKey="id"
          loading={ideas.isLoading}
          columns={ideaColumns}
          dataSource={ideas.data?.data ?? []}
          pagination={false}
          onRow={(item) => edit({ kind: 'idea', item })}
        />
      )}
      <div style={{ marginTop: 16 }}>
        <Text strong>Aturan area aman (dipakai saat orang tua membuat perburuan)</Text>
        <div>
          <Text type="secondary">
            Ruangan tidak aman: Dapur, Kamar mandi, Toilet, Garasi, Balkon, Tangga. Komponen bertanda
            tidak aman (misalnya Kolam dan Jalan raya) juga melarang satu kotak di sekelilingnya.
            Petunjuk tidak bisa ditaruh di sana dan teka-teki untuk benda tidak aman tidak ditawarkan.
          </Text>
        </div>
      </div>
      {editing?.kind === 'riddle' && (
        <RiddleDrawer
          riddle={editing.item}
          components={components.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => saved('pp-riddles')}
        />
      )}
      {editing?.kind === 'template' && (
        <TemplateDrawer
          template={editing.item}
          onClose={() => setEditing(null)}
          onSaved={() => saved('pp-templates')}
        />
      )}
      {editing?.kind === 'idea' && (
        <IdeaDrawer
          idea={editing.item}
          components={components.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => saved('pp-ideas')}
        />
      )}
    </>
  );
}
