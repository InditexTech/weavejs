# Design

## Context

- `WeavePlugin.onInit` runs once after the first render, whether or not the plugin is enabled. `nodesSnapping` creates its layer there, in code.
- Konva 10.0.2 redraws every layer when the stage position, scale or size changes (`Node._requestDraw`).
- Export works on `stage.clone()` and destroys only the selection and grid layers. The minimap hides a fixed list of layers. `utils/stage-motion.ts` lowers the pixel ratio of every layer while the stage moves.
- In upscale mode the stage content is scaled with CSS by the `upscaleScale` stage attribute.

## Goals / Non-Goals

**Goals:** the behavior in the specs, with a draw path B2 can extend with hit regions and pins.

**Non-Goals:** hit regions, guide reading, a DOM overlay, configurable units, built-in themes.

## Decisions

1. **Own Konva layer (`rulersLayer`), `listening: false`, created on enable and destroyed on disable.** Not added to `defaultInitialState`, so existing rooms need no migration. Alternatives: `utilityLayer` (image and crop destroy its children); a DOM overlay (rejected in #1324).
2. **One custom shape that reads everything at draw time** (stage transform, size, `upscaleScale`, selection, pointer) and draws in screen space. Pan, zoom and resize need no wiring; other changes only call `batchDraw` on the ruler layer. Redraw triggers: `onNodesChange`, `onSelectionSet` (new: `setSelectedNodes` and `selectNone` do not emit `onNodesChange`), `onDrag`, `onTransform`, `onStateChange`, `onFontsLoaded`, stage `pointermove`, container `pointerleave`, `setStyle`.
3. **Pure `ticks.ts`** maps (range, scale, minimum spacing) to a 1-2-5 step, major and minor values. Minor divisions: 5, 4, 5. Values are rounded to the step's precision.
4. **Selection extent** is the union of `getClientRect` (no shadow, no stroke) of `getSelectedNodes()` of the selection plugin, converted to world values. A frame is measured from its width and height, because its client rect includes its border.
5. **Generic overlay flag** (a layer attribute) read by export (destroy in the clone), minimap (hide, and restore right after drawing, only those it hid) and stage motion (keep the pixel ratio). Only the rulers set it here. Alternative: hardcoding the ruler layer id in three places.
6. **Layer order:** move to top on creation and whenever a layer is added to the stage.
7. **Style:** defaults merged with `mergeExceptArrays`; `inset` is part of the style. Colours are validated by assigning them to a 2D context; an invalid one falls back to the default with one warning. `formatLabel` and `enabled` are constructor-only.
8. **Server side:** no layer is created.

## Cost measurement (task 1.1)

Konva 10.0.2 in Chromium on an Apple M1 Pro, 1920x1080 at pixel ratio 2, six layers and 3000 shapes, median of 360 frames per case, two runs. The ruler layer adds 0.5 to 0.7 ms per frame while panning or zooming (about 0.5 ms of it is the cost of an empty layer), below the 2 ms limit. Its canvases take 31.6 MB (scene) and 7.9 MB (hit). A first method that read pixels back from every layer canvas reported 3 to 4 ms and was discarded.

## Risks / Trade-offs

- [One more layer costs memory and frame time, and Konva warns above 5 layers] → Measured first (task 1.1); stop and rethink if pan or zoom frame time grows by more than 2 ms on a large board at pixel ratio 2.
- [Keeping full resolution while moving costs draw time] → The ruler draws few primitives; covered by the same measurement.
- [Clicks pass through the rulers] → Documented; B2 adds the pointer handling.
- [Selection extent on every drag event] → Computed once per frame, at draw time.
