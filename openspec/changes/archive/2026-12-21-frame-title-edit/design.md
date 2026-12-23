# Design

## Context

See proposal.md for motivation and the specs under `specs/frame-node/` for the behavior.

- The frame title is a `Konva.Text` (`${id}-title`) with `listening: false`. `layoutTitle()` in `frame.ts` sets its font size, `y` and height from `getFrameTitleLayout` and updates the selection area hit function, so the title strip is already hit-testable. The title is drawn on one line and never truncated.
- `Konva.Node.prototype.dblClick` is a no-op. The nodes-selection plugin calls `nodeTargeted.dblClick()` when its shared gesture reports a double click or a double tap (`events/click-tap.ts`). It passes no pointer position.
- `WeaveShapeLabelEditor` already solves overlay editing (stage-container DOM element, `upscaleScale`, pan listeners, outside-click in shadow DOM, mutex lock, selection suspend/resume), but it is built around a `<textarea>` and the `labelText` props with grow loops and vertical alignment that a frame title does not need.
- The frame already registers `onZoomChange` through `setNodeInstanceListener`, which is keyed by event name, so a second registration would replace it.
- The frame tool already selects the created frame, waiting for `onNodeRenderedAdded` when the Konva node does not exist yet (`selectWhenRendered`).

## Goals / Non-Goals

**Goals:**
- A small, self-contained single-line editor for the frame title that reuses the existing shared edit helpers instead of copying them.
- No behavior change for apps that do not enable `titleEdit`.

**Non-Goals:**
- No F2 / Enter shortcut and no new node hook in the nodes-selection plugin.
- No title truncation or ellipsis.
- No protection against API writes to the same frame while the editor is open; the lock only stops a second editor (last write wins).
- No change to the shape-label editor.

## Decisions

### A dedicated `FrameTitleEditor`, not an extension of `WeaveShapeLabelEditor`
A new `nodes/frame/title-editor.ts` owns the `<input>` and its lifecycle. It reuses `suspendNodesSelection` and `resumeNodesSelection` from `shape-label.edit-shared.ts`, and the same outside-click pattern (window `pointerdown` + `pointerup`, `elementFromPoint` on the shadow host when needed, ignore a gesture that started inside the input).
Alternative: add a single-line mode to the label editor. Rejected: it would mix grow loops, vertical alignment and polygon bounds into code that needs none of them, and put the shape-label surface at risk.

### Own lock operation `frame-title-edit`
`acquireLabelEditLock` hardcodes `'label-edit'`. Rather than add a parameter to a shared helper, the frame editor calls `instance.setMutexLock({ nodeIds, operation: 'frame-title-edit' })` itself and `releaseMutexLock()` on close. The operation name tells other users (and apps reading lock details) what is happening.

### Hit test on the title strip in `dblClick`
`dblClick()` has no pointer, so the frame handler reads `stage.getPointerPosition()`, maps it into frame-local space with the inverse of `frame.getAbsoluteTransform()` and tests it against the title rect `{ x: 0, y: -stripHeight, width: max(frameWidth, titleWidth), height: stripHeight }`. The strip height and width come from the same `getFrameTitleLayout` result that `layoutTitle` already computes, so editor and hit region cannot disagree. The handler also requires the frame to be the selected node, that the feature is enabled and that no title editor is open.
Alternative: add a per-title Konva listener. Rejected: the title is not listening and a selected node's hit area is covered by the transformer overlay, which is why the plugin calls `dblClick()` itself.

### Positioning from the title's absolute transform
The input is placed at `title.getAbsoluteTransform().point({ x: 0, y: 0 })`, multiplied by the stage `upscaleScale`. Font size is `title.fontSize() * absoluteScale.x * upscaleScale`, which is correct for both `legacy` and `screen` sizing because `layoutTitle` has already put the effective font size on the Konva text. Font family, style and color come from the frame config. Width is `max(measured text width, title width)` so a long title is never cut.

### Follow zoom and pan with namespaced stage listeners
The editor registers `stage.on('xChange.weaveFrameTitleEdit yChange.weaveFrameTitleEdit scaleXChange.weaveFrameTitleEdit scaleYChange.weaveFrameTitleEdit', reposition)` and removes them on close with `stage.off('.weaveFrameTitleEdit')`, the same technique as the label editor. The frame's own `onZoomChange` listener is not touched, and its `layoutTitle()` keeps running; the editor repositions after it.
Alternative: chain into the frame's `onZoomChange` key. Rejected: a second owner for a single-key registration is fragile.

### Commit rules in one place
The editor resolves the final text once: trimmed; if empty, the previous title; if equal to the current title, no write. Otherwise one `updateNode` with the serialized frame and the new `title`. Escape never writes. `onFrameTitleEditEnd.cancelled` is `true` for Escape and for an empty-title save, and `false` otherwise (including an unchanged-text save, which is not a cancel but writes nothing).

### Keyboard isolation
The input's `keydown` stops propagation for every key. The selection plugin removes selected nodes on Backspace/Delete through a stage container listener, so without this a Backspace in the input would delete the frame. Enter and Escape are handled before stopping.

### Hide the canvas title while editing, restore on close
`text.visible(false)` while editing; `layoutTitle()` and `onUpdate` must not turn it back on while an editor is open for that frame. On close the editor shows it again and calls `layoutTitle()` so the saved title is laid out.

### Remote updates do not touch the input
The draft lives only in the `<input>`. `onUpdate` updates the Konva text (hidden) with the remote title, so the canvas is correct after close, but nothing writes to the input value.

### `triggerTitleEdit` shares the dblClick path
`dblClick` and the public `triggerTitleEdit(frame)` both call one private `openTitleEditor(frame)` that checks `titleEdit.enabled` and the lock, so behavior is identical. `triggerTitleEdit` skips the selection and strip checks because the app made an explicit request.

### `editTitleOnCreate` in the frame tool
The tool strips `editTitleOnCreate` from the props passed to `nodeHandler.create` (it is a tool param, not a node prop) and remembers it with the new frame id. Once the frame is selected, in `cleanup()` when it already exists and in the `onNodeRenderedAdded` callback of `selectWhenRendered` otherwise, it calls `frameHandler.triggerTitleEdit(frame)`. It opens on the next animation frame so the selection tool has finished switching in. A cancelled tool never sets the pending id.

### Config and default
`WeaveFrameProperties` gains `titleEdit: { enabled: boolean }`, default `{ enabled: false }`, merged with the same deep-merge the other nested config uses.

## Risks / Trade-offs

- [Input drifts from the title with `performance.upscale` or `screen` sizing] → derive everything from the title's absolute transform and `upscaleScale`; cover both modes and a zoomed state in tests.
- [Editor reopens or the frame is deleted by a key] → `keydown` stops propagation; the commit Enter never reaches the stage.
- [Outside-click handling differs inside a shadow DOM] → reuse the `isInShadowDOM` / `getTopmostShadowHost` pattern from the label editor.
- [A remote API write to the same frame during editing is overwritten by the local save] → accepted (last write wins), documented.
- [`dblClick` is also the entry for text edit of children in some nodes] → the frame handler only acts when the pointer is in the title strip of a selected frame, so a double-click on the body is unaffected.
- [`editTitleOnCreate` races with the selection tool switch] → open after selection and on the next animation frame; cover the "not rendered yet" path in tests.

## Migration Plan

Additive and off by default. Apps opt in with `titleEdit: { enabled: true }`; rollback is removing the option. No data migration: the saved value is the existing `title` prop.
