import { useState } from 'react';
import { Alert, Breadcrumb, Button, Card, Col, Modal, Row, Space, Tabs, Tag, Typography, message } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ppApi, type PpComponent, type PpGroup, type PpPackCheck, type PpPackError } from '../../api/pp';
import BasesCard from './BasesCard';
import ComponentDetailPanel from './ComponentDetailPanel';
import ComponentPreview from './ComponentPreview';
import { GROUP_LABELS, errorBody, errorText, kilobytes, number, packReasonText } from './ppUtils';

const { Title, Text } = Typography;

const NEW = 'new';

/** "Peta Petualangan › Komponen peta": the library and its published packs. */
export default function KomponenPage() {
  const client = useQueryClient();
  const components = useQuery({ queryKey: ['pp-components'], queryFn: ppApi.allComponents });
  const packs = useQuery({ queryKey: ['pp-packs'], queryFn: ppApi.allPacks });
  const [group, setGroup] = useState<PpGroup | 'all'>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [check, setCheck] = useState<PpPackCheck | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'check' | 'publish' | null>(null);

  const list = components.data ?? [];
  const nameOf = (id: string) => list.find((c) => c.id === id)?.name ?? id;
  const published = Math.max(0, ...(packs.data ?? []).map((p) => p.version));
  const next = published + 1;
  const drafted = list.some((c) => c.changed_since_pack);
  const shown = group === 'all' ? list : list.filter((c) => c.grp === group);
  const current: PpComponent | null = list.find((c) => c.id === selected) ?? null;

  const dryRun = async (): Promise<PpPackCheck | null> => {
    setCheck(null);
    try {
      const result = await ppApi.validatePack();
      setCheck(result);
      return result;
    } catch (err) {
      message.error(errorText(err, 'Gagal memeriksa paket'));
      return null;
    }
  };

  const runCheck = async () => {
    setBusy('check');
    await dryRun();
    setBusy(null);
  };

  // Publishing always starts with a fresh dry run, so the confirmation lists
  // what this pack would change now.
  const askPublish = async () => {
    setBusy('publish');
    const result = await dryRun();
    setBusy(null);
    if (result?.ok) setConfirming(true);
  };

  const publish = async () => {
    setBusy('publish');
    try {
      const result = await ppApi.publishPack((check?.unsafe_turned_on.length ?? 0) > 0);
      message.success(
        `Paket v${result.version} terbit. ${number(result.hunts_marked_needs_review)} perburuan perlu dipindahkan titiknya.`,
      );
      setConfirming(false);
      setCheck(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: ['pp-components'] }),
        client.invalidateQueries({ queryKey: ['pp-packs'] }),
      ]);
    } catch (err) {
      const { code, errors } = errorBody(err);
      if (code === 'CONFIRM_REQUIRED') {
        // An unsafe flag changed after the dry run: list it before confirming.
        message.warning('Ada perubahan area tidak aman. Periksa lagi sebelum menerbitkan.');
        await dryRun();
      } else {
        setConfirming(false);
        if (code === 'PACK_INVALID' && errors) {
          setCheck({ ok: false, errors, size_bytes: 0, unsafe_turned_on: [] });
        }
        message.error(errorText(err, 'Gagal menerbitkan paket'));
      }
    } finally {
      setBusy(null);
    }
  };

  // The id names a component, a base or a template; empty means the whole pack.
  const errorLine = (e: PpPackError) => (
    <li key={`${e.component_id}-${e.reason}`}>
      {e.component_id && `${nameOf(e.component_id)}: `}
      {packReasonText(e.reason)}
    </li>
  );

  const tabs = [
    { key: 'all', label: `Semua (${list.length})` },
    ...(Object.entries(GROUP_LABELS) as [PpGroup, string][]).map(([key, label]) => ({
      key,
      label: `${label} (${list.filter((c) => c.grp === key).length})`,
    })),
  ];

  return (
    <>
      <Breadcrumb items={[{ title: 'Peta Petualangan' }, { title: 'Komponen peta' }]} />
      <Row justify="space-between" align="middle">
        <div>
          <Title level={3} style={{ margin: '12px 0 4px' }}>Komponen peta</Title>
          {packs.data && (
            <Text type="secondary">
              {published ? `paket v${published} terbit` : 'belum ada paket terbit'}
              {drafted ? `, v${next} draf` : ''}
            </Text>
          )}
        </div>
        <Space wrap>
          <Button onClick={() => setSelected(NEW)}>+ Komponen baru</Button>
          <Button loading={busy === 'check'} onClick={() => void runCheck()}>Periksa paket</Button>
          <Button type="primary" loading={busy === 'publish'} onClick={() => void askPublish()}>
            Terbitkan paket v{next}
          </Button>
        </Space>
      </Row>
      {(components.isError || packs.isError) && (
        <Alert type="error" style={{ marginTop: 12 }} title="Gagal memuat komponen" />
      )}
      {check && (
        <Alert
          data-testid="pp-pack-check"
          style={{ marginTop: 12 }}
          showIcon
          type={check.ok ? 'success' : 'error'}
          title={
            check.ok
              ? `Paket siap diterbitkan (${kilobytes(check.size_bytes)})`
              : 'Paket belum bisa diterbitkan'
          }
          description={check.errors.length > 0 && <ul>{check.errors.map(errorLine)}</ul>}
        />
      )}
      <Tabs activeKey={group} onChange={(k) => setGroup(k as PpGroup | 'all')} items={tabs} />
      <Row gutter={16} wrap={false}>
        <Col flex="auto">
          <Card loading={components.isLoading}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {shown.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`pp-tile-${c.id}`}
                  aria-pressed={selected === c.id}
                  onClick={() => setSelected(c.id)}
                  style={{
                    width: 132,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    padding: 8,
                    background: '#fff',
                    cursor: 'pointer',
                    borderRadius: 12,
                    border: `1px solid ${selected === c.id ? '#C8581A' : '#ECE5DD'}`,
                  }}
                >
                  <ComponentPreview url={c.svg_url} name={c.name} />
                  <span style={{ fontWeight: 600 }}>{c.name}</span>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {c.is_path ? 'garis' : `${c.w}×${c.h}`} · dipakai {number(c.used_in_maps)}
                  </Text>
                  {c.unsafe && <Tag color="red">TIDAK AMAN</Tag>}
                  {!c.visible && <Tag>Disembunyikan</Tag>}
                </button>
              ))}
            </div>
          </Card>
          <BasesCard />
        </Col>
        {selected && (selected === NEW || current) && (
          <Col flex="400px">
            <ComponentDetailPanel key={selected} component={current} onSaved={setSelected} />
          </Col>
        )}
      </Row>
      <Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
        Panduan gaya: tampak atas sedikit miring, warna lembut, garis tepi tipis, bayangan lembut di
        bawah. Ukuran file SVG maks. 40 KB (dasar peta 80 KB).
      </Text>
      <Modal
        open={confirming}
        title={`Terbitkan paket v${next}?`}
        okText="Ya, terbitkan"
        cancelText="Batal"
        confirmLoading={busy === 'publish'}
        onOk={() => void publish()}
        onCancel={() => setConfirming(false)}
      >
        <p>Paket yang sudah terbit tidak bisa diubah dan akan diunduh semua aplikasi.</p>
        {check && check.unsafe_turned_on.length > 0 && (
          <>
            <p>Komponen yang menjadi area tidak aman:</p>
            <ul data-testid="pp-unsafe-changes">
              {check.unsafe_turned_on.map((u) => (
                <li key={u.component_id}>
                  {nameOf(u.component_id)}: {number(u.hunts)} perburuan perlu dipindahkan titiknya
                </li>
              ))}
            </ul>
          </>
        )}
      </Modal>
    </>
  );
}
