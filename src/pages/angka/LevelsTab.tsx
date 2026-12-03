import { useState } from 'react';
import { Alert, Button, Card, Dropdown, Modal, Space, Switch, Table, Tag, Typography, message } from 'antd';
import { HolderOutlined, MoreOutlined, WarningOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import { angkaApi, type AngkaLevelRow, type AngkaObjectRow } from '../../api/angka';
import { errorCode } from '../../api/huruf';
import { mediaUrl } from '../../api/client';
import { useCanPublish } from '../../store/authStore';
import StatusTag from '../../components/content/StatusTag';
import LayoutGlyph from './LayoutGlyph';
import { accuracyTag, ageLabel, changeText, changeWarnings, conflictText, layoutName, swatch } from './angkaUtils';

const { Text } = Typography;

interface Props {
  levels: AngkaLevelRow[];
  objects: AngkaObjectRow[];
  loading: boolean;
  onManageObjects: () => void;
}

/** "rentang 1–5 · 4 level · 1 gratis" for an age group's rows. */
const groupMeta = (rows: AngkaLevelRow[]) => {
  if (!rows.length) return '';
  const min = Math.min(...rows.map((r) => r.range.min));
  const max = Math.max(...rows.map((r) => r.range.max));
  const free = rows.filter((r) => r.is_free).length;
  return `rentang ${min}–${max} · ${rows.length} level · ${free} gratis`;
};

const DOT = { ok: '#1C6E45', easy: '#C98A0B', hard: '#B8451A', none: '#CFC6BC' };

/** BO-1: the Hitung Benda levels grouped by recommended age, with what each
 *  level changes from the one before, its Gratis/Berbayar switch, its
 *  first-try accuracy over 14 days flagged against its answer method's band,
 *  and the object library summary. */
export default function LevelsTab({ levels, objects, loading, onManageObjects }: Props) {
  const navigate = useNavigate();
  const canPublish = useCanPublish();
  const queryClient = useQueryClient();
  const [drag, setDrag] = useState<{ age: number; from: number } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['angka-levels'] });

  const reorder = useMutation({
    mutationFn: (rows: AngkaLevelRow[]) => angkaApi.levels.reorder(rows.map((r) => r.id)),
    onSuccess: () => {
      message.success('Urutan level disimpan');
      void refresh();
    },
    onError: () => message.error('Gagal menyimpan urutan'),
  });

  const action = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: (_, { done }) => {
      message.success(done);
      void refresh();
    },
    onError: (err) => message.error(conflictText(errorCode(err)) ?? 'Gagal menyimpan perubahan'),
  });

  /** Moves a level within its age group; the whole ladder's order is sent. */
  const move = (age: number, from: number, to: number) => {
    const inGroup = levels.filter((l) => l.age === age);
    if (from === to || to < 0 || to >= inGroup.length) return;
    const moved = [...inGroup];
    const [row] = moved.splice(from, 1);
    moved.splice(to, 0, row);
    let k = 0;
    reorder.mutate(levels.map((l) => (l.age === age ? moved[k++] : l)));
  };

  const free = useMutation({
    mutationFn: ({ l, on }: { l: AngkaLevelRow; on: boolean }) =>
      on ? angkaApi.levels.setFree(l.id) : angkaApi.levels.unsetFree(l.id),
    onSuccess: (_, { l, on }) => {
      message.success(on ? `${l.name} sekarang gratis` : `${l.name} sekarang berbayar`);
      void refresh();
    },
    onError: () => message.error('Gagal mengubah akses'),
  });

  const menu = (l: AngkaLevelRow) => ({
    items: [
      l.status === 'hidden'
        ? { key: 'unhide', label: 'Tampilkan' }
        : { key: 'hide', label: 'Sembunyikan', disabled: l.version == null },
      { key: 'delete', label: 'Hapus', danger: true, disabled: l.version != null },
    ],
    onClick: ({ key }: { key: string }) => {
      const run = {
        hide: { run: () => angkaApi.levels.hide(l.id), done: `${l.name} disembunyikan` },
        unhide: { run: () => angkaApi.levels.unhide(l.id), done: `${l.name} ditampilkan` },
        delete: { run: () => angkaApi.levels.remove(l.id), done: `${l.name} dihapus` },
      }[key];
      if (!run) return;
      if (key === 'delete') {
        Modal.confirm({
          title: `Hapus ${l.name}?`,
          content: 'Level yang belum pernah terbit dihapus permanen.',
          okText: 'Hapus',
          okButtonProps: { danger: true },
          cancelText: 'Batal',
          onOk: () => action.mutateAsync(run).catch(() => undefined),
        });
        return;
      }
      action.mutate(run);
    },
  });

  const columns: ColumnsType<AngkaLevelRow> = [
    {
      title: '',
      key: 'drag',
      width: 32,
      render: () => (
        <HolderOutlined
          aria-label="Seret untuk mengurutkan"
          style={{ color: canPublish ? '#999' : '#ddd', cursor: canPublish ? 'grab' : 'default' }}
        />
      ),
    },
    { title: 'Level', key: 'number', width: 60, render: (_: unknown, l) => <Text strong>{l.number}</Text> },
    {
      title: 'Nama',
      key: 'name',
      render: (_: unknown, l) => <Text strong>{l.name || '—'}</Text>,
    },
    { title: 'Rentang', key: 'range', width: 80, render: (_: unknown, l) => `${l.range.min}–${l.range.max}` },
    {
      title: 'Susunan',
      key: 'layout',
      width: 150,
      render: (_: unknown, l) => (
        <Space size={6}>
          <LayoutGlyph layout={l.layout} />
          {layoutName(l.layout)}
        </Space>
      ),
    },
    {
      title: 'Cara menjawab',
      key: 'mode',
      width: 130,
      render: (_: unknown, l) =>
        l.answer_mode === 'pick3' ? <Tag color="orange">Pilih dari 3</Tag> : <Tag color="purple">Papan angka</Tag>,
    },
    {
      title: 'Pengecoh',
      key: 'distractors',
      width: 90,
      render: (_: unknown, l) =>
        l.distractors.enabled ? `${l.distractors.min}–${l.distractors.max}` : <Text type="secondary">—</Text>,
    },
    {
      title: 'Ulangan',
      key: 'review',
      width: 80,
      render: (_: unknown, l) => (l.review_count ? `${l.review_count} soal` : <Text type="secondary">—</Text>),
    },
    {
      title: 'Beda dari level sebelumnya',
      key: 'changes',
      width: 230,
      render: (_: unknown, l) => {
        const i = levels.findIndex((x) => x.id === l.id);
        const warnings = changeWarnings(l, i > 0 ? levels[i - 1] : undefined);
        if (i <= 0) return <Text type="secondary">Level pertama</Text>;
        return (
          <Space orientation="vertical" size={0}>
            {l.changes.map((c) => (
              <Text key={c.field} style={{ fontSize: 12 }}>
                {changeText(c)}
              </Text>
            ))}
            {warnings.map((w) => (
              <Text key={w} type="warning" style={{ fontSize: 12 }}>
                <WarningOutlined /> {w}
              </Text>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Akses',
      key: 'free',
      width: 120,
      render: (_: unknown, l) => (
        <Switch
          aria-label={`Gratis ${l.name}`}
          checked={l.is_free}
          checkedChildren="Gratis"
          unCheckedChildren="Berbayar"
          disabled={!canPublish}
          title={canPublish ? undefined : 'Butuh peran Publisher'}
          loading={free.isPending && free.variables?.l.id === l.id}
          onChange={(on) => free.mutate({ l, on })}
        />
      ),
    },
    {
      title: 'Benar pertama',
      key: 'accuracy',
      width: 140,
      render: (_: unknown, l) => {
        const tag = accuracyTag(l.answer_mode, l.accuracy);
        const dot = l.accuracy == null ? DOT.none : tag === 'mudah' ? DOT.easy : tag === 'sulit' ? DOT.hard : DOT.ok;
        return (
          <Space size={6} title={l.accuracy == null ? `${l.answers} jawaban (butuh 20)` : `${l.answers} jawaban`}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: dot, display: 'inline-block' }} />
            <span>{l.accuracy == null ? '—' : `${l.accuracy}%`}</span>
            {tag && <Text style={{ color: dot, fontSize: 12 }}>{tag}</Text>}
          </Space>
        );
      },
    },
    { title: 'Status', key: 'status', width: 130, render: (_: unknown, l) => <StatusTag item={l} /> },
    {
      title: 'Aksi',
      key: 'action',
      width: 110,
      render: (_: unknown, l) => (
        <Space>
          <Button size="small" onClick={() => navigate(`/angka/levels/${l.id}`)}>
            Edit
          </Button>
          <Dropdown menu={menu(l)} disabled={!canPublish} trigger={['click']}>
            <Button
              size="small"
              icon={<MoreOutlined />}
              aria-label={`Aksi lain ${l.name}`}
              title={canPublish ? undefined : 'Butuh peran Publisher'}
            />
          </Dropdown>
        </Space>
      ),
    },
  ];

  const ages = [...new Set(levels.map((l) => l.age))].sort((a, b) => a - b);

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        title="Anak mulai dari level pertama untuk usianya; level untuk usia lebih muda tetap boleh dimainkan. Atur Gratis atau Berbayar per level di kolom Akses; level berbayar butuh Akses Premium."
      />
      <Space size={16} wrap style={{ marginBottom: 16 }}>
        <Text strong>Benar pertama (14 hari)</Text>
        <Space size={6}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: DOT.ok, display: 'inline-block' }} />
          Pas: papan 60–85%, pilih 70–90%
        </Space>
        <Space size={6}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: DOT.easy, display: 'inline-block' }} />
          Terlalu mudah
        </Space>
        <Space size={6}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: DOT.hard, display: 'inline-block' }} />
          Terlalu sulit
        </Space>
      </Space>
      {ages.map((age) => {
        const rows = levels.filter((l) => l.age === age);
        return (
          <Card
            key={age}
            size="small"
            style={{ marginBottom: 16 }}
            title={
              <Space size={10} wrap>
                <Text strong>{ageLabel(age)}</Text>
                <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                  {groupMeta(rows)}
                </Text>
              </Space>
            }
          >
            <Table
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={rows}
              loading={loading || reorder.isPending}
              pagination={false}
              locale={{ emptyText: 'Belum ada level untuk usia ini' }}
              onRow={(_, index) =>
                canPublish
                  ? {
                      draggable: true,
                      onDragStart: () => setDrag({ age, from: index ?? 0 }),
                      onDragOver: (e) => e.preventDefault(),
                      onDrop: () => {
                        if (drag && drag.age === age && index !== undefined) move(age, drag.from, index);
                        setDrag(null);
                      },
                    }
                  : {}
              }
            />
          </Card>
        );
      })}
      <Card
        style={{ marginTop: 20 }}
        title={
          <div>
            <div>Pustaka benda</div>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 400 }}>
              Benda yang bisa dipakai di soal. Tiap benda punya gambar, teks pertanyaan, dan suara pertanyaan.
            </Text>
          </div>
        }
        extra={<Button onClick={onManageObjects}>Kelola pustaka</Button>}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
          {objects.map((o, i) => (
            <div key={o.id} style={{ border: '1px solid #eee', borderRadius: 12, padding: 10 }}>
              <div
                style={{
                  height: 56,
                  borderRadius: 8,
                  background: swatch(i),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {o.image_url && <img src={mediaUrl(o.image_url)} alt="" height={48} />}
              </div>
              <Text strong style={{ display: 'block', marginTop: 8 }}>
                {o.name || '—'}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Dipakai di {o.used_in} level
              </Text>
            </div>
          ))}
          {objects.length === 0 && <Text type="secondary">Belum ada benda.</Text>}
        </div>
      </Card>
    </>
  );
}
