# Design

## Context

See proposal.md for motivation. Facts from the code that shape the approach:

- `handlePaste(position, relativePosition)` in the copy-paste plugin takes `position` in screen pixels and `relativePosition` in stage coordinates. The container is found from `relativePosition`. The main-layer branch converts `position` to stage coordinates and adds `actualInternalPaddingX/Y`. The frame branch inverts the container's absolute transform and adds no padding. `updateInternalPastePadding()` runs on every paste.
- After the nodes render, `handlePaste` always triggers `fitToSelectionTool` with `smartZoom: true`, then emits `onPaste`.
- `WeaveStageZoomPlugin.fitToElements` with `smartZoom` and `fitsInView` always recentres.
- `paste()` emits `onPasteExternal` with `position` in stage coordinates and no container. The app then starts the image tool with that `position`.
- `position` has two meanings in the media tools. The stage-drop handlers of the image, images and video tools call `getMousePointer()`, which returns a container-local point, and pass it with the `container`. The external paste passes a stage point and no `container`. In `handleAdding`, `this.container ?? container` already picks the explicit container when there is one.

## Goals / Non-Goals

**Goals:**
- Fix the three findings of #1356 without changing behaviour for pastes without a point or for stage drop.
- Give apps a way to opt out of the camera fit, per plugin and per call.

**Non-Goals:**
- No change to `getMousePointer`, `paddingOnPaste` defaults, or the fit-to-selection tool's non-smart behaviour.
- No new events.

## Decisions

**1. Padding is a no-target feature.** In `handlePaste`, drop the padding term from the `position` branch, and skip `updateInternalPastePadding()` when `position` is given. The reset on new clipboard content (`checkIfInternalElementsAreNew`) stays. Alternative: reset the counter on every paste at a point. Rejected: a paste at a point is independent of the cascade of plain pastes, so it should neither add to it nor clear it.

**2. Opt-in `onlyIfNeeded` on the fit, default `false`.** `fitToElements`, `fitToNodes`, `fitToSelection`, `fitToArea` and the fit-to-selection tool's params get `onlyIfNeeded?: boolean` (default `false`). With `smartZoom` and `onlyIfNeeded`, compute whether the box expanded by `fitToSelection.padding` is inside the visible area (`-stage.x / scale` to `+ visibleStageWidth`, same for y). If so, return without touching position or scale. Else keep the current recentre (fits in view) or zoom (does not fit). Without `onlyIfNeeded` nothing changes. Alternative: make the no-op the default for `smartZoom`, as #1356 proposes literally. Rejected: it changes the default of a plain paste, of the user-invoked fit-to-selection tool and of every app that calls `smartZoom`, and the issue's actual complaint is the camera moving after a paste at a point.

**2b. Who passes `onlyIfNeeded`.** `handlePaste` passes `onlyIfNeeded: !!position`: a paste at a point does not move the camera when the nodes are visible, a plain paste recentres as before. Apps that want the quiet behaviour for plain pastes set `fitOnPaste: false`.

**3. `fitOnPaste` option and `{ fit }` call option.** Add `fitOnPaste: boolean` to the plugin config, default `true` in `constants.ts`. `paste(position, relativePosition, options?: { fit?: boolean })` passes `options` down to `handlePaste`. The effective value is `options?.fit ?? this.config.fitOnPaste`. When false, skip the `triggerAction` but still select the nodes and emit `onPaste`. The Ctrl/Cmd+V path uses the config only. Alternative: only a config option. Rejected: a context menu wants to turn it off for "Paste here" while keeping it for the keyboard.

**4. Convert the stage point in the media tools, not in `getMousePointer`.** A shared helper in the actions code takes `(position, explicitContainer, resolvedContainer)`. When `position` is given, no explicit container was set, `forceMainContainer` is not set, and the resolved container is not the main layer, it returns `container.getAbsoluteTransform(mainLayer).copy().invert().point(position)` (the transform relative to the main layer, because a stage point is in main-layer coordinates and the stage zoom and pan must not enter); otherwise it returns `position`. Call it in `handleAdding` of the image tool and in the equivalent places of the images and video tools. The main layer has an identity transform, so it needs no special case beyond skipping the work. Alternative: convert inside `getMousePointer(point)`. Rejected: stage drop passes a local point together with a container, so it would be converted twice, and `getMousePointer` has other consumers and tests that rely on the point passing through.

**5. Images tool converts once.** The images tool computes the origin from the converted point and passes the container to the image tool for each image, so the image tool sees an explicit container and does not convert again.

## Risks / Trade-offs

- [A plain paste of visible nodes still recentres, which the issue calls a flicker] → intended: it is the existing behaviour. Apps can set `fitOnPaste: false` or pass `{ fit: false }`.
- [`absoluteTransform` of a frame depends on the stage scale and position] → `position` is a stage coordinate, so use the transform relative to the main layer (`getAbsoluteTransform(mainLayer)`), and test with a zoomed and panned stage.
- [A caller that passes a stage point together with an explicit container gets a local reading] → that is the documented drop contract; document the rule on the tool pages.
- [`fitOnPaste: false` leaves pasted nodes off-screen for plain Ctrl+V] → the default stays `true`, so only apps that opt out see this.
