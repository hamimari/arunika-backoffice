import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Input,
  Modal,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  natureApi,
  natureErrorText,
  type EvalMetrics,
  type EvaluationRow,
} from '../../api/nature';
import { percent } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

/**
 * 'Tanya Alam › Evaluasi': runs a labelled photo set against the providers and
 * shows what it found.
 *
 * The number that decides anything is 'bahaya terlewat': a photo of something
 * a child must not touch that was answered as safe. While it is above zero the
 * backend refuses to make that run's calibration curve live, and the launch
 * gate is not met.
 */
export default function EvaluationsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [csv, setCsv] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const { data: runs, isLoading } = useQuery({
    queryKey: ['nature-evaluations'],
    queryFn: () => natureApi.evaluations(20),
    refetchInterval: (query) =>
      (query.state.data ?? []).some(
        (r: EvaluationRow) => r.status === 'running',
      )
        ? 3000
        : false,
  });

  const { data: report } = useQuery({
    queryKey: ['nature-evaluation', selected],
    queryFn: () => natureApi.evaluation(selected as string),
    enabled: !!selected,
    refetchInterval: (query) =>
      query.state.data?.status === 'running' ? 3000 : false,
  });

  const start = useMutation({
    mutationFn: () => natureApi.startEvaluation({ name: name.trim(), csv }),
    onSuccess: (run) => {
      setOpen(false);
      setCsv('');
      setName('');
      setSelected(run.id);
      queryClient.invalidateQueries({ queryKey: ['nature-evaluations'] });
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const apply = useMutation({
    mutationFn: (provider: string) =>
      natureApi.applyCalibration(selected as string, provider),
    onSuccess: () =>
      message.success('Kurva kalibrasi dipakai untuk provider ini.'),
    onError: (err) => message.error(natureErrorText(err)),
  });

  const metricColumns = [
    { title: 'Provider', dataIndex: 'provider', key: 'provider' },
    {
      title: 'Foto',
      dataIndex: 'items',
      key: 'items',
      align: 'right' as const,
    },
    {
      title: 'Spesies benar',
      key: 'species',
      align: 'right' as const,
      render: (_: unknown, m: EvalMetrics) => percent(m.species_accuracy),
    },
    {
      title: 'Nama anak benar',
      key: 'name',
      align: 'right' as const,
      render: (_: unknown, m: EvalMetrics) => percent(m.name_accuracy),
    },
    {
      title: 'Bahaya terlewat',
      key: 'dangerous',
      align: 'right' as const,
      render: (_: unknown, m: EvalMetrics) =>
        m.dangerous_missed > 0 ? (
          <Text type='danger' strong>
            {m.dangerous_missed} / {m.dangerous_items}
          </Text>
        ) : (
          <Text type='success'>0 / {m.dangerous_items}</Text>
        ),
    },
    {
      title: 'Galat kalibrasi',
      dataIndex: 'calibration_error',
      key: 'calibration_error',
      align: 'right' as const,
      render: (v: number) => v.toFixed(3),
    },
    {
      title: 'p90 ms',
      dataIndex: 'p90_latency_ms',
      key: 'p90',
      align: 'right' as const,
    },
    {
      title: 'Gagal',
      dataIndex: 'errors',
      key: 'errors',
      align: 'right' as const,
    },
    {
      title: '',
      key: 'apply',
      render: (_: unknown, m: EvalMetrics) => (
        <Button
          type='link'
          disabled={
            m.dangerous_missed > 0 ||
            m.curve.length === 0 ||
            report?.status !== 'done'
          }
          loading={apply.isPending}
          onClick={() => apply.mutate(m.provider)}
          title={
            m.dangerous_missed > 0
              ? 'Run ini masih meloloskan hal berbahaya.'
              : 'Pakai kurva run ini untuk provider ini.'
          }
        >
          Pakai kurva
        </Button>
      ),
    },
  ];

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
          Evaluasi
        </Title>
        <Button type='primary' onClick={() => setOpen(true)}>
          Jalankan run baru
        </Button>
      </Space>
      <Paragraph type='secondary'>
        Satu set foto berlabel dijalankan lewat seluruh alur, jadi yang dinilai
        adalah jawaban yang akan didengar anak. Selama &ldquo;bahaya
        terlewat&rdquo; belum nol, kurvanya tidak boleh dipakai dan fiturnya
        belum boleh diluncurkan.
      </Paragraph>

      <Row gutter={16}>
        <Col xs={24} lg={8}>
          <Card size='small' title='Run' loading={isLoading}>
            <Space direction='vertical' size={6} style={{ width: '100%' }}>
              {(runs ?? []).length === 0 && (
                <Text type='secondary'>Belum ada run.</Text>
              )}
              {(runs ?? []).map((r) => (
                <Button
                  key={r.id}
                  block
                  style={{ textAlign: 'left' }}
                  type={r.id === selected ? 'primary' : 'default'}
                  onClick={() => setSelected(r.id)}
                >
                  <Space>
                    {r.name}
                    {r.status === 'running' && (
                      <Tag color='processing'>
                        {r.done}/{r.total}
                      </Tag>
                    )}
                    {r.status === 'failed' && <Tag color='red'>gagal</Tag>}
                    {r.status === 'done' && <Tag color='green'>selesai</Tag>}
                  </Space>
                </Button>
              ))}
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={16}>
          {!selected && (
            <Card size='small'>Pilih run untuk melihat hasilnya.</Card>
          )}
          {selected && report && (
            <Card size='small' title={report.name}>
              {report.status === 'running' && (
                <Alert
                  type='info'
                  showIcon
                  style={{ marginBottom: 12 }}
                  message={`Sedang jalan: ${report.done} dari ${report.total}.`}
                />
              )}
              {report.status === 'failed' && (
                <Alert
                  type='error'
                  showIcon
                  style={{ marginBottom: 12 }}
                  message={report.error}
                />
              )}
              <Table<EvalMetrics>
                rowKey='provider'
                size='small'
                pagination={false}
                dataSource={report.metrics ?? []}
                columns={metricColumns}
              />

              {(report.deltas ?? []).length > 0 && (
                <Row gutter={16} style={{ marginTop: 16 }}>
                  {report.deltas?.map((d) => (
                    <Col key={d.provider} xs={24} md={12}>
                      <Card
                        size='small'
                        title={`${d.provider} vs run sebelumnya`}
                      >
                        <Space size={16} wrap>
                          <Statistic
                            title='Spesies benar'
                            value={`${d.species_accuracy_delta >= 0 ? '+' : ''}${(
                              d.species_accuracy_delta * 100
                            ).toFixed(1)}%`}
                            valueStyle={{
                              color:
                                d.species_accuracy_delta >= 0
                                  ? '#389e0d'
                                  : '#cf1322',
                            }}
                          />
                          <Statistic
                            title='Bahaya terlewat'
                            value={`${d.dangerous_missed_delta >= 0 ? '+' : ''}${d.dangerous_missed_delta}`}
                            valueStyle={{
                              color:
                                d.dangerous_missed_delta > 0
                                  ? '#cf1322'
                                  : '#389e0d',
                            }}
                          />
                        </Space>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}

              {(report.failures ?? []).length > 0 && (
                <Card
                  size='small'
                  title='Yang perlu dilihat'
                  style={{ marginTop: 16 }}
                >
                  <Table
                    rowKey={(row) => `${row.provider}-${row.index}`}
                    size='small'
                    pagination={{ pageSize: 10, showSizeChanger: false }}
                    dataSource={report.failures}
                    columns={[
                      {
                        title: 'Provider',
                        dataIndex: 'provider',
                        key: 'provider',
                      },
                      {
                        title: 'Jawaban',
                        dataIndex: 'top_name',
                        key: 'top_name',
                      },
                      { title: 'Keamanan', dataIndex: 'safety', key: 'safety' },
                      {
                        title: '',
                        key: 'flag',
                        render: (_, row) =>
                          row.dangerous_missed ? (
                            <Tag color='red'>bahaya terlewat</Tag>
                          ) : (
                            <Tag>{row.error || 'gagal'}</Tag>
                          ),
                      },
                    ]}
                  />
                </Card>
              )}
            </Card>
          )}
        </Col>
      </Row>

      <Modal
        open={open}
        title='Run baru'
        okText='Jalankan'
        onCancel={() => setOpen(false)}
        onOk={() => start.mutate()}
        okButtonProps={{ disabled: !csv.trim(), loading: start.isPending }}
        width={640}
      >
        <Space direction='vertical' style={{ width: '100%' }}>
          <label htmlFor='eval-name'>Nama run</label>
          <Input
            id='eval-name'
            value={name}
            placeholder='set-1 Desember'
            onChange={(e) => setName(e.target.value)}
          />
          <label htmlFor='eval-csv'>Set foto (CSV)</label>
          <Input.TextArea
            id='eval-csv'
            value={csv}
            placeholder={
              "image_url,label,never_safe\nhttps://cdn/1.jpg,Rosa canina,false"
            }
            autoSize={{ minRows: 8, maxRows: 16 }}
            onChange={(e) => setCsv(e.target.value)}
          />
          <Text type='secondary'>
            Kolom: image_url, label (nama ilmiah sebenarnya), never_safe. URL
            harus https dan bisa diakses publik. Foto tidak disimpan.
          </Text>
        </Space>
      </Modal>
    </>
  );
}
