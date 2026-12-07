import { Alert, Button, Space, Tag, Tooltip, message } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { playSyncApi } from '../api/admin';
import type { PlaySync, PlaySyncStatus } from '../api/admin';
import { PLAY_SYNC_LABELS } from '../utils/playSync';

const COLORS: Record<PlaySyncStatus, string> = {
  NOT_MAPPED: 'default',
  PENDING: 'blue',
  SYNCED: 'green',
  MISMATCH: 'orange',
  FAILED: 'red',
};

const rupiah = (v: number) => `Rp ${v.toLocaleString('id-ID')}`;

/** Google Play sync badge with "Sync ulang". Renders nothing when not synced at all. */
export function PlaySyncCell({
  item,
  kind,
  id,
  queryKey,
}: {
  item: PlaySync;
  kind: 'products' | 'packages';
  id: string;
  queryKey: string[];
}) {
  const queryClient = useQueryClient();
  const retry = useMutation({
    mutationFn: () => playSyncApi.retry(kind, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      message.error(msg || 'Sync ke Google Play gagal');
    },
  });

  const status = item.play_sync_status;
  if (!status || status === 'NOT_MAPPED') return null;

  const tag = <Tag color={COLORS[status]}>{PLAY_SYNC_LABELS[status]}</Tag>;
  return (
    <Space size={4}>
      {item.play_sync_error ? <Tooltip title={item.play_sync_error}>{tag}</Tooltip> : tag}
      <Button size="small" loading={retry.isPending} onClick={() => retry.mutate()}>
        Sync ulang
      </Button>
    </Space>
  );
}

/** What Google Play charges, and the mismatch warning, under a price field. */
export function PlayPriceInfo({
  item,
  onUsePlayPrice,
  canUse = () => true,
}: {
  item: PlaySync & { price_idr: number };
  onUsePlayPrice: (priceIdr: number) => void;
  /** False when the backoffice can't save Google's amount as a price. */
  canUse?: (priceIdr: number) => boolean;
}) {
  const net = item.play_price_net_idr;
  const gross = item.play_price_gross_idr;
  if (net == null || gross == null) return null;

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ color: '#888' }}>
        Harga ke Google Play: {rupiah(net)} + PPN {rupiah(gross - net)} = {rupiah(gross)}
      </div>
      {item.play_sync_status === 'SYNCED' && gross < item.price_idr && (
        <div style={{ color: '#888' }}>
          Pembulatan Google membuat pembeli membayar {rupiah(item.price_idr - gross)} lebih murah.
        </div>
      )}
      {item.play_sync_status === 'MISMATCH' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 8 }}
          message={`Google Play akan menagih ${rupiah(gross)}`}
          description={
            canUse(gross) ? (
              <Button size="small" onClick={() => onUsePlayPrice(gross)}>
                Pakai harga {rupiah(gross)}
              </Button>
            ) : (
              'Jumlah ini bukan kelipatan Rp 1.000, jadi tidak bisa dipakai sebagai harga. Pilih harga lain, atau samakan harga di Play Console lalu Sync ulang.'
            )
          }
        />
      )}
    </div>
  );
}
