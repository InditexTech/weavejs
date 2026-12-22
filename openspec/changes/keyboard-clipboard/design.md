# Design

## Context

See proposal.md for motivation. Facts from `copy-paste-nodes.ts`:

- A window `keydown` listener handles Ctrl/Cmd+C: it calls `preventDefault()` and `handleCopy()`, which serializes the selection and writes it with `navigator.clipboard.write()` as a `text/plain` blob holding JSON (`WeavePasteModel`). Ctrl/Cmd+V only focuses a hidden `contenteditable` div (the paste catcher), so the browser fires `paste` on it.
- The catcher's `paste` listener calls `preventDefault()`, then `navigator.clipboard.read()` and `readText()` with no `try`. It passes `items` to `onPasteExternal`.
- `isWeaveData(text)` returns `true` for any valid JSON, and only fills `toPaste` when `weave` and `weaveMinPoint` exist.
- `paste()` calls `readText()` in a `try` that emits `onPaste` on failure and then continues to `read()`, which can emit a second `onPaste`.
- `onPrepareCopy` is emitted before the selection is checked.
- The weavejs-frontend showcase reads `items` in the text handler (`items.length === 1`, `types.includes('text/plain')`) and `dataList` then `items` in the image handler (skips items that also hold `text/plain`). It maps `onPasteExternal` errors by `error.cause` (`InvalidPasteTarget`).
- `onPasteExternal` already declares `dataList?: DataTransferItemList`, and nobody fills it from the keyboard path.
- The `paste-at-point` change also edits `handlePaste` and `paste()`. It does not touch the keyboard listeners.

## Goals / Non-Goals

**Goals:**
- Keyboard copy and paste need no permission.
- External content keeps reaching existing apps through `items`, and also through `text` and `files` read synchronously.
- Blocked `copy()` and `paste()` emit one error an app can recognise.

**Non-Goals:**
- No change to the copied format (plain-text JSON, so tabs and apps keep interoperating).
- No permission request, `permissions.query` or UI. Explaining the block is the app's job (#267).
- `copy(true)` (copy as image) stays on the async API: `clipboardData` cannot carry an image blob built after an `await`, and it is only reachable from menus and buttons.
- No support for pasting several files in the showcase; the event carries them all.

## Decisions

**1. Native `copy` and `paste` events on the catcher, for both shortcuts.** On Ctrl/Cmd+C or V with the stage focused and the plugin enabled, `keydown` focuses the catcher and, for C, selects a placeholder character in it. The browser then fires `copy` or `paste` on the catcher, and the handler uses `e.clipboardData` and calls `preventDefault()`. Afterwards the stage container is focused again. `keydown` no longer calls `preventDefault()` for C. Alternative: a document-level `copy` listener with the stage focused. Rejected: browsers differ on firing `copy` with nothing selected and no editable focus (Safari skips it), while an editable element holding a selection is the one case all of them handle. The catcher approach reuses what paste already does and keeps shadow DOM support through `getCatcherElement()`.

**2. Split building the payload from writing it.** `handleCopyAsWeaveData` becomes a synchronous `buildCopyPayload(selectedNodes): string` plus a writer. The keyboard handler calls `e.clipboardData.setData('text/plain', json)`. `copy()` writes the same string with the async API. Emitting `onPrepareCopy` moves after the selection check in both paths, and `onCopy` follows `setData` (no `await` in the keyboard path). With nothing selected the keyboard handler calls `preventDefault()` without `setData`, so the clipboard keeps its content and the placeholder is not copied.

**3. Read everything from `clipboardData` before any `await`.** `clipboardData` is invalidated after the event handler yields. The paste handler reads `text/plain`, `text/html` and the files (`clipboardData.files`, falling back to `items` of kind `file`) first. If the text is a Weave payload, `handlePaste()` runs. Otherwise `sendExternalPasteEvent` emits `{ position, positionCalculated: true, text, files, items }`.

**4. `items` rebuilt from the native data.** Apps read `items` through `item.types` and `await item.getType(t)`. The plugin builds objects with that shape from the blobs it already holds, typed as `ClipboardItem` (a minimal object rather than `new ClipboardItem(...)`, which in some browsers rejects types other than text and PNG). Grouping:

| Clipboard | `text` | `files` | `items` |
|---|---|---|---|
| text only | text | `[]` | one item: `text/plain` (+ `text/html` when present) |
| one image | none | 1 | one item: its type |
| several files | none | all | one item per file |
| text and files | text | all | one item with the text types and the type of each file (the first file wins per type) |

`dataList` stays unset, as today on this path, so the showcase image handler falls through to `items` and skips the mixed item because it holds `text/plain`. Alternative (B in the discussion): only `text` and `files`. Rejected: it breaks every existing `onPasteExternal` consumer until it migrates.

**5. Only a Weave payload is Weave data.** `isWeaveData` returns `true` only when the parsed object has `weave` and `weaveMinPoint`, and sets `toPaste` in that case. `getAvailablePasteMode` and `paste()` use the same check, so `{"a":1}` is external everywhere.

**6. Typed error causes.** Add `WEAVE_COPY_PASTE_ERROR_CAUSES` to `constants.ts`: `CLIPBOARD_ACCESS_BLOCKED = 'ClipboardAccessBlocked'`, `CLIPBOARD_API_UNAVAILABLE = 'ClipboardApiUnavailable'`, `INVALID_PASTE_TARGET = 'InvalidPasteTarget'` (the existing string). A helper `toClipboardError(ex)` returns `new Error(message, { cause })` for a `DOMException` named `NotAllowedError` or `SecurityError` (blocked), or when `navigator.clipboard` is missing (unavailable), and returns anything else untouched. The original error is logged. The `cause` is a string because apps already compare `error.cause` with a string.

**7. One error from `paste()` and `copy()`.** In `paste()`, a failing `readText()` emits once and returns, because `read()` needs the same permission. A failing `read()` after a successful `readText()` also emits once. `copy()` emits `onCopy` with the converted error once.

**8. Keyboard failures and focus.** The paste handler wraps `handlePaste` in `try`/`catch`, emits `onPaste` with the error on `InvalidPasteTarget`, and always refocuses the stage in `finally`. The `paste` listener returns early when the plugin is disabled, and `keydown` does not focus the catcher then.

## Risks / Trade-offs

- [Browsers may not fire `copy` on a hidden `contenteditable` with a selected placeholder, or may drop `clipboardData.setData` for it] → check with access blocked in Chrome, Firefox and Safari before merge. Fallback if one fails: document-level `copy` listener for that browser.
- [`onPasteExternal` `items` differ slightly from `read()` (for example HTML and image grouping from some apps)] → keep one item for the combined case, and test with a real Office and a Finder clipboard.
- [Moving `onPrepareCopy` after the selection check changes timing for apps that used it to show a spinner on empty selections] → the previous behaviour left the spinner open forever, so no app can depend on it.
- [Treating non-Weave JSON as external changes behaviour] → previously the paste did nothing at all, so no working flow changes.
- [Conflicts with `paste-at-point` in `handlePaste` and `paste()`] → keep this change's edits to those methods small (error handling only) and rebase on whichever lands first.
