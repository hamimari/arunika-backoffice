import { Button, Space, Table, Tag, Typography, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import { natureApi, natureErrorText, type QueueRow } from '../../api/nature';
import { groupLabel } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

/**
 * 'Tanya Alam › Antrean tulis': the taxa children photographed that the
 * library has no entry for, so they were answered with a group template.
 * Danger groups come first, then whatever children ask about most.
 */
export default function QueuePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['nature-queue'],
    queryFn: () => natureApi.queue(100),
  });

  const curate = useMutation({
    mutationFn: (row: QueueRow) =>
      natureApi.curate(row.provider, row.taxon_key),
    onSuccess: (sp) => {
      queryClient.invalidateQueries({ queryKey: ['nature-queue'] });
      navigate(`/nature/species/${sp.id}`);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const columns: ColumnsType<QueueRow> = [
    {
      title: 'Taksa',
      dataIndex: 'taxon_name',
      key: 'taxon_name',
      render: (name: string, row) => (
        <Space direction='vertical' size={0}>
          <Text italic>{name || row.taxon_key}</Text>
          <Text type='secondary'>{row.taxon_key}</Text>
        </Space>
      ),
    },
    {
      title: 'Grup',
      dataIndex: 'group_code',
      key: 'group_code',
      render: (g: string) => groupLabel(g),
    },
    {
      title: 'Bahaya',
      dataIndex: 'never_safe',
      key: 'never_safe',
      render: (v: boolean) =>
        v ? (
          <Tag color='red'>selalu bahaya</Tag>
        ) : (
          <Text type='secondary'>—</Text>
        ),
    },
    { title: 'Foto', dataIndex: 'count', key: 'count', align: 'right' },
    { title: 'Provider', dataIndex: 'provider', key: 'provider' },
    {
      title: 'Terakhir',
      dataIndex: 'last_seen_at',
      key: 'last_seen_at',
      render: (v: string) => new Date(v).toLocaleDateString('id-ID'),
    },
    {
      title: '',
      key: 'curate',
      render: (_, row) => (
        <Button
          type='link'
          loading={curate.isPending}
          onClick={() => curate.mutate(row)}
        >
          Kurasi
        </Button>
      ),
    },
  ];

  return (
    <>
      <Title level={4}>Antrean tulis</Title>
      <Paragraph type='secondary'>
        Foto yang dijawab dengan templat grup karena pustaka belum punya
        spesiesnya. Grup yang selalu bahaya ada di atas, lalu yang paling sering
        difoto. &ldquo;Kurasi&rdquo; membuat draf yang keamanannya dimulai dari
        templat grupnya, bukan dari nol.
      </Paragraph>
      <Table<QueueRow>
        rowKey={(r) => `${r.provider}:${r.taxon_key}`}
        loading={isLoading}
        dataSource={data ?? []}
        columns={columns}
        pagination={false}
        locale={{
          emptyText: 'Antrean kosong: semua yang difoto sudah ada di pustaka.',
        }}
      />
    </>
  );
}
