import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  natureApi,
  natureErrorText,
  type MissionRow,
  type NatureSettings,
  type Thresholds,
} from '../../api/nature';
import { useCanPublish } from '../../store/authStore';
import { eur } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

const PROVIDERS = ['plantnet', 'bioclip'];
const ROUTE_GROUPS = ['plant', 'insect', 'animal', 'unknown'];

/**
 * 'Tanya Alam › Pengaturan': the kill switch, the routes, the thresholds, the
 * limits and the prices.
 *
 * The backend refuses anything that would loosen safety (a safety candidate
 * above the low threshold, a low threshold above the high one, an unknown
 * provider), so this page explains the limits rather than enforcing them
 * alone.
 */
export default function NatureSettingsPage() {
  const canApprove = useCanPublish();
  const queryClient = useQueryClient();
  const [localEdits, setLocalEdits] = useState<NatureSettings | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['nature-settings'],
    queryFn: natureApi.settings,
  });
  const { data: missions } = useQuery({
    queryKey: ['nature-missions'],
    queryFn: natureApi.missions,
  });
  // Local edits shadow the fetched settings until they are saved; a save drops
  // them so the page shows what the backend actually stored.
  const edited = localEdits ?? data ?? null;

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      natureApi.saveSettings(patch),
    onSuccess: () => {
      message.success('Pengaturan disimpan.');
      setLocalEdits(null);
      queryClient.invalidateQueries({ queryKey: ['nature-settings'] });
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const toggleMission = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      natureApi.setMissionActive(id, active),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['nature-missions'] }),
    onError: (err) => message.error(natureErrorText(err)),
  });

  if (isLoading || !edited) return <Card loading />;

  const th: Thresholds = edited.thresholds.default ?? {
    t_high: 0.7,
    t_low: 0.4,
    lead: 0.2,
    safety_candidate: 0.15,
  };
  const setTh = (patch: Partial<Thresholds>) =>
    setLocalEdits({
      ...edited,
      thresholds: { ...edited.thresholds, default: { ...th, ...patch } },
    });

  const thresholdProblem =
    th.t_low > th.t_high
      ? 'Ambang rendah tidak boleh di atas ambang tinggi.'
      : th.safety_candidate > th.t_low
        ? 'Kandidat keamanan tidak boleh di atas ambang rendah: kembaran bisa terlewat dari aturan paling ketat.'
        : '';

  return (
    <>
      <Title level={4}>Pengaturan Tanya Alam</Title>
      {!canApprove && (
        <Alert
          type='info'
          showIcon
          style={{ marginBottom: 12 }}
          message='Hanya approver atau admin yang boleh menyimpan pengaturan.'
        />
      )}

      <Card size='small' title='Saklar utama' style={{ marginBottom: 16 }}>
        <Space align='start' size={16} wrap>
          <Space direction='vertical' size={0}>
            <Text strong>Tanya Alam aktif</Text>
            <Text type='secondary'>
              Dimatikan, aplikasi menyembunyikan fiturnya.
            </Text>
          </Space>
          <Switch
            aria-label='Tanya Alam aktif'
            disabled={!canApprove}
            checked={edited.enabled}
            onChange={(v) => save.mutate({ enabled: v })}
          />
          <Divider type='vertical' style={{ height: 40 }} />
          <Space direction='vertical' size={0}>
            <Text strong>Cek wajah di server</Text>
            <Text type='secondary'>Butuh detektor wajah; standarnya mati.</Text>
          </Space>
          <Switch
            aria-label='Cek wajah di server'
            disabled={!canApprove}
            checked={edited.require_server_face_check}
            onChange={(v) => save.mutate({ require_server_face_check: v })}
          />
        </Space>
      </Card>

      <Row gutter={16}>
        <Col xs={24} lg={12}>
          <Card size='small' title='Batas harian' style={{ marginBottom: 16 }}>
            <Space direction='vertical' size={8} style={{ width: '100%' }}>
              <Text strong>Foto per anak per hari</Text>
              <InputNumber
                aria-label='Foto per anak per hari'
                min={1}
                max={500}
                disabled={!canApprove}
                value={edited.daily_limit}
                onChange={(v) =>
                  setLocalEdits({ ...edited, daily_limit: Number(v) })
                }
              />
              <Text strong>Batas per perangkat</Text>
              <InputNumber
                aria-label='Batas per perangkat'
                min={1}
                max={5000}
                disabled={!canApprove}
                value={edited.device_cap}
                onChange={(v) =>
                  setLocalEdits({ ...edited, device_cap: Number(v) })
                }
              />
              <Text strong>Peringatan biaya harian</Text>
              <InputNumber
                aria-label='Peringatan biaya harian'
                min={0}
                step={0.5}
                disabled={!canApprove}
                value={edited.cost_alert_eur}
                onChange={(v) =>
                  setLocalEdits({ ...edited, cost_alert_eur: Number(v) })
                }
              />
              <Button
                type='primary'
                disabled={!canApprove}
                loading={save.isPending}
                onClick={() =>
                  save.mutate({
                    daily_limit: edited.daily_limit,
                    device_cap: edited.device_cap,
                    cost_alert_eur: edited.cost_alert_eur,
                  })
                }
              >
                Simpan batas
              </Button>
            </Space>
          </Card>

          <Card size='small' title='Pl@ntNet' style={{ marginBottom: 16 }}>
            <Space direction='vertical' size={8} style={{ width: '100%' }}>
              <Text strong>Paket</Text>
              <Select
                aria-label='Paket Pl@ntNet'
                style={{ width: '100%' }}
                disabled={!canApprove}
                value={edited.plantnet_plan}
                onChange={(v) => setLocalEdits({ ...edited, plantnet_plan: v })}
                options={[
                  { value: 'free', label: 'Gratis (500/hari)' },
                  { value: 'pro', label: 'Pro' },
                ]}
              />
              <Text strong>Berhenti memanggil setelah (per hari)</Text>
              <InputNumber
                aria-label='Batas aman Pl@ntNet'
                min={1}
                max={1000000}
                disabled={!canApprove || edited.plantnet_plan === 'pro'}
                value={edited.plantnet_guard}
                onChange={(v) =>
                  setLocalEdits({ ...edited, plantnet_guard: Number(v) })
                }
              />
              <Paragraph type='secondary' style={{ marginBottom: 0 }}>
                Di paket gratis, panggilan berhenti sebelum kuota habis supaya
                tidak terputus di tengah hari; jawabannya jatuh ke BioCLIP atau
                templat grup.
              </Paragraph>
              <Button
                type='primary'
                disabled={!canApprove}
                loading={save.isPending}
                onClick={() =>
                  save.mutate({
                    plantnet_plan: edited.plantnet_plan,
                    plantnet_guard: edited.plantnet_guard,
                  })
                }
              >
                Simpan Pl@ntNet
              </Button>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            size='small'
            title='Ambang keyakinan'
            style={{ marginBottom: 16 }}
          >
            <Space direction='vertical' size={8} style={{ width: '100%' }}>
              {(
                [
                  ['t_high', 'Ambang tinggi (jawab langsung)'],
                  ['t_low', 'Ambang rendah (tawarkan pilihan)'],
                  ['lead', 'Jarak dengan kandidat kedua'],
                  ['safety_candidate', 'Kandidat yang ikut aturan keamanan'],
                ] as [keyof Thresholds, string][]
              ).map(([key, label]) => (
                <Space
                  key={key}
                  direction='vertical'
                  size={0}
                  style={{ width: '100%' }}
                >
                  <Text strong>{label}</Text>
                  <InputNumber
                    aria-label={label}
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!canApprove}
                    value={th[key]}
                    onChange={(v) =>
                      setTh({ [key]: Number(v) } as Partial<Thresholds>)
                    }
                  />
                </Space>
              ))}
              {thresholdProblem && (
                <Alert type='error' showIcon message={thresholdProblem} />
              )}
              <Button
                type='primary'
                disabled={!canApprove || !!thresholdProblem}
                loading={save.isPending}
                onClick={() =>
                  save.mutate({
                    thresholds: { ...edited.thresholds, default: th },
                  })
                }
              >
                Simpan ambang
              </Button>
            </Space>
          </Card>

          <Card size='small' title='Rute provider' style={{ marginBottom: 16 }}>
            <Space direction='vertical' size={8} style={{ width: '100%' }}>
              {ROUTE_GROUPS.map((g) => (
                <Row key={g} gutter={8} align='middle'>
                  <Col span={6}>
                    <Text strong>{g}</Text>
                  </Col>
                  <Col span={9}>
                    <Select
                      aria-label={`Provider utama ${g}`}
                      style={{ width: '100%' }}
                      allowClear
                      placeholder='templat saja'
                      disabled={!canApprove}
                      value={edited.routes[g]?.primary}
                      onChange={(v) =>
                        setLocalEdits({
                          ...edited,
                          routes: {
                            ...edited.routes,
                            [g]: { ...edited.routes[g], primary: v },
                          },
                        })
                      }
                      options={PROVIDERS.map((p) => ({ value: p, label: p }))}
                    />
                  </Col>
                  <Col span={9}>
                    <Select
                      aria-label={`Cadangan ${g}`}
                      style={{ width: '100%' }}
                      allowClear
                      placeholder='tanpa cadangan'
                      disabled={!canApprove}
                      value={edited.routes[g]?.fallback}
                      onChange={(v) =>
                        setLocalEdits({
                          ...edited,
                          routes: {
                            ...edited.routes,
                            [g]: { ...edited.routes[g], fallback: v },
                          },
                        })
                      }
                      options={PROVIDERS.map((p) => ({ value: p, label: p }))}
                    />
                  </Col>
                </Row>
              ))}
              <Button
                type='primary'
                disabled={!canApprove}
                loading={save.isPending}
                onClick={() => save.mutate({ routes: edited.routes })}
              >
                Simpan rute
              </Button>
            </Space>
          </Card>

          <Card
            size='small'
            title='Harga per panggilan (EUR)'
            style={{ marginBottom: 16 }}
          >
            <Space direction='vertical' size={8} style={{ width: '100%' }}>
              {PROVIDERS.map((p) => (
                <Space
                  key={p}
                  style={{ width: '100%', justifyContent: 'space-between' }}
                >
                  <Text strong>{p}</Text>
                  <InputNumber
                    aria-label={`Harga ${p}`}
                    min={0}
                    step={0.001}
                    disabled={!canApprove}
                    value={edited.prices[p] ?? 0}
                    onChange={(v) =>
                      setLocalEdits({
                        ...edited,
                        prices: { ...edited.prices, [p]: Number(v) },
                      })
                    }
                  />
                </Space>
              ))}
              <Text type='secondary'>
                Dipakai untuk laporan biaya: {eur(edited.prices.plantnet ?? 0)}{' '}
                per foto tumbuhan.
              </Text>
              <Button
                type='primary'
                disabled={!canApprove}
                loading={save.isPending}
                onClick={() => save.mutate({ prices: edited.prices })}
              >
                Simpan harga
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>

      <Card size='small' title='Misi mingguan'>
        <Table<MissionRow>
          rowKey='id'
          size='small'
          pagination={false}
          dataSource={missions ?? []}
          columns={[
            { title: 'Misi', dataIndex: 'title', key: 'title' },
            { title: 'Kode', dataIndex: 'code', key: 'code' },
            {
              title: 'Minggu ini',
              dataIndex: 'active_children',
              key: 'active_children',
              align: 'right',
            },
            {
              title: 'Selesai',
              dataIndex: 'completed',
              key: 'completed',
              align: 'right',
            },
            {
              title: 'Aktif',
              dataIndex: 'active',
              key: 'active',
              render: (active: boolean, row) =>
                canApprove ? (
                  <Switch
                    aria-label={`Aktifkan ${row.title}`}
                    checked={active}
                    loading={toggleMission.isPending}
                    onChange={(v) =>
                      toggleMission.mutate({ id: row.id, active: v })
                    }
                  />
                ) : (
                  <Tag color={active ? 'green' : 'default'}>
                    {active ? 'aktif' : 'mati'}
                  </Tag>
                ),
            },
          ]}
        />
      </Card>
    </>
  );
}
