import type { AngkaLayout } from '../../api/angka';
import { LAYOUT_DOTS } from './angkaUtils';

/** A small picture of a layout: dots as the design draws them. */
export default function LayoutGlyph({ layout, color = '#255C9E' }: { layout: AngkaLayout; color?: string }) {
  const dots = LAYOUT_DOTS[layout] ?? LAYOUT_DOTS.scatter;
  return (
    <svg width={40} height={30} viewBox="0 0 40 30" aria-hidden="true" style={{ flexShrink: 0 }}>
      {layout === 'ten_frame' &&
        Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={1 + (i % 5) * 7}
            y={i < 5 ? 3 : 10}
            width={6}
            height={6}
            fill="none"
            stroke={color}
            strokeWidth={0.8}
          />
        ))}
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={layout === 'ten_frame' ? 2 : 3.2} fill={color} />
      ))}
    </svg>
  );
}
