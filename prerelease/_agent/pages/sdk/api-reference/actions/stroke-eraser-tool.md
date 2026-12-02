# WeaveStrokeEraserToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/stroke-eraser-tool/

## Overview

The [WeaveStrokeEraserToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/stroke-eraser-tool/stroke-eraser-tool.ts) class lets users erase an area of the strokes drawn with the [brush tool](brush-tool.md). The user drags the eraser, a circle or a square, over a stroke and the parts it covers are removed, to the edge of the eraser; what is left of the stroke is the stroke as it was drawn.

It is a separate action from the [WeaveEraserToolAction](eraser-tool.md), which deletes a whole node with a click. Both can be registered in the same application.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `strokeEraserTool`.

## Import

```shell
import { WeaveStrokeEraserToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStrokeEraserToolAction(params?: WeaveStrokeEraserToolParams);
```

## TypeScript types

```ts
type WeaveStrokeEraserShape = 'circle' | 'square';

type WeaveStrokeEraserToolProps = {
  size: number;
  shape: WeaveStrokeEraserShape;
};

type WeaveStrokeEraserToolParams = {
  config?: Partial<WeaveStrokeEraserToolProps>;
};
```

## Parameters

For `WeaveStrokeEraserToolParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveStrokeEraserToolProps>` |   | Config parameters for the tool. Every field is optional. |

For `WeaveStrokeEraserToolProps`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `size` | `number` |   | `24` | Diameter of a circular eraser, or side of a square one, in screen pixels. It is converted to canvas units with the zoom at every pointer sample, so the eraser covers the same area of the screen at any zoom. |
| `shape` | `WeaveStrokeEraserShape` |   | `circle` | `circle` or `square`. A square keeps its sides parallel to the edges of the screen, whatever the rotation of the stroke it erases. |

A value that is not valid (a size that is not a positive number, an unknown shape) is replaced by its default.

The properties can be changed at runtime with `updateProps`, also while the tool is in use: the ring that shows the eraser follows the change at once. For example, to let the user switch between the circle and the square:

```ts
const eraser = instance.getActionHandler<WeaveStrokeEraserToolAction>("strokeEraserTool");

eraser?.updateProps({ shape: "square" });
eraser?.updateProps({ size: 40 });
```

On a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";
import type { WeaveStrokeEraserToolAction } from "@inditextech/weave-sdk";

const StrokeEraserShapeToggle = () => {
  const instance = useWeave((state) => state.instance);
  const [shape, setShape] = React.useState<"circle" | "square">("circle");

  const toggle = React.useCallback(() => {
    const next = shape === "circle" ? "square" : "circle";
    instance
      .getActionHandler<WeaveStrokeEraserToolAction>("strokeEraserTool")
      ?.updateProps({ shape: next });
    setShape(next);
  }, [instance, shape]);

  return <button onClick={toggle}>Eraser: {shape}</button>;
};
```

## Trigger

```ts
instance.triggerAction("strokeEraserTool");
```

## Behaviour

- While the user drags, the parts of the strokes the eraser covers are hidden on that user’s screen only (the local [erase mask](../nodes/stroke.md#erase-mask)), drawn by the same code that draws the saved erase. Nothing is written to the shared document and other users see no change.
- The eraser path is the area it sweeps between each pointer sample and the next, so a fast drag does not skip a stroke between two samples.
- On release the erase is written in a single transaction, so one undo restores everything the drag changed. Pressing `Escape` during the drag discards it and writes nothing; pressing it with no drag in progress leaves the tool.
- A mutex lock is taken on the strokes that change while the erase is written. If the write fails, the previews are taken off, nothing is left locked, the failure is logged and the tool carries on.
- A finger or a pen works as a mouse does: the tool keeps the browser from scrolling or zooming the page under a drag (`touch-action: none` on the stage while it is active), only the pointer that began the erase counts, and a pinch, or the browser cancelling the pointer, drops it without writing.
- A stroke whose last erase the host has not yet rendered is skipped until it has, so a quick second drag never erases a stroke that is about to change.
- Only nodes of type `stroke` are erased. Other nodes, including the single-line [stroke-single](../nodes/stroke-single.md) node, are never touched. A stroke that is `locked`, or locked by another user, is skipped and shows no preview.

### What is saved

What the eraser took off is saved on the stroke, in its `erasures` property (see [erasures](../nodes/stroke.md#erasures)): for each stretch of the drag over the stroke, the eraser and the path of its centre, in the space of the stroke.

An erase that leaves more than one stretch of a stroke visible cuts it into pieces, one stroke for each stretch:

- The first piece keeps the id, the place in the stack, the points, the look, the colour, width, opacity, blend mode, dash and `inputMeta` of the stroke. The other pieces are added right after it, with new ids and the same points, look and seed, so that together they draw what the stroke drew.
- Each piece draws only its own stretch of the line, given by a `visibleRange` (see [visible range](../nodes/stroke.md#visible-range)), and keeps only the erasures that reach its ink.
- What is left is the stroke as it was drawn, to the edge of the eraser: an arc of the circle, the sides of the square, or, for a drag, the edge of the area swept. No round or square end is added where the stroke is erased, and nothing outside the area the eraser covered changes.
- An eraser that is narrower than a stroke takes a channel out of it; one that does not cover the whole width leaves the part it did not cover.
- The path of each stretch is reduced to a tenth of a screen pixel of the path of the drag, and its numbers are rounded, so a straight drag is saved as two points and a click as one.
- A stroke is written only when the eraser reaches its ink, as far as its centerline and widths tell, so a drag that crosses the box of a diagonal line without touching it changes nothing.
- A stretch of the line shorter than a screen pixel between two cuts is not kept as a piece.
- A stroke with nothing left to see is removed in the same step.
- When the stroke is moved, rotated, put in a group or resized, the erasures and the cuts follow it.
- The selection frame follows each piece’s remaining ink without extra padding. Click the ink to select a piece; a click in the erased area does not select it. See [The box of a stroke](../nodes/stroke.md#the-box-of-a-stroke).
- All the pieces of one gesture are written in one transaction, so one undo restores the stroke.

## Known limitations

- **Older viewers.** A viewer of a release before this one knows neither `erasures` nor `visibleRange`, and draws each stroke in full: the erased parts show again, and each piece of a cut stroke is drawn in full over the others, so a translucent colour darkens. That includes a server-side render or an export made with an older release: use this release or a later one wherever the strokes are drawn.
- **The data grows.** Each piece keeps all the points of its stroke, and the erased ink stays in the data.
- **Pieces are separate strokes.** A line cut in two is two strokes: each is selected, moved and deleted on its own, and they are not joined again.
- **Slivers.** The erase is exact, so an eraser that does not cover the whole width of a stroke, such as one of 24 pixels dragged along a line 22 pixels wide a pixel off its middle, leaves a sliver of the part it did not cover. Use a larger eraser.
- **Concurrent erases.** If two users erase the same stroke within the time it takes the mutex lock to reach the other, one of the two erases can be lost: the last write wins. The lock is the mitigation.
- **Uneven scale.** A stroke scaled differently on each axis keeps the eraser round in screen space only on average: the radius of a circle follows the mean scale. A square follows the scale exactly.
