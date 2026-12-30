## Context

`WeaveStageGridPlugin` destroys and recreates its Konva nodes in `onRender`, guarded by a change check on position and scale that starts with the values of an untouched stage.

## Goals / Non-Goals

Goals: #1489 to #1492 in one PR. Non-goals: snapping, fixed spacing, isometric grid, grid in exports.

## Decisions

- **One `Konva.Shape`** drawing in screen space from the stage transform and size. Konva already redraws on pan, zoom and resize, so the change check and the input tracking go away. The shape is re-attached on `onStateChange` if the layer is recreated.
- **Lines** are one path per level (faded, regular, major, origin), stroked in that order.
- **Dots, squares and crosses** are a repeating pattern of one cell, which carries the faded positions, so the cost does not grow with the number of points. Major points and the origin are drawn directly.
- **Defaults per theme and type.** Dots need more opacity than lines, so colors and ratio resolve as theme and type defaults, overridden by what the app set.
- **Rulers mode** reuses the tick step of the rulers plugin, with its `minSpacing` when registered.
- **Full resolution while moving** through the layer attribute the rulers use; the grid is now cheap.
- **Missing layer** logs a warning and draws nothing: all layers come from room data.
- **Public methods** `renderGrid` and `onRender` stay and request a redraw; `getShapeAdaptiveSpacing` stays, deprecated.
- **Exports** disable and enable the grid silently.

## Risks / Trade-offs

- The default look changes for apps that do not set colors → listed in the changelog (#1492).
- A pattern is resampled at fractional pixel sizes → cell sized in device pixels.
