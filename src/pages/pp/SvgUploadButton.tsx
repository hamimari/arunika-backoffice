import { useRef, useState } from 'react';
import { Button, Typography } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import type { PpSvgUpload } from '../../api/pp';
import { errorBody, errorText, svgFileError, svgReasonText } from './ppUtils';

interface Props {
  label: string;
  maxBytes: number;
  upload: (file: File) => Promise<PpSvgUpload>;
  onUploaded: () => void;
}

/** Sends an SVG; a refusal is explained and the old art stays. */
export default function SvgUploadButton({ label, maxBytes, upload, onUploaded }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (file: File) => {
    const invalid = svgFileError(file, maxBytes);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      await upload(file);
      onUploaded();
    } catch (err) {
      const { code, reason } = errorBody(err);
      setError(
        code === 'SVG_INVALID' && reason
          ? svgReasonText(reason)
          : errorText(err, 'Gagal mengunggah SVG, coba lagi'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Button icon={<UploadOutlined />} loading={busy} onClick={() => input.current?.click()}>
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".svg,image/svg+xml"
        aria-label={label}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void send(file);
          e.target.value = '';
        }}
      />
      {error && (
        <Typography.Text type="danger" role="alert" style={{ display: 'block', marginTop: 4 }}>
          {error}
        </Typography.Text>
      )}
    </div>
  );
}
