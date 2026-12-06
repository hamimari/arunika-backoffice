import { useState } from 'react';
import { Alert, Breadcrumb, Card, Col, Button, Input, Row, Segmented, Space, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { momenApi } from '../../api/momen';
import { usersApi } from '../../api/admin';
import MomenStateCard from '../users/MomenStateCard';
import { SOURCE_LABELS } from './momenUtils';

const { Title, Text } = Typography;

interface FoundUser {
  id: string;
  email_address: string;
  created_at: string;
}

const dmy = (iso: string) => dayjs(iso).format('DD MMM YYYY');

/** "Momen Tumbuh › Pemakaian dan dukungan": counts only. */
export default function MomenPemakaianPage() {
  const [days, setDays] = useState<7 | 30>(30);
  const [term, setTerm] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const usage = useQuery({ queryKey: ['momen-usage', days], queryFn: () => momenApi.usage(days) });
  const lookup = useQuery({
    queryKey: ['momen-lookup', term],
    enabled: term !== '',
    queryFn: () => usersApi.list({ search: term, per_page: 10 }),
  });
  const u = usage.data;
  const found: FoundUser[] = lookup.data?.data ?? [];
  const userId = found.length === 1 ? found[0].id : picked;

  const tiles = [
    { title: 'Keluarga aktif di Momen', value: u?.active_accounts, note: undefined },
    { title: 'Momen per keluarga / bulan', value: u?.moments_per_account_month, note: 'target 4+' },
    { title: 'Foto bulanan tepat waktu', value: u ? (u.monthly_on_time_pct === null ? '—' : `${u.monthly_on_time_pct}%`) : undefined, note: 'dari pengingat' },
    { title: 'Cadangan tersambung', value: u?.drive_connected, note: 'keluarga dengan Drive' },
    { title: 'Kartu dibagikan', value: u?.cards_shared, note: 'ke WhatsApp dan lainnya' },
  ];

  return (
    <>
      <Breadcrumb items={[{ title: 'Momen Tumbuh' }, { title: 'Pemakaian dan dukungan' }]} />
      <Title level={3} style={{ margin: '12px 0' }}>Pemakaian dan dukungan</Title>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        title="Semua angka di sini berupa hitungan. Isi momen terenkripsi dan foto ada di HP atau Google Drive keluarga."
      />
      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>Pemakaian · {days} hari terakhir</Title>
          {u && <Text type="secondary">{dmy(u.from)} – {dmy(u.to)}</Text>}
        </div>
        <Segmented<7 | 30>
          aria-label="Periode"
          value={days}
          onChange={setDays}
          options={[
            { value: 7, label: '7 hari' },
            { value: 30, label: '30 hari' },
          ]}
        />
      </Row>
      <Row gutter={[16, 16]}>
        {tiles.map((t) => (
          <Col xs={12} lg={8} xl={4} key={t.title} style={{ flex: 1 }}>
            <Card loading={usage.isLoading} data-testid={`tile-${t.title}`}>
              <Text type="secondary">{t.title}</Text>
              <Title level={2} data-testid={`value-${t.title}`} style={{ margin: '4px 0' }}>
                {t.value ?? '—'}
              </Title>
              {t.note && <Text type="secondary">{t.note}</Text>}
            </Card>
          </Col>
        ))}
      </Row>
      <Card title="Dari mana momen dibuat" style={{ marginTop: 16 }} loading={usage.isLoading}>
        {u?.sources.map((s) => (
          <div key={s.source} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <span style={{ width: 160 }}>{SOURCE_LABELS[s.source] ?? s.source}</span>
            <div style={{ flex: 1, background: '#F3EFE9', borderRadius: 4 }}>
              <div style={{ width: `${s.pct}%`, background: '#C8581A', height: 12, borderRadius: 4 }} />
            </div>
            <span style={{ width: 90, textAlign: 'right' }}>{s.count} ({s.pct}%)</span>
          </div>
        ))}
        <Text data-testid="kabari">
          {u?.kabari_saya ?? 0} keluarga menekan "Kabari saya". Angka ini dipakai untuk memutuskan kapan Album Keluarga dibangun.
        </Text>
      </Card>
      <Title level={4} style={{ margin: '24px 0 12px' }}>Bantu keluarga</Title>
      <Input.Search
        allowClear
        placeholder="Email atau ID pengguna"
        aria-label="Cari akun"
        style={{ maxWidth: 420, marginBottom: 16 }}
        onSearch={(v) => {
          setPicked(null);
          setTerm(v.trim());
        }}
      />
      {term !== '' && !lookup.isLoading && found.length === 0 && <Text type="secondary">Akun tidak ditemukan.</Text>}
      {found.length > 1 && (
        <Space orientation="vertical" style={{ marginBottom: 16 }}>
          {found.map((f) => (
            <Button key={f.id} onClick={() => setPicked(f.id)}>
              {f.email_address} · {dmy(f.created_at)}
            </Button>
          ))}
        </Space>
      )}
      {userId && <MomenStateCard key={userId} userId={userId} />}
    </>
  );
}
