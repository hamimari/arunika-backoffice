import { useRef, useState } from 'react';
import { Button, Input, Space, Tooltip, Typography } from 'antd';
import {
  PauseCircleOutlined,
  PlayCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { MAX_FACT_CHARS, type Clip } from '../../api/nature';
import { clipWarning } from './natureUtils';

const { Text } = Typography;

interface Props {
  label: string;
  clip: Clip;
  onChange: (clip: Clip) => void;
  /** The longest the text may be; a fact is 90 characters. */
  maxChars?: number;
  textArea?: boolean;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * One line a child hears, with the recording that reads it.
 *
 * The play button is hidden when the recording cannot be played — no URL, or
 * the text was edited after it was recorded. That is the same rule the app
 * follows, so what a reviewer can hear here is what a child can hear there.
 */
export default function ClipField({
  label,
  clip,
  onChange,
  maxChars,
  textArea,
  placeholder,
  disabled,
}: Props) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const warning = clipWarning(clip);
  const playable = !!clip.url && !clip.stale;
  const limit = maxChars ?? MAX_FACT_CHARS;
  const length = clip.text.length;

  const toggle = () => {
    if (!audio.current) {
      audio.current = new Audio(clip.url);
      audio.current.onended = () => setPlaying(false);
      audio.current.onerror = () => setPlaying(false);
    }
    if (playing) {
      audio.current.pause();
      setPlaying(false);
      return;
    }
    audio.current.src = clip.url;
    void audio.current.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  };

  return (
    <Space
      direction='vertical'
      size={2}
      style={{ width: '100%', marginBottom: 12 }}
    >
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Text strong>{label}</Text>
        <Text type={length > limit ? 'danger' : 'secondary'}>
          {length}/{limit}
        </Text>
      </Space>
      {textArea ? (
        <Input.TextArea
          aria-label={label}
          value={clip.text}
          placeholder={placeholder}
          disabled={disabled}
          autoSize={{ minRows: 2, maxRows: 4 }}
          onChange={(e) => onChange({ ...clip, text: e.target.value })}
          status={length > limit ? 'error' : undefined}
        />
      ) : (
        <Input
          aria-label={label}
          value={clip.text}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onChange({ ...clip, text: e.target.value })}
          status={length > limit ? 'error' : undefined}
        />
      )}
      <Space.Compact style={{ width: '100%' }}>
        <Input
          aria-label={`${label} — URL rekaman`}
          value={clip.url}
          placeholder='https://cdn.../rekaman.mp3'
          disabled={disabled}
          onChange={(e) => onChange({ ...clip, url: e.target.value })}
        />
        {playable && (
          <Tooltip title='Dengar rekaman'>
            <Button
              aria-label={`Dengar ${label}`}
              icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={toggle}
            />
          </Tooltip>
        )}
      </Space.Compact>
      {warning && (
        <Text type='warning'>
          <WarningOutlined /> {warning}
        </Text>
      )}
    </Space>
  );
}
