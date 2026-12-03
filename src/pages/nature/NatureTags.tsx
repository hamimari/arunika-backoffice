import { Tag, Tooltip } from 'antd';
import {
  SAFETY_LABELS,
  type SafetyLevel,
  type SpeciesStatus,
} from '../../api/nature';

/** Colours rise with the danger, so a reviewer sees the severe ones first. */
const SAFETY_COLOURS: Record<SafetyLevel, string> = {
  ok: 'green',
  care: 'gold',
  no_touch: 'orange',
  poison_eat: 'red',
};

export function SafetyTag({ level, neverSafe }: { level: SafetyLevel; neverSafe?: boolean }) {
  const tag = <Tag color={SAFETY_COLOURS[level]}>{SAFETY_LABELS[level]}</Tag>;
  if (!neverSafe) return tag;
  return (
    <>
      {tag}
      <Tooltip title="Grup ini tidak pernah aman untuk dipegang atau dimakan, apa pun jawaban providernya.">
        <Tag color="volcano">selalu bahaya</Tag>
      </Tooltip>
    </>
  );
}

const STATUS_LABELS: Record<SpeciesStatus, { text: string; color: string }> = {
  draft: { text: 'Draf', color: 'default' },
  in_review: { text: 'Menunggu review', color: 'processing' },
  live: { text: 'Tayang', color: 'green' },
};

export function SpeciesStatusTag({ status, pending }: { status: SpeciesStatus; pending?: boolean }) {
  const s = STATUS_LABELS[status];
  return (
    <>
      <Tag color={s.color}>{s.text}</Tag>
      {pending && status === 'live' && (
        <Tooltip title="Versi baru menunggu approver. Anak-anak masih mendengar versi yang sudah disetujui.">
          <Tag color="processing">ada perubahan</Tag>
        </Tooltip>
      )}
    </>
  );
}
