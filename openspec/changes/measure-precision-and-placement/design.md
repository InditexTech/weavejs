# Design

## Context

- `actions/measure-tool/measure-tool.ts` reads the raw pointer on each click and previews only a line. It parents the new measure to the container under the first click.
- `nodes/measure/measure.ts` computes the same geometry twice (`onRender`, `onUpdate`). Its handle listeners close over text size, orientation and dimension points taken when the handles were made, and are not remade after an endpoint drag.
- A zero-length segment divides by zero and produces `NaN` geometry.
- Guide collection in `plugins/nodes-snapping` is private, bound to the drag state of one container, and its tolerance is in scene units.
- `getClientRect` of a node is axis-aligned; a frame's also includes its title.
- A frame clips its children to its body.

## Goals / Non-Goals

**Goals:**

- One point resolver and one geometry function, used by the tool, the handles and the preview, so what is previewed is what is saved.
- Pure functions for both, testable without a stage.

**Non-Goals:**

- Changing how dragged or transformed nodes snap.
- Snapping of other tools.

## Decisions

### Pure geometry module

`nodes/measure/geometry.ts` takes `from`, `to`, `separation`, `orientation`, text size and padding and returns every line, dot and text placement. `onRender`, `onUpdate`, the handle positions, the three-click preview and the "fits in a frame" test all use it. Alternative: preview with `onRender` on the utility layer — rejected, it registers instance listeners and node events.

The separation handle computes the signed distance from the pointer to the measured line, minus the handle offset, clamped to 0 (it does not cross sides, as today), reading the current attributes on each event. This removes the stale values.

### Snap points are a node hook

Konva nodes get `getSnapPoints()`, like the other augmentations in `node.ts`. Default: the corners of the local self rect (no stroke) through the node's absolute transform, in stage coordinates. Frame: the corners of `frameWidth` x `frameHeight`. Measure: its two points. Connector: none. Candidates are the visible `.node` descendants of the main layer in the viewport, collected once per gesture and again on zoom or pan. Alternative: a type switch inside the measure code — rejected, custom nodes could not take part.

`getVisibleNodes` is not reused: it is per container and toggles the transformer.

### Guides come from the snapping plugin

Two public methods are added to `WeaveNodesSnappingPlugin`: one returns the guide lines for a set of containers as `{ orientation, value }` in stage coordinates (node edges and centers optional, custom and static guides by visibility), one draws or clears the matched lines with the existing renderer. Collection is extracted from `getGuidesFromOtherNodes` and `getAllGuides`, not duplicated. Containers are the main layer and the frame under the pointer; guides of a rotated container are not axis-aligned and are skipped.

### Resolver order

`resolveMeasurePoint({ pointer, anchor, corners, guides, tolerance, lock, bypass })`, with `tolerance = screen px / stage scale`.

1. Without lock: the nearest corner within tolerance; else x and y independently against guides; else the pointer.
2. With lock: project on the nearest 45 degree ray from the anchor; take the nearest ray/guide intersection within tolerance. Axis headings copy the anchor coordinate, with no trigonometry, so they are exact.

`bypass` (`Cmd/Ctrl`) drops corners and node guides. The tool keeps the last pointer and re-resolves on modifier `keydown`/`keyup`.

### Config

```ts
// WeaveMeasureNodeProperties
interaction: {
  snapping: { enabled: true, tolerance: 5 }, // screen px
  separationStep: 10,                        // scene px
}
// WeaveMeasureToolProperties
mode: 'two-click' | 'three-click'            // 'two-click'
```

Handles live in the node and the tool needs the same values, so the node handler exposes its `interaction` config to the tool. Params are already `DeepPartial`, so existing callers keep working.

### Parenting

One function, given the measure's geometry in stage coordinates, returns the innermost visible frame whose body contains all of it (tested in the frame's local space), else the main layer. The tool uses it in place of the first-click container. The node uses it on handle release and in `flipOrientation`, then calls `moveNodeToContainer` in the same `stateTransactional` as the geometry update, so it is one undo step, and reselects the node, which the move re-creates. It is not run for measures inside a group or from `onUpdate`, so remote changes never trigger it.

Alternatives: keep the first-click container (measure can be clipped), or let measures escape frame clipping (changes how frames render).

## Risks / Trade-offs

- [A measure outside a frame no longer moves with it] → Accepted; documented.
- [`moveNodeToContainer` keeps the absolute rotation as the local one, wrong inside a rotated frame; frames do not rotate by default] → Convert the two points to the target's space instead of relying on it, and test a rotated frame.
- [`Ctrl`+click opens the context menu on macOS] → Use `Cmd` there; say so in the docs.
- [Many nodes make corner collection slow] → Collect once per gesture, viewport only.
- [Snapping is on by default and changes where clicks land] → 5 screen px, `Cmd/Ctrl` bypass, config switch.
