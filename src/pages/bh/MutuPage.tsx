import { useState } from 'react';
import { Button, Card, Col, Row, Segmented, Space, Table, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { bhApi } from '../../api/bh';
import { DEVICE_TARGET, REPORT_LIMIT, number, percent } from './mutuUtils';

const { Text, Title, Paragraph } = Typography;

/** "Berburu Huruf › Mutu pengenalan": counts only, never child photos. */
export default function MutuPage() {
  const navigate = useNavigate();
  const [days, setDays] = useState(7);
  const { data, isLoading } = useQuery({ queryKey: ['bh-quality', days], queryFn: () => bhApi.quality(days) });

  const checks = data?.checks ?? 0;
  const deviceBad = checks > 0 && (data?.device_share ?? 0) < DEVICE_TARGET;
  const reportBad = (data?.report_rate ?? 0) > REPORT_LIMIT;

  const openBank = (state: object) => navigate('/bh/words', { state });

  const tiles = [
    { title: 'Pengecekan', value: number(checks), note: `dalam ${days} hari`, bad: false },
    { title: 'Selesai di HP', value: percent(data?.device_share ?? 0), note: 'target ≥ 75%', bad: deviceBad },
    { title: 'Laporan "bukan itu"', value: percent(data?.report_rate ?? 0), note: 'batas 3%', bad: reportBad },
    {
      title: 'Cek server',
      value: number(checks ? Math.round(((data?.server_checks ?? 0) / checks) * 1000) : 0),
      note: 'per 1.000 pengecekan',
      bad: false,
    },
  ];

  return (
    <>
      <Text type="secondary">Berburu Huruf / Mutu pengenalan</Text>
      <Row justify="space-between" align="middle">
        <Title level={3}>Mutu pengenalan benda</Title>
        <Segmented<number>
          value={days}
          onChange={setDays}
          options={[7, 30, 90].map((d) => ({ label: `${d} hari`, value: d }))}
        />
      </Row>
      <Row gutter={[16, 16]}>
        {tiles.map((t) => (
          <Col xs={12} lg={6} key={t.title}>
            <Card loading={isLoading} data-testid={`tile-${t.title}`}>
              <Text type="secondary">{t.title}</Text>
              <Title level={2} style={{ margin: '4px 0', color: t.bad ? '#cf1322' : undefined }}>
                {t.value}
              </Title>
              <Text type={t.bad ? 'danger' : 'secondary'}>{t.note}</Text>
            </Card>
          </Col>
        ))}
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="Kata paling sering salah dikenali">
            <Table
              rowKey={(r) => `${r.actual_word_id}-${r.recognised_word_id}`}
              size="small"
              pagination={false}
              dataSource={data?.confusions ?? []}
              columns={[
                { title: 'Foto anak', dataIndex: 'actual' },
                { title: 'Dikenali sebagai', dataIndex: 'recognised' },
                { title: 'Laporan', dataIndex: 'reports' },
                {
                  title: 'Tindakan',
                  key: 'action',
                  render: (_, r) => (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => openBank({ prefill: { letter: r.actual[0].toUpperCase() } })}
                    >
                      Tinjau
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Kata yang dicari tapi belum ada di bank" extra={<Text strong>{data?.missing_total ?? 0}</Text>}>
            {(data?.missing ?? []).map((m) => (
              <Space key={m.label} style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text>
                  <Text strong>{m.label}</Text> · {number(m.children)} anak
                </Text>
                <Button
                  size="small"
                  aria-label={`Tambah ${m.label} ke bank`}
                  // The Indonesian word is typed by the content team; the
                  // label is carried over so the device maps to it.
                  onClick={() => openBank({ prefill: { model_labels: [m.label], english: m.label } })}
                >
                  Tambah ke bank
                </Button>
              </Space>
            ))}
            {!isLoading && !data?.missing.length && <Text type="secondary">Belum ada.</Text>}
          </Card>
        </Col>
      </Row>
      <Card title="Aturan pengecekan" style={{ marginTop: 16 }}>
        <Paragraph style={{ marginBottom: 0 }}>
          1. Pengenal di HP (gratis, offline) dicoba dulu; jika yakin ≥ 0,80 dan labelnya ada di bank kata, hasil
          langsung dipakai. 2. Jika ragu, foto kecil (512 px, tanpa wajah) dikirim ke model server yang hanya boleh
          memilih dari bank kata. 3. Jika keduanya ragu: anak ditanya &quot;Ini apa?&quot; dengan 3 pilihan gambar.
          Foto tidak pernah disimpan di server.
        </Paragraph>
      </Card>
    </>
  );
}
