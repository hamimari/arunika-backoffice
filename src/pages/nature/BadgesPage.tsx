import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import {
  GROUPS,
  natureApi,
  natureErrorText,
  type BadgeInput,
  type BadgeRow,
  type GroupCode,
} from '../../api/nature';
import { useCanPublish } from '../../store/authStore';
import { groupLabel } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

/** The rule types the backend can evaluate (services.ParseBadgeRule). */
type RuleType = 'nature_group_count' | 'nature_card_finds';

interface RuleForm {
  type: RuleType;
  group: GroupCode;
  count: number;
}

const RULE_LABELS: Record<RuleType, string> = {
  nature_group_count: 'Temukan sejumlah spesies dari satu grup',
  nature_card_finds: 'Temukan Kartu Koleksi di alam',
};

function ruleOf(raw: Record<string, unknown>): RuleForm {
  return {
    type: (raw.type as RuleType) ?? 'nature_group_count',
    group: (raw.group as GroupCode) ?? 'insect',
    count: Number(raw.count ?? 5),
  };
}

function ruleBody(rule: RuleForm): Record<string, unknown> {
  return rule.type === 'nature_group_count'
    ? { type: rule.type, group: rule.group, count: rule.count }
    : { type: rule.type, count: rule.count };
}

function ruleText(raw: Record<string, unknown>): string {
  const r = ruleOf(raw);
  return r.type === 'nature_group_count'
    ? `${r.count} spesies ${groupLabel(r.group)}`
    : `${r.count} Kartu Koleksi ditemukan di alam`;
}

/**
 * 'Tanya Alam › Lencana': the badges children earn in the nature journal.
 *
 * A new badge starts switched off, because a rule that is wrong hands out
 * stickers that cannot be taken back. An approver switches it on, and from
 * then on its rule is fixed: children earned it under that rule.
 */
export default function NatureBadgesPage() {
  const canApprove = useCanPublish();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<BadgeRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<
    BadgeInput & { rule: Record<string, unknown> }
  >({
    code: '',
    title: '',
    description: '',
    image_url: '',
    sort: 0,
    rule: { type: 'nature_group_count', group: 'insect', count: 5 },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['nature-badges'],
    queryFn: natureApi.badges,
  });

  const close = () => {
    setCreating(false);
    setEditing(null);
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['nature-badges'] });
    close();
  };

  const create = useMutation({
    mutationFn: () => natureApi.createBadge(form),
    onSuccess: () => {
      message.success('Lencana dibuat. Approver yang mengaktifkannya.');
      refresh();
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const save = useMutation({
    mutationFn: () => natureApi.saveBadge(editing?.id as string, form),
    onSuccess: () => {
      message.success('Lencana disimpan.');
      refresh();
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      natureApi.setBadgeActive(id, active),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['nature-badges'] }),
    onError: (err) => message.error(natureErrorText(err)),
  });

  const openEdit = (row: BadgeRow) => {
    setEditing(row);
    setForm({
      title: row.title,
      description: row.description,
      image_url: row.image_url,
      sort: row.sort,
      rule: row.rule,
    });
  };

  const openCreate = () => {
    setCreating(true);
    setForm({
      code: '',
      title: '',
      description: '',
      image_url: '',
      sort: 0,
      rule: { type: 'nature_group_count', group: 'insect', count: 5 },
    });
  };

  const rule = ruleOf(form.rule);
  const setRule = (patch: Partial<RuleForm>) =>
    setForm({ ...form, rule: ruleBody({ ...rule, ...patch }) });

  const columns: ColumnsType<BadgeRow> = [
    {
      title: 'Lencana',
      key: 'title',
      render: (_, row) => (
        <Space direction='vertical' size={0}>
          <Text strong>{row.title}</Text>
          <Text type='secondary'>{row.code}</Text>
        </Space>
      ),
    },
    { title: 'Aturan', key: 'rule', render: (_, row) => ruleText(row.rule) },
    { title: 'Didapat', dataIndex: 'earned', key: 'earned', align: 'right' },
    {
      title: 'Aktif',
      dataIndex: 'active',
      key: 'active',
      render: (active: boolean, row) =>
        canApprove ? (
          <Switch
            aria-label={`Aktifkan ${row.title}`}
            checked={active}
            loading={toggle.isPending}
            onChange={(v) => toggle.mutate({ id: row.id, active: v })}
          />
        ) : (
          <Tag color={active ? 'green' : 'default'}>
            {active ? 'aktif' : 'belum aktif'}
          </Tag>
        ),
    },
    {
      title: '',
      key: 'edit',
      render: (_, row) => (
        <Button type='link' onClick={() => openEdit(row)}>
          Ubah
        </Button>
      ),
    },
  ];

  const open = creating || !!editing;
  const ruleLocked = !!editing?.active;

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
          Lencana
        </Title>
        <Button type='primary' onClick={openCreate}>
          Lencana baru
        </Button>
      </Space>
      <Paragraph type='secondary'>
        Lencana Jurnal Alam. Lencana baru belum aktif sampai approver
        menyalakannya, dan setelah aktif aturannya tidak bisa diubah: anak-anak
        mendapatkannya dengan aturan itu.
      </Paragraph>

      <Table<BadgeRow>
        rowKey='id'
        loading={isLoading}
        dataSource={data ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'Belum ada lencana.' }}
      />

      <Modal
        open={open}
        title={creating ? 'Lencana baru' : 'Ubah lencana'}
        okText='Simpan'
        onCancel={close}
        onOk={() => (creating ? create.mutate() : save.mutate())}
        okButtonProps={{
          disabled: !form.title.trim() || (creating && !form.code?.trim()),
          loading: create.isPending || save.isPending,
        }}
      >
        <Space direction='vertical' style={{ width: '100%' }}>
          {creating && (
            <>
              <label htmlFor='badge-code'>Kode</label>
              <Input
                id='badge-code'
                value={form.code}
                placeholder='pengamat_serangga'
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </>
          )}
          <label htmlFor='badge-title'>Judul</label>
          <Input
            id='badge-title'
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <label htmlFor='badge-desc'>Keterangan</label>
          <Input.TextArea
            id='badge-desc'
            value={form.description}
            autoSize={{ minRows: 2 }}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label htmlFor='badge-image'>Gambar (URL https)</label>
          <Input
            id='badge-image'
            value={form.image_url}
            onChange={(e) => setForm({ ...form, image_url: e.target.value })}
          />
          {ruleLocked && (
            <Alert
              type='info'
              showIcon
              message='Lencana ini aktif, jadi aturannya tidak bisa diubah.'
              description='Matikan dulu, atau buat lencana baru.'
            />
          )}
          <label htmlFor='badge-rule-type'>Aturan</label>
          <Select
            id='badge-rule-type'
            style={{ width: '100%' }}
            disabled={ruleLocked}
            value={rule.type}
            onChange={(t: RuleType) => setRule({ type: t })}
            options={(Object.keys(RULE_LABELS) as RuleType[]).map((t) => ({
              value: t,
              label: RULE_LABELS[t],
            }))}
          />
          {rule.type === 'nature_group_count' && (
            <Select
              aria-label='Grup lencana'
              style={{ width: '100%' }}
              disabled={ruleLocked}
              value={rule.group}
              onChange={(g: GroupCode) => setRule({ group: g })}
              options={GROUPS.map((g) => ({ value: g, label: groupLabel(g) }))}
            />
          )}
          <InputNumber
            aria-label='Jumlah'
            min={1}
            disabled={ruleLocked}
            value={rule.count}
            onChange={(v) => setRule({ count: Number(v) })}
          />
          <Card size='small'>
            <Text type='secondary'>
              Anak mendapat lencana setelah: {ruleText(form.rule)}
            </Text>
          </Card>
        </Space>
      </Modal>
    </>
  );
}
