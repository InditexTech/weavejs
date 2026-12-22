# Tasks

## 1. Constants, types and helpers

- [x] 1.1 Add `WEAVE_COPY_PASTE_ERROR_CAUSES` (`ClipboardAccessBlocked`, `ClipboardApiUnavailable`, `InvalidPasteTarget`) to `constants.ts`, and use it where `'InvalidPasteTarget'` is written today. Verify `npm run build` in `code/packages/sdk` type-checks.
- [x] 1.2 Add optional `text?: string` and `files?: File[]` to `WeaveCopyPasteNodesPluginOnPasteExternalEvent` in `types.ts`. Verify the type compiles and the exported type includes both.
- [x] 1.3 Add `toClipboardError(ex)`: `NotAllowedError` or `SecurityError` becomes an `Error` with cause `ClipboardAccessBlocked`, a missing `navigator.clipboard` becomes `ClipboardApiUnavailable`, anything else is returned unchanged, and the original is logged. Verify with unit tests for each of the three outcomes.
- [x] 1.4 Make `isWeaveData` return `true` only for a payload with `weave` and `weaveMinPoint`, and reuse it in `paste()` and `getAvailablePasteMode`. Update tests 5.1 to 5.3, add `{"a":1}` as non-Weave, and verify `getAvailablePasteMode` returns `external` or `not-allowed` for it.

## 2. Keyboard copy

- [x] 2.1 Split `handleCopyAsWeaveData` into a synchronous `buildCopyPayload(selectedNodes)` and the async writer used by `copy()`. Verify the existing tests 8.3 and 9.1 to 9.4 pass unchanged.
- [x] 2.2 Add the `copy` listener on the paste catcher: on Ctrl/Cmd+C with the stage focused and the plugin enabled, `keydown` focuses the catcher with a selected placeholder and no longer calls `preventDefault()`. The handler emits `onPrepareCopy`, calls `clipboardData.setData('text/plain', json)`, `preventDefault()`, emits `onCopy`, and refocuses the stage. Verify with a test that fires a `copy` event with a mock `clipboardData` while `navigator.clipboard` is undefined and expects the JSON, `onCopy` without error, and the stage focused.
- [x] 2.3 Skip `onPrepareCopy`, `setData` and `onCopy` when nothing is selected, in both the keyboard path and `copy()`. Verify with tests: no events, the mock `clipboardData` untouched, and `preventDefault()` called in the keyboard case.
- [x] 2.4 Make `copy()` emit exactly one `onCopy` with `toClipboardError(ex)` when `write()` rejects. Verify with tests for a `NotAllowedError` (cause `ClipboardAccessBlocked`) and a missing clipboard (`ClipboardApiUnavailable`).

## 3. Keyboard paste

- [x] 3.1 Rewrite the catcher `paste` handler to read `text/plain`, `text/html` and the files from `e.clipboardData` before any `await`, and to return early when the plugin is disabled. A Weave payload goes to `handlePaste()`. Verify with a test where `navigator.clipboard.read` and `readText` throw and a Weave payload is pasted: nodes are added and neither function is called.
- [x] 3.2 Emit `onPasteExternal` with `text`, `files` and `items` as in the design table for text only, one image, several files and text plus image; `position` stays the stage centre with `positionCalculated: true`. Verify with a test per row that checks `text`, `files`, `items[n].types` and `await items[n].getType(...)`, with `navigator.clipboard` undefined.
- [x] 3.3 Wrap `handlePaste` in the paste handler: emit `onPaste` with the error for `InvalidPasteTarget`, and refocus the stage in a `finally`. Do not focus the catcher on Ctrl/Cmd+V when disabled. Verify with tests for a frame pasted into a frame (error emitted, nothing thrown), focus after an external paste, and a disabled plugin (no event).
- [x] 3.4 Update the catcher tests 7.1 to 7.4 to the new behaviour, and keyboard tests 6.1 to 6.5 (`keydown` no longer writes). Verify `npm test` in `code/packages/sdk` passes for the plugin.

## 4. Programmatic paste

- [x] 4.1 Make `paste()` emit one `onPaste` error: a failing `readText()` emits via `toClipboardError` and returns, a failing `read()` emits once, and `InvalidPasteTarget` is unchanged. Update tests 12.3 and 12.4 and add: `readText` and `read` both blocked gives one `onPaste` with cause `ClipboardAccessBlocked` and no `onPasteExternal`; `getAvailablePasteMode` still returns `clipboard-api-error`.

## 5. Docs

- [x] 5.1 Update `docs/src/modules/main/pages/build/plugins/copy-paste-nodes.adoc`: keyboard shortcuts need no permission, menu and button actions do, `onPasteExternal` carries `text` and `files` (with an example reading them), the `ClipboardAccessBlocked` and `ClipboardApiUnavailable` causes. Verify with `docouture build` from the repo root.
- [x] 5.2 Update `docs/src/modules/sdk/pages/api-reference/plugins/copy-paste-nodes.adoc`: the event type with `text` and `files`, the error causes and a note on `copy()` and `paste()` in their method sections. Verify with `docouture build`.
- [x] 5.3 Add the ledger rows to `AGENTS.md` for both pages, derived from `code/packages/sdk/src/plugins/copy-paste-nodes/{copy-paste-nodes,types,constants}.ts`, status `unreleased (5.15.0)`, the version in `code/package.json`.

## 6. Integration checks

- [ ] 6.1 Manual check in Chrome, Firefox and Safari with clipboard access blocked for the site (and with `navigator.clipboard` unavailable on plain HTTP): Ctrl/Cmd+C then V of nodes (also across two tabs), paste of text, a screenshot, and a file, and a menu `paste()` showing one blocked error. Record the result and any browser fallback in the PR; if Safari or Firefox does not fire `copy` on the catcher, apply the design's fallback.
- [ ] 6.2 Run `npm run lint`, `npm run build` and the sdk tests from `code/`, then verify `git status` shows only the files named in these tasks. Open the PR with `Closes #1364` in the description and a note for InditexTech/weavejs-frontend#267.
