# Design

## Context

- `rulersLayer` is `listening: false` and redraws one custom shape that reads everything at draw time.
- Many tools bind `stage.on('pointer…')` without checking the target. Konva dispatches the pointer, mouse, touch and click families separately (`pointerclick` is used by frame, text, measure, connector and eraser tools).
- `WeaveGuideToolAction` always returns to `selectionTool`, has no public discard, and takes the container from the pointer.
- The guides manager only has `toggleCustomGuides`. With persistence on, every document change destroys and recreates the guide nodes, also mid-drag.
- Reproduced before the change (Chromium, task 1.2): a visible guide is drawn in the area export and in the minimap capture.
- `getPointSnapGuides` (#1419) already returns visible custom and static guides in canvas coordinates.

## Goals / Non-Goals

**Goals:** the behavior in the specs, with the rulers depending on snapping and guide tool, never the reverse.

**Non-Goals:** Alt-drag duplicate, snap flash, frame-relative ruler origin, guide undo.

## Decisions

1. **Gestures are taken from the DOM, in the capture phase of the stage container**, only when the dependencies are registered. A primary `pointerdown` over a ruler is stopped there, so Konva, tools and selection never see the gesture; its `pointermove` and a committing `pointerup` pass through for the guide tool. Gestures that start elsewhere are not looked at. Alternative: listening shapes that cancel bubbling in every Konva event family and stop listening during foreign gestures (more moving parts, and a missed family leaves a tool stuck); a DOM overlay (rejected in #1324). The ruler layer stays `listening: false`.
2. **Ruler gestures use pointer capture**, so a release outside the canvas ends them (and cancels).
3. **Drag goes through `guideTool`**, extended with a `returnTo` trigger parameter and a public `discard()`. A click saves directly through the guides manager: the tool would pick the frame under the ruler, which a click must not do.
4. **Pins read `getPointSnapGuides`**, so there is one definition of a guide's canvas position. Redraw on `snappingManager:onCustomGuidesChange`, `onCustomGuideSelectedChange`, `onInitialized` and stage `dragmove` of a guide node.
5. **Delete on drop:** the guides manager accepts a callback asked at `dragend` whether to delete instead of saving. It saves one transaction, not an edit and a delete. The ruler sets the callback while enabled.
6. **Explicit visibility:** add `setCustomGuidesVisible(containerId, visible)` to the manager; `toggleCustomGuides` keeps its behavior. Linked visibility applies it to the canvas and every frame, and again when frames or guides are added. Plugins are read lazily, so registration order does not matter.
7. **Two layer flags.** "Left out of captures" (rulers, `snappingLayer`) is read by export and minimap. "Keeps full resolution" (rulers only) is read by stage motion, so the snapping layer still gets cheaper while panning.
8. **Styles:** pins and tag default to unset and resolve as ruler style, then snapping guide style, then built-in default.

## Risks / Trade-offs

- [Stopping events leaves a tool stuck] → Decision 1; tests for marquee and creation tools crossing and releasing on a ruler, plus a browser check with mouse and touch.
- [Peer change recreates the guide node while it is dragged] → Checked in a browser: the drag is dropped and the guide stays where it was, with no tag or cue left behind. It happens without the rulers too; recorded as a limit.
- [A guide deleted inside its own `dragend` keeps the event from the stage, and edge panning never stops] → Delete in a microtask.
- [Dragging a guide to a ruler pans the canvas, as the rulers are at the edges] → Guide drags do not edge-pan while the rulers are enabled.
- [Disabling the rulers hides guides the host had shown] → Documented; `linkGuidesVisibility: false` opts out.
- [Apps relying on guides in exports] → Called out in the proposal and release notes.

## Migration Plan

No data migration. Ship as one minor release.
