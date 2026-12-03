import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import {
  GROUPS,
  SAFETY_LABELS,
  SAFETY_ORDER,
  natureApi,
  natureErrorText,
  type GroupCode,
  type SafetyLevel,
  type SpeciesRow,
} from '../../api/nature';
import { SafetyTag, SpeciesStatusTag } from './NatureTags';
import { allowedLevels, groupLabel } from './natureUtils';

const { Text, Paragraph } = Typography;

type StatusFilter = 'all' | 'draft' | 'in_review' | 'live';

/** 'Tanya Alam › Pustaka spesies': every library entry and what it is waiting
 *  for. Entries waiting for an approver are sorted first by the backend. */
export default function SpeciesListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [group, setGroup] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<GroupCode>('flower');
  const [newLevel, setNewLevel] = useState<SafetyLevel>('care');

  const params = useMemo(
    () => ({
      status: status === 'all' ? undefined : status,
      group: group || undefined,
      q: search.trim() || undefined,
      page,
      per_page: 50,
    }),
    [status, group, search, page],
  );

  const { data, isLoading } = useQuery({
    queryKey: ['nature-species', params],
    queryFn: () => natureApi.listSpecies(params),
  });
  const rows = data?.rows ?? [];

  const create = useMutation({
    mutationFn: () =>
      natureApi.createSpecies({
        scientific_name: newName.trim(),
        rank: 'species',
        group_code: newGroup,
        safety_level: newLevel,
        gbif_key: null,
        ar_card_id: null,
      }),
    onSuccess: (sp) => {
      setCreating(false);
      setNewName('');
      queryClient.invalidateQueries({ queryKey: ['nature-species'] });
      navigate(`/nature/species/${sp.id}`);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const levels = allowedLevels(newGroup);
  const levelForGroup = levels.includes(newLevel) ? newLevel : levels[0];

  const columns: ColumnsType<SpeciesRow> = [
    {
      title: 'Nama anak',
      dataIndex: 'child_name',
      key: 'child_name',
      render: (name: string, row) => (
        <Space direction='vertical' size={0}>
          <Text strong>
            {name || <Text type='secondary'>belum ditulis</Text>}
          </Text>
          <Text type='secondary' italic>
            {row.scientific_name}
          </Text>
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
      title: 'Keamanan',
      dataIndex: 'safety_level',
      key: 'safety_level',
      render: (level: SafetyLevel, row) => (
        <SafetyTag level={level} neverSafe={row.never_safe} />
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: SpeciesRow['status'], row) => (
        <SpeciesStatusTag status={s} pending={row.pending_review} />
      ),
    },
    {
      title: 'Kartu Koleksi',
      dataIndex: 'ar_card_title',
      key: 'ar_card_title',
      render: (title: string) => title || <Text type='secondary'>—</Text>,
    },
    {
      title: (
        <Tooltip title='Berapa kali foto anak-anak dijawab dengan spesies ini dalam 7 hari terakhir.'>
          Foto 7 hari
        </Tooltip>
      ),
      dataIndex: 'photos_7d',
      key: 'photos_7d',
      align: 'right',
    },
    {
      title: '',
      key: 'open',
      render: (_, row) => (
        <Button
          type='link'
          onClick={() => navigate(`/nature/species/${row.id}`)}
        >
          Buka
        </Button>
      ),
    },
  ];

  const waiting = rows.filter((r) => r.pending_review).length;

  return (
    <>
      <Space
        style={{
          width: '100%',
          justifyContent: 'space-between',
          marginBottom: 16,
        }}
        wrap
      >
        <Typography.Title level={4} style={{ margin: 0 }}>
          Pustaka spesies
        </Typography.Title>
        <Button
          type='primary'
          icon={<PlusOutlined />}
          onClick={() => setCreating(true)}
        >
          Spesies baru
        </Button>
      </Space>

      <Paragraph type='secondary'>
        Semua kata yang didengar anak berasal dari pustaka ini. Spesies yang
        sudah tayang tetap menjawab dengan versi yang disetujui sampai
        perubahannya disetujui lagi.
      </Paragraph>

      {waiting > 0 && (
        <Alert
          type='info'
          showIcon
          style={{ marginBottom: 12 }}
          message={`${waiting} spesies menunggu approver di halaman ini.`}
        />
      )}

      <Tabs
        activeKey={status}
        onChange={(k) => {
          setStatus(k as StatusFilter);
          setPage(1);
        }}
        items={[
          { key: 'all', label: 'Semua' },
          { key: 'in_review', label: 'Menunggu review' },
          { key: 'draft', label: 'Draf' },
          { key: 'live', label: 'Tayang' },
        ]}
      />

      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder='Cari nama anak atau nama ilmiah'
          allowClear
          style={{ width: 280 }}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
        />
        <Select
          style={{ width: 200 }}
          value={group}
          onChange={(v) => {
            setGroup(v);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Semua grup' },
            ...GROUPS.map((g) => ({ value: g, label: groupLabel(g) })),
          ]}
        />
      </Space>

      <Table<SpeciesRow>
        rowKey='id'
        loading={isLoading}
        dataSource={rows}
        columns={columns}
        pagination={{
          current: page,
          pageSize: 50,
          total: data?.total ?? 0,
          onChange: setPage,
          showSizeChanger: false,
        }}
        locale={{
          emptyText:
            'Belum ada spesies. Mulai dari Antrean tulis atau buat spesies baru.',
        }}
      />

      <Modal
        open={creating}
        title='Spesies baru'
        okText='Buat draf'
        onCancel={() => setCreating(false)}
        onOk={() => create.mutate()}
        okButtonProps={{ disabled: !newName.trim(), loading: create.isPending }}
      >
        <Space direction='vertical' style={{ width: '100%' }}>
          <label htmlFor='new-species-name'>Nama ilmiah</label>
          <Input
            id='new-species-name'
            value={newName}
            placeholder='Rosa canina'
            onChange={(e) => setNewName(e.target.value)}
          />
          <label htmlFor='new-species-group'>Grup</label>
          <Select
            id='new-species-group'
            style={{ width: '100%' }}
            value={newGroup}
            onChange={(g) => {
              setNewGroup(g);
              const next = allowedLevels(g);
              if (!next.includes(newLevel)) setNewLevel(next[0]);
            }}
            options={GROUPS.map((g) => ({ value: g, label: groupLabel(g) }))}
          />
          <label htmlFor='new-species-safety'>Tingkat keamanan</label>
          <Select
            id='new-species-safety'
            style={{ width: '100%' }}
            value={levelForGroup}
            onChange={setNewLevel}
            options={SAFETY_ORDER.filter((l) => levels.includes(l)).map(
              (l) => ({
                value: l,
                label: SAFETY_LABELS[l],
              }),
            )}
          />
          {levels.length < SAFETY_ORDER.length && (
            <Alert
              type='warning'
              showIcon
              message='Grup ini selalu dianggap bahaya, jadi tingkat keamanannya tidak bisa diturunkan.'
            />
          )}
        </Space>
      </Modal>
    </>
  );
}
