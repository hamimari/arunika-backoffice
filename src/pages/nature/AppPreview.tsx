import { Card, Space, Tag, Typography } from 'antd';
import { SAFETY_LABELS, type Clip, type SafetyLevel } from '../../api/nature';

const { Text, Title, Paragraph } = Typography;

/** The colours the app uses for the danger banner, so a reviewer sees the same
 *  weight of warning a child will see. */
const BANNER: Record<SafetyLevel, { bg: string; border: string }> = {
  ok: { bg: '#f6ffed', border: '#b7eb8f' },
  care: { bg: '#fffbe6', border: '#ffe58f' },
  no_touch: { bg: '#fff7e6', border: '#ffd591' },
  poison_eat: { bg: '#fff1f0', border: '#ffa39e' },
};

interface Props {
  childName: string;
  safetyLevel: SafetyLevel;
  safetyMessage: string;
  firstAidNote: string;
  facts: Clip[];
  talkPrompt: string;
  /** Which fact set is shown; the app picks it from the child's age. */
  ageLabel: string;
}

/**
 * What the child's screen says, in the order the app reads it out: the danger
 * banner first, then the name, then the facts. Nothing here is fetched; it is
 * the words in the editor, so a reviewer checks what will actually be said.
 */
export default function AppPreview({
  childName,
  safetyLevel,
  safetyMessage,
  firstAidNote,
  facts,
  talkPrompt,
  ageLabel,
}: Props) {
  const colours = BANNER[safetyLevel];
  const spoken = facts.filter((f) => f.text.trim());
  return (
    <Card
      size='small'
      title={`Tampilan di aplikasi (${ageLabel})`}
      style={{ maxWidth: 360 }}
    >
      <div
        style={{
          background: colours.bg,
          border: `1px solid ${colours.border}`,
          borderRadius: 8,
          padding: 12,
          marginBottom: 12,
        }}
      >
        <Text strong>{SAFETY_LABELS[safetyLevel]}</Text>
        <Paragraph style={{ marginBottom: 0 }}>
          {safetyMessage || (
            <Text type='secondary'>Pesan keamanan belum ditulis.</Text>
          )}
        </Paragraph>
        {firstAidNote && (
          <Paragraph type='secondary' style={{ marginBottom: 0, marginTop: 8 }}>
            {firstAidNote}
          </Paragraph>
        )}
      </div>
      <Title level={5} style={{ marginTop: 0 }}>
        {childName || 'Nama anak belum ditulis'}
      </Title>
      <Space direction='vertical' size={4} style={{ width: '100%' }}>
        {spoken.length === 0 && <Text type='secondary'>Belum ada fakta.</Text>}
        {spoken.map((f, i) => (
          <Text key={i}>• {f.text}</Text>
        ))}
      </Space>
      {talkPrompt && (
        <Paragraph style={{ marginTop: 12, marginBottom: 0 }}>
          <Tag color='blue'>Ngobrol</Tag> {talkPrompt}
        </Paragraph>
      )}
    </Card>
  );
}
