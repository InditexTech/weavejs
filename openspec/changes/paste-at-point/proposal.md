# Proposal

## Why

Pasting at an explicit point (`WeaveCopyPasteNodesPlugin.paste(position, relativePosition)`) and pasting an external image over a frame do not put the content where the user pointed (issue #1356). Apps work around it by moving nodes and restoring the camera after the SDK has already changed them, which causes visible jumps, extra undo steps and extra sync traffic.

## What Changes

- A paste at an explicit point no longer applies `paddingOnPaste`, and no longer grows the accumulated padding. The padding stays a feature of pastes without a target.
- The stage zoom fit operations and the fit-to-selection tool get an `onlyIfNeeded` option (default `false`): with `smartZoom`, a box already inside the viewport (minus `fitToSelection.padding`) leaves the camera untouched. Without it nothing changes.
- A paste at a point fits with `onlyIfNeeded`, so it does not move the camera when the nodes are visible. A plain paste keeps recentring as before.
- The copy-paste plugin gets a `fitOnPaste` config option (default `true`) and `paste(position, relativePosition, { fit?: boolean })`. The call option wins over the config.
- The image, images and video tools place an externally supplied stage-coordinate point correctly when the point is over a frame: the point is converted into the target container's local coordinates when no explicit `container` was given.
- `getMousePointer(point)` is not changed. Stage drop passes container-local points together with an explicit container, so converting there would double-convert.

No breaking changes. No existing behaviour changes by default: a plain paste, the fit-to-selection tool and every `smartZoom` caller behave as before.

## Capabilities

### New Capabilities
- `copy-paste/paste-at-point`: where pasted nodes land for a paste at a point, `paddingOnPaste` scope, and when a paste moves the camera (`fitOnPaste`, `{ fit }`, smart-zoom no-op).
- `media-tools/placement-at-point`: placement of images, multiple images and videos at an externally supplied stage point, including inside frames.

### Modified Capabilities

## Impact

- `code/packages/sdk/src/plugins/copy-paste-nodes/{copy-paste-nodes,types,constants}.ts`
- `code/packages/sdk/src/plugins/stage-zoom/stage-zoom.ts` (`fitToElements`)
- `code/packages/sdk/src/actions/{image-tool,images-tool,video-tool}/*.ts`
- Tests for each of the above.
- Docs: `main:build/plugins/copy-paste-nodes.adoc`, the SDK API reference pages for the copy-paste plugin, stage-zoom plugin and the image, images and video tools, plus ledger rows in `AGENTS.md`.
- Public API: new optional `fitOnPaste` config, optional third `paste` argument and optional `onlyIfNeeded` fit option. Closes #1356.
