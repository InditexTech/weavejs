# WeaveStrokeNode

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/stroke/

## Overview

The [WeaveStrokeNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/stroke/stroke.ts) class represents a multi-point continuous line or path on the Weave.js canvas. It is a versatile and essential node type for building tools like freehand drawing.

Built on top of Konva’s [Shape](https://konvajs.org/api/Konva.Shape.html) class shape under the hood, the WeaveStrokeNode offers full control over the line’s geometry, style, and behavior—all synchronized in real time across users.

The class extends the [WeaveNode](node.md) class

## Type

This node `nodeType` property value is `stroke`.

## Import

```shell
import { WeaveStrokeNode } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStrokeNode(params?: WeaveStrokeNodeParams);
```

## TypeScript types

```ts
type WeaveNodeTransformerProperties = Konva.TransformerConfig;

type WeaveStrokeProperties = {
  splineResolution: number; // Minimum subdivisions per curved spline span
  splineTargetEdge: number; // Target rendered edge length, in canvas units
  splineMaxSteps: number; // Upper bound on subdivisions for a single span
  resamplingSpacing: number; // Spacing for resampling points
  isEraser?: boolean; // Whether the stroke is an eraser
  transform?: WeaveNodeTransformerProperties;
};

type WeaveStrokeNodeParams = {
  config: Partial<WeaveStrokeProperties>;
};

type WeaveStrokePoint = {
  x: number;
  y: number;
  pressure: number;
};
```

## Parameters

For `WeaveStrokeNodeParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveStrokeProperties>` | Required | Config parameters for the node. |

For `WeaveStrokeProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `splineResolution` | `number` |   | `8` | Minimum number of subdivisions used for a curved span of the smoothed curve. Longer spans are subdivided further, by arc length, so that rendered smoothness does not depend on how far apart the recorded points happen to be. |
| `splineTargetEdge` | `number` |   | `1` | Target length, in canvas units, of a single rendered edge. Lower values produce a smoother silhouette at the cost of proportionally more rendered vertices. |
| `splineMaxSteps` | `number` |   | `48` | Upper bound on the subdivisions used for one span, so an unusually long span cannot inflate the vertex count without limit. |
| `resamplingSpacing` | `number` |   | `2` | Minimum spacing between the control points fed to the spline. Applied after simplification, so it mainly guards against duplicate and near-duplicate samples. |
| `isEraser` | `boolean` |   | `false` | Whether the stroke behaves as an eraser. |

> **Note**
> `splineResolution` and `resamplingSpacing` were previously accepted but ignored — the renderer used hardcoded values regardless. They now take effect, so a node that passed non-default values will render differently than it did before.

## Default values

```ts
const WEAVE_STROKE_NODE_DEFAULT_CONFIG = {
  splineResolution: 8,
  splineTargetEdge: 1,
  splineMaxSteps: 48,
  resamplingSpacing: 2,
  isEraser: false,
};
```

## Stroke look

A stroke can carry a `look` attribute that says how it is drawn. The look is saved with the stroke, so every viewer and every export draws it the same way. A stroke without a look, or with a look whose `version` is not `1`, is drawn exactly as in earlier releases.

```ts
type WeaveStrokeLook = {
  version: 1;
  outline: 'legacy' | 'round' | 'freehand';
  curve: 'uniform' | 'centripetal' | 'none';
  pressureInterp: 'catmullRom' | 'linear';
  zoomAware: boolean;
  spacingPx: number;
  edgePx: number;
  caps: 'separate' | 'merged';
  ends?: 'round' | 'flat';
  variance?: number;
  width: {
    min: number;
    max: number;
    gamma: number;
    taperStart: number;
    taperEnd: number;
    easing?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
    nibAngle?: number;
    nibContrast?: number;
  };
};
```

Missing or invalid fields fall back to the legacy values, and numbers are clamped to a safe range.

| Field | Effect |
| --- | --- |
| `outline` | `legacy` is the offset ribbon of earlier releases. `round` draws the union of the tangent quads between neighbours, merged into one polygon where the path bends only slightly, with a disc at every real bend and at the ends, in one fill. Turns, reversals and ends are round and a translucent colour stays uniform. `freehand` currently draws like `round`; it has no outline of its own yet. |
| `curve` | `uniform` is the earlier Catmull-Rom curve. `centripetal` does not overshoot or form cusps when points are unevenly spaced. `none` joins the points with straight edges. |
| `pressureInterp` | `linear` never leaves the range of the two neighbouring pressures. `catmullRom` is smooth and clamped to that range. |
| `zoomAware` | Spacing and subdivision are in screen pixels, so no facet shows at high zoom. Tapers are measured in screen pixels too. |
| `caps` | With the `legacy` outline, `separate` draws the round ends over the fill, as before. `merged` puts them in the same fill, so a translucent colour is not darker at the ends. |
| `ends` | Optional, `round` by default. With the `round` outline, `flat` draws no disc at the start and end, so they are cut square; a stroke of a single point, or of a single dash, is still a disc. A viewer from a release that does not know the field draws round ends. |
| `variance` | Optional, from `0` (none, the default) to `1`. Varies the width smoothly along the stroke, by up to half of it at `1`. The variation depends only on the id of the stroke and the distance along it, so every viewer, every redraw and every zoom level draws the same widths. The preview shown while a stroke is finished and the saved stroke use the same seed. A viewer from a release that does not know the field draws a constant width. |
| `width` | Half-width is the stroke width times a fraction between `min` and `max`, following pressure raised to `gamma`, narrowing over `taperStart` and `taperEnd` with the shape of `width.easing` (`linear`, `easeIn`, `easeOut`, the default, or `easeInOut`). A stroke shorter than `taperStart` and `taperEnd` together shortens both in proportion, so that it still reaches its full width where they meet; a longer one is drawn over the distances given. The defaults reproduce the earlier width. |

### Nib

A look can give the stroke a flat nib, like a calligraphy or fountain pen, with `width.nibAngle` (in degrees, from `-180` to `180`, `0` by default) and `width.nibContrast` (from `0`, the default, to `1`).

The width at a point follows the angle between the direction of travel and the nib: it is the full width when the stroke goes across the nib and narrows, by up to `nibContrast` of it, as the stroke goes along the nib. At a contrast of `0.7` a stroke along the nib is 30% as wide as one across it.

- The direction of travel is read over a distance of two stroke widths (at least four canvas units) centred on the point, so a jittery path does not make the width jitter.
- It applies to the `legacy` ribbon and to the `round` outline, and multiplies the pressure width and the variance.
- A viewer from a release that does not know the fields draws the width without the nib.

### Viewer-side preview

```ts
const stroke = weave.getNodeHandler<WeaveStrokeNode>('stroke');
stroke.setLookPreview({ version: 1, outline: 'round' });  // draw every stroke with this look
stroke.setLookPreview(null);                              // back to the saved looks
```

The preview only changes how this screen draws. It does not change any saved stroke and other users do not see it.

### Rendered geometry

```ts
const stroke = weave.getNodeHandler<WeaveStrokeNode>('stroke');
const geometry = stroke.getRenderedGeometry(konvaStrokeNode);
// { centerline: WeaveStrokePoint[], halfWidths: number[], ends: 'round' | 'flat' } | null

// the geometry the stroke would have with other points, or another look (null is the legacy ribbon)
stroke.getRenderedGeometry(konvaStrokeNode, { points: otherPoints, look: otherLook });
```

Returns the centerline of a stroke and the half-width at each of its points, as the stroke is drawn now, so a feature that works on the drawn shape does not have to rebuild it from the saved points. It returns `null` when the stroke has no points.

- The geometry follows the look in force: the saved look, or the viewer-side preview when one is on. A stroke with no look gets the legacy ribbon’s centerline and widths.
- Coordinates are in the node’s own space, like `strokeElements`.
- For a look that follows the zoom (`zoomAware`) the centerline depends on the current zoom, so ask for it again after the zoom changes.
- The line reaches the last point of the stroke, whatever the spacing of its points, so the same shape drawn from dense points and from a few ends in the same place.
- The geometry of a stroke is kept while its points, width and look are the same, so asking again, or redrawing, does not build it again.
- `ends` is `flat` only for a `round` or `freehand` outline with `ends` set to `flat`; in every other case the ends are round.

### Erasures

A stroke can have parts of it erased. The `erasures` property lists, for each stretch of a drag with the [stroke eraser](../actions/stroke-eraser-tool.md) over the stroke, the eraser and the path of its centre. The stroke is not cut: its points, look, box and id stay as they were, and the renderer draws it with the erased areas clipped out.

```ts
type WeaveStrokeErasure =
  | { shape: 'circle'; radius: number; points: number[] }
  | { shape: 'square'; axes: [number, number, number, number]; points: number[] };
```

- `points` is the path of the centre of the eraser, as x, y, x, y, …​, in the node’s own space, like `strokeElements`. One point is a click.
- A circle is the area within `radius` of the path. A square is the area a square sweeps as its centre follows the path; `axes` are the vectors from its centre to the middle of two neighbouring sides (x and y of one, then x and y of the other), so a square that the rotation or scale of the node has turned into a parallelogram is kept as it was.
- What is left is the stroke as it was drawn, to the edge of the eraser: an arc for a circle, straight sides for a square, the edge of the swept area for a drag. No round or square end is added where the stroke is erased, and nothing outside the area changes. An eraser that does not cover the whole width of a stroke leaves the part it did not cover.
- The erased areas may overlap. It works for strokes with no look, for the `legacy` outline, and for the `round` and `freehand` outlines, with the widths, taper, variance, nib, dash and colour the stroke has.
- An entry that is not well formed (no points, a radius that is not positive, numbers that are not finite) is left out, and the stroke is drawn with the rest. A stroke without erasures, or whose erasures do not reach it, is drawn exactly as before.
- When the stroke is resized, its erasures are scaled with its points: the paths and the axes of a square along each axis, and the radius of a circle by the mean of the two scales.
- A viewer of a release that does not know `erasures` draws the stroke in full, and what was erased stays in the saved data of the stroke. The same goes for `visibleRange`: a viewer that does not know it draws each piece of a cut stroke in full.

### Visible range

An erase that cuts a stroke in two leaves each piece with its own stretch of the line: the `visibleRange` property names it by a cut at each end that is not the end of the stroke.

```ts
type WeaveStrokeCut = { x: number; y: number; at: number }; // at: from 0 to 1, along the line
type WeaveStrokeVisibleRange = { start?: WeaveStrokeCut; end?: WeaveStrokeCut };
```

- `x` and `y` are the place of the cut in the space of the node, on the line of the stroke. `at` is how far along the line the cut is, from 0 to 1; it tells the places apart where a line crosses itself.
- A missing `start` is the start of the line, a missing `end` its end. A range that does not fit the line of the stroke is ignored, and the whole stroke is drawn.
- The stretch is drawn with the look, width, taper, variance and dash of the whole stroke, so the pieces of a stroke drawn together draw what the stroke drew, to the edge of each cut and of the erasures.
- The box and the pick area of a piece are those of its stretch. A resize scales the cut points with the points of the stroke.
- A piece has a `seedId`, the id of the stroke it was cut from, which seeds the width variation: the pieces vary as the stroke did. A stroke without one is seeded by its own id.

### Erase mask

```ts
const stroke = weave.getNodeHandler<WeaveStrokeNode>('stroke');
stroke.setEraseMask(konvaStrokeNode, [
  { shape: 'circle', radius: 6, points: [40, 10, 60, 10] },
]);
stroke.setEraseMask(konvaStrokeNode, null);  // draw the stroke as it is saved
stroke.getEraseMask(konvaStrokeNode);        // the current mask, or null
```

Hides part of one stroke on this screen, as erasures that are not saved yet: the same entries as `erasures`, applied together with them. The stroke eraser uses it while a drag goes on, so the preview is drawn by the same code as the saved erase.

- The mask only changes how this screen draws. It is not saved, other users do not see it, and it is left out when the node is serialized.
- It does not change the box of the stroke.

### What is left to see

```ts
const stroke = weave.getNodeHandler<WeaveStrokeNode>('stroke');
stroke.getVisibleExtent(konvaStrokeNode);
// { empty: boolean, bounds: { x, y, width, height } | null } | null

// with erasures that are not saved yet, and how closely the width is checked, in the node's units
stroke.getVisibleExtent(konvaStrokeNode, extraErasures, 0.5);
```

Estimates which places along the centerline still have some of their width showing after saved and additional erasures. `bounds` is the approximate box of that centerline, with a sample on each side. It is not the measured box of the clipped ink. `empty` is true when no sampled ink remains. The method returns `null` when the stroke has no points.

- The line is looked at along its length, no more than twice `resolution` apart, also in a long straight stretch between two points, and across its width at `resolution`; by default half a screen pixel.
- The estimate excludes a location only when every sample across its width lies inside an erasure.

### The box of a stroke

The box of a stroke follows its rendered ink, including pressure, tapers, caps, and the visible parts of a dash pattern. Selection frames, hover frames, and multi-selection halos use this box without adding the configured stroke width as padding. The frame is still rectangular, so it can contain empty space around a bend.

- `getClientRect` of the node gives it, also to a caller that leaves the stroke of a node out of its box: the `stroke` of this node is its ink, not a border.
- The `width` and `height` of the node are still those of the box of the points, and are saved as they were.
- An untouched multi-point stroke can be picked on the ink or within three screen pixels of it. Empty space farther away, even inside the frame, does not select it. An untouched dot retains its larger click target while its frame follows its diameter.
- For an erased stroke or a split piece, the box follows the rendered ink after clipping. Click the remaining ink to select it; an erased gap does not select either piece. The temporary erase mask does not change the box or pick area.
- Snapping, alignment, fitting, and export cropping use the same box. If clipping leaves no ink, the stroke keeps its unclipped box. Bounds are cached until the outline, clipping, or zoom changes.
