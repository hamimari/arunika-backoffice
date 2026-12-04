import { useState } from 'react';
import { Button, Row, Segmented, Select, Space, Table, Tag, Typography } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { reportApi, type ReportTip, type ReportTipFeature, type ReportTipStatus } from '../../api/report';
import TipEditor from './TipEditor';
import { FEATURE_LABELS, RULE_LABELS, STATUS_CHIPS } from './reportUtils';

const { Title, Text, Paragraph } = Typography;

const scope = (t: ReportTip) => {
  if (t.letters.length) return t.letters.join('–');
  return t.age ? `Usia ${t.age}` : 'Semua';
};

/** "Laporan Orang Tua › Saran mingguan". */
export default function SaranMingguanPage() {
  const client = useQueryClient();
  const [feature, setFeature] = useState<ReportTipFeature | 'all'>('all');
  const [status, setStatus] = useState<ReportTipStatus | 'all'>('all');
  const [editing, setEditing] = useState<ReportTip | 'new' | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['report-tips', feature, status],
    queryFn: () =>
      reportApi.tips({
        ...(feature === 'all' ? {} : { feature }),
        ...(status === 'all' ? {} : { status }),
      }),
  });

  return (
    <>
      <Title level={3}>Saran mingguan</Title>
      <Paragraph type="secondary">
        Saran untuk orang tua di laporan Tumbuh › Belajar. Saran baru aktif setelah ditinjau guru PAUD.
      </Paragraph>
      <Row justify="space-between" style={{ marginBottom: 16 }}>
        <Space>
          <Segmented<ReportTipFeature | 'all'>
            value={feature}
            onChange={setFeature}
            options={[
              { value: 'all', label: 'Semua' },
              ...Object.entries(FEATURE_LABELS).map(([v, label]) => ({ value: v as ReportTipFeature, label })),
            ]}
          />
          <Select<ReportTipStatus | 'all'>
            aria-label="Status"
            style={{ width: 180 }}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Semua status' },
              ...Object.entries(STATUS_CHIPS).map(([v, c]) => ({ value: v as ReportTipStatus, label: c.label })),
            ]}
          />
        </Space>
        <Button type="primary" onClick={() => setEditing('new')}>
          + Saran baru
        </Button>
      </Row>
      <Table<ReportTip>
        rowKey="id"
        loading={isLoading}
        dataSource={data?.tips ?? []}
        pagination={false}
        onRow={(t) => ({ onClick: () => setEditing(t), style: { cursor: 'pointer' } })}
        columns={[
          { title: 'Fitur', render: (_, t) => FEATURE_LABELS[t.feature] },
          { title: 'Pemicu', render: (_, t) => RULE_LABELS[t.rule] },
          { title: 'Huruf / usia', render: (_, t) => scope(t) },
          { title: 'Saran', width: '35%', render: (_, t) => <Text ellipsis={{ tooltip: t.text }} style={{ maxWidth: 360 }}>{t.text}</Text> },
          {
            title: 'Usia anak',
            render: (_, t) => (t.min_age || t.max_age ? `${t.min_age ?? 2}–${t.max_age ?? 8} th` : 'Semua'),
          },
          { title: 'Status', render: (_, t) => <Tag color={STATUS_CHIPS[t.status].color}>{STATUS_CHIPS[t.status].label}</Tag> },
          { title: 'Diperbarui', render: (_, t) => dayjs(t.updated_at).format('DD MMM YYYY') },
        ]}
      />
      {editing && (
        <TipEditor
          tip={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            client.invalidateQueries({ queryKey: ['report-tips'] });
          }}
        />
      )}
    </>
  );
}
