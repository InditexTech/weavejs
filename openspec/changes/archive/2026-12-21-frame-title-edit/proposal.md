# Proposal

## Why

A frame gets its title when it is created and afterwards can only be renamed through the API (`updateNode`) or a form the host app builds. Users of moodboard apps built on Weave.js expect to double-click the title on the canvas and type the new name, as in Figma, Miro or PowerPoint. Text, rich text, sticky notes and shape labels already edit in place on double-click; frames do not. Tracked in InditexTech/weavejs#1346.

## What Changes

- Add an in-place title editor for frames: a double-click (or double-tap) on the title strip of a **selected** frame opens a single-line `<input>` over the title, with the current text selected.
- Enter or a click outside saves, Escape cancels. The input follows zoom and pan, and the canvas title is hidden while it is open.
- A save is one `updateNode`: the text is trimmed, an unchanged title writes nothing and an empty title keeps the previous one. A cancel writes nothing.
- The title is protected by a mutex lock (`frame-title-edit`) so two users cannot edit the same title.
- Add `titleEdit: { enabled }` to `WeaveFrameProperties`. **Off by default**, so existing apps do not change behavior.
- Add `triggerTitleEdit(frame)` on `WeaveFrameNode` to open the editor from app UI (for example a "Rename" context-menu entry).
- Add the events `onFrameTitleEditStart` (`{ nodeId }`) and `onFrameTitleEditEnd` (`{ nodeId, title, cancelled }`).
- Add `editTitleOnCreate` to the frame tool trigger params: after the frame is created and selected, the editor opens so the frame is named in one go.
- Document the feature on the frame node and frame tool pages (main and sdk modules), add the release-notes entry and the ledger rows.

Not changing: the title rendering. Titles are never truncated, so no ellipsis is added (the frame already shows the full title). No F2 / Enter shortcut and no change to the nodes-selection plugin. Remote writes to the same frame by the API are not blocked by the lock (last write wins).

Non-breaking: every addition is optional and the editor is off unless enabled.

## Capabilities

### New Capabilities
- `frame-node/title-edit`: in-place title editor for frames, its activation (double-click / double-tap on the title strip of a selected frame, `triggerTitleEdit`), commit and cancel rules, locking, zoom/pan tracking, events and the `titleEdit.enabled` switch.

### Modified Capabilities
- `frame-node/creation`: the frame tool gains `editTitleOnCreate`, which opens the title editor on the created frame.

## Impact

- `code/packages/sdk/src/nodes/frame/title-editor.ts` (new): the editor.
- `code/packages/sdk/src/nodes/frame/frame.ts`: `dblClick`, `triggerTitleEdit`, hiding the title while editing.
- `code/packages/sdk/src/nodes/frame/{types,constants}.ts`: `titleEdit` config and its default, event types.
- `code/packages/sdk/src/nodes/shared/shape-label.edit-shared.ts` or a frame-local helper: lock acquisition for `frame-title-edit`.
- `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts`: `editTitleOnCreate`.
- Tests under `nodes/frame/__tests__` and `actions/frame-tool/__tests__`.
- Docs: `main:build/nodes/frame.adoc`, `main:build/actions/frame-tool.adoc`, `sdk:api-reference/nodes/frame.adoc`, `sdk:api-reference/actions/frame-tool.adoc`, the release notes, and ledger rows in `AGENTS.md`.
- The PR must close #1346 with `Closes #1346`. `code/CHANGELOG.md` is not edited.
- No new dependencies. The editor is DOM-only and never runs on the server-side renderer.
