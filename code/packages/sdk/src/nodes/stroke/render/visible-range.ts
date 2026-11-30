// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveStrokePoint } from '../types';
import { arcLengths } from './width-context';
import {
  isCovered,
  slicesOf,
  type WeaveErasureBounds,
  type WeaveErasureClipContext,
  type WeaveErasureHole,
} from './erasure';

type XY = { x: number; y: number };

/**
 * A place on the line of a stroke where it was cut in two, in the space of the
 * stroke node. It lies where the erased area covered the whole width of the
 * stroke, so nothing of the stroke shows there.
 */
export type WeaveStrokeCut = {
  x: number;
  y: number;
  /**
   * How far along the line the place is, from 0 to 1. It only tells apart the
   * places of a line that crosses itself.
   */
  at: number;
};

/**
 * The part of the line of a stroke that a piece of it shows, from one cut to
 * the other. A missing `start` is the start of the line, a missing `end` its
 * end.
 */
export type WeaveStrokeVisibleRange = {
  start?: WeaveStrokeCut;
  end?: WeaveStrokeCut;
};

/** The centerline of a stroke and the half-width at each of its points. */
export type WeaveRenderedLine = {
  centerline: WeaveStrokePoint[];
  halfWidths: number[];
};

const isNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/** The cut as saved, `undefined` when there is none, `false` when it is not well formed. */
function readCut(raw: unknown): WeaveStrokeCut | undefined | false {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object') return false;

  const cut = raw as Record<string, unknown>;
  const at = cut['at'];
  return isNumber(cut['x']) &&
    isNumber(cut['y']) &&
    isNumber(at) &&
    at >= 0 &&
    at <= 1
    ? (raw as WeaveStrokeCut)
    : false;
}

const rangeCache = new WeakMap<object, WeaveStrokeVisibleRange | null>();

/**
 * The visible range of a stroke as it was saved, or null when it has none or it
 * is not well formed: what another client or an older release saved must never
 * make a stroke fail to draw. A range that passes is returned as it is.
 */
export function readVisibleRange(raw: unknown): WeaveStrokeVisibleRange | null {
  if (typeof raw !== 'object' || raw === null) return null;

  const cached = rangeCache.get(raw);
  if (cached !== undefined) return cached;

  const saved = raw as Record<string, unknown>;
  const start = readCut(saved['start']);
  const end = readCut(saved['end']);
  const range =
    start === false || end === false || (!start && !end)
      ? null
      : (raw as WeaveStrokeVisibleRange);

  rangeCache.set(raw, range);
  return range;
}

function projectOnto(p: XY, a: XY, b: XY): { d: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l
    ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l))
    : 0;
  return { d: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)), t };
}

/**
 * How far along a line, in arc length, a cut is. The cut is a place of the
 * line, so it is the nearest point of the line. Where the line crosses itself
 * there are several, and the one `at` points to is taken. `tolerance` is how
 * far from the nearest a place may be to count as the same place.
 */
export function arcOfCut(
  centerline: XY[],
  arcs: number[],
  cut: WeaveStrokeCut,
  tolerance: number
): number {
  const found: { d: number; s: number }[] = [];
  let nearest = Infinity;
  for (let j = 0; j < centerline.length - 1; j++) {
    const { d, t } = projectOnto(cut, centerline[j], centerline[j + 1]);
    nearest = Math.min(nearest, d);
    found.push({ d, s: arcs[j] + (arcs[j + 1] - arcs[j]) * t });
  }

  // the places that are as near as the nearest, in groups of neighbours
  const groups: { from: number; to: number; best: { d: number; s: number } }[] =
    [];
  for (const f of found) {
    if (f.d > nearest + tolerance) continue;
    const last = groups.at(-1);
    if (last && f.s - last.to <= 4 * tolerance) {
      last.to = f.s;
      if (f.d < last.best.d) last.best = f;
    } else {
      groups.push({ from: f.s, to: f.s, best: f });
    }
  }

  if (groups.length === 0) return 0;

  const hint = cut.at * arcs.at(-1)!;
  const gap = (g: { from: number; to: number }) =>
    hint < g.from ? g.from - hint : Math.max(0, hint - g.to);

  let chosen = groups[0];
  for (const g of groups) if (gap(g) < gap(chosen)) chosen = g;
  return chosen.best.s;
}

/** Where along a line an arc length falls: the span it is in and how far in. */
function locate(arcs: number[], s: number): { j: number; t: number } {
  let lo = 0;
  let hi = arcs.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arcs[mid] <= s) lo = mid;
    else hi = mid - 1;
  }
  const span = arcs[lo + 1] - arcs[lo];
  return {
    j: lo,
    t: span > 0 ? Math.min(1, Math.max(0, (s - arcs[lo]) / span)) : 0,
  };
}

/**
 * A range after the stroke it belongs to was scaled by `sx` and `sy`, as the
 * points of the stroke are when it is resized: each cut stays on the line.
 */
export function scaleRange(
  range: WeaveStrokeVisibleRange,
  sx: number,
  sy: number
): WeaveStrokeVisibleRange {
  const cut = (c: WeaveStrokeCut): WeaveStrokeCut => ({
    x: c.x * sx,
    y: c.y * sy,
    at: c.at,
  });
  return {
    ...(range.start ? { start: cut(range.start) } : {}),
    ...(range.end ? { end: cut(range.end) } : {}),
  };
}

/** The part of a line between two arc lengths, with the line itself when it is all of it. */
export function sliceLine(
  line: WeaveRenderedLine,
  arcs: number[],
  from: number,
  to: number
): WeaveRenderedLine {
  if (from <= 0 && to >= arcs.at(-1)!) return line;

  const { centerline, halfWidths } = line;
  const at = (s: number) => {
    const { j, t } = locate(arcs, s);
    const a = centerline[j];
    const b = centerline[j + 1];
    return {
      p: {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        pressure: a.pressure + (b.pressure - a.pressure) * t,
      },
      h: halfWidths[j] + (halfWidths[j + 1] - halfWidths[j]) * t,
    };
  };

  const first = at(from);
  const last = at(to);
  const points = [first.p];
  const widths = [first.h];
  for (let i = 0; i < centerline.length; i++) {
    if (arcs[i] > from && arcs[i] < to) {
      points.push(centerline[i]);
      widths.push(halfWidths[i]);
    }
  }
  points.push(last.p);
  widths.push(last.h);
  return { centerline: points, halfWidths: widths };
}

/** The part of the line of a stroke that a piece of it shows. */
export type WeaveVisibleWindow = {
  /** The line between the cuts: all of it for a stroke that is not a piece. */
  line: WeaveRenderedLine;
  /** Arc length of the whole line where the window starts and where it ends. */
  from: number;
  to: number;
  /** Arc length of the whole line. */
  total: number;
  /** Whether the window is less than the whole line. */
  restricted: boolean;
  /** The cuts at its ends, as planes that a piece may not cross. */
  planes: WeaveCutPlane[];
};

/** The plane of a cut at arc length `s`, facing `sign` along the line. */
function planeAt(
  line: WeaveRenderedLine,
  arcs: number[],
  s: number,
  sign: 1 | -1
): WeaveCutPlane | null {
  const { centerline } = line;
  const { j, t } = locate(arcs, s);
  const a = centerline[j];
  const b = centerline[j + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (Number.isNaN(length) || length <= 1e-9) return null;
  return {
    x: a.x + dx * t,
    y: a.y + dy * t,
    nx: (sign * dx) / length + 0,
    ny: (sign * dy) / length + 0,
  };
}

/**
 * The window of a rendered line that a range shows. A range that does not fit
 * the line (it was saved for another one) shows all of it.
 */
export function windowOf(
  line: WeaveRenderedLine,
  range: WeaveStrokeVisibleRange | null,
  tolerance: number
): WeaveVisibleWindow {
  const arcs = arcLengths(line.centerline);
  const total = arcs.at(-1) ?? 0;
  const whole: WeaveVisibleWindow = {
    line,
    from: 0,
    to: total,
    total,
    restricted: false,
    planes: [],
  };
  if (!range || line.centerline.length < 2 || Number.isNaN(total) || total <= 0)
    return whole;

  const { centerline } = line;
  const from = range.start
    ? arcOfCut(centerline, arcs, range.start, tolerance)
    : 0;
  const to = range.end
    ? arcOfCut(centerline, arcs, range.end, tolerance)
    : total;
  if (Number.isNaN(to - from) || to - from <= 1e-9) return whole;

  const planes: WeaveCutPlane[] = [];
  const start = range.start ? planeAt(line, arcs, from, 1) : null;
  const end = range.end ? planeAt(line, arcs, to, -1) : null;
  if (start) planes.push(start);
  if (end) planes.push(end);

  return {
    line: sliceLine(line, arcs, from, to),
    from,
    to,
    total,
    restricted: true,
    planes,
  };
}

/** A cut of a piece, as a plane, and the side of it the piece may draw on. */
export type WeaveCutPlane = { x: number; y: number; nx: number; ny: number };

/**
 * Where a piece may draw: a polygon for each step of its line and for each of
 * its vertices, all wound the same way, so that filled together they are their
 * union, and a little wider than the ink.
 */
export type WeaveKeepRegion = { polygons: number[][] };

export function keepRegionBounds({
  polygons,
}: WeaveKeepRegion): WeaveErasureBounds | null {
  let x = Infinity;
  let y = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i += 2) {
      x = Math.min(x, polygon[i]);
      y = Math.min(y, polygon[i + 1]);
      right = Math.max(right, polygon[i]);
      bottom = Math.max(bottom, polygon[i + 1]);
    }
  }
  return polygons.length
    ? { x, y, width: right - x, height: bottom - y }
    : null;
}

/**
 * The vertices of a line that keep it within `tolerance`, in position and in
 * width, so that a polygon through them covers all of it.
 */
function simplifyLine(line: WeaveRenderedLine, tolerance: number): number[] {
  const { centerline, halfWidths } = line;
  const n = centerline.length;
  const keep = new Array<boolean>(n).fill(false);
  keep[0] = true;
  keep[n - 1] = true;
  const stack: [number, number][] = [[0, n - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    const a = centerline[first];
    const b = centerline[last];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = dx * dx + dy * dy;

    let worst = -1;
    let worstAt = first;
    for (let i = first + 1; i < last; i++) {
      const p = centerline[i];
      const t = l
        ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l))
        : 0;
      const off = Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
      const wide = Math.abs(
        halfWidths[i] -
          (halfWidths[first] + (halfWidths[last] - halfWidths[first]) * t)
      );
      const d = Math.max(off, wide);
      if (d > worst) {
        worst = d;
        worstAt = i;
      }
    }
    if (worst > tolerance) {
      keep[worstAt] = true;
      stack.push([first, worstAt], [worstAt, last]);
    }
  }

  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}

/** How many sides the disc of a vertex of the region has. */
const DISC_SIDES = 32;

/** A disc as a polygon, wound the same way as the polygons of the region. */
function discOf(x: number, y: number, r: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < DISC_SIDES; i++) {
    const a = (2 * Math.PI * i) / DISC_SIDES;
    out.push(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  return out;
}

/** The part of a convex polygon on the side of a cut that a piece may draw on. */
function onSideOf(poly: number[], plane: WeaveCutPlane): number[] {
  const n = poly.length / 2;
  const side = (i: number) =>
    (poly[2 * i] - plane.x) * plane.nx + (poly[2 * i + 1] - plane.y) * plane.ny;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const si = side(i);
    const sj = side(j);
    if (si >= 0) out.push(poly[2 * i], poly[2 * i + 1]);
    if (si >= 0 !== sj >= 0) {
      const t = si / (si - sj);
      out.push(
        poly[2 * i] + (poly[2 * j] - poly[2 * i]) * t,
        poly[2 * i + 1] + (poly[2 * j + 1] - poly[2 * i + 1]) * t
      );
    }
  }
  return out;
}

/**
 * Where a piece may draw, for the window of its line. `planes` are the cuts at
 * its ends: only the round ends and joins close to a cut are trimmed by it, so
 * that nothing else of the stroke is. `margin` is how far beyond the ink the
 * region reaches and `tolerance` how closely the line is followed; both are in
 * the units of the node.
 */
export function keepRegionOf(
  line: WeaveRenderedLine,
  planes: WeaveCutPlane[],
  margin: number,
  tolerance: number
): WeaveKeepRegion {
  const kept = simplifyLine(line, tolerance);
  const v = kept.map((i) => ({
    x: line.centerline[i].x,
    y: line.centerline[i].y,
    r: line.halfWidths[i] + margin,
  }));

  const polygons: number[][] = [];
  for (let k = 0; k < v.length - 1; k++) {
    const a = v[k];
    const b = v[k + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1e-9) continue;
    const nx = -(b.y - a.y) / length;
    const ny = (b.x - a.x) / length;
    polygons.push([
      a.x - nx * a.r,
      a.y - ny * a.r,
      b.x - nx * b.r,
      b.y - ny * b.r,
      b.x + nx * b.r,
      b.y + ny * b.r,
      a.x + nx * a.r,
      a.y + ny * a.r,
    ]);
  }

  for (const p of v) {
    let disc = discOf(p.x, p.y, p.r);
    for (const plane of planes) {
      if (Math.hypot(p.x - plane.x, p.y - plane.y) <= p.r) {
        disc = onSideOf(disc, plane);
      }
    }
    if (disc.length >= 6) polygons.push(disc);
  }

  return { polygons };
}

/**
 * Narrows the clip of the context to where a piece may draw. The caller saves
 * the context before and restores it after.
 */
export function clipToKeepRegion(
  ctx: WeaveErasureClipContext,
  region: WeaveKeepRegion
): void {
  ctx.beginPath();
  for (const polygon of region.polygons) {
    ctx.moveTo(polygon[0], polygon[1]);
    for (let i = 2; i < polygon.length; i += 2) {
      ctx.lineTo(polygon[i], polygon[i + 1]);
    }
    ctx.closePath();
  }
  ctx.clip();
}

/** What an erase makes of the stretch of a line that a stroke shows. */
export type WeavePiecePlan = {
  /** How many separate stretches of the line still show, even tiny ones. */
  runs: number;
  /**
   * The range of each piece that is kept, in the order of the line. A stretch
   * shorter than a pixel along the line is not kept.
   */
  pieces: WeaveStrokeVisibleRange[];
};

const round = (v: number, decimals: number) => {
  const k = 10 ** decimals;
  return Math.round(v * k) / k;
};

/**
 * The separate stretches that show of the window of a stroke once `holes` are
 * out, and the range of the piece each one becomes. Two stretches are apart
 * where the holes cover the whole width of the stroke; the cut between them is
 * in the middle of that gap. `resolution` is how closely the width is checked,
 * half a screen pixel in the units of the node, and `current` the range the
 * stroke has now.
 */
export function planPieces(
  visible: WeaveVisibleWindow,
  holes: WeaveErasureHole[],
  resolution: number,
  current: WeaveStrokeVisibleRange | null
): WeavePiecePlan {
  if (visible.line.centerline.length === 0) return { runs: 0, pieces: [] };

  const slices = slicesOf(visible.line, 2 * resolution);
  const runs: { first: number; last: number }[] = [];
  slices.forEach((slice, i) => {
    if (isCovered(slice, holes, resolution)) return;
    const run = runs.at(-1);
    if (run?.last === i - 1) run.last = i;
    else runs.push({ first: i, last: i });
  });

  if (runs.length === 0) return { runs: 0, pieces: [] };
  if (runs.length === 1) return { runs: 1, pieces: [{ ...current }] };

  const cutAt = (i: number): WeaveStrokeCut => ({
    x: round(slices[i].x, 3),
    y: round(slices[i].y, 3),
    at: round((visible.from + slices[i].s) / visible.total, 6),
  });
  const cuts = runs
    .slice(1)
    .map((run, k) => cutAt(Math.floor((runs[k].last + run.first) / 2)));

  const pieces: WeaveStrokeVisibleRange[] = [];
  runs.forEach((run, k) => {
    // under a pixel of the line: the ink of a hair, which is not a piece
    if (run.first === run.last) return;

    const start = k > 0 ? cuts[k - 1] : current?.start;
    const end = k < runs.length - 1 ? cuts[k] : current?.end;
    pieces.push({ ...(start ? { start } : {}), ...(end ? { end } : {}) });
  });
  return { runs: runs.length, pieces };
}
