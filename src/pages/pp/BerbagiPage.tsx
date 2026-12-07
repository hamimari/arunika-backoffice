import { useState } from 'react';
import { Alert, Breadcrumb, Card, Col, Empty, Pagination, Row, Segmented, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { ppApi, type PpStats } from '../../api/pp';
import { useHasFeatureRole } from '../../store/authStore';
import HoldCard from './HoldCard';
import { errorText, number } from './ppUtils';

const { Title, Text } = Typography;

type Days = 7 | 30 | 90;
const PAGE_SIZE = 50;

const KPIS: { key: keyof PpStats; title: string; unit?: string }[] = [
  { key: 'codes_created', title: 'Kode dibuat' },
  { key: 'families_joined', title: 'Keluarga bergabung' },
  { key: 'requests_declined_pct', title: 'Permintaan ditolak orang tua', unit: '%' },
  { key: 'holds_auto', title: 'Petunjuk ditahan otomatis' },
  { key: 'holds_open', title: 'Menunggu tinjauan' },
  { key: 'maps_started', title: 'Peta dimulai' },
  { key: 'maps_with_hunt', title: 'Peta yang punya perburuan' },
  { key: 'hunts_ready', title: 'Perburuan siap' },
  { key: 'hunts_both_layers_pct', title: 'Perburuan pakai dua lapisan', unit: '%' },
  { key: 'plays_started', title: 'Permainan dimulai' },
  { key: 'plays_finished', title: 'Permainan selesai' },
  { key: 'median_play_minutes', title: 'Lama main (median)', unit: ' menit' },
  { key: 'playdate_codes_played_pct', title: 'Kode main bareng yang dimainkan', unit: '%' },
];

function Queue() {
  const [page, setPage] = useState(1);
  const holds = useQuery({
    queryKey: ['pp-holds', page],
    // A refetch would drop the rows already decided before they are read.
    refetchOnWindowFocus: false,
    queryFn: () => ppApi.listHolds({ status: 'open', page, page_size: PAGE_SIZE }),
  });

  return (
    <Card title="Antrian tinjauan" style={{ marginTop: 16 }} loading={holds.isLoading}>
      {holds.isError && <Alert type="error" title={errorText(holds.error, 'Gagal memuat antrian')} />}
      {holds.data?.data.length === 0 && <Empty description="Tidak ada petunjuk yang menunggu" />}
      {holds.data?.data.map((h) => <HoldCard key={h.id} hold={h} />)}
      <Pagination
        current={page}
        pageSize={PAGE_SIZE}
        total={holds.data?.total ?? 0}
        onChange={setPage}
        showSizeChanger={false}
        hideOnSinglePage
      />
      <Text type="secondary">
        Petunjuk berbagi diperiksa otomatis untuk nomor HP, alamat, tempat tidak aman dan kata kasar.
        Rekaman suara pada perburuan yang dibagikan ditahan sampai didengarkan moderator. Petunjuk
        yang tertahan tidak terkirim sampai ditinjau; pembuatnya diberi tahu dan bisa mengubahnya.
      </Text>
    </Card>
  );
}

/** "Peta Petualangan › Berbagi dan laporan": counts, and the review queue. */
export default function BerbagiPage() {
  const moderator = useHasFeatureRole('pp_moderator');
  const [days, setDays] = useState<Days>(7);
  const stats = useQuery({ queryKey: ['pp-stats', days], queryFn: () => ppApi.stats(days) });

  const value = (key: keyof PpStats, unit = '') => {
    const v = stats.data?.[key];
    return typeof v === 'number' ? `${number(v)}${unit}` : '—';
  };

  return (
    <>
      <Breadcrumb items={[{ title: 'Peta Petualangan' }, { title: 'Berbagi' }]} />
      <Row justify="space-between" align="middle">
        <Title level={3} style={{ margin: '12px 0' }}>Berbagi dan laporan</Title>
        <Segmented<Days>
          aria-label="Periode"
          value={days}
          onChange={setDays}
          options={[
            { value: 7, label: '7 hari' },
            { value: 30, label: '30 hari' },
            { value: 90, label: '90 hari' },
          ]}
        />
      </Row>
      {stats.isError && <Alert type="error" title={errorText(stats.error, 'Gagal memuat angka')} />}
      <Text type="secondary">Angka {days} hari terakhir, berupa hitungan saja.</Text>
      <Row gutter={[12, 12]} style={{ marginTop: 8 }}>
        {KPIS.map((k) => (
          <Col xs={12} md={8} xl={6} key={k.key}>
            <Card size="small" loading={stats.isLoading}>
              <Text type="secondary">{k.title}</Text>
              <Title level={3} data-testid={`pp-kpi-${k.key}`} style={{ margin: '4px 0 0' }}>
                {value(k.key, k.unit)}
              </Title>
            </Card>
          </Col>
        ))}
      </Row>
      {moderator ? (
        <Queue />
      ) : (
        <Alert
          type="info"
          showIcon
          style={{ marginTop: 16 }}
          title="Antrian tinjauan hanya untuk moderator Peta Petualangan."
        />
      )}
    </>
  );
}
