# Tasks

## 1. Config, types and events

- [x] 1.1 Add `titleEdit: { enabled: boolean }` to `WeaveFrameProperties` (`code/packages/sdk/src/nodes/frame/types.ts`) with default `{ enabled: false }` in `constants.ts`, and the `WeaveFrameNodeOnFrameTitleEditStartEvent` / `...EndEvent` payload types (`{ nodeId }`, `{ nodeId, title, cancelled }`). Verify `npm run types:check` in `code/packages/sdk` passes and a test shows the default is disabled and a partial `titleEdit` config merges.
- [x] 1.2 Add `editTitleOnCreate?: boolean` to `WeaveFrameToolActionTriggerParams` (`actions/frame-tool/types.ts`). Verify `npm run types:check` passes.

## 2. Title editor

- [x] 2.1 Create `nodes/frame/title-editor.ts` with the single-line `<input>`: placement from the title's absolute transform and `upscaleScale`, font from the frame config, width at least the whole title, text selected on open, one editor at a time. Verify with unit tests for position and font size at zoom 1, zoomed in and out, with `upscaleScale` 2, and with `titleSizing` `legacy` and `screen`.
- [x] 2.2 Add commit and cancel: Enter and outside click save, Escape cancels, text trimmed, empty keeps the previous title, unchanged writes nothing, a pointer gesture that starts inside the input never closes it, and `keydown` never propagates (Backspace/Delete must not remove the frame). Verify with tests for each rule, including that `updateNode` is called once on save and never on cancel or unchanged.
- [x] 2.3 Add lifecycle: take the `frame-title-edit` mutex lock (refuse when denied), suspend and resume node selection leaving the frame selected, hide the canvas title and restore it with `layoutTitle()`, namespaced stage listeners for zoom and pan removed on close, and the outside-click path for a shadow DOM host. Verify with tests for lock refused, lock released on save and cancel, listeners removed, title visibility, and a shadow DOM container.
- [x] 2.4 Emit `onFrameTitleEditStart` and `onFrameTitleEditEnd` (`cancelled` true for Escape and for an empty save). Verify with tests for open, save, cancel and empty save payloads.

## 3. Frame node integration

- [x] 3.1 In `frame.ts`, add `dblClick` (selected frame, pointer inside the title strip, feature enabled, no editor open) and the public `triggerTitleEdit(frame)` sharing one open path. Verify with tests: double-click on the title opens, on the body does not, on an unselected frame does not, disabled does not, and `triggerTitleEdit` opens only when enabled and unlocked.
- [x] 3.2 Keep the title hidden while editing: `layoutTitle()` and `onUpdate` must not show it, and a remote update during editing must not change the input value. Verify with a test where `onUpdate` runs with a new title while the editor is open (input unchanged, canvas title shows the new title after close).
- [x] 3.3 Run `npm run lint` and `npm test` in `code/packages/sdk` and verify both pass.

## 4. Frame tool

- [x] 4.1 In `frame-tool.ts`, strip `editTitleOnCreate` from the props given to the node and open the editor on the created frame once it is selected: immediately when the node exists, after `onNodeRenderedAdded` otherwise, on the next animation frame, and never when the tool is cancelled or `titleEdit` is disabled. Verify with tests for each path plus the option absent.
- [x] 4.2 Run `npm run lint` and `npm test` in `code/packages/sdk` and verify both pass.

## 5. Documentation

- [x] 5.1 Document `titleEdit`, double-click/double-tap, `triggerTitleEdit` and the two events on `docs/src/modules/main/pages/build/nodes/frame.adoc` and `docs/src/modules/sdk/pages/api-reference/nodes/frame.adoc`, and `editTitleOnCreate` on `main:build/actions/frame-tool.adoc` and `sdk:api-reference/actions/frame-tool.adoc` (say it is off by default and that last write wins against API writes). Verify `docouture build` completes without errors.
- [ ] 5.2 Add the release-notes entry for the release that ships this and the `AGENTS.md` ledger rows for the four pages (derived from `nodes/frame/{frame,title-editor,types,constants}.ts` and `actions/frame-tool/{frame-tool,types}.ts`, status `unreleased`). Verify the rows exist and `docouture doctor` passes.

## 6. Integration check

- [x] 6.1 In a host app (or the weavejs-frontend showcase) with `titleEdit: { enabled: true }`, verify on the canvas: double-click and double-tap on a selected frame's title open the editor, the body does not, zoom and pan keep the input aligned (also with `performance.upscale`, `titleSizing: 'screen'` and in a shadow DOM), Enter/blur save, Escape cancels, Backspace never deletes the frame, a second user is refused, one undo restores the title, and `editTitleOnCreate` opens the editor on a new frame.
- [x] 6.2 Prepare the PR with `Closes #1346` in the description and leave `code/CHANGELOG.md` untouched; verify the PR is linked to the issue.
