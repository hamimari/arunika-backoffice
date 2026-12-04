import { Card, Descriptions, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { reportApi } from '../../api/report';

/** Support view of a parent's report numbers. Children are numbered, never named. */
export default function ChildReportState({ userId }: { userId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-state', userId],
    queryFn: () => reportApi.userState(userId),
  });
  return (
    <Card title="Laporan anak" loading={isLoading} style={{ marginBottom: 24 }}>
      {isError && <Typography.Text type="danger">Gagal memuat.</Typography.Text>}
      {data && data.children.length === 0 && <Typography.Text type="secondary">Belum ada anak.</Typography.Text>}
      {data?.children.map((c) => (
        <Descriptions
          key={c.index}
          title={`Anak ${c.index}${c.age_years === null ? '' : ` · ${c.age_years} th`}`}
          column={2}
          size="small"
          style={{ marginBottom: 12 }}
          items={[
            {
              key: 'last',
              label: 'Aktivitas terakhir',
              children: c.last_activity_at ? dayjs(c.last_activity_at).format('DD MMM YYYY HH:mm') : 'Belum ada',
            },
            { key: 'min', label: 'Menit main minggu ini', children: c.minutes },
            { key: 'days', label: 'Hari aktif', children: c.active_days },
            { key: 'found', label: 'Benda ditemukan', children: c.found },
            { key: 'angka', label: 'Jawaban Angka', children: c.angka_answers },
          ]}
        />
      ))}
    </Card>
  );
}
