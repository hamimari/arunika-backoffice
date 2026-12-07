import { useEffect, useState } from 'react';
import { Alert, Button, Card, Space, Tag, Typography, message } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { ppApi, type PpDecision, type PpHold } from '../../api/pp';
import { LAYER_LABELS, errorBody, errorText, reasonLabel } from './ppUtils';

const { Text, Paragraph } = Typography;

const FIELD_LABELS = { text: 'Teks petunjuk', voice: 'Rekaman suara', title: 'Judul atau nama' } as const;

/** The held recording, fetched with the admin token and played from memory. */
function HeldVoice({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let object = '';
    let gone = false;
    ppApi.holdMedia(url).then(
      (blob) => {
        if (gone) return;
        object = URL.createObjectURL(blob);
        setSrc(object);
      },
      () => {
        if (!gone) setFailed(true);
      },
    );
    return () => {
      gone = true;
      if (object) URL.revokeObjectURL(object);
    };
  }, [url]);

  if (failed) return <Alert type="error" title="Rekaman tidak bisa dimuat. Tutup lalu buka lagi." />;
  if (!src) return <Text type="secondary">Memuat rekaman…</Text>;
  return <audio controls aria-label="Rekaman yang ditahan" src={src} />;
}

export default function HoldCard({ hold }: { hold: PpHold }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [decided, setDecided] = useState<PpDecision | null>(null);
  const [busy, setBusy] = useState<PpDecision | null>(null);
  // Reading a hold is audited, so it happens only on request, once per opening,
  // and is dropped from the cache when the card closes.
  const key = ['pp-hold', hold.id];
  const detail = useQuery({
    queryKey: key,
    enabled: open && !decided,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    queryFn: () => ppApi.getHold(hold.id),
  });

  const close = () => {
    setOpen(false);
    client.removeQueries({ queryKey: key });
  };

  const decide = async (decision: PpDecision) => {
    setBusy(decision);
    try {
      await ppApi.decideHold(hold.id, decision);
      setDecided(decision);
      void client.invalidateQueries({ queryKey: ['pp-holds-count'] });
      void client.invalidateQueries({ queryKey: ['pp-stats'] });
    } catch (err) {
      message.error(errorText(err, 'Gagal menyimpan keputusan'));
      // Decided by someone else, or the share ended meanwhile.
      if (['HOLD_DECIDED', 'HOLD_NOT_FOUND'].includes(errorBody(err).code ?? '')) {
        void client.invalidateQueries({ queryKey: ['pp-holds'] });
        void client.invalidateQueries({ queryKey: ['pp-holds-count'] });
      }
    } finally {
      setBusy(null);
    }
  };

  const d = detail.data;
  const place = d && [
    d.context.position === null ? null : `Petunjuk ${d.context.position}`,
    d.context.layer === null ? null : LAYER_LABELS[d.context.layer],
    d.context.room_name,
  ].filter(Boolean).join(' · ');

  return (
    <Card size="small" data-testid={`pp-hold-${hold.id}`} style={{ marginBottom: 12 }}>
      <Space wrap>
        <Text strong>{hold.hunt_title}</Text>
        <Text type="secondary">{dayjs(hold.created_at).format('DD MMM YYYY HH.mm')}</Text>
        <Tag>{FIELD_LABELS[hold.field] ?? hold.field}</Tag>
        {hold.reasons.map((r) => (
          <Tag key={r} color="red">{reasonLabel(r)}</Tag>
        ))}
      </Space>
      {decided ? (
        <Paragraph style={{ margin: '8px 0 0' }}>
          {decided === 'hide' ? '✓ Teks disembunyikan' : '✓ Diizinkan'}
        </Paragraph>
      ) : !open ? (
        <div style={{ marginTop: 8 }}>
          <Button onClick={() => setOpen(true)}>
            {hold.field === 'voice' ? 'Dengarkan' : 'Lihat teks'}
          </Button>
        </div>
      ) : (
        <div style={{ marginTop: 8 }}>
          {/* Opening again reads again, with a fresh 10-minute voice URL. */}
          <Button type="link" style={{ padding: 0, display: 'block' }} onClick={close}>
            Tutup
          </Button>
          {detail.isLoading && <Text type="secondary">Memuat…</Text>}
          {detail.isError && (
            <Alert type="error" title={errorText(detail.error, 'Petunjuk tidak bisa dimuat')} />
          )}
          {d && (
            <>
              {place && <Text type="secondary">{place}</Text>}
              {d.text !== null && (
                // Family-typed text: rendered as text, never as markup.
                <Paragraph style={{ whiteSpace: 'pre-wrap' }}>{d.text}</Paragraph>
              )}
              {d.voice_url && (
                <div style={{ marginBottom: 8 }}>
                  <HeldVoice url={d.voice_url} />
                </div>
              )}
              <Space>
                <Button danger loading={busy === 'hide'} disabled={busy !== null} onClick={() => void decide('hide')}>
                  Sembunyikan teks
                </Button>
                <Button loading={busy === 'allow'} disabled={busy !== null} onClick={() => void decide('allow')}>
                  Izinkan
                </Button>
              </Space>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
