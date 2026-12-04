import { useState } from 'react';
import { Card, Col, Row, Table, Tabs, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { reportApi } from '../../api/report';
import { FAILED_LIMIT, TURNED_OFF_LIMIT, failedShare } from './reportUtils';

const { Title, Text } = Typography;

const RED = { color: '#B3261E', background: '#FBE3E1' };
const AMBER = { color: '#8A5A00', background: '#FFF3D1' };

/** "Laporan Orang Tua › Kesehatan laporan": numbers only. */
export default function KesehatanLaporanPage() {
  const [days, setDays] = useState<7 | 30>(7);
  const { data, isLoading } = useQuery({ queryKey: ['report-health', days], queryFn: () => reportApi.health(days) });

  const sum = (key: 'received' | 'late' | 'rejected') => (data?.events ?? []).reduce((n, e) => n + e[key], 0);
  const latest = data?.summaries[0];
  const sent = latest?.sent ?? 0;
  const turnedOff = data?.summary_turned_off ?? 0;

  const tiles = [
    { title: 'Kejadian diterima', value: sum('received') },
    { title: 'Terlambat > 24 jam', value: sum('late') },
    { title: 'Ditolak', value: sum('rejected') },
    {
      title: 'Ringkasan terkirim',
      value: sent,
      warn: failedShare(sent, latest?.failed ?? 0) > FAILED_LIMIT ? RED : undefined,
    },
    {
      title: 'Dibuka',
      value: latest?.opened ?? 0,
      note: sent ? `${Math.round(((latest?.opened ?? 0) / sent) * 100)}% dari terkirim` : undefined,
    },
    {
      title: 'Dimatikan',
      value: turnedOff,
      note: `${data?.summary_off_users ?? 0} total mati`,
      warn: sent > 0 && turnedOff / sent > TURNED_OFF_LIMIT ? AMBER : undefined,
    },
  ];

  return (
    <>
      <Title level={3}>Kesehatan laporan</Title>
      <Text type="secondary">Hanya angka. Tidak ada nama anak, foto, atau isi permainan.</Text>
      <Tabs
        activeKey={String(days)}
        onChange={(k) => setDays(k === '30' ? 30 : 7)}
        items={[
          { key: '7', label: '7 hari' },
          { key: '30', label: '30 hari' },
        ]}
      />
      <Row gutter={[16, 16]}>
        {tiles.map((t) => (
          <Col xs={12} lg={4} key={t.title}>
            <Card loading={isLoading} data-testid={`tile-${t.title}`} style={t.warn ? { background: t.warn.background } : undefined}>
              <Text type="secondary">{t.title}</Text>
              <Title level={2} data-testid={`value-${t.title}`} style={{ margin: '4px 0', color: t.warn?.color }}>
                {t.value}
              </Title>
              {t.note && <Text type="secondary">{t.note}</Text>}
            </Card>
          </Col>
        ))}
      </Row>
      <Card title="Per hari" style={{ marginTop: 16 }}>
        <Table
          rowKey="day"
          size="small"
          pagination={false}
          dataSource={data?.events ?? []}
          columns={[
            { title: 'Tanggal', dataIndex: 'day' },
            { title: 'Diterima', dataIndex: 'received' },
            { title: 'Terlambat', dataIndex: 'late' },
            { title: 'Ditolak', dataIndex: 'rejected' },
          ]}
        />
      </Card>
      <Card title="Ringkasan Minggu" style={{ marginTop: 16 }}>
        <Table
          rowKey="week_start"
          size="small"
          pagination={false}
          dataSource={data?.summaries ?? []}
          columns={[
            { title: 'Minggu mulai', dataIndex: 'week_start' },
            { title: 'Terkirim', dataIndex: 'sent' },
            { title: 'Dimatikan', dataIndex: 'skipped_off' },
            { title: 'Kosong', dataIndex: 'skipped_empty' },
            { title: 'Gagal', dataIndex: 'failed' },
            { title: 'Dibuka', dataIndex: 'opened' },
          ]}
        />
      </Card>
    </>
  );
}
