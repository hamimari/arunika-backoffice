import { useState } from 'react';
import {
  Alert,
  Card,
  Col,
  Row,
  Segmented,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  natureApi,
  type ProviderStat,
  type QualityReport,
  type StaleClipRow,
} from '../../api/nature';
import { eur, percent } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

/**
 * 'Tanya Alam › Mutu dan biaya': how the answers are going and what they cost.
 *
 * Everything here comes from the identify log, which keeps no photo and no
 * provider wording — only what was answered, how confident it was and how long
 * it took.
 */
export default function QualityPage() {
  const navigate = useNavigate();
  const [days, setDays] = useState(7);
  const { data, isLoading } = useQuery({
    queryKey: ['nature-quality', days],
    queryFn: () => natureApi.quality(days),
  });
  const { data: stale } = useQuery({
    queryKey: ['nature-stale'],
    queryFn: () => natureApi.staleClips(200),
  });

  const r: QualityReport | undefined = data;
  const wrongRate = r && r.photos > 0 ? r.wrong_flags / r.photos : 0;
  const templateShare =
    r && r.photos > 0 ? (r.sources.template ?? 0) / r.photos : 0;

  return (
    <>
      <Space
        style={{
          width: '100%',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
        wrap
      >
        <Title level={4} style={{ margin: 0 }}>
          Mutu dan biaya
        </Title>
        <Segmented
          value={days}
          onChange={(v) => setDays(Number(v))}
          options={[
            { label: '7 hari', value: 7 },
            { label: '30 hari', value: 30 },
            { label: '90 hari', value: 90 },
          ]}
        />
      </Space>

      {(stale?.length ?? 0) > 0 && (
        <Alert
          type='warning'
          showIcon
          style={{ marginBottom: 12 }}
          message={`${stale?.length} rekaman belum bisa diputar.`}
          description='Anak-anak tidak mendengar apa pun untuk baris itu sampai rekaman baru diunggah.'
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card size='small' loading={isLoading}>
            <Statistic title='Foto' value={r?.photos ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size='small' loading={isLoading}>
            <Statistic title='Anak' value={r?.children ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size='small' loading={isLoading}>
            <Statistic title='Biaya' value={eur(r?.cost_eur ?? 0)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size='small' loading={isLoading}>
            <Statistic title='Spesies tayang' value={r?.library_live ?? 0} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={12}>
          <Card size='small' title='Keyakinan jawaban' loading={isLoading}>
            <Space direction='vertical' size={2}>
              {['high', 'medium', 'low', 'refused'].map((band) => (
                <Text key={band}>
                  {band}: {r?.bands[band] ?? 0}
                </Text>
              ))}
              <Text type='secondary'>
                Dari pustaka: {r?.sources.curated ?? 0}
              </Text>
              <Text type='secondary'>
                Dari templat grup: {r?.sources.template ?? 0}
              </Text>
              {templateShare > 0.5 && (
                <Text type='warning'>
                  Lebih dari separuh jawaban masih templat. Lihat Antrean tulis.
                </Text>
              )}
            </Space>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size='small' title='Koreksi anak' loading={isLoading}>
            <Space direction='vertical' size={2}>
              <Text>&ldquo;Bukan ini&rdquo;: {r?.wrong_flags ?? 0}</Text>
              <Text>Tidak memilih apa pun: {r?.picked_none ?? 0}</Text>
              <Text>Foto ditolak di aplikasi: {r?.refused ?? 0}</Text>
              <Text>Provider gagal: {r?.errors ?? 0}</Text>
              <Text type={wrongRate > 0.2 ? 'warning' : 'secondary'}>
                Tingkat koreksi: {percent(wrongRate)}
              </Text>
            </Space>
          </Card>
        </Col>
      </Row>

      <Card
        size='small'
        title='Per provider'
        style={{ marginTop: 16 }}
        loading={isLoading}
      >
        <Table<ProviderStat>
          rowKey='provider'
          size='small'
          pagination={false}
          dataSource={r?.providers ?? []}
          columns={[
            { title: 'Provider', dataIndex: 'provider', key: 'provider' },
            {
              title: 'Foto',
              dataIndex: 'photos',
              key: 'photos',
              align: 'right',
            },
            {
              title: 'Fallback',
              dataIndex: 'fallback_used',
              key: 'fallback_used',
              align: 'right',
            },
            {
              title: 'Gagal',
              dataIndex: 'errors',
              key: 'errors',
              align: 'right',
            },
            {
              title: 'Dikoreksi anak',
              dataIndex: 'wrong_flags',
              key: 'wrong_flags',
              align: 'right',
            },
            {
              title: 'p50 ms',
              dataIndex: 'p50_latency_ms',
              key: 'p50',
              align: 'right',
            },
            {
              title: 'p90 ms',
              dataIndex: 'p90_latency_ms',
              key: 'p90',
              align: 'right',
              render: (v: number) =>
                v > 3500 ? <Text type='warning'>{v}</Text> : v,
            },
            {
              title: 'Biaya',
              dataIndex: 'cost_eur',
              key: 'cost_eur',
              align: 'right',
              render: (v: number) => eur(v),
            },
          ]}
        />
      </Card>

      <Card
        size='small'
        title='Paling sering dikoreksi anak'
        style={{ marginTop: 16 }}
        loading={isLoading}
      >
        <Table
          rowKey={(row) => row.species_id ?? row.scientific_name}
          size='small'
          pagination={false}
          dataSource={r?.top_wrong ?? []}
          locale={{ emptyText: 'Belum ada koreksi.' }}
          columns={[
            {
              title: 'Spesies',
              key: 'name',
              render: (_, row) => (
                <a
                  onClick={() =>
                    row.species_id &&
                    navigate(`/nature/species/${row.species_id}`)
                  }
                >
                  {row.child_name || row.scientific_name}
                </a>
              ),
            },
            {
              title: 'Dikoreksi anak',
              dataIndex: 'wrong_flags',
              key: 'wrong_flags',
              align: 'right',
            },
            {
              title: 'Foto',
              dataIndex: 'photos',
              key: 'photos',
              align: 'right',
            },
          ]}
        />
      </Card>

      <Card
        size='small'
        title='Rekaman yang belum bisa diputar'
        style={{ marginTop: 16 }}
      >
        <Paragraph type='secondary'>
          Teks yang berubah setelah direkam, atau teks tanpa rekaman. Spesies
          yang sudah tayang ada di atas.
        </Paragraph>
        <Table<StaleClipRow>
          rowKey={(row) => `${row.species_id}-${row.field}`}
          size='small'
          dataSource={stale ?? []}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          locale={{ emptyText: 'Semua rekaman cocok dengan teksnya.' }}
          columns={[
            {
              title: 'Spesies',
              key: 'name',
              render: (_, row) => (
                <a
                  onClick={() => navigate(`/nature/species/${row.species_id}`)}
                >
                  {row.child_name || row.scientific_name}
                </a>
              ),
            },
            { title: 'Baris', dataIndex: 'field', key: 'field' },
            {
              title: 'Masalah',
              dataIndex: 'problem',
              key: 'problem',
              render: (p: string) => (
                <Tag color={p === 'stale' ? 'orange' : 'default'}>
                  {p === 'stale' ? 'teks berubah' : 'belum ada rekaman'}
                </Tag>
              ),
            },
            {
              title: 'Tayang',
              dataIndex: 'live',
              key: 'live',
              render: (v: boolean) =>
                v ? <Tag color='green'>tayang</Tag> : <Tag>draf</Tag>,
            },
            { title: 'Teks', dataIndex: 'text', key: 'text', ellipsis: true },
          ]}
        />
      </Card>
    </>
  );
}
