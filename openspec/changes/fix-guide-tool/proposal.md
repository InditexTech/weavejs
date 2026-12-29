# Proposal

## Why

The guide tool and custom guides have defects that are hard to notice while nothing in the canvas shows guide values or makes guides easy to create. The planned rulers plugin (issue #1324) does both, so they are fixed first, on their own.

## What Changes

- After the guide tool has been used, `Enter` and `Escape` are no longer intercepted while the tool is not active. Today `Enter` is prevented everywhere and `Escape` forces the selection tool.
- A guide's saved value is the position it was placed at. Today the stroke width of the guide line is subtracted from it when a guide is created or dragged, and the error grows as the zoom gets smaller.
- A frame guide dragged past the frame's left or top edge keeps its signed (negative) value and stays where it was dropped. Today the value is made positive and the guide jumps to the other side.
- Leaving the guide tool while a guide is being placed removes the preview line and saves nothing. Today the line stays on the canvas.
- A guide started over a frame is previewed and saved under the pointer even if the pointer has not moved since the start. Today the preview and the saved value are computed from frame-local coordinates as if they were stage coordinates.

No public API changes and no change to the stored guide shape. Guides already saved keep their stored value.

## Capabilities

### New Capabilities

- `guides/guide-tool`: how the guide tool behaves while a guide is being placed and after it is left: keys, preview line and cancellation.
- `guides/positions`: which value is saved for a guide that is created or dragged, on the canvas and in a frame.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk/src/actions/guide-tool/guide-tool.ts` and its tests.
- `code/packages/sdk/src/plugins/nodes-snapping/nodes-snapping.custom-guides.ts` (drag end) and its tests.
- A GitHub issue labelled `bug` is needed so the pull request gets a changelog entry.
- Out of scope: concurrent guide edits overwriting each other (separate issue) and everything belonging to the rulers plugin.
