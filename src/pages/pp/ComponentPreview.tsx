import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { mediaUrl } from '../../api/client';

interface Props {
  url: string | null;
  name: string;
  /** Footprint in grid cells; draws the art on a grid of that size. */
  cells?: { w: number; h: number };
  size?: number;
}

/**
 * Art of a component or base. Uploaded SVG is only ever shown through <img>,
 * where scripts and external references never run: it is never put in the DOM.
 */
export default function ComponentPreview({ url, name, cells, size = 56 }: Props) {
  const src = url ? mediaUrl(url) : '';
  const art = useQuery({
    queryKey: ['pp-svg', src],
    enabled: src !== '',
    staleTime: Infinity,
    retry: false,
    // A bare request: the media host must not receive the admin token. A data
    // URL, unlike a blob URL, does not run in this origin if opened directly.
    queryFn: () =>
      axios
        .get<string>(src, { responseType: 'text' })
        .then((r) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.data)}`),
  });
  const columns = cells?.w ?? 1;
  const rows = cells?.h ?? 1;
  const cell = size / Math.max(columns, rows);

  return (
    <span
      data-testid={cells ? 'pp-grid-preview' : undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: cells ? columns * cell : size,
        height: cells ? rows * cell : size,
        borderRadius: 8,
        background: '#F6F3EF',
        backgroundImage: cells
          ? 'linear-gradient(#ECE5DD 1px, transparent 1px), linear-gradient(90deg, #ECE5DD 1px, transparent 1px)'
          : undefined,
        backgroundSize: cells ? `${cell}px ${cell}px` : undefined,
      }}
    >
      {src !== '' && !art.isLoading ? (
        <img
          // If the media host refuses the cross-origin read, <img> can still
          // load the public file itself.
          src={art.data ?? src}
          alt={`Gambar ${name}`}
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      ) : (
        <span style={{ fontSize: 10, color: '#8A8078', textAlign: 'center' }}>
          {src === '' ? 'Belum ada gambar' : '…'}
        </span>
      )}
    </span>
  );
}
