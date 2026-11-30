// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

import type Konva from 'konva';
import { createBrushInstruments } from '@/actions/brush-tool/tunables/presets';
import { mergeData } from '@/actions/brush-tool/tunables/merge';
import { WEAVE_STROKE_LEGACY_LOOK } from '../constants';
import type { WeaveStrokeLook } from '../types';
import { scaleErasure, type WeaveStrokeErasure } from '../render/erasure';
import {
  scaleRange,
  type WeaveStrokeVisibleRange,
} from '../render/visible-range';
import {
  densify,
  makeNode,
  renderStroke,
  type Rendered,
  type StrokeAttrs,
} from './shared/stroke-render.helpers';

const WIDTH = 400;
const HEIGHT = 140;
const W = 16;

const curveY = (x: number) => 70 + 22 * Math.sin(x / 30);

const wave = () => {
  const poly = [];
  for (let x = 20; x <= 380; x += 8) poly.push({ x, y: curveY(x) });
  return densify(poly, 3, 0.8);
};

/** An eraser that is wider than the stroke, centred on the line. */
const disc = (x: number, radius = 20): WeaveStrokeErasure => ({
  shape: 'circle',
  radius,
  points: [x, curveY(x)],
});

const shapeOf = (a: StrokeAttrs, scale = 1) =>
  ({
    getAttrs: () => a,
    getAbsoluteScale: () => ({ x: scale, y: scale }),
  } as unknown as Konva.Node);

const base = (
  extra: Partial<StrokeAttrs> = {},
  look?: WeaveStrokeLook
): StrokeAttrs => ({
  id: 'original',
  strokeElements: wave(),
  strokeWidth: W,
  stroke: '#000000ff',
  ...(look ? { look } : {}),
  ...extra,
});

/** The pieces a stroke would be cut into, as the attributes each is saved with. */
function piecesOf(
  attrs: StrokeAttrs,
  extra: WeaveStrokeErasure[] = [],
  scale = 1,
  seed = true
): StrokeAttrs[] {
  const plan = makeNode().getPiecePlan(shapeOf(attrs, scale), extra)!;
  const erasures = [
    ...((attrs.erasures as WeaveStrokeErasure[] | undefined) ?? []),
    ...extra,
  ];
  return plan.pieces.map((range, i) => ({
    ...attrs,
    erasures,
    id: i === 0 ? attrs.id : `${attrs.id}-${i}`,
    ...(i === 0 || !seed ? {} : { seedId: attrs.seedId ?? attrs.id }),
    visibleRange: range,
  }));
}

const render = (a: StrokeAttrs, scale = 1) =>
  renderStroke(a, { width: WIDTH, height: HEIGHT, scale });

/**
 * How a set of pieces drawn together differ from the stroke drawn whole. A
 * visible difference is more than a tenth of the alpha range; the antialiased
 * edges of clipped drawings differ by a few levels, and those are counted apart.
 */
function compare(whole: Rendered, parts: Rendered[]) {
  let worst = 0;
  let differing = 0;
  let noisy = 0;
  let overlap = 0;
  let drawn = 0;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const alphas = parts.map((p) => p.alpha(x, y));
      const together = Math.max(0, ...alphas);
      const diff = Math.abs(together - whole.alpha(x, y));
      worst = Math.max(worst, diff);
      if (diff > 24) differing++;
      if (diff > 8) noisy++;
      if (alphas.filter((a) => a >= 64).length > 1) overlap++;
      if (whole.alpha(x, y) > 0) drawn++;
    }
  }
  return { worst, differing, noisy, overlap, drawn };
}

const looks: Record<string, WeaveStrokeLook | undefined> = {
  'no look': undefined,
  'legacy outline': { ...WEAVE_STROKE_LEGACY_LOOK, caps: 'merged' },
  'round outline': { ...WEAVE_STROKE_LEGACY_LOOK, outline: 'round' },
  'flat round outline': {
    ...WEAVE_STROKE_LEGACY_LOOK,
    outline: 'round',
    ends: 'flat',
  },
  'tapers and variance': {
    ...WEAVE_STROKE_LEGACY_LOOK,
    outline: 'round',
    variance: 0.25,
    width: {
      ...WEAVE_STROKE_LEGACY_LOOK.width,
      min: 0.4,
      taperStart: 14,
      taperEnd: 24,
    },
  },
};

describe.each(Object.entries(looks))(
  'pieces of a stroke, %s',
  (_name, look) => {
    const erasures = [disc(110), disc(200), disc(290)];

    it.each([
      ['opaque', '#000000ff'],
      ['translucent', '#00000080'],
    ])('together draw the stroke as it is drawn whole, %s', (_c, stroke) => {
      const attrs = base({ stroke, erasures }, look);
      const parts = piecesOf(attrs);
      expect(parts).toHaveLength(4);

      const result = compare(
        render(attrs),
        parts.map((p) => render(p))
      );
      expect(result.drawn).toBeGreaterThan(1500);
      expect(result.worst).toBeLessThanOrEqual(32);
      expect(result.noisy).toBeLessThan(result.drawn * 0.01);
      expect(result.differing).toBe(0);
    });

    it('draw nothing in common, so a translucent colour is not drawn twice', () => {
      const attrs = base({ stroke: '#00000080', erasures }, look);
      const result = compare(
        render(attrs),
        piecesOf(attrs).map((p) => render(p))
      );
      expect(result.overlap).toBe(0);
    });

    it('each show only their own stretch', () => {
      const attrs = base({ erasures }, look);
      const parts = piecesOf(attrs).map((p) => render(p));
      // the pieces are in the order of the line: each is to the right of the last
      const xs = parts.map((p) => {
        let min = Infinity;
        let max = -Infinity;
        for (let y = 0; y < HEIGHT; y++) {
          for (let x = 0; x < WIDTH; x++) {
            if (p.alpha(x, y) >= 128) {
              min = Math.min(min, x);
              max = Math.max(max, x);
            }
          }
        }
        return [min, max];
      });
      for (let i = 1; i < xs.length; i++)
        expect(xs[i][0]).toBeGreaterThan(xs[i - 1][1]);
    });
  }
);

describe('pieces of a stroke with a dash', () => {
  it.each([
    ['no look', undefined],
    [
      'legacy outline',
      { ...WEAVE_STROKE_LEGACY_LOOK, caps: 'merged' } as WeaveStrokeLook,
    ],
    [
      'round outline',
      { ...WEAVE_STROKE_LEGACY_LOOK, outline: 'round' } as WeaveStrokeLook,
    ],
  ])('keep the pattern where it was, %s', (_n, look) => {
    const attrs = base({ dash: [10, 6], erasures: [disc(200)] }, look);
    const result = compare(
      render(attrs),
      piecesOf(attrs).map((p) => render(p))
    );
    expect(result.differing).toBe(0);
  });
});

describe('pieces of a stroke of every brush instrument', () => {
  const instruments = createBrushInstruments(W);

  describe.each(instruments.map((i) => [i.id, i] as const))(
    '%s',
    (_id, instrument) => {
      const attrs = base(
        { erasures: [disc(110, 22), disc(250, 22)] },
        mergeData(WEAVE_STROKE_LEGACY_LOOK, instrument.look) as WeaveStrokeLook
      );

      it.each([0.5, 1, 2])(
        'cut at the zoom of the erase and drawn at zoom %s',
        (zoom) => {
          const parts = piecesOf(attrs);
          expect(parts).toHaveLength(3);

          const result = compare(
            render(attrs, zoom),
            parts.map((p) => render(p, zoom))
          );
          expect(result.drawn).toBeGreaterThan(800);
          expect(result.differing).toBe(0);
          expect(result.overlap).toBe(0);
        }
      );
    }
  );

  it('draw the variance of the stroke they come from only with its seed', () => {
    const brush = instruments.find((i) => i.id === 'brush')!;
    const attrs = base(
      { erasures: [disc(110, 22), disc(250, 22)] },
      mergeData(WEAVE_STROKE_LEGACY_LOOK, brush.look) as WeaveStrokeLook
    );
    const node = makeNode();
    const widths = (a: StrokeAttrs) =>
      node.getRenderedGeometry(shapeOf(a))!.halfWidths;

    const whole = widths(attrs);
    const [, middle] = piecesOf(attrs);
    const [, unseededMiddle] = piecesOf(attrs, [], 1, false);

    expect(widths(middle)).toEqual(whole);
    expect(widths(unseededMiddle)).not.toEqual(whole);
  });
});

describe('cutting a piece again', () => {
  const look = {
    ...WEAVE_STROKE_LEGACY_LOOK,
    outline: 'round',
  } as WeaveStrokeLook;

  it('splits only the stretch it shows, and all of them together are the stroke', () => {
    const first = [disc(110), disc(290)];
    const attrs = base({ erasures: first }, look);
    const [left, middle, right] = piecesOf(attrs);

    const more = disc(200);
    const plan = makeNode().getPiecePlan(shapeOf(middle), [more])!;
    expect(plan.runs).toBe(2);
    const [a, b] = plan.pieces;
    // the ends the piece already had are kept
    expect(a.start).toEqual(
      middle.visibleRange &&
        (middle.visibleRange as WeaveStrokeVisibleRange).start
    );
    expect(b.end).toEqual((middle.visibleRange as WeaveStrokeVisibleRange).end);

    const erasures = [...first, more];
    const split = [a, b].map((range, i) => ({
      ...middle,
      erasures,
      id: i === 0 ? middle.id : 'middle-2',
      ...(i === 0 ? {} : { seedId: 'original' }),
      visibleRange: range,
    }));

    const whole = render(base({ erasures }, look));
    const result = compare(
      whole,
      [left, ...split, right].map((p) => render(p))
    );
    expect(result.differing).toBe(0);
    expect(result.overlap).toBe(0);
  });

  it('ignores an eraser that only touches what the piece does not show', () => {
    const attrs = base({ erasures: [disc(200)] }, look);
    const [left, right] = piecesOf(attrs);
    // over the other piece's stretch
    const plan = makeNode().getPiecePlan(shapeOf(left), [disc(300)])!;
    expect(plan.runs).toBe(1);
    expect(plan.pieces).toEqual([left.visibleRange]);
    expect(right).toBeDefined();
  });
});

describe('what is left to see of a piece', () => {
  const look = {
    ...WEAVE_STROKE_LEGACY_LOOK,
    outline: 'round',
  } as WeaveStrokeLook;

  it('is the box of its own stretch', () => {
    const attrs = base({ erasures: [disc(110), disc(290)] }, look);
    const [left, middle, right] = piecesOf(attrs);

    const boundsOf = (a: StrokeAttrs) =>
      makeNode().getVisibleExtent(shapeOf(a))!.bounds!;
    const l = boundsOf(left);
    const m = boundsOf(middle);
    const r = boundsOf(right);

    expect(l.x).toBeLessThan(25);
    expect(l.x + l.width).toBeLessThan(m.x + 1);
    expect(m.x).toBeGreaterThan(l.x + l.width - 1);
    expect(m.x + m.width).toBeLessThan(r.x + 1);
    expect(r.x + r.width).toBeGreaterThan(370);
    // and not the box of the whole stroke
    expect(m.width).toBeLessThan(200);
  });
});

describe('resizing the pieces of a stroke', () => {
  const look = {
    ...WEAVE_STROKE_LEGACY_LOOK,
    outline: 'round',
  } as WeaveStrokeLook;

  const scaled = (a: StrokeAttrs, sx: number, sy: number): StrokeAttrs => ({
    ...a,
    strokeElements: (
      a.strokeElements as { x: number; y: number; pressure: number }[]
    ).map((p) => ({ ...p, x: p.x * sx, y: p.y * sy })),
    erasures: (a.erasures as WeaveStrokeErasure[]).map((e) =>
      scaleErasure(e, sx, sy)
    ),
    ...(a.visibleRange
      ? {
          visibleRange: scaleRange(
            a.visibleRange as WeaveStrokeVisibleRange,
            sx,
            sy
          ),
        }
      : {}),
  });

  it.each([
    ['evenly', 1.5, 1.5],
    ['along x', 1.4, 1],
    ['along y', 1, 1.4],
  ])('keeps each piece on its stretch when scaled %s', (_n, sx, sy) => {
    const attrs = base({ erasures: [disc(110), disc(290)] }, look);
    const parts = piecesOf(attrs);

    const whole = renderStroke(scaled(attrs, sx, sy), {
      width: WIDTH * 2,
      height: HEIGHT * 2,
    });
    const together = parts.map((p) =>
      renderStroke(scaled(p, sx, sy), { width: WIDTH * 2, height: HEIGHT * 2 })
    );

    let differing = 0;
    for (let y = 0; y < HEIGHT * 2; y++) {
      for (let x = 0; x < WIDTH * 2; x++) {
        const t = Math.max(...together.map((p) => p.alpha(x, y)));
        if (Math.abs(t - whole.alpha(x, y)) > 24) differing++;
      }
    }
    expect(differing).toBe(0);
  });
});

describe('pieces that cross themselves', () => {
  it('draw without failing, each with its own stretch', () => {
    const poly = [
      { x: 40, y: 70 },
      { x: 360, y: 70 },
      { x: 360, y: 110 },
      { x: 200, y: 110 },
      { x: 200, y: 30 },
    ];
    const attrs: StrokeAttrs = {
      id: 'loop',
      strokeElements: densify(poly, 3, 0.8),
      strokeWidth: W,
      stroke: '#000000ff',
      erasures: [
        { shape: 'circle', radius: 20, points: [120, 70] },
        { shape: 'circle', radius: 20, points: [360, 90] },
      ],
    };
    const parts = piecesOf(attrs);
    expect(parts.length).toBeGreaterThanOrEqual(3);

    const result = compare(
      render(attrs),
      parts.map((p) => render(p))
    );
    expect(result.differing).toBe(0);
  });
});
