import { Button, Card, Descriptions, Modal, Typography, message } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { momenApi } from '../../api/momen';
import { deviceName, deviceStatusText, driveText, formatWib } from '../momen/momenUtils';

const { Text } = Typography;

/** Support view of a parent's Momen state. Counts and statuses only: children are
 *  numbered, never named, and no moment content is reachable from here. */
export default function MomenStateCard({ userId }: { userId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['momen-state', userId],
    queryFn: () => momenApi.state(userId),
  });

  const resync = (id: string, name: string) =>
    Modal.confirm({
      title: `Minta ${name} sinkron ulang?`,
      content: 'HP akan menyinkronkan ulang semua catatan pada sinkron berikutnya.',
      okText: 'Minta sinkron ulang',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await momenApi.requestResync(userId, id);
          message.success('Permintaan sinkron ulang dikirim');
        } catch {
          message.error('Gagal meminta sinkron ulang');
        }
      },
    });

  const guide = async () => {
    try {
      await momenApi.sendDriveGuide(userId);
      message.success('Panduan sambung Drive dikirim');
    } catch (e) {
      const status = (e as { response?: { status?: number } }).response?.status;
      message.error(status === 409 ? 'Panduan sudah dikirim dalam 24 jam terakhir' : 'Gagal mengirim panduan');
    }
  };

  return (
    <Card title="Momen" loading={isLoading} style={{ marginBottom: 24 }}>
      {isError && <Text type="danger">Gagal memuat.</Text>}
      {data && !data.uses_momen && <Text type="secondary">Belum memakai Momen</Text>}
      {data?.uses_momen && (
        <>
          <Descriptions
            column={1}
            size="small"
            items={[
              {
                key: 'moments',
                label: `Momen ${data.children.map((c) => `Anak ${c.index}`).join(' / ')}`.trim(),
                children: data.children.map((c) => c.moments).join(' / ') || '0',
              },
              { key: 'letters', label: 'Surat tersegel', children: data.letters_sealed },
              { key: 'drive', label: 'Google Drive', children: driveText(data.drive) },
              ...data.devices.map((d) => ({
                key: d.id,
                label: deviceName(d),
                children: deviceStatusText(d),
              })),
              { key: 'last', label: 'Sinkron terakhir', children: formatWib(data.last_sync_at) },
            ]}
          />
          <Text type="secondary" style={{ display: 'block', margin: '8px 0 12px' }}>
            Tim hanya melihat hitungan dan status. Judul, catatan, foto, suara, dan surat tidak bisa dibuka dari backoffice.
          </Text>
          {data.devices
            .filter((d) => d.status === 'trusted')
            .map((d) => (
              <Button key={d.id} style={{ marginRight: 8 }} onClick={() => resync(d.id, deviceName(d))}>
                Minta {deviceName(d)} sinkron ulang
              </Button>
            ))}
          <Button onClick={() => void guide()}>Kirim panduan sambung Drive</Button>
        </>
      )}
    </Card>
  );
}
