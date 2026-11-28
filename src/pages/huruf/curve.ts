import type { Point } from '../../lib/svgPath';

/** A curve being shaped in the editor, before it is saved as a stroke. */
export interface Curve {
  start: Point;
  c1: Point;
  c2: Point;
  end: Point;
}

export type CurvePoint = keyof Curve;

/** How close (grid units) a press must be to grab a point. */
const GRAB_RADIUS = 18;

const between = (a: Point, b: Point, t: number): Point => ({
  x: Math.round(a.x + (b.x - a.x) * t),
  y: Math.round(a.y + (b.y - a.y) * t),
});

/** A straight curve from [start] to [end], ready to be bent. */
export const newCurve = (start: Point, end: Point): Curve => ({
  start,
  c1: between(start, end, 1 / 3),
  c2: between(start, end, 2 / 3),
  end,
});

/** The point under a press: the nearest one in reach, handles winning ties. */
export function grabPoint(curve: Curve, at: Point): CurvePoint | null {
  let best: CurvePoint | null = null;
  let bestDistance = GRAB_RADIUS;
  for (const key of ['c1', 'c2', 'start', 'end'] as const) {
    const d = Math.hypot(curve[key].x - at.x, curve[key].y - at.y);
    if (d < bestDistance || (best === null && d === bestDistance)) {
      best = key;
      bestDistance = d;
    }
  }
  return best;
}

export const curvePath = ({ start, c1, c2, end }: Curve) =>
  `M${start.x} ${start.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`;
