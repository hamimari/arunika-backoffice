import { useMemo } from 'react';
import type { HurufStroke } from '../../api/huruf';
import { GRID, type Point } from '../../lib/svgPath';
import {
  ARROW_GAP,
  TEAL,
  markerShifts,
  pointAlong,
  sampleStrokes,
  strokeArrow,
} from './hurufUtils';

const BAND = '#E9E0D6';
const INK = '#C85A1A';

const toD = (pts: Point[]) =>
  pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

interface Props {
  strokes: HurufStroke[];
  /** Animated demo dot position. */
  dot?: Point | null;
  /** Index (in display order) of a stroke to highlight in the editor. */
  activeIndex?: number;
  /** Shows the 300 grid lines (editor), not just writing lines (app). */
  showGrid?: boolean;
  className?: string;
  /** Extra SVG children drawn on top (e.g. a line being drawn). */
  children?: React.ReactNode;
  svgRef?: React.Ref<SVGSVGElement>;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
}

/** The tracing guide as the app draws it: bands with dotted centre lines,
 *  numbered start points and direction arrows, on the 300 × 300 grid. */
export default function TracingGuide({
  strokes,
  dot,
  activeIndex,
  showGrid,
  children,
  svgRef,
  ...pointer
}: Props) {
  const sampled = useMemo(() => sampleStrokes(strokes), [strokes]);
  const shifts = useMemo(() => markerShifts(sampled), [sampled]);
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${GRID} ${GRID}`}
      role="img"
      aria-label="Garis panduan tebalkan"
      style={{ width: '100%', display: 'block', touchAction: 'none' }}
      {...pointer}
    >
      <rect width={GRID} height={GRID} rx={14} fill="#FAF6F1" />
      {showGrid &&
        Array.from({ length: 11 }, (_, i) => i * 30).map((v) => (
          <g key={v} stroke="#EFE8DF" strokeWidth={1}>
            <line x1={v} y1={0} x2={v} y2={GRID} />
            <line x1={0} y1={v} x2={GRID} y2={v} />
          </g>
        ))}
      <g stroke="#E2DAD0" strokeWidth={1.5}>
        <line x1={10} y1={30} x2={290} y2={30} />
        <line x1={10} y1={150} x2={290} y2={150} strokeDasharray="5 5" />
        <line x1={10} y1={260} x2={290} y2={260} />
      </g>
      {sampled.map((s) => (
        <path
          key={`band-${s.order}`}
          d={toD(s.samples)}
          fill="none"
          stroke={BAND}
          strokeWidth={34}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {sampled.map((s, i) => (
        <path
          key={`line-${s.order}`}
          d={toD(s.samples)}
          fill="none"
          stroke={i === activeIndex ? INK : '#9C9389'}
          strokeWidth={i === activeIndex ? 4 : 2.5}
          strokeDasharray={i === activeIndex ? undefined : '1 9'}
          strokeLinecap="round"
        />
      ))}
      {sampled.map((s, i) => {
        const a = strokeArrow(s.samples, shifts[i] + ARROW_GAP);
        if (!a) return null;
        return (
          <g
            key={`arrow-${s.order}`}
            transform={`translate(${a.x} ${a.y}) rotate(${a.angle})`}
            stroke={TEAL}
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          >
            <path
              d={`M0 0 L${a.len.toFixed(1)} 0 M${(a.len - 7).toFixed(1)} -6 L${a.len.toFixed(
                1,
              )} 0 L${(a.len - 7).toFixed(1)} 6`}
            />
          </g>
        );
      })}
      {sampled.map((s, i) => {
        const at = pointAlong(s.samples, shifts[i]);
        const active = i === activeIndex;
        return (
          <g key={`marker-${s.order}`}>
            {active && (
              <circle
                cx={at.x}
                cy={at.y}
                r={18}
                fill="none"
                stroke={TEAL}
                strokeOpacity={0.3}
                strokeWidth={3}
              />
            )}
            <circle cx={at.x} cy={at.y} r={active ? 15 : 12} fill={TEAL} />
            <text x={at.x} y={at.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#fff">
              {s.order}
            </text>
          </g>
        );
      })}
      {dot && <circle cx={dot.x} cy={dot.y} r={12} fill="#fff" stroke={INK} strokeWidth={4} />}
      {children}
    </svg>
  );
}
