// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

import { describe, it, expect } from 'vitest';
import { createCanvas } from 'canvas';
import type { WeaveStrokePoint } from '../../types';
import { holesOf, holesOfAll, type WeaveStrokeErasure } from '../erasure';
import {
  arcOfCut,
  clipToKeepRegion,
  keepRegionOf,
  planPieces,
  readVisibleRange,
  sliceLine,
  windowOf,
  type WeaveRenderedLine,
} from '../visible-range';
import { arcLengths } from '../width-context';

const pt = (x: number, y: number, pressure = 1): WeaveStrokePoint => ({
  x,
  y,
  pressure,
});

/** A straight line along x, with a point at every unit. */
const straight = (x1: number, x2: number, y = 50, h = 4): WeaveRenderedLine => {
  const centerline: WeaveStrokePoint[] = [];
  for (let x = x1; x <= x2; x++) centerline.push(pt(x, y));
  return { centerline, halfWidths: centerline.map(() => h) };
};

const disc = (x: number, y: number, radius: number): WeaveStrokeErasure => ({
  shape: 'circle',
  radius,
  points: [x, y],
});

describe('readVisibleRange', () => {
  const cut = { x: 10, y: 20, at: 0.5 };

  it('keeps a range that is well formed, as it is', () => {
    for (const range of [
      { start: cut },
      { end: cut },
      { start: cut, end: cut },
    ]) {
      expect(readVisibleRange(range)).toBe(range);
    }
  });

  it.each([
    ['nothing', undefined],
    ['not an object', 'x'],
    ['no cut at all', {}],
    ['a cut that is not an object', { start: 3 }],
    ['a cut without a place', { start: { at: 0.5 } }],
    ['a cut that is not finite', { start: { x: NaN, y: 0, at: 0.5 } }],
    ['a cut past the end of the line', { end: { x: 0, y: 0, at: 1.5 } }],
    ['a good cut next to a bad one', { start: cut, end: { x: 'a' } }],
  ])('is null for %s', (_name, raw) => {
    expect(readVisibleRange(raw)).toBeNull();
  });
});

describe('arcOfCut', () => {
  it('is where the nearest point of the line is', () => {
    const { centerline } = straight(0, 100);
    const arcs = arcLengths(centerline);
    expect(
      arcOfCut(centerline, arcs, { x: 37.25, y: 50, at: 0.4 }, 1)
    ).toBeCloseTo(37.25, 6);
    // off the line: the foot of the perpendicular
    expect(
      arcOfCut(centerline, arcs, { x: 62.5, y: 53, at: 0.6 }, 1)
    ).toBeCloseTo(62.5, 6);
  });

  it('is exact within a tolerance that is wider than the gap between points', () => {
    const { centerline } = straight(0, 100);
    const arcs = arcLengths(centerline);
    expect(
      arcOfCut(centerline, arcs, { x: 37.25, y: 50, at: 0.9 }, 3)
    ).toBeCloseTo(37.25, 6);
  });

  it('is the end of the line for a place beyond it', () => {
    const { centerline } = straight(0, 100);
    const arcs = arcLengths(centerline);
    expect(arcOfCut(centerline, arcs, { x: 140, y: 50, at: 1 }, 1)).toBe(100);
  });

  it('tells the places of a line that crosses itself apart with `at`', () => {
    // along x, back round and across the same place: (50, 50) is passed twice
    const centerline = [
      pt(0, 50),
      pt(50, 50),
      pt(100, 50),
      pt(100, 80),
      pt(50, 80),
      pt(50, 50),
      pt(50, 20),
    ];
    const arcs = arcLengths(centerline);
    const total = arcs.at(-1)!;
    const first = arcOfCut(
      centerline,
      arcs,
      { x: 50, y: 50, at: 50 / total },
      1
    );
    const second = arcOfCut(
      centerline,
      arcs,
      { x: 50, y: 50, at: (arcs[5] + 0) / total },
      1
    );
    expect(first).toBeCloseTo(50, 6);
    expect(second).toBeCloseTo(arcs[5], 6);
  });
});

describe('sliceLine', () => {
  const line: WeaveRenderedLine = {
    centerline: [pt(0, 0, 0), pt(10, 0, 1), pt(20, 0, 0.5)],
    halfWidths: [1, 3, 5],
  };
  const arcs = arcLengths(line.centerline);

  it('is the line itself when it is all of it', () => {
    expect(sliceLine(line, arcs, 0, 20)).toBe(line);
    expect(sliceLine(line, arcs, -5, 99)).toBe(line);
  });

  it('keeps the vertices between and interpolates the two ends', () => {
    const part = sliceLine(line, arcs, 5, 15);
    expect(part.centerline.map((p) => [p.x, p.y, p.pressure])).toEqual([
      [5, 0, 0.5],
      [10, 0, 1],
      [15, 0, 0.75],
    ]);
    expect(part.halfWidths).toEqual([2, 3, 4]);
  });

  it('does not repeat a vertex that is at an end', () => {
    const part = sliceLine(line, arcs, 10, 20);
    expect(part.centerline.map((p) => p.x)).toEqual([10, 20]);
    expect(part.halfWidths).toEqual([3, 5]);
  });
});

describe('windowOf', () => {
  const line = straight(0, 100);

  it('is all the line without a range', () => {
    const w = windowOf(line, null, 1);
    expect(w).toMatchObject({
      from: 0,
      to: 100,
      total: 100,
      restricted: false,
    });
    expect(w.line).toBe(line);
  });

  it('starts at a start cut and ends at an end cut', () => {
    const w = windowOf(
      line,
      { start: { x: 20, y: 50, at: 0.2 }, end: { x: 70, y: 50, at: 0.7 } },
      1
    );
    expect(w.restricted).toBe(true);
    expect(w.from).toBeCloseTo(20, 6);
    expect(w.to).toBeCloseTo(70, 6);
    expect(w.total).toBe(100);
    expect(w.line.centerline[0].x).toBeCloseTo(20, 6);
    expect(w.line.centerline.at(-1)!.x).toBeCloseTo(70, 6);
  });

  it('puts a plane through each cut, facing into the piece', () => {
    const w = windowOf(
      line,
      { start: { x: 20, y: 50, at: 0.2 }, end: { x: 70, y: 50, at: 0.7 } },
      1
    );
    expect(w.planes).toHaveLength(2);
    expect(w.planes[0]).toMatchObject({ x: 20, y: 50, nx: 1, ny: 0 });
    expect(w.planes[1]).toMatchObject({ x: 70, y: 50, nx: -1, ny: 0 });
  });

  it('puts no plane at an end that is the end of the stroke', () => {
    const w = windowOf(line, { start: { x: 20, y: 50, at: 0.2 } }, 1);
    expect(w.planes).toHaveLength(1);
    expect(windowOf(line, null, 1).planes).toEqual([]);
  });

  it('keeps the other end of the line when only one cut is given', () => {
    const w = windowOf(line, { start: { x: 20, y: 50, at: 0.2 } }, 1);
    expect([w.from, w.to]).toEqual([20, 100]);
    const v = windowOf(line, { end: { x: 70, y: 50, at: 0.7 } }, 1);
    expect([v.from, v.to]).toEqual([0, 70]);
  });

  it('shows all the line for a range that does not fit it', () => {
    const w = windowOf(
      line,
      { start: { x: 70, y: 50, at: 0.7 }, end: { x: 20, y: 50, at: 0.2 } },
      1
    );
    expect(w.restricted).toBe(false);
    expect(w.line).toBe(line);
  });

  it('cannot cut a line of one point', () => {
    const one = { centerline: [pt(5, 5)], halfWidths: [3] };
    expect(windowOf(one, { start: { x: 5, y: 5, at: 0 } }, 1).restricted).toBe(
      false
    );
  });
});

/** Which pixels a region lets through, on a canvas. */
const filled = (region: ReturnType<typeof keepRegionOf>, size = 120) => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.save();
  clipToKeepRegion(ctx as never, region);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
  const data = ctx.getImageData(0, 0, size, size).data;
  return (x: number, y: number) => data[(y * size + x) * 4 + 3] >= 128;
};

describe('keepRegionOf', () => {
  const plane = (x: number, nx: number) => ({ x, y: 50, nx, ny: 0 });

  it('lets the ink of a straight stretch through, and a margin round it', () => {
    const lets = filled(keepRegionOf(straight(10, 90), [], 2, 0.5));

    expect(lets(50, 50)).toBe(true);
    expect(lets(50, 46)).toBe(true);
    expect(lets(50, 55)).toBe(true);
    expect(lets(50, 58)).toBe(false);
    expect(lets(50, 41)).toBe(false);
  });

  it('ends square at a cut, with nothing beyond it', () => {
    const lets = filled(
      keepRegionOf(straight(10, 90), [plane(10, 1), plane(90, -1)], 2, 0.5)
    );

    expect(lets(10, 50)).toBe(true);
    expect(lets(9, 50)).toBe(false);
    expect(lets(9, 46)).toBe(false);
    expect(lets(89, 50)).toBe(true);
    expect(lets(90, 50)).toBe(false);
  });

  it('trims what a rounded end reaches beyond a cut', () => {
    const lets = filled(keepRegionOf(straight(10, 90), [plane(10, 1)], 2, 0.5));

    expect(lets(7, 50)).toBe(false);
    expect(lets(10, 50)).toBe(true);
  });

  it('rounds the ends of a stroke that has no cut there', () => {
    const lets = filled(keepRegionOf(straight(10, 90), [], 2, 0.5));

    expect(lets(5, 50)).toBe(true);
    expect(lets(95, 50)).toBe(true);
    expect(lets(2, 50)).toBe(false);
    expect(lets(98, 50)).toBe(false);
  });

  it('follows a line whose width changes', () => {
    const centerline = [];
    const halfWidths = [];
    for (let x = 10; x <= 90; x++) {
      centerline.push(pt(x, 50));
      halfWidths.push(2 + (x - 10) / 10);
    }
    const lets = filled(keepRegionOf({ centerline, halfWidths }, [], 2, 0.5));

    // narrow at the start, wide at the end
    expect(lets(12, 50 + 3)).toBe(true);
    expect(lets(12, 50 + 8)).toBe(false);
    expect(lets(88, 50 + 10)).toBe(true);
    expect(lets(88, 50 + 13)).toBe(false);
  });

  it('has a disc at every vertex, so the outer corner of a turn is let through', () => {
    const region = keepRegionOf(
      {
        centerline: [pt(20, 20), pt(60, 20), pt(60, 60)],
        halfWidths: [6, 6, 6],
      },
      [],
      2,
      0.5
    );
    // two steps and three vertices
    expect(region.polygons).toHaveLength(5);
    // only the disc at the corner reaches this point
    expect(filled(region)(65, 15)).toBe(true);
  });

  it('is made of few polygons for a line of many points', () => {
    const centerline = [];
    for (let x = 0; x <= 200; x += 0.5) {
      centerline.push(pt(x, 50 + Math.sin(x / 40) * 4));
    }
    const region = keepRegionOf(
      { centerline, halfWidths: centerline.map(() => 3) },
      [],
      2,
      0.5
    );
    expect(region.polygons.length).toBeLessThan(80);
    expect(region.polygons.length).toBeGreaterThan(0);
  });

  it('winds every polygon the same way, so that overlaps do not cancel', () => {
    const region = keepRegionOf(
      {
        centerline: [pt(20, 20), pt(80, 22), pt(40, 60), pt(90, 90)],
        halfWidths: [5, 5, 5, 5],
      },
      [],
      2,
      0.5
    );
    for (const polygon of region.polygons) {
      let area = 0;
      for (let i = 0; i < polygon.length; i += 2) {
        const j = (i + 2) % polygon.length;
        area += polygon[i] * polygon[j + 1] - polygon[j] * polygon[i + 1];
      }
      expect(area).toBeGreaterThan(0);
    }
  });

  it('has its ink for a line of no length', () => {
    const region = keepRegionOf(
      { centerline: [pt(30, 30), pt(30, 30)], halfWidths: [5, 5] },
      [],
      2,
      0.5
    );
    expect(filled(region)(30, 30)).toBe(true);
  });
});

describe('planPieces', () => {
  const resolution = 0.5;
  const whole = (line: WeaveRenderedLine) => windowOf(line, null, 1);

  it('is one stretch, with no range of its own, when nothing is erased', () => {
    const plan = planPieces(whole(straight(0, 100)), [], resolution, null);
    expect(plan).toEqual({ runs: 1, pieces: [{}] });
  });

  it('is one stretch when the end is erased', () => {
    const plan = planPieces(
      whole(straight(0, 100)),
      holesOf(disc(100, 50, 20)),
      resolution,
      null
    );
    expect(plan.runs).toBe(1);
    expect(plan.pieces).toEqual([{}]);
  });

  it('is nothing when everything is erased', () => {
    const plan = planPieces(
      whole(straight(0, 100)),
      holesOf({ shape: 'circle', radius: 20, points: [-10, 50, 110, 50] }),
      resolution,
      null
    );
    expect(plan).toEqual({ runs: 0, pieces: [] });
  });

  it('keeps one stretch when the erased area leaves a hair of the width', () => {
    // a disc narrower than the stroke does not cover its width anywhere
    const plan = planPieces(
      whole(straight(0, 100, 50, 10)),
      holesOf(disc(50, 50, 8)),
      resolution,
      null
    );
    expect(plan.runs).toBe(1);
  });

  it('cuts in the middle of the gap when the middle is erased', () => {
    const plan = planPieces(
      whole(straight(0, 100)),
      holesOf(disc(50, 50, 10)),
      resolution,
      null
    );

    expect(plan.runs).toBe(2);
    expect(plan.pieces).toHaveLength(2);
    const [a, b] = plan.pieces;
    expect(a.start).toBeUndefined();
    expect(b.end).toBeUndefined();
    expect(a.end).toEqual(b.start);
    expect(a.end!.x).toBeGreaterThanOrEqual(49);
    expect(a.end!.x).toBeLessThanOrEqual(51);
    expect(a.end!.y).toBe(50);
    expect(a.end!.at).toBeCloseTo(a.end!.x / 100, 3);
  });

  it('makes a piece of each stretch', () => {
    const plan = planPieces(
      whole(straight(0, 100)),
      holesOfAll([disc(25, 50, 10), disc(50, 50, 10), disc(75, 50, 10)]),
      resolution,
      null
    );
    expect(plan.runs).toBe(4);
    expect(plan.pieces).toHaveLength(4);
    for (let i = 1; i < 4; i++) {
      expect(plan.pieces[i].start).toEqual(plan.pieces[i - 1].end);
    }
    expect(plan.pieces[0].start).toBeUndefined();
    expect(plan.pieces[3].end).toBeUndefined();
  });

  it('does not keep a stretch of under a pixel, and leaves it out of both neighbours', () => {
    // two discs leave a strip of the line a pixel or so wide between them
    const plan = planPieces(
      whole(straight(0, 100)),
      holesOfAll([disc(40, 50, 10), disc(60, 50, 10)]),
      resolution,
      null
    );

    expect(plan.runs).toBe(3);
    expect(plan.pieces).toHaveLength(2);
    const [a, b] = plan.pieces;
    // the strip is around x = 50: it is between the two cuts
    expect(a.end!.x).toBeLessThan(50);
    expect(b.start!.x).toBeGreaterThan(50);
  });

  it('is nothing when every stretch is under a pixel', () => {
    const plan = planPieces(
      whole(straight(0, 4)),
      holesOf(disc(2, 50, 4.2)),
      resolution,
      null
    );
    expect(plan.runs).toBe(2);
    expect(plan.pieces).toEqual([]);
  });

  it('works within the window of a piece, and keeps its ends', () => {
    const line = straight(0, 200);
    const range = {
      start: { x: 100, y: 50, at: 0.5 },
      end: { x: 190, y: 50, at: 0.95 },
    };
    const w = windowOf(line, range, 1);
    const plan = planPieces(w, holesOf(disc(150, 50, 10)), resolution, range);

    expect(plan.runs).toBe(2);
    const [a, b] = plan.pieces;
    expect(a.start).toEqual(range.start);
    expect(b.end).toEqual(range.end);
    // `at` is a fraction of the whole line, not of the window
    expect(a.end!.at).toBeCloseTo(0.75, 2);
    expect(a.end).toEqual(b.start);
  });

  it('leaves what is outside the window alone, whatever the holes cover', () => {
    const line = straight(0, 200);
    const range = { start: { x: 100, y: 50, at: 0.5 } };
    // a hole over the start of the line, which this piece does not show
    const plan = planPieces(
      windowOf(line, range, 1),
      holesOf(disc(30, 50, 10)),
      resolution,
      range
    );
    expect(plan).toEqual({ runs: 1, pieces: [range] });
  });
});
