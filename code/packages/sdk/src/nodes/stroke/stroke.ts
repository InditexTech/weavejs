// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Context } from 'konva/lib/Context';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
  type WeaveStateElement,
} from '@inditextech/weave-types';
import { WeaveNode } from '../node';
import {
  WEAVE_STROKE_LOOK_OPTIONAL_DEFAULTS,
  WEAVE_STROKE_NODE_DEFAULT_CONFIG,
  WEAVE_STROKE_NODE_TYPE,
} from './constants';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import type {
  WeaveStrokeLook,
  WeaveStrokeNodeParams,
  WeaveStrokePoint,
  WeaveStrokeProperties,
} from './types';
import type { WeaveStageZoomPlugin } from '@/plugins/stage-zoom/stage-zoom';
import { mergeExceptArrays } from '@/utils/utils';
import { getCentripetalPoints } from './render/curve';
import { halfWidthAt, readStrokeLook, type WidthContext } from './render/look';
import {
  arcLengths,
  headingsAlong,
  strokeSeed,
  variationAt,
} from './render/width-context';
import { drawRoundOutline } from './render/round-outline';
import {
  clipOutHoles,
  holeReaches,
  holesOfAll,
  readErasures,
  scaleErasure,
  visibleExtent,
  type WeaveErasureBounds,
  type WeaveStrokeErasure,
  type WeaveVisibleExtent,
} from './render/erasure';
import {
  clipToKeepRegion,
  keepRegionOf,
  planPieces,
  readVisibleRange,
  scaleRange,
  windowOf,
  type WeaveKeepRegion,
  type WeavePiecePlan,
  type WeaveVisibleWindow,
} from './render/visible-range';

export class WeaveStrokeNode extends WeaveNode {
  private readonly config: WeaveStrokeProperties;
  private previewLook: WeaveStrokeLook | null = null;
  protected nodeType: string = WEAVE_STROKE_NODE_TYPE;
  initialize = undefined;

  /**
   * Below this chord deviation (in canvas units) a spline span is treated as
   * straight and emitted as a single edge. Subdividing a straight span costs
   * vertices without changing any pixel.
   */
  private static readonly SPLINE_FLATNESS_EPSILON = 0.08;

  /** Variance changes over this many stroke widths, and over at least this many canvas units. */
  private static readonly VARIANCE_WAVELENGTH = 3;
  private static readonly VARIANCE_WAVELENGTH_MIN = 6;
  /** Distance, in canvas units, over which the direction of travel is read for a nib, at least. */
  private static readonly NIB_WINDOW_MIN = 4;
  /** How far, in screen pixels, where a piece may draw reaches beyond its ink, and how closely it follows the line. */
  private static readonly KEEP_MARGIN_PX = 2;
  private static readonly KEEP_TOLERANCE_PX = 0.5;

  private readonly legacyGeometryCache = new WeakMap<
    WeaveStrokePoint[],
    {
      length: number;
      last: WeaveStrokePoint | undefined;
      baseW: number;
      geometry: { centerline: WeaveStrokePoint[]; halfWidths: number[] };
    }
  >();

  /** The area the ink of each stroke can be in, kept while its points and width are the same. */
  private readonly inkAreaCache = new WeakMap<
    WeaveStrokePoint[],
    {
      length: number;
      last: WeaveStrokePoint | undefined;
      strokeWidth: number;
      area: WeaveErasureBounds;
    }
  >();

  /** The box of what is left of each stroke with erasures, kept while nothing it depends on changes. */
  private readonly extentCache = new WeakMap<
    Konva.Node,
    {
      centerline: WeaveStrokePoint[];
      erasures: unknown;
      range: unknown;
      width: number;
      height: number;
      bucket: number;
      rect: WeaveErasureBounds;
    }
  >();

  /** Where each piece of a stroke may draw, kept while nothing it depends on changes. */
  private readonly keepCache = new WeakMap<
    object,
    {
      points: WeaveStrokePoint[];
      length: number;
      last: WeaveStrokePoint | undefined;
      baseW: number;
      look: unknown;
      preview: WeaveStrokeLook | null;
      seed: number;
      range: unknown;
      bucket: number;
      region: WeaveKeepRegion | null;
    }
  >();

  private readonly lookGeometryCache = new WeakMap<
    WeaveStrokePoint[],
    {
      key: string;
      geometry: { centerline: WeaveStrokePoint[]; halfWidths: number[] };
    }
  >();

  constructor(params?: WeaveStrokeNodeParams) {
    super();

    const { config } = params ?? {};

    this.config = mergeExceptArrays(WEAVE_STROKE_NODE_DEFAULT_CONFIG, config);
  }

  private resamplePoints(
    pts: WeaveStrokePoint[],
    minDist = this.config.resamplingSpacing
  ): WeaveStrokePoint[] {
    if (pts.length < 2) return pts;
    const result: WeaveStrokePoint[] = [pts[0]];
    let last = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - last.x;
      const dy = pts[i].y - last.y;
      if (dx * dx + dy * dy >= minDist * minDist) {
        result.push(pts[i]);
        last = pts[i];
      }
    }
    // The line reaches its last point. Without this a dense stroke stopped up
    // to `minDist` short of it, and a sparser one with the same shape did not,
    // so the end of a stroke moved, with its taper, when its points were reduced.
    const end = pts.at(-1)!;
    if (last !== end) result.push(end);
    return result;
  }

  /** Perpendicular distance from `p` to the segment `a`-`b`. */
  private distanceToSegment(
    p: WeaveStrokePoint,
    a: WeaveStrokePoint,
    b: WeaveStrokePoint
  ): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  }

  /**
   * Evaluates the uniform Catmull-Rom basis for one 4-point window at `t`.
   */
  private catmullRomAt(
    p0: WeaveStrokePoint,
    p1: WeaveStrokePoint,
    p2: WeaveStrokePoint,
    p3: WeaveStrokePoint,
    t: number
  ): WeaveStrokePoint {
    const tt = t * t;
    const ttt = tt * t;

    const q1 = -ttt + 2 * tt - t;
    const q2 = 3 * ttt - 5 * tt + 2;
    const q3 = -3 * ttt + 4 * tt + t;
    const q4 = ttt - tt;

    return {
      x: (q1 * p0.x + q2 * p1.x + q3 * p2.x + q4 * p3.x) / 2,
      y: (q1 * p0.y + q2 * p1.y + q3 * p2.y + q4 * p3.y) / 2,
      pressure:
        (q1 * p0.pressure +
          q2 * p1.pressure +
          q3 * p2.pressure +
          q4 * p3.pressure) /
        2,
    };
  }

  /**
   * Samples a Catmull-Rom spline through `pts`, subdividing each span by its
   * ARC LENGTH rather than by a fixed step count.
   *
   * A fixed count is the reason a finished stroke looks faceted while the
   * one being drawn looks smooth: both render with the same number of
   * subdivisions per span, but a live stroke's control points sit ~1-2px
   * apart while a finalized stroke's - after Douglas-Peucker simplification
   * - sit a median 9-28px apart. The same 8 subdivisions therefore produce
   * sub-pixel edges live and edges up to ~15px long once finalized, with
   * visible turns between them.
   *
   * `resolution` is now the MINIMUM number of subdivisions for a curved
   * span (so dense, live-drawn spans behave exactly as before); long spans
   * get proportionally more, capped so pathological input cannot explode
   * the vertex count. Spans whose midpoint deviates from their chord by
   * less than `SPLINE_FLATNESS_EPSILON` are effectively straight and are
   * emitted as a single edge - subdividing a straight line adds vertices
   * without changing a pixel.
   */
  private getSplinePoints(
    pts: WeaveStrokePoint[],
    resolution = this.config.splineResolution,
    opts?: {
      targetEdge?: number;
      maxSteps?: number;
      flatness?: number;
      pressure?: 'catmullRom' | 'linear';
    }
  ): WeaveStrokePoint[] {
    if (pts.length < 2) return [...pts];

    const targetEdge = opts?.targetEdge ?? this.config.splineTargetEdge;
    const maxSteps = opts?.maxSteps ?? this.config.splineMaxSteps;
    const flatness = opts?.flatness ?? WeaveStrokeNode.SPLINE_FLATNESS_EPSILON;
    const result: WeaveStrokePoint[] = [];

    for (let i = -1; i < pts.length - 2; i++) {
      const p0 = pts[Math.max(i, 0)];
      const p1 = pts[i + 1];
      const p2 = pts[i + 2];
      const p3 = pts[Math.min(i + 3, pts.length - 1)];

      const chord = Math.hypot(p2.x - p1.x, p2.y - p1.y);

      // Flatness must be probed at several parameters, not just the
      // midpoint: on an S-shaped span the curve crosses its own chord at
      // t=0.5, so a midpoint-only test reports zero deviation for a span
      // that is markedly curved and would collapse it to one long edge.
      let deviation = 0;
      for (const probe of [0.25, 0.5, 0.75]) {
        const at = this.catmullRomAt(p0, p1, p2, p3, probe);
        deviation = Math.max(deviation, this.distanceToSegment(at, p1, p2));
      }

      const steps =
        deviation < flatness
          ? 1
          : Math.min(
              Math.max(Math.ceil(chord / targetEdge), resolution),
              maxSteps
            );

      for (let s = 0; s < steps; s++) {
        const q = this.catmullRomAt(p0, p1, p2, p3, s / steps);
        if (opts?.pressure === 'linear') {
          q.pressure = p1.pressure + (p2.pressure - p1.pressure) * (s / steps);
        }
        result.push(q);
      }
    }
    result.push(pts[pts.length - 1]);
    return result;
  }

  private drawRoundCap(
    ctx: Konva.Context,
    a: WeaveStrokePoint,
    b: WeaveStrokePoint,
    color: string | CanvasGradient
  ) {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const r = Math.hypot(a.x - b.x, a.y - b.y) / 2;
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a filled polygon from the accumulated left/right outline points of a
   * dash segment and adds round caps at both ends.
   * NOTE: mutates `rightSide` via Array.reverse() — callers must not reuse it after this call.
   *
   * The outline is NOT re-smoothed here. It used to be, back when the
   * centerline was sampled at a fixed subdivision count and could be coarse;
   * now that the centerline is subdivided by arc length, its offset curves
   * are already smooth, and measurement showed the extra spline pass cost
   * roughly half of the node's total render time while changing the drawn
   * result by well under a pixel (95th-percentile outline edge 1.72px vs
   * 1.76px; byte-identical on long, gently-curved strokes).
   */
  private drawDashPolygon(
    ctx: Konva.Context,
    leftSide: WeaveStrokePoint[],
    rightSide: WeaveStrokePoint[],
    color: string | CanvasGradient,
    mergeCaps = false
  ): void {
    const capStartL = leftSide[0];
    const capStartR = rightSide[0];
    const capEndL = leftSide.at(-1);
    const capEndR = rightSide.at(-1);

    rightSide.reverse();
    const outlineRight = rightSide;

    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.moveTo(leftSide[0].x, leftSide[0].y);
    for (const p of leftSide) ctx.lineTo(p.x, p.y);
    for (const p of outlineRight) ctx.lineTo(p.x, p.y);
    ctx.closePath();

    if (mergeCaps) {
      // The round ends join the polygon in the same path, wound the same way,
      // so one fill covers both and a translucent colour is not blended twice.
      const outline = [...leftSide, ...outlineRight];
      let area = 0;
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];
        area += a.x * b.y - b.x * a.y;
      }
      for (const [a, b] of [
        [capStartL, capStartR],
        [capEndL!, capEndR!],
      ]) {
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        const r = Math.hypot(a.x - b.x, a.y - b.y) / 2;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2, area < 0);
      }
      ctx.fill();
      return;
    }

    ctx.fill();

    this.drawRoundCap(ctx, capStartL, capStartR, color);
    this.drawRoundCap(ctx, capEndL!, capEndR!, color);
  }

  /** The centerline of a stroke without a look: resampled points joined by the spline. */
  private buildLegacyCenterline(pts: WeaveStrokePoint[]): WeaveStrokePoint[] {
    const filtered = this.resamplePoints(pts, this.config.resamplingSpacing);
    return this.getSplinePoints(filtered, this.config.splineResolution);
  }

  /**
   * The centerline and half-widths of a stroke without a look. The last result
   * of each stroke is kept and reused while its points and width are the same,
   * as for a stroke with a look, so a redraw does not build it again.
   */
  private legacyGeometry(
    pts: WeaveStrokePoint[],
    baseW: number
  ): { centerline: WeaveStrokePoint[]; halfWidths: number[] } {
    const last = pts.at(-1);
    const cached = this.legacyGeometryCache.get(pts);
    if (
      cached?.length === pts.length &&
      cached.last === last &&
      cached.baseW === baseW
    ) {
      return cached.geometry;
    }

    const centerline = this.buildLegacyCenterline(pts);
    const geometry = {
      centerline,
      halfWidths: centerline.map((p) =>
        Math.max((baseW * p.pressure) / 2, 0.5)
      ),
    };
    this.legacyGeometryCache.set(pts, {
      length: pts.length,
      last,
      baseW,
      geometry,
    });
    return geometry;
  }

  private drawRibbonWithDash(
    ctx: Konva.Context,
    pts: WeaveStrokePoint[],
    baseW: number,
    color: string | CanvasGradient,
    dash: number[]
  ) {
    if (!pts) return;

    if (pts.length < 2) {
      const pt = pts[0];
      const r = Math.max((baseW * pt.pressure) / 2, 0.5);
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const { centerline, halfWidths } = this.legacyGeometry(pts, baseW);

    this.drawCenterlineRibbon(
      ctx,
      centerline,
      (i) => halfWidths[i],
      color,
      dash,
      false
    );
  }

  /**
   * Draws the offset-outline ribbon along an already prepared centerline.
   * `halfWidth` gives the half-width at each centerline point.
   */
  private drawCenterlineRibbon(
    ctx: Konva.Context,
    centerline: WeaveStrokePoint[],
    halfWidth: (index: number, point: WeaveStrokePoint) => number,
    color: string | CanvasGradient,
    dash: number[],
    mergeCaps: boolean
  ) {
    let dashIndex = 0;
    let dashOn = true;
    let dashRemaining = dash.length ? dash[0] : Infinity;

    let leftSide: WeaveStrokePoint[] = [];
    let rightSide: WeaveStrokePoint[] = [];
    // Closing vertices of the run currently being accumulated. Emitting both
    // the start and the end of every sub-step would duplicate each shared
    // joint: twice the vertices, and - because the two copies are offset
    // along different segment normals - a small zig-zag at every joint of
    // the filled outline. Each sub-step therefore contributes only its
    // start, and the pending end is appended once when the run is flushed.
    let pendingEndLeft: WeaveStrokePoint | null = null;
    let pendingEndRight: WeaveStrokePoint | null = null;

    const flushRun = () => {
      if (!dashOn || !leftSide.length || !rightSide.length) return;
      if (pendingEndLeft && pendingEndRight) {
        leftSide.push(pendingEndLeft);
        rightSide.push(pendingEndRight);
      }
      this.drawDashPolygon(ctx, leftSide, rightSide, color, mergeCaps);
    };

    for (let i = 0; i < centerline.length - 1; i++) {
      const p0 = centerline[i];
      const p1 = centerline[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const segLen = Math.hypot(dx, dy) || 1;
      const nx = -dy / segLen;
      const ny = dx / segLen;

      const w0 = halfWidth(i, p0);
      const w1 = halfWidth(i + 1, p1);

      let traveled = 0;

      while (traveled < segLen) {
        const step = Math.min(dashRemaining, segLen - traveled);
        const t0 = traveled / segLen;
        const t1 = (traveled + step) / segLen;

        const x0 = p0.x + dx * t0;
        const y0 = p0.y + dy * t0;
        const x1 = p0.x + dx * t1;
        const y1 = p0.y + dy * t1;

        const pw0 = w0 + (w1 - w0) * t0;
        const pw1 = w0 + (w1 - w0) * t1;

        if (dashOn) {
          leftSide.push({ x: x0 + nx * pw0, y: y0 + ny * pw0, pressure: 1 });
          rightSide.push({ x: x0 - nx * pw0, y: y0 - ny * pw0, pressure: 1 });
          pendingEndLeft = { x: x1 + nx * pw1, y: y1 + ny * pw1, pressure: 1 };
          pendingEndRight = { x: x1 - nx * pw1, y: y1 - ny * pw1, pressure: 1 };
        }

        dashRemaining -= step;
        if (dashRemaining <= 0) {
          flushRun();

          // Reset for next dash segment
          leftSide = [];
          rightSide = [];
          pendingEndLeft = null;
          pendingEndRight = null;

          dashOn = !dashOn;
          dashIndex = (dashIndex + 1) % dash.length;
          dashRemaining = dash[dashIndex];
        }

        traveled += step;
      }
    }

    // Fill the last dash polygon if needed
    flushRun();
  }

  /**
   * The look a stroke is drawn with: the viewer-side preview if one is on,
   * otherwise the look saved with the stroke. `null` draws the legacy ribbon.
   */
  private resolveLook(shape: Konva.Shape): WeaveStrokeLook | null {
    return this.previewLook ?? readStrokeLook(shape.getAttrs().look);
  }

  /**
   * Draws every stroke of this screen with `look`, without changing any saved
   * stroke and without other users seeing it. `null` turns the preview off.
   */
  setLookPreview(look: unknown): void {
    this.previewLook = look === null ? null : readStrokeLook(look);
    this.redrawStrokes();
  }

  getLookPreview(): WeaveStrokeLook | null {
    return this.previewLook;
  }

  private redrawStrokes(): void {
    const stage = this.instance?.getStage?.();
    if (!stage || typeof stage.find !== 'function') return;
    const layers = new Set<Konva.Layer | null>();
    for (const node of stage.find('.node')) {
      if (node.getAttrs().nodeType === WEAVE_STROKE_NODE_TYPE) {
        layers.add(node.getLayer());
      }
    }
    for (const layer of layers) layer?.batchDraw();
  }

  /**
   * What the variation of the width along a stroke is seeded from: the stroke
   * the line was cut from, for a piece of a stroke that was erased through, so
   * that it is the same as before the cut; otherwise the export a stroke is the
   * clone of, or the stroke itself.
   */
  private seedOf(attrs: {
    seedId?: unknown;
    exportSourceId?: unknown;
    id?: unknown;
  }): number {
    return strokeSeed(attrs.seedId ?? attrs.exportSourceId ?? attrs.id);
  }

  /** Screen pixels per canvas unit at a shape. */
  private screenScale(shape: Konva.Shape): number {
    const scale = shape.getAbsoluteScale?.().x;
    return typeof scale === 'number' && Number.isFinite(scale) && scale > 0
      ? scale
      : 1;
  }

  /**
   * The centerline of a stroke with a look: the points resampled and joined by
   * the look's curve. Spacing and detail are in screen pixels when the look
   * follows the zoom, in canvas units otherwise; `scale` is screen pixels per
   * canvas unit.
   */
  private buildLookCenterline(
    look: WeaveStrokeLook,
    scale: number,
    pts: WeaveStrokePoint[]
  ): WeaveStrokePoint[] {
    const toCanvas = (px: number) => (look.zoomAware ? px / scale : px);
    const edge = toCanvas(look.edgePx);
    const flatness = toCanvas(WeaveStrokeNode.SPLINE_FLATNESS_EPSILON);
    const maxSteps = look.zoomAware
      ? Math.max(this.config.splineMaxSteps, 256)
      : this.config.splineMaxSteps;

    const filtered = this.resamplePoints(pts, toCanvas(look.spacingPx));

    if (look.curve === 'centripetal') {
      return getCentripetalPoints(filtered, {
        edge,
        minSteps: 2,
        maxSteps,
        flatness,
        pressure: look.pressureInterp,
      });
    }
    if (look.curve === 'none') {
      return filtered;
    }
    return this.getSplinePoints(filtered, this.config.splineResolution, {
      targetEdge: edge,
      maxSteps,
      flatness,
      pressure: look.pressureInterp,
    });
  }

  /**
   * The centerline of a stroke with a look and the half-width at each of its
   * points. Pans redraw a stroke with the same points, look and zoom over and
   * over, so the last result of each stroke is kept and reused: widths do not
   * depend on where the stroke is, only on its points, look, id and, when the
   * look follows the zoom, the zoom.
   */
  private lookGeometry(
    shape: Konva.Shape,
    look: WeaveStrokeLook,
    pts: WeaveStrokePoint[],
    baseW: number,
    scale: number
  ): { centerline: WeaveStrokePoint[]; halfWidths: number[] } {
    const seed = this.seedOf(shape.getAttrs());
    const key = JSON.stringify([
      look,
      baseW,
      look.zoomAware ? scale : 0,
      seed,
      pts.length,
      pts.at(-1),
    ]);
    const cached = this.lookGeometryCache.get(pts);
    if (cached?.key === key) return cached.geometry;

    const centerline = this.buildLookCenterline(look, scale, pts);

    // distance along the stroke, in the unit the tapers are given in
    const unit = look.zoomAware ? scale : 1;
    const canvasAlong = arcLengths(centerline);
    const along = unit === 1 ? canvasAlong : canvasAlong.map((d) => d * unit);
    const total = along.at(-1)!;

    const variance = look.variance ?? 0;
    const nibbed = (look.width.nibContrast ?? 0) > 0;
    const headings = nibbed
      ? headingsAlong(
          centerline,
          canvasAlong,
          Math.max(2 * baseW, WeaveStrokeNode.NIB_WINDOW_MIN)
        )
      : null;
    const wavelength = Math.max(
      WeaveStrokeNode.VARIANCE_WAVELENGTH * baseW,
      WeaveStrokeNode.VARIANCE_WAVELENGTH_MIN
    );

    const halfWidths = centerline.map((p, i) => {
      const context: WidthContext = {};
      if (variance > 0) {
        context.variation = variationAt(seed, canvasAlong[i], wavelength);
      }
      if (headings) context.heading = headings[i];
      return halfWidthAt(
        look,
        baseW,
        p.pressure,
        along[i],
        total - along[i],
        context
      );
    });

    const geometry = { centerline, halfWidths };
    this.lookGeometryCache.set(pts, { key, geometry });
    return geometry;
  }

  /**
   * Draws a stroke that has a look: the centerline is built with the look's
   * curve, spacing and detail, widths follow its width rule, and the outline is
   * the legacy ribbon or the round one.
   */
  private drawRibbonWithLook(
    ctx: Context,
    shape: Konva.Shape,
    look: WeaveStrokeLook,
    pts: WeaveStrokePoint[],
    baseW: number,
    color: string | CanvasGradient,
    dash: number[]
  ) {
    if (!pts) return;

    if (pts.length < 2) {
      const pt = pts[0];
      const r = halfWidthAt(look, baseW, pt.pressure, Infinity, Infinity, {
        variation:
          (look.variance ?? 0) > 0
            ? variationAt(this.seedOf(shape.getAttrs()), 0, 1)
            : undefined,
      });
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const scale = this.screenScale(shape);
    const { centerline, halfWidths } = this.lookGeometry(
      shape,
      look,
      pts,
      baseW,
      scale
    );

    if (look.outline === 'legacy') {
      this.drawCenterlineRibbon(
        ctx,
        centerline,
        (i) => halfWidths[i],
        color,
        dash,
        look.caps === 'merged'
      );
      return;
    }

    // `round`, and `freehand` until it has an outline of its own
    drawRoundOutline(
      ctx,
      centerline.map((p, i) => ({ x: p.x, y: p.y, r: halfWidths[i] })),
      color,
      dash,
      scale,
      look.ends ?? WEAVE_STROKE_LOOK_OPTIONAL_DEFAULTS.ends
    );
  }

  /**
   * The centerline of a stroke and the half-width at each of its points, as
   * they are drawn now: with the look in force (the saved one, or the viewer
   * preview) or as a legacy ribbon, at the current zoom. `ends` tells whether
   * the start and end are round or cut square. Coordinates are in the node's
   * own space. `null` when the stroke has no points. `override` asks for the
   * geometry the stroke would have with other points, or another look, instead
   * of its own: a look of `null` is the legacy ribbon.
   */
  getRenderedGeometry(
    shape: Konva.Node,
    override?: { points?: WeaveStrokePoint[]; look?: unknown }
  ): {
    centerline: WeaveStrokePoint[];
    halfWidths: number[];
    ends: 'round' | 'flat';
  } | null {
    const attrs = shape.getAttrs();
    const pts: WeaveStrokePoint[] | undefined =
      override?.points ?? attrs.strokeElements;
    if (!pts || pts.length === 0) return null;

    const baseW = attrs.strokeWidth ?? 1;
    const look =
      override?.look !== undefined
        ? readStrokeLook(override.look)
        : this.resolveLook(shape as Konva.Shape);

    if (!look) {
      if (pts.length < 2) {
        return {
          centerline: [...pts],
          halfWidths: pts.map((p) => Math.max((baseW * p.pressure) / 2, 0.5)),
          ends: 'round',
        };
      }
      return { ...this.legacyGeometry(pts, baseW), ends: 'round' };
    }

    // the legacy outline always closes its ends with round caps
    const ends =
      look.outline === 'legacy'
        ? 'round'
        : look.ends ?? WEAVE_STROKE_LOOK_OPTIONAL_DEFAULTS.ends;

    if (pts.length < 2) {
      const pt = pts[0];
      const r = halfWidthAt(look, baseW, pt.pressure, Infinity, Infinity, {
        variation:
          (look.variance ?? 0) > 0
            ? variationAt(this.seedOf(attrs), 0, 1)
            : undefined,
      });
      return { centerline: [pt], halfWidths: [r], ends };
    }

    const { centerline, halfWidths } = this.lookGeometry(
      shape as Konva.Shape,
      look,
      pts,
      baseW,
      this.screenScale(shape as Konva.Shape)
    );
    return { centerline, halfWidths, ends };
  }

  /**
   * Hides part of a stroke on this screen only while a drag with the eraser
   * goes on: what the given erasures cover (in the node's own space) is not
   * drawn. Nothing is saved or sent to other users, and it is left out when
   * the node is serialized. `null` draws the stroke as it is saved again. What
   * the eraser saves is the `erasures` attribute.
   */
  setEraseMask(shape: Konva.Node, mask: WeaveStrokeErasure[] | null): void {
    shape.setAttr('eraseMask', mask && mask.length > 0 ? mask : undefined);
    shape.getLayer()?.batchDraw();
  }

  getEraseMask(shape: Konva.Node): WeaveStrokeErasure[] | null {
    return shape.getAttrs().eraseMask ?? null;
  }

  /**
   * What is left to see of a stroke once its saved erasures and the `extra`
   * ones are out: the box of the centerline that still shows, or that nothing
   * does. `resolution` is how closely, in the node's units, the width of the
   * stroke is checked; by default half a screen pixel. `null` when the stroke
   * has no points.
   */
  getVisibleExtent(
    shape: Konva.Node,
    extra: WeaveStrokeErasure[] = [],
    resolution?: number
  ): WeaveVisibleExtent | null {
    const visible = this.getVisibleWindow(shape);
    if (!visible) return null;

    const erasures = [...readErasures(shape.getAttrs().erasures), ...extra];
    return visibleExtent(
      visible.line,
      holesOfAll(erasures),
      resolution ?? 0.5 / this.screenScale(shape as Konva.Shape)
    );
  }

  /**
   * The part of the rendered line that a stroke shows: all of it, or, for a
   * piece of a stroke that was erased through, the stretch between its cuts.
   * `null` when the stroke has no points.
   */
  getVisibleWindow(shape: Konva.Node): WeaveVisibleWindow | null {
    const geometry = this.getRenderedGeometry(shape);
    if (!geometry) return null;

    return windowOf(
      geometry,
      readVisibleRange(shape.getAttrs().visibleRange),
      1 / this.screenScale(shape as Konva.Shape)
    );
  }

  /**
   * What erasing the `extra` erasures from a stroke would leave of it: how many
   * separate stretches of its line still show, and the range of the piece each
   * one becomes, in the order of the line. Two stretches are apart where the
   * erased area covers the whole width of the stroke. A stretch that is under
   * a screen pixel long is not kept. `null` when the stroke has no points.
   */
  getPiecePlan(
    shape: Konva.Node,
    extra: WeaveStrokeErasure[] = [],
    resolution?: number
  ): WeavePiecePlan | null {
    const visible = this.getVisibleWindow(shape);
    if (!visible) return null;

    const attrs = shape.getAttrs();
    const erasures = [...readErasures(attrs.erasures), ...extra];
    return planPieces(
      visible,
      holesOfAll(erasures),
      resolution ?? 0.5 / this.screenScale(shape as Konva.Shape),
      readVisibleRange(attrs.visibleRange)
    );
  }

  /**
   * The box of the stroke in its own space: its own width and height, or, once
   * parts of it are erased, the box of what is left, so the frame of a
   * selection, snapping and the area it can be picked in follow what shows.
   */
  private selfRect(shape: Konva.Shape): WeaveErasureBounds {
    const full = { x: 0, y: 0, width: shape.width(), height: shape.height() };

    const saved = shape.getAttrs().erasures;
    const range = shape.getAttrs().visibleRange;
    if (!this.isErased(saved, range)) return full;

    const geometry = this.getRenderedGeometry(shape);
    if (!geometry) return full;

    const resolution = 0.5 / this.screenScale(shape);
    const bucket = Math.round(Math.log2(resolution) * 2);
    const cached = this.extentCache.get(shape);
    if (
      cached?.centerline === geometry.centerline &&
      cached.erasures === saved &&
      cached.range === range &&
      cached.width === full.width &&
      cached.height === full.height &&
      cached.bucket === bucket
    ) {
      return cached.rect;
    }

    const extent = this.getVisibleExtent(shape, [], resolution);
    const rect = extent?.bounds ?? full;
    this.extentCache.set(shape, {
      centerline: geometry.centerline,
      erasures: saved,
      range,
      width: full.width,
      height: full.height,
      bucket,
      rect,
    });
    return rect;
  }

  /**
   * The area all the ink of a stroke is in, in its own space: its points and
   * the width of the stroke all round, which no width of a look goes past.
   */
  private inkArea(
    pts: WeaveStrokePoint[],
    strokeWidth: number
  ): WeaveErasureBounds {
    const last = pts.at(-1);
    const cached = this.inkAreaCache.get(pts);
    if (
      cached?.length === pts.length &&
      cached.last === last &&
      cached.strokeWidth === strokeWidth
    ) {
      return cached.area;
    }

    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    for (const p of pts) {
      x1 = Math.min(x1, p.x);
      y1 = Math.min(y1, p.y);
      x2 = Math.max(x2, p.x);
      y2 = Math.max(y2, p.y);
    }
    const pad = strokeWidth + 2;
    const area = {
      x: x1 - pad,
      y: y1 - pad,
      width: x2 - x1 + 2 * pad,
      height: y2 - y1 + 2 * pad,
    };
    this.inkAreaCache.set(pts, {
      length: pts.length,
      last,
      strokeWidth,
      area,
    });
    return area;
  }

  /** Whether a stroke has parts erased, or is a piece that shows only a stretch of its line. */
  private isErased(erasures: unknown, range: unknown): boolean {
    return (
      (Array.isArray(erasures) && erasures.length > 0) ||
      readVisibleRange(range) !== null
    );
  }

  /** The area a stroke can be picked in: its box, with the width of the stroke all round once parts are erased. */
  private hitRect(shape: Konva.Shape): WeaveErasureBounds {
    const rect = this.selfRect(shape);
    const attrs = shape.getAttrs();
    if (!this.isErased(attrs.erasures, attrs.visibleRange)) return rect;

    const pad = (shape.getAttrs().strokeWidth ?? 1) / 2;
    return {
      x: rect.x - pad,
      y: rect.y - pad,
      width: rect.width + 2 * pad,
      height: rect.height + 2 * pad,
    };
  }

  /** Draws the stroke with its look, or as the legacy ribbon, in full. */
  private drawBody(
    ctx: Context,
    shape: Konva.Shape,
    strokeElements: WeaveStrokePoint[]
  ) {
    const color = shape.getAttrs().stroke ?? 'black';
    const strokeWidth = shape.getAttrs().strokeWidth ?? 1;
    const dash = shape.getAttrs().dash ?? [];

    const look = this.resolveLook(shape);
    if (look) {
      this.drawRibbonWithLook(
        ctx,
        shape,
        look,
        strokeElements,
        strokeWidth,
        color,
        dash
      );
      return;
    }

    this.drawRibbonWithDash(ctx, strokeElements, strokeWidth, color, dash);
  }

  /**
   * Where a piece of a stroke that was erased through may draw: the stretch of
   * the line between its cuts, a little wider than the ink. `null` for a stroke
   * that draws all of its line.
   */
  private keepRegion(shape: Konva.Shape): WeaveKeepRegion | null {
    const attrs = shape.getAttrs();
    const range = readVisibleRange(attrs.visibleRange);
    const pts: WeaveStrokePoint[] | undefined = attrs.strokeElements;
    if (!range || !pts || pts.length === 0) return null;

    const scale = this.screenScale(shape);
    const bucket = Math.round(Math.log2(scale) * 2);
    const last = pts.at(-1);
    const baseW = attrs.strokeWidth ?? 1;
    const seed = this.seedOf(attrs);

    const cached = this.keepCache.get(shape);
    if (
      cached?.points === pts &&
      cached.length === pts.length &&
      cached.last === last &&
      cached.baseW === baseW &&
      cached.look === attrs.look &&
      cached.preview === this.previewLook &&
      cached.seed === seed &&
      cached.range === attrs.visibleRange &&
      cached.bucket === bucket
    ) {
      return cached.region;
    }

    const visible = this.getVisibleWindow(shape);
    const region = visible?.restricted
      ? keepRegionOf(
          visible.line,
          visible.planes,
          WeaveStrokeNode.KEEP_MARGIN_PX / scale,
          WeaveStrokeNode.KEEP_TOLERANCE_PX / scale
        )
      : null;

    this.keepCache.set(shape, {
      points: pts,
      length: pts.length,
      last,
      baseW,
      look: attrs.look,
      preview: this.previewLook,
      seed,
      range: attrs.visibleRange,
      bucket,
      region,
    });
    return region;
  }

  private drawShape(ctx: Context, shape: Konva.Shape) {
    const attrs = shape.getAttrs();
    const strokeElements: WeaveStrokePoint[] = attrs.strokeElements;

    if (strokeElements?.length === 0) {
      return;
    }

    // A piece of a stroke that was erased through draws only its own stretch of
    // the line, and what an eraser took off, saved or still being dragged, is
    // clipped out while the stroke is drawn as ever, so what is left is the
    // stroke as it was drawn, to the edge of the eraser.
    if (
      strokeElements &&
      (attrs.erasures || attrs.eraseMask || attrs.visibleRange)
    ) {
      const keep = attrs.visibleRange ? this.keepRegion(shape) : null;
      const holes = holesOfAll([
        ...readErasures(attrs.erasures),
        ...readErasures(attrs.eraseMask),
      ]);
      const area = this.inkArea(strokeElements, attrs.strokeWidth ?? 1);
      const reaching = holes.filter((hole) => holeReaches(hole, area));
      if (keep || reaching.length > 0) {
        ctx.save();
        if (keep) clipToKeepRegion(ctx, keep);
        clipOutHoles(ctx, area, reaching);
        this.drawBody(ctx, shape, strokeElements);
        ctx.restore();
        return;
      }
    }

    this.drawBody(ctx, shape, strokeElements);
  }

  onRender(props: WeaveElementAttributes): WeaveElementInstance {
    const stroke = new Konva.Shape({
      ...props,
      name: 'node',
      sceneFunc: (ctx, shape) => {
        this.drawShape(ctx, shape);
      },
      dashEnabled: false,
      hitFunc: (context, shape) => {
        const rect = this.hitRect(shape);
        context.beginPath();
        context.rect(rect.x, rect.y, rect.width, rect.height);
        context.closePath();
        // important Konva method that fill and stroke shape from its properties
        context.fillStrokeShape(shape);
      },
    });

    this.setupDefaultNodeAugmentation(stroke);

    // Once parts of the stroke are erased its box is that of what is left.
    stroke.getSelfRect = () => this.selfRect(stroke);

    // The stroke of this node is its ink, not a border. Callers that leave the
    // border out of a box (the frames of a selection or a hover, snapping,
    // aligning, what is on screen) would cut a thick line short at its ends.
    stroke.getClientRect = function (config) {
      return Konva.Shape.prototype.getClientRect.call(this, {
        ...config,
        skipStroke: false,
      });
    };

    const defaultTransformerProperties = this.defaultGetTransformerProperties(
      this.config.transform
    );

    stroke.getTransformerProperties = function () {
      return defaultTransformerProperties;
    };

    this.setupDefaultNodeEvents(stroke);

    stroke.getNodeAnchors = function () {
      return [];
    };

    return stroke;
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    nodeInstance.setAttrs({
      ...nextProps,
    });

    const nodesSelectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    if (nodesSelectionPlugin) {
      nodesSelectionPlugin.getTransformer().forceUpdate();
    }
  }

  getZoomPlugin() {
    const zoomPlugin =
      this.instance.getPlugin<WeaveStageZoomPlugin>('stageZoom');
    return zoomPlugin;
  }

  scaleReset(node: Konva.Node): void {
    const strokeNode = node as Konva.Shape;
    const oldPoints = [...strokeNode.getAttrs().strokeElements];
    const newPoints = [];
    for (const actPoint of oldPoints) {
      const point = {
        ...actPoint,
        x: actPoint.x * strokeNode.scaleX(),
        y: actPoint.y * strokeNode.scaleY(),
      };
      newPoints.push(point);
    }
    const erasures = readErasures(strokeNode.getAttrs().erasures);
    const range = readVisibleRange(strokeNode.getAttrs().visibleRange);
    strokeNode.setAttrs({
      strokeElements: newPoints,
      // what was erased stays where it was erased
      ...(erasures.length > 0
        ? {
            erasures: erasures.map((erasure) =>
              scaleErasure(erasure, strokeNode.scaleX(), strokeNode.scaleY())
            ),
          }
        : {}),
      // and a piece keeps the same stretch of the line
      ...(range
        ? {
            visibleRange: scaleRange(
              range,
              strokeNode.scaleX(),
              strokeNode.scaleY()
            ),
          }
        : {}),
    });

    node.width(Math.max(5, node.width() * node.scaleX()));
    node.height(Math.max(5, node.height() * node.scaleY()));

    // reset scale to 1
    node.scale({ x: 1, y: 1 });
  }

  serialize(instance: WeaveElementInstance): WeaveStateElement {
    const attrs = instance.getAttrs();

    const cleanedAttrs = { ...attrs };
    delete cleanedAttrs.mutexLocked;
    delete cleanedAttrs.mutexUserId;
    delete cleanedAttrs.draggable;
    delete cleanedAttrs.sceneFunc;
    delete cleanedAttrs.hitFunc;
    delete cleanedAttrs.overridesMouseControl;
    delete cleanedAttrs.dragBoundFunc;
    delete cleanedAttrs.eraseMask;

    return {
      key: attrs.id ?? '',
      type: attrs.nodeType,
      props: {
        ...cleanedAttrs,
        isCloned: undefined,
        isCloneOrigin: undefined,
        id: attrs.id ?? '',
        nodeType: attrs.nodeType,
        children: [],
      },
    };
  }
}
