import { useEffect, useRef, useState } from 'react';
import type { FieldError, HurufStroke } from '../../api/huruf';
import { parsePath, samplePath, type Point } from '../../lib/svgPath';

export const TEAL = '#1F6F66';

// Shared with the Angka editors; re-exported for the Huruf pages.
export { AUTOSAVE_MS, statusGroup, urlWarning, type StatusFilter } from '../../components/content/contentUtils';

/** Indonesian text for a publish validation error. */
export function fieldErrorText(e: FieldError, upper: string): string {
  switch (e.code) {
    case 'REQUIRED':
      return 'Wajib diisi sebelum terbit';
    case 'TOO_LONG':
      return 'Terlalu panjang';
    case 'INVALID':
      return `Huruf yang disorot harus huruf ${upper}`;
    case 'NOT_FOUND':
      return 'File tidak ditemukan, unggah ulang';
    case 'WRONG_KIND':
      return 'Jenis file salah';
    case 'INVALID_URL':
      return 'URL harus lengkap dan diawali https://';
    case 'NOT_A_FILE':
      return 'Ini halaman GitHub, bukan file. Pakai tautan "Raw"';
    case 'INVALID_PATH':
      return 'Path garis tidak valid';
    case 'ORDER_INVALID':
      return 'Urutan garis harus 1, 2, 3…';
    default:
      return e.code;
  }
}

export interface Sampled {
  order: number;
  samples: Point[];
}

/** Valid strokes, sampled like the app does, in order. */
export function sampleStrokes(strokes: HurufStroke[]): Sampled[] {
  const out: Sampled[] = [];
  for (const s of [...strokes].sort((a, b) => a.order - b.order)) {
    try {
      out.push({ order: s.order, samples: samplePath(parsePath(s.path)) });
    } catch {
      // Invalid strokes are flagged in the stroke list, not drawn.
    }
  }
  return out;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Total length of a sampled stroke, in grid units. */
export function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i], pts[i - 1]);
  return len;
}

/** The point `d` grid units along `pts`, clamped to its ends. */
export function pointAlong(pts: Point[], d: number): Point {
  if (d <= 0) return pts[0];
  let left = d;
  for (let i = 1; i < pts.length; i++) {
    const seg = dist(pts[i], pts[i - 1]);
    if (seg === 0) continue;
    if (left <= seg) {
      const t = left / seg;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
      };
    }
    left -= seg;
  }
  return pts[pts.length - 1];
}

/** Gap from a stroke's number to its arrow's tail, and the arrow's length. */
export const ARROW_GAP = 22;
export const ARROW_LEN = 18;

/** Two 15-radius numbered circles just touching. */
const MARKER_SEP = 30;

/**
 * Where each stroke's number sits, as a distance along that stroke. Normally
 * 0 — the stroke's start — but letters whose strokes share a start (A's two
 * legs, B's stem and bowl) would stack their numbers into one unreadable
 * circle, so a later stroke slides its number along its own band until it
 * clears the ones already placed. The arrow follows the number.
 *
 * Mirrors `_markerShifts` in the app's tracing_canvas.dart.
 */
export function markerShifts(strokes: Sampled[]): number[] {
  const shifts: number[] = [];
  const placed: Point[] = [];
  for (const s of strokes) {
    // Never past the first part of the stroke: the number still has to read
    // as "begin here".
    const limit = Math.min(polylineLength(s.samples) * 0.4, 60);
    let shift = 0;
    for (let d = 0; d <= limit; d += 3) {
      shift = d;
      const p = pointAlong(s.samples, d);
      if (placed.every((q) => dist(p, q) >= MARKER_SEP)) break;
    }
    shifts.push(shift);
    placed.push(pointAlong(s.samples, shift));
  }
  return shifts;
}

export interface Arrow {
  /** Tail of the arrow. */
  x: number;
  y: number;
  /** Direction of travel, in degrees. */
  angle: number;
  /** Shaft length. */
  len: number;
}

/**
 * The direction arrow for a stroke, starting `from` grid units along it, so it
 * follows the number and the two read as one instruction: start here, go that
 * way. A stroke with no room after its number gets its arrow beside the band
 * at the midpoint instead.
 *
 * Mirrors `_arrow` in the app's tracing_canvas.dart.
 */
export function strokeArrow(pts: Point[], from: number): Arrow | null {
  if (pts.length < 2) return null;
  const len = polylineLength(pts);
  if (len < 8) return null;
  let tail: Point;
  let tip: Point;
  if (len >= from + ARROW_LEN) {
    tail = pointAlong(pts, from);
    tip = pointAlong(pts, from + ARROW_LEN);
  } else {
    const span = Math.min(ARROW_LEN, len);
    const a = pointAlong(pts, (len - span) / 2);
    const b = pointAlong(pts, (len + span) / 2);
    const d = dist(a, b);
    if (d === 0) return null;
    // Beside the band, so a cramped arrow doesn't cover the stroke.
    const n = { x: (-(b.y - a.y) / d) * 26, y: ((b.x - a.x) / d) * 26 };
    tail = { x: a.x + n.x, y: a.y + n.y };
    tip = { x: b.x + n.x, y: b.y + n.y };
  }
  const dx = tip.x - tail.x;
  const dy = tip.y - tail.y;
  if (dx === 0 && dy === 0) return null;
  return {
    x: tail.x,
    y: tail.y,
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    len: Math.hypot(dx, dy),
  };
}

/**
 * "Putar contoh": a dot runs along each stroke in order, 600 ms per stroke —
 * the same animation the app plays. Returns the dot position (or null) and
 * a function to start it.
 */
export function useStrokeDemo(strokes: Sampled[]) {
  const [dot, setDot] = useState<Point | null>(null);
  const frame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    },
    [],
  );
  const play = () => {
    if (strokes.length === 0) return;
    const started = performance.now();
    const step = (now: number) => {
      const t = (now - started) / 600;
      if (t >= strokes.length) {
        setDot(null);
        frame.current = null;
        return;
      }
      const s = strokes[Math.floor(t)].samples;
      setDot(s[Math.round((t % 1) * (s.length - 1))]);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  return { dot, play, playing: dot !== null };
}
